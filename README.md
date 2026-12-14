# Voxa Studio

A browser-based, multilingual voiceover studio with Burmese as the primary language. Speech generation and MP3 and WAV encoding run in a local Web Worker. No API key or Python server is needed.

## အသုံးပြုနည်း

1. **Clone voice** ကိုနှိပ်ပြီး ကိုယ်ပိုင်အသံကို တိတ်ဆိတ်တဲ့နေရာမှာ ၁၀–၂၀ စက္ကန့် အသံသွင်းပါ။ ကိုယ့်အသံဖိုင်ကိုလည်း ရွေးထည့်နိုင်ပါတယ်။
2. မြန်မာစာကို ယူနီကုဒ်နဲ့ ရိုက်ထည့်ပါ။ **Pronunciation** ကိုနှိပ်ပြီး အမည်တွေကို ဘယ်လိုဖတ်ရမလဲ သတ်မှတ်ပါ။ **Test voice** နဲ့ မူရင်းအသံကို ယှဉ်နားထောင်ပါ။ ဘာသာစကား၊ ပြောဟန်၊ အမြန်နှုန်းနဲ့ အသံအနိမ့်အမြင့်ကို ရွေးပြီး **Generate speech** ကိုနှိပ်ပါ။
3. ပထမဆုံး အသံထုတ်ချိန်မှာ လိုအပ်တဲ့ မော်ဒယ်ကို ဒေါင်းလုဒ်လုပ်ပါတယ်။ မြန်မာအသံအတွက် ၂၀၀ MB ခန့်ရှိလို့ Wi-Fi သုံးပါ။ အသံထုတ်နေစဉ် စာမျက်နှာကို ဖွင့်ထားပါ။
4. အသံဖိုင်ရရင် **MP3** သို့မဟုတ် **WAV** ကိုရွေးပြီး **Download** နှိပ်ပါ။

## Usage

Choose Burmese, English, Mandarin, Spanish, French, German or Vietnamese and enter text in that language. Record your own voice or use a built-in sample. A reference influences timbre and delivery. Pronunciation and likeness vary. The MP3 output is 160 kbps mono and WAV is 44.1 kHz, 16-bit mono.

**Pronunciation** previews the reading and stores custom word or phrase substitutions by language. In Burmese, common English names and numbers have automatic readings. The badge flags words that may be spelled out. Spelling checks depend on your browser and language. **Test voice** renders a short selection or the start of the script without adding a history item. When you select your own voice you can compare the result with your original clip. Start with Natural, speed 1× and pitch 0.

Burmese generation uses 24 diffusion steps and changes the model's predicted token durations for pacing. A higher step count takes more processing time. Voice preparation reduces low frequency rumble, excludes long silences and checks for clipping. Similarity depends on the reference recording and language.

Models are fetched only for the selected language and voice. Use a recent browser with WebAssembly SIMD and enough free memory. Keep the page open while generating. Mobile browsers can suspend or kill large jobs. Preview shorter passages first and use a desktop for long recordings. Your script, personal reference and rendered files are processed locally. Browser storage is temporary. Download any audio you want to keep.

## Hosting

Serve the repository root with GitHub Pages using gh-pages and /(root), or run `python3 -m http.server 3000 --bind 127.0.0.1` from this directory and visit http://localhost:3000. A secure context or localhost is required for recording. The site uses relative paths and works under a project subdirectory.

## Credits

- [MyanmarTTS](https://huggingface.co/freococo/MyanmarTTS) by freococo, converted to generic ONNX graphs. Voice features are computed on the device at runtime. [Weights and Vocos notices](models/my/LICENSE.txt).
- [OpenVoice V2 ONNX](https://huggingface.co/Hinotsuba/OpenVoice-ONNX-v2) by MyShell.ai and contributors, exported by Hinotsuba. [MIT license](models/openvoice/LICENSE).
- [Piper voice models and pronunciation tools](vendor/poly/NOTICE.md) and [audio export libraries](vendor/encode/NOTICE.txt).
- ONNX Runtime Web 1.24.3 [MIT license](vendor/onnxruntime-LICENSE).
- Manrope and Noto Sans Myanmar under the OFL in fonts/. Lucide icons under the license in lucide-LICENSE.txt.
