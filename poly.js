// Offline Piper TTS for a classic worker. All six source voices are mono at 22,050 Hz.
;(() => {
  'use strict'
  const voices = {
    en: 'en_US-ljspeech-medium',
    zh: 'zh_CN-chaowen-medium',
    es: 'es_ES-davefx-medium',
    fr: 'fr_FR-siwis-medium',
    de: 'de_DE-thorsten-medium',
    vi: 'vi_VN-vais1000-medium'
  }
  const vendor = 'vendor/poly/'
  let active, assets, espeak, calls, phones

  const digits = '零一二三四五六七八九'
  const spell = s => s.replace(/\d/g, n => digits[n])
  function sayNumber(full, number, percent, offset, text) {
    let [whole, fraction] = number.replace(/,/g, '').split('.')
    let words = ''
    if (whole.length > 8 || whole.startsWith('0') || text[offset+full.length] === '年') {
      words = spell(whole)
    } else {
      let gap = false
      for (let i = 0; i < whole.length; ++i) {
        const place = whole.length - i - 1, n = Number(whole[i])
        if (n) {
          if (gap) words += '零'
          if (!(n === 1 && place % 4 === 1 && !words)) words += digits[n]
          words += ['', '十', '百', '千'][place % 4]
        }
        if (place === 4) words += '万'
        gap = !n
      }
    }
    return (percent ? '百分之' : '') + words + (fraction ? '点' + spell(fraction) : '')
  }

  function split(text, lang) {
    const chinese = lang === 'zh'
    const limit = chinese ? 48 : 155
    const segments = []
    text = text.normalize('NFC')
    if (chinese) {
      text = text.normalize('NFKC')
      text = text.replace(/((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)(%?)/g, sayNumber)
    }
    for (const line of text.split(/\r?\n|(?<=[。！？])|(?<=[!?])(?=\p{Script=Han})|(?<=[.!?])\s+/u)) {
      let phrase = line.trim()
      while (phrase) {
        let end = phrase.length
        if (end > limit) {
          end = limit
          for (const boundary of [/[,，;；:：、]/, /\s/]) {
            for (let i = limit - 1; i >= limit / 2; --i) {
              if (boundary.test(phrase[i])) {
                end = i + 1
                break
              }
            }
            if (end < limit) break
          }
          if (/[\uD800-\uDBFF]/.test(phrase[end-1])) end--
        }
        const part = phrase.slice(0, end).trim()
        if (/[\p{L}\p{N}]/u.test(part)) segments.push(part)
        phrase = phrase.slice(end).trimStart()
      }
    }
    return segments
  }

  async function bytes(name) {
    const response = await fetch(vendor + name)
    if (!response.ok) throw Error('Could not download speech pronunciation data. Please retry.')
    return response.arrayBuffer()
  }

  async function loadEspeak() {
    // The upstream CLI retains allocations on each callMain. Rotate instances
    // before the fixed WASM heap fills, reusing the same downloaded bytes.
    if (espeak && calls < 24) return
    if (!assets) {
      importScripts(vendor + 'piper_phonemize.js')
      assets = await Promise.all([bytes('piper_phonemize.wasm'), bytes('piper_phonemize.data')])
    }
    espeak = await createPiperPhonemize({
      wasmBinary: new Uint8Array(assets[0]),
      getPreloadedPackage: () => assets[1],
      print: line => { phones = JSON.parse(line).phonemes }
    })
    calls = 0
  }

  async function prepare(lang) {
    if (!Object.hasOwn(voices, lang)) throw Error('Unsupported voice language.')
    if (active?.lang === lang) return
    if (active) {
      await active.session.release()
      active = null
    }
    if (lang === 'zh') {
      if (!globalThis.pinyinPro) importScripts(vendor + 'pinyin-pro.js')
    } else {
      await loadEspeak()
    }
    const path = 'models/poly/' + voices[lang] + '.onnx'
    const response = await fetch(path + '.json')
    if (!response.ok) throw Error('Could not download this voice configuration. Please retry.')
    const config = await response.json()
    active = {lang, config, session: await getSession(path)}
  }

  function mandarin(text, map) {
    const syllables = pinyinPro.pinyin(text, {
      type: 'array', toneType: 'num', toneSandhi: {thirdTone: true}, v: true
    })
    const ids = [...map['^']]
    let spoken = false
    for (const syllable of syllables) {
      const parts = /^(zh|ch|sh|[bpmfdtnlgkhjqxrzcswy])?([a-z]+)([0-5])$/.exec(syllable)
      if (parts && map[parts[2]]) {
        const initial = parts[1] || 'Ø', tone = parts[3] === '0' ? '5' : parts[3]
        ids.push(...map[initial], ...map[parts[2]], ...map[tone], ...map['_'])
        spoken = true
      } else if (/[。？！.?!—…、，,：:；; ]/.test(syllable) && map[syllable]) {
        ids.push(...map[syllable], ...map['_'])
      }
    }
    if (!spoken) throw Error('Use Chinese characters for the Mandarin voice.')
    return ids.concat(map['$'])
  }

  async function phonemes(text, config) {
    await loadEspeak()
    calls++
    phones = null
    espeak.callMain(['-l', config.espeak.voice, '--input', JSON.stringify([{text}]),
      '--espeak_data', '/espeak-ng-data', '--allow_missing_phonemes'])
    if (!phones?.length) throw Error('Please use text in the selected language.')
    const map = config.phoneme_id_map, ids = [...map['^'], ...map['_']]
    const ipa = Array.from(phones.join('').replace(/\([^)]+\)/g, '').normalize('NFD'))
    for (let i = 0; i < ipa.length; ++i) {
      let unit = ipa[i]
      // Newer Piper voices represent some diphthongs as one token.
      if (config.vowel_clusters && i + 1 < ipa.length && map[unit + ipa[i+1]]) {
        unit += ipa[++i]
      }
      if (map[unit]) ids.push(...map[unit], ...map['_'])
    }
    return ids.concat(map['$'])
  }

  async function synthesize(phrase, lang, speed = 1) {
    await prepare(lang)
    const {session, config} = active
    const ids = lang === 'zh' ? mandarin(phrase, config.phoneme_id_map) : await phonemes(phrase, config)
    const {noise_scale, length_scale, noise_w} = config.inference
    const result = await session.run({
      input: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]),
      input_lengths: new ort.Tensor('int64', BigInt64Array.of(BigInt(ids.length)), [1]),
      scales: new ort.Tensor('float32', Float32Array.of(noise_scale, length_scale / speed, noise_w), [3])
    })
    const audio = result[session.outputNames[0]].data
    let peak = 0
    for (let i = 0; i < audio.length; ++i) peak = Math.max(peak, Math.abs(audio[i]))
    if (!Number.isFinite(peak) || peak < 1e-6) throw Error('No speech produced. Please check the language.')
    for (let i = 0; i < audio.length; ++i) audio[i] /= peak
    return audio
  }
  globalThis.Poly = {split, prepare, synthesize}
})()
