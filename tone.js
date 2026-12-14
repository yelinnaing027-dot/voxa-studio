// OpenVoice V2 by MyShell.ai, ONNX conversion by Hinotsuba. See models/openvoice/LICENSE.
// Inference for non-Burmese voices runs locally inside the speech worker.
(() => {
  'use strict';
  const root = 'models/openvoice/';
  const rate = 22050, hop = 256, bins = 513;
  let extract, color, target;

  // Non-zero half-band taps of scipy.signal.firwin(41, .5, window=('kaiser', 5)).
  // The odd taps are symmetric. Decimate 44.1 kHz mono PCM to 22.05 kHz.
  const taps = [
    .31670034568030075, -.10093019739773386, .05528828391185702,
    -.03434017988174492, .02202312057407461, -.01398997323843515,
    .008556559002481406, -.004894834339287572, .0025089668121477146, -.0010514587726751215
  ];
  function decimate(x) {
    const y = new Float32Array(Math.ceil(x.length / 2));
    for (let i = 0; i < x.length; i += 2) {
      let sample = .5002587352980301 * x[i];
      for (let j = 0; j < taps.length; j++) {
        const d = 2 * j + 1;
        sample += taps[j] * ((x[i - d] || 0) + (x[i + d] || 0));
      }
      y[i / 2] = sample;
    }
    return y;
  }

  // GitHub Pages serves the two files separately. Stream directly into the final
  // buffer so Safari doesn't need two copies of the whole model in JavaScript.
  async function loadColor() {
    const weights = new Uint8Array(157196170);
    let offset = 0;
    for (const suffix of ['00', '01']) {
      const response = await fetch(root + 'tone_color.onnx.' + suffix);
      if (!response.ok) throw Error('Could not load the personal voice model. Check the connection and retry.');
      const reader = response.body.getReader();
      for (;;) {
        const {done, value} = await reader.read();
        if (done) break;
        weights.set(value, offset);
        offset += value.length;
      }
    }
    if (offset !== weights.length) throw Error('Incomplete personal voice model download. Retry generation.');
    return getSession(weights);
  }

  function floats(data, shape) {
    return new ort.Tensor('float32', data, shape);
  }
  async function embedding(spec) {
    const results = await extract.run({input: floats(spec, [1, spec.length / bins, bins])});
    return results.tone_embedding.data;
  }
  async function prepare(reference) {
    target = null;
    if (!reference) return;
    const audio = decimate(reference);
    const count = Math.max(1, Math.floor(audio.length / (5 * rate)));
    const size = Math.floor(audio.length / count), extra = audio.length % count;
    const pooled = new Float32Array(256);
    let valid = 0, start = 0;
    for (let i = 0; i < count; i++) {
      const end = start + size + (i < extra ? 1 : 0);
      const part = audio.subarray(start, end);
      start = end;
      if (part.length < 1024 || !part.some(s => Math.abs(s) > .015)) continue;
      extract ??= await getSession(root + 'tone_extract.onnx');
      const features = await embedding(voxaSpectrum(part, 1024));
      for (let j = 0; j < pooled.length; j++) pooled[j] += features[j];
      valid++;
    }
    if (!valid) throw Error('Voice sample is too quiet or short. Record a clear sample and retry.');
    for (let i = 0; i < pooled.length; i++) pooled[i] /= valid;
    color ??= await loadColor();
    target = floats(pooled, [1, 256, 1]);
  }

  async function convert(phrase) {
    if (!target) throw Error('Select a personal voice before converting.');
    if (phrase.length < 1024) throw Error('Please use a longer phrase.');
    const spec = voxaSpectrum(phrase, 1024);
    const frames = spec.length / bins;
    const source = floats(await embedding(spec), [1, 256, 1]);
    const tau = floats(Float32Array.of(.21), [1]);
    // Limit peak vocoder memory on phones. Use the same source embedding for
    // each block and crossfade inside overlapping context at internal edges.
    const block = 384, overlap = 32;
    const output = new Float32Array(frames * hop);
    for (let start = 0; start < frames; start += block - overlap) {
      const length = Math.min(block, frames - start);
      const freq = new Float32Array(length * bins);
      for (let t = 0; t < length; t++) {
        for (let f = 0; f < bins; f++) freq[f * length + t] = spec[(start + t) * bins + f];
      }
      const result = await color.run({
        audio: floats(freq, [1, bins, length]),
        audio_length: new ort.Tensor('int64', BigInt64Array.of(BigInt(length)), [1]),
        src_tone: source, dest_tone: target, tau
      });
      const chunk = result.converted_audio.data;
      const offset = start * hop;
      const shared = start ? overlap * hop : 0;
      for (let i = 0; i < shared; i++) {
        const mix = Math.min(1, Math.max(0, 2 * i / shared - .5));
        output[offset + i] += mix * (chunk[i] - output[offset + i]);
      }
      output.set(chunk.subarray(shared), offset + shared);
      if (start + length === frames) break;
    }
    return output;
  }
  globalThis.Tone = {prepare, convert};
})();
