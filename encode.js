// Loaded from the synthesis worker. All paths are relative to the worker script.
(() => {
  'use strict'
  const RATE = 44100
  const BLOCK = 16384
  let loading

  async function init() {
    if (!loading) {
      loading = (async () => {
        importScripts('./vendor/encode/dsp.js')
        const response = await fetch('./vendor/encode/mp3.wasm')
        if (!response.ok) throw Error('Failed to load MP3 codec (' + response.status + ').')
        return WebAssembly.compile(await response.arrayBuffer())
      })().catch(error => {
        loading = null
        throw error
      })
    }
    return loading
  }

  // SoundTouch accepts interleaved stereo. Process bounded blocks and keep one
  // channel. The extra silence at the end flushes the overlap/seek window.
  async function effect(mono, tempo = 1, semitones = 0) {
    if (!mono.length || (tempo === 1 && semitones === 0)) return mono
    if (!(tempo >= 0.3 && tempo <= 3 && Math.abs(semitones) <= 12)) {
      throw RangeError('Invalid speed or pitch.')
    }
    await init()
    const st = new VoxaDSP.SoundTouch({ sampleRate: RATE })
    const pitch = 2 ** (semitones / 12)
    st.pitch = pitch
    st.stretch.tempo = tempo / pitch
    const output = new Float32Array(Math.round(mono.length / tempo))
    const buffer = new Float32Array(2 * BLOCK)
    let written = 0
    for (let offset = 0; written < output.length; offset += BLOCK) {
      if (offset >= mono.length + RATE) throw Error('Unable to finish tempo adjustment.')
      const n = Math.min(BLOCK, Math.max(0, mono.length - offset))
      for (let i = 0; i < n; i++) buffer[2*i] = buffer[2*i+1] = mono[offset+i]
      if (n < BLOCK) buffer.fill(0, n*2)
      st.inputBuffer.putSamples(buffer)
      st.process()
      while (st.outputBuffer.frameCount > 0 && written < output.length) {
        const count = Math.min(BLOCK, output.length - written, st.outputBuffer.frameCount)
        st.outputBuffer.extract(buffer, 0, count, true)
        for (let i = 0; i < count; i++) output[written++] = buffer[2*i]
      }
    }
    return output
  }

  function wavHeader(samples) {
    const view = new DataView(new ArrayBuffer(44))
    const tag = (offset, text) => {
      for (let i = 0; i < text.length; i++) view.setUint8(offset+i, text.charCodeAt(i))
    }
    tag(0, 'RIFF')
    view.setUint32(4, 36 + samples * 2, true)
    tag(8, 'WAVEfmt ')
    view.setUint32(16, 16, true)
    view.setUint16(20, 1, true)
    view.setUint16(22, 1, true)
    view.setUint32(24, RATE, true)
    view.setUint32(28, RATE * 2, true)
    view.setUint16(32, 2, true)
    view.setUint16(34, 16, true)
    tag(36, 'data')
    view.setUint32(40, samples * 2, true)
    return view.buffer
  }

  // Move byte blocks into immutable Blobs periodically. Keeping the entire PCM
  // file in a growing JS array can exhaust mobile memory during a long export.
  function byteStream() {
    const parts = []
    let bytes = new Uint8Array(512 * 1024)
    let filled = 0
    function flush() {
      if (filled > 0) parts.push(new Blob([bytes.subarray(0, filled)]))
      filled = 0
    }
    return {
      write(chunk) {
        let offset = 0
        while (offset < chunk.length) {
          const amount = Math.min(chunk.length-offset, bytes.length-filled)
          bytes.set(chunk.subarray(offset, offset + amount), filled)
          offset += amount
          filled += amount
          if (filled === bytes.length) flush()
        }
      },
      file(type, header) {
        flush()
        if (header) parts.unshift(header)
        const result = new Blob(parts, {type})
        parts.length = 0
        bytes = null
        return result
      }
    }
  }

  async function create() {
    const module = await init()
    let lame = await VoxaDSP.createEncoder('audio/mpeg', module)
    lame.configure({channels: 1, sampleRate: RATE, outputSampleRate: RATE, bitrate: 160})
    const mp3 = byteStream()
    const wav = byteStream()
    const f32 = new Float32Array(BLOCK)
    const pcm = new DataView(new ArrayBuffer(BLOCK * 2))
    let samples = 0
    return {
      async append(mono) {
        if (!lame) throw Error('Export is already complete.')
        if ((samples + mono.length) * 2 + 36 > 0xffffffff) throw RangeError('File exceeds WAV size limit.')
        for (let offset = 0; offset < mono.length; offset += BLOCK) {
          const count = Math.min(BLOCK, mono.length - offset)
          for (let i = 0; i < count; i++) {
            const x = Math.min(1, Math.max(-1, mono[offset + i]))
            if (!Number.isFinite(x)) throw Error('The audio contained invalid samples.')
            f32[i] = x
            pcm.setInt16(2*i, Math.round(x < 0 ? x * 32768 : x * 32767), true)
          }
          wav.write(new Uint8Array(pcm.buffer, 0, count * 2))
          // LAME owns this memory up to the next call. write() copies it now.
          mp3.write(lame.encode([f32.subarray(0, count)]))
          samples += count
        }
      },
      async finish() {
        if (!lame) throw Error('Export is already complete.')
        if (!samples) throw Error('No audio to export.')
        mp3.write(lame.finalize())
        lame = null
        return {mp3: mp3.file('audio/mpeg'), wav: wav.file('audio/wav', wavHeader(samples))}
      }
    }
  }

  globalThis.AudioOut = {init, effect, create}
})()
