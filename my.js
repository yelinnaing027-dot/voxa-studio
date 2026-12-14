// Burmese speech generation for the offline worker. MyanmarTTS runs at 44,100 Hz.
;(() => {
  'use strict'
  const digits = 'သုည တစ် နှစ် သုံး လေး ငါး ခြောက် ခုနစ် ရှစ် ကိုး'.split(' ')
  const units = ['', 'ဆယ်', 'ရာ', 'ထောင်', 'သောင်း', 'သိန်း', 'သန်း']
  const letters = 'အေ ဘီ စီ ဒီ အီး အက်ဖ် ဂျီ အိတ်ချ် အိုင် ဂျေ ကေ အယ်လ် အမ် အန် အို ပီ ကျူ အာ အက်စ် တီ ယူ ဗီ ဒဗလျူ အိတ်စ် ဝိုင် ဇက်'.split(' ')

  function sayNumber(value) {
    const [whole, fraction] = value.replace(/,/g,'').split('.')
    const words = []
    if (whole.length > units.length || whole.startsWith('0')) {
      for (const ch of whole) words.push(digits[ch])
    } else {
      for (let i = 0; i < whole.length; ++i) {
        if (whole[i] === '0') continue
        const p = whole.length - 1 - i
        words.push(digits[whole[i]] + (p === 1 && !whole.endsWith('0') ? 'ဆယ့်' : units[p]))
      }
    }
    if (fraction) {
      words.push('ဒဿမ')
      for (const ch of fraction) words.push(digits[ch])
    }
    return ' ' + words.join(' ') + ' '
  }

  function normalize(text) {
    return text.normalize('NFC')
      .replace(/[၀-၉]/g, s => String(s.charCodeAt(0) - 0x1040))
      .replace(/(?:[0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:\.[0-9]+)?/g, sayNumber)
      .replace(/[a-zA-Z]+/g, word => ' ' + Array.from(word.toUpperCase(), c => letters[c.charCodeAt(0)-65]).join(' ') + ' ')
      .replace(/%/g, ' ရာခိုင်နှုန်း ').replace(/ဎ/g, 'ဒ').replace(/…/g, '။')
      .replace(/[^က-ဪါ-း္်ျ-ဿ၊-၏\n.,!?'":;-]+/g, ' ').trim()
  }

  // Prefer punctuation and syllable boundaries if a sentence is long.
  function cut(text, limit) {
    for (const marks of ['၊,;:', ' ']) {
      for (let i = limit - 1; i >= limit / 2; --i) {
        if (marks.includes(text[i])) return i + 1
      }
    }
    for (let i = limit; i > 0; --i) {
      if (/[က-ဪ]/.test(text[i]) && text[i - 1] !== '္' && !/[့်]/.test(text[i + 1])) return i
    }
    return limit
  }
  function split(text) {
    const parts = []
    for (let sentence of normalize(text).match(/[^။.!?\n]+[။.!?]?/g) || []) {
      sentence = sentence.trim()
      while (sentence.length) {
        const end = sentence.length > 90 ? cut(sentence, 90) : sentence.length
        const phrase = sentence.slice(0, end).trim()
        if (/[က-ဪဿ၌-၏]/.test(phrase)) parts.push(phrase)
        sentence = sentence.slice(end).trimStart()
      }
    }
    return parts
  }

  // Periodic Hann, radix-2 FFT and reflected edges shared by both voice encoders.
  const plans = new Map()
  function plan(n) {
    if (plans.has(n)) return plans.get(n)
    const win = new Float64Array(n), rev = new Uint16Array(n)
    const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2)
    for (let i = 0; i < n; ++i) {
      const angle = 2 * Math.PI * i / n
      win[i] = .5 - .5 * Math.cos(angle)
      rev[i] = (rev[i >> 1] >> 1) | ((i & 1) * (n >> 1))
      if (i < n / 2) {
        cos[i] = Math.cos(angle)
        sin[i] = Math.sin(angle)
      }
    }
    // Input is already in bit-reversed order. Output is unscaled.
    function fft(re, im, inverse) {
      for (let half = 1; half < n; half *= 2) {
        const stride = n / (2 * half)
        for (let start = 0; start < n; start += 2 * half) {
          for (let j = 0; j < half; ++j) {
            const a = start + j, b = a + half
            const c = cos[j * stride], s = inverse ? sin[j * stride] : -sin[j * stride]
            const x = c * re[b] - s * im[b], y = s * re[b] + c * im[b]
            re[b] = re[a] - x
            im[b] = im[a] - y
            re[a] += x
            im[a] += y
          }
        }
      }
    }
    const value = {win, rev, fft}
    plans.set(n, value)
    return value
  }

  function spectrum(audio, n = 2048) {
    if (!audio || audio.length < n) throw new Error('Voice sample is too short.')
    const {win, rev, fft} = plan(n)
    const hop = n / 4, pad = (n - hop) / 2, width = n / 2 + 1
    const frames = Math.floor(audio.length / hop)
    const mag = new Float32Array(frames * width)
    const re = new Float64Array(n), im = new Float64Array(n)
    for (let t = 0; t < frames; ++t) {
      const base = t * hop - pad
      for (let i = 0; i < n; ++i) {
        const k = Math.abs(base + i)
        re[rev[i]] = win[i] * audio[k < audio.length ? k : 2 * audio.length - k - 2]
      }
      im.fill(0)
      fft(re, im, false)
      for (let f = 0; f < width; ++f) mag[t * width + f] = Math.sqrt(re[f] * re[f] + im[f] * im[f] + 1e-6)
    }
    return mag
  }

  // Vocos emits only the positive half spectrum. Reconstruct, inverse transform,
  // overlap-add, divide by the squared-window envelope and discard the padding.
  function istft(real, imag) {
    const n = 2048, hop = 512, pad = 768, width = 1025
    const {win, rev, fft} = plan(n)
    const frames = real.length / width
    const result = new Float32Array(frames * hop)
    const energy = new Float32Array(result.length)
    const re = new Float64Array(n), im = new Float64Array(n)
    for (let t = 0; t < frames; ++t) {
      for (let f = 0; f < n; ++f) {
        const src = t * width + (f < width ? f : n - f)
        re[rev[f]] = real[src]
        im[rev[f]] = f < width ? imag[src] : -imag[src]
      }
      fft(re, im, true)
      const base = t * hop - pad
      for (let i = Math.max(0, -base); i < n && base + i < result.length; ++i) {
        result[base + i] += win[i] * re[i] / n
        energy[base + i] += win[i] * win[i]
      }
    }
    for (let i = 0; i < result.length; ++i) result[i] /= energy[i]
    return result
  }

  const folder = 'models/my/'
  const f32 = (data, dims) => new ort.Tensor('float32', data, dims)
  const sessions = new Map()
  async function model(name) {
    if (!sessions.has(name)) sessions.set(name, await getSession(folder + name + '.onnx'))
    return sessions.get(name)
  }
  let config, style, symbols
  async function prepare(ref) {
    style = null
    if (!config) {
      const response = await fetch(folder + 'config.json')
      if (!response.ok) throw new Error('Could not load the Burmese voice configuration.')
      config = await response.json()
      symbols = new Map(config.symbols.map((ch, id) => [ch, id]))
    }
    if (!ref) {
      // The shipped demo is synthetic stock speech. Compute its style locally.
      const demo = await fetch('./demo/speech.wav')
      if (!demo.ok) throw Error('Could not load the stock preview.')
      const wave = await demo.arrayBuffer()
      ref = Float32Array.from(new Int16Array(wave, 44, 9 * 44100), n => n / 32768)
    }
    const session = await model('style')
    const mag = spectrum(ref)
    const result = await session.run({mag: f32(mag, [1, mag.length / 1025, 1025])})
    style = result.style
  }

  function gaussian(size) {
    const values = new Float32Array(size)
    for (let i = 0; i < size; i += 2) {
      const radius = Math.sqrt(-2 * Math.log(1 - Math.random()))
      const angle = Math.random() * 2 * Math.PI
      values[i] = radius * Math.cos(angle)
      values[i + 1] = radius * Math.sin(angle)
    }
    return values
  }

  async function synthesize(phrase) {
    if (!style) throw new Error('Select a voice before generating speech.')
    const tokens = [0]
    for (const ch of phrase.replace(/\s+/g, ' ').trim()) {
      const id = symbols.get(ch)
      if (id !== undefined) tokens.push(id, 0)
    }
    if (tokens.length < 3) throw new Error('Please enter Burmese text.')
    const encoder = await model('encoder')
    const ids = new ort.Tensor('int32', Int32Array.from(tokens), [1, tokens.length])
    const {cond} = await encoder.run({ids, style})
    const frames = cond.dims[2]
    // Denoising attention grows quadratically in the predicted frame count.
    // Re-encode on either side of a natural break for unusually slow speakers.
    if (frames > 1300 && phrase.length > 12) {
      const boundary = cut(phrase, Math.floor(phrase.length * .6))
      const left = await synthesize(phrase.slice(0, boundary))
      const right = await synthesize(phrase.slice(boundary))
      const pcm = new Float32Array(left.length + 4410 + right.length)
      pcm.set(left)
      pcm.set(right, left.length + 4410)
      return pcm
    }
    if (!frames || frames > 1300) throw new Error('Please try a different reference recording.')
    const decoder = await model('decoder')
    const x = f32(gaussian(128 * frames), [1, 128, frames])
    const t = f32(new Float32Array(1), [1])
    const steps = 8
    for (let i = 0; i < steps; ++i) {
      t.data[0] = i / steps
      const {dx} = await decoder.run({cond, style, x, t})
      const samples = x.data, gradient = dx.data
      for (let j = 0; j < samples.length; ++j) samples[j] += gradient[j] / steps
    }
    const vocoder = await model('vocoder')
    const {re, im} = await vocoder.run({mel: x})
    const audio = istft(re.data, im.data)
    if (!audio.length || !audio.every(Number.isFinite)) throw new Error('Invalid audio from the Burmese model.')
    return audio
  }

  globalThis.voxaSpectrum = spectrum
  globalThis.Burmese = {split, prepare, synthesize}
})()
