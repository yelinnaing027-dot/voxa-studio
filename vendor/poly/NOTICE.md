# Browser speech assets

[The six Piper model cards](https://huggingface.co/rhasspy/piper-voices/tree/787e2bde51f316fdd6727dbe37b765f37c766413)
list the individual training datasets. The model repository lists MIT.

## Training data credits

The following dataset terms come from the model cards. Each voice uses the
medium-quality model at 22,050 Hz. The MP3 previews in `samples` were
synthesized from short original scripts with the corresponding voices.

| Voice | Piper model | Training data | Dataset terms |
|---|---|---|---|
| US English · LJ | en_US-ljspeech-medium | Keith Ito and Linda Johnson, [The LJ Speech Dataset](https://keithito.com/LJ-Speech-Dataset/) | Public domain |
| Mandarin · Chaowen | zh_CN-chaowen-medium | [OHF Voice datasets](https://github.com/OHF-Voice/voice-datasets) | CC0 |
| Spanish · Dave | es_ES-davefx-medium | [OHF Voice datasets](https://github.com/OHF-Voice/voice-datasets) | CC0 |
| French · Siwis | fr_FR-siwis-medium | Junichi Yamagishi, Pierre-Edouard Honnet, Philip Garner and Alexandros Lazaridis, [The SIWIS French Speech Synthesis Database](https://doi.org/10.7488/ds/1705) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| German · Thorsten | de_DE-thorsten-medium | [Thorsten Voice](https://github.com/thorstenMueller/Thorsten-Voice) | CC0 |
| Vietnamese · Vais | vi_VN-vais1000-medium | Truong Do, [VAIS-1000](https://doi.org/10.21227/H2B887), IEEE DataPort, 2017 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

## Pronunciation utilities

- [pinyin-pro 3.29.5](https://www.npmjs.com/package/pinyin-pro/v/3.29.5), © zh-lx.
  [MIT license](pinyin-pro-license.txt). Used for Mandarin syllables and tones.
- [@diffusionstudio/piper-wasm 1.0.0](https://www.npmjs.com/package/@diffusionstudio/piper-wasm/v/1.0.0),
  by Konstantin Paulus. The upstream [package metadata](piper-wasm-package.json)
  lists MIT. The speech engine bundled in the compiled files contains GPL code.
- [Piper Phonemize source](https://github.com/wide-video/piper-phonemize/tree/cfff8e52ebaea37c7e953ae2d06b174acb827ac4),
  © Michael Hansen. [MIT license](piper-phonemize-license.txt).
- [eSpeak NG](https://github.com/rhasspy/espeak-ng), [GPL 3.0 or later](espeak-ng-license.txt).
  [Engine source](https://github.com/rhasspy/espeak-ng/archive/0f65aa301e0d6bae5e172cc74197d32a6182200f.zip)
  and [language data sources](https://github.com/rhasspy/espeak-ng/archive/8593723f10cfd9befd50de447f14bf0a9d2a14a4.zip).
  The NetBSD option parser has a [two-clause BSD notice](espeak-ng-bsd2.txt).
- [Upstream build instructions](piper-wasm-build.md) use Emscripten 3.1.47.

On 2026-12-14, Voxa reduced the Emscripten speech data package by omitting unused
dictionaries. The executable WebAssembly file is unchanged. To reproduce this
change, extract the upstream npm package and read the JSON object in the
generated JavaScript's `loadPackage` call. Skip entries ending in `_dict`
except `en_dict`, `es_dict`, `fr_dict`, `de_dict` and `vi_dict`. For each
remaining entry, append its original byte range from `piper_phonemize.data`
to a fresh binary file and update its `start` and `end` offsets. Replace the
manifest with these retained entries and the new `remote_package_size`.
