// Shared by pronunciation preview and synthesis. Never mutate the written script.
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
        words.push((p===1 && whole[i]==='1' && i===0 ? '' : digits[whole[i]]) + (p === 1 && !whole.endsWith('0') ? 'ဆယ့်' : units[p]))
      }
    }
    if (fraction) {
      words.push('ဒဿမ')
      for (const ch of fraction) words.push(digits[ch])
    }
    return ' ' + words.join(' ') + ' '
  }

  const lexicon={
    facebook:'ဖေ့စ်ဘွတ်ခ်', youtube:'ယူကျုဘ်', instagram:'အင်စတာဂရမ်',
    tiktok:'တစ်တော့ခ်', messenger:'မက်ဆင်ဂျာ', telegram:'တယ်လီဂရမ်', viber:'ဗိုက်ဘာ',
    whatsapp:'ဝေါ့စ်အက်ပ်', twitter:'တွစ်တာ', google:'ဂူဂဲလ်', gmail:'ဂျီမေးလ်',
    android:'အန်းဒရွိုက်', iphone:'အိုင်ဖုန်း', ipad:'အိုင်ပက်', apple:'အက်ပဲလ်', macbook:'မက်ဘွတ်ခ်',
    safari:'ဆာဖာရီ', chrome:'ခရုမ်း', samsung:'ဆမ်ဆောင်း', microsoft:'မိုက်ခရိုဆော့ဖ်',
    windows:'ဝင်းဒိုးစ်', chatgpt:'ချက် ဂျီပီတီ', openai:'အိုးပင်း အေ အိုင်', gemini:'ဂျဲမီနိုင်း',
    github:'ဂစ်ဟပ်', elevenlabs:'အီလဲဗင်း လက်ဘ်စ်', voxa:'ဗောက်ဆာ', netflix:'နက်ဖလစ်',
    myanmar:'မြန်မာ', yangon:'ရန်ကုန်', mandalay:'မန္တလေး', bagan:'ပုဂံ', bangkok:'ဘန်ကောက်',
    thailand:'ထိုင်းလန်း', english:'အင်္ဂလိပ်', burmese:'ဗားမီးစ်', japan:'ဂျပန်', china:'ချိုင်နာ',
    mobile:'မိုဘိုင်း', phone:'ဖုန်း', internet:'အင်တာနက်', computer:'ကွန်ပျူတာ', laptop:'လက်ပ်တော့',
    wifi:'ဝိုင်ဖိုင်', online:'အွန်လိုင်း', offline:'အော့ဖ်လိုင်း', website:'ဝက်ဘ်ဆိုက်', web:'ဝက်ဘ်',
    app:'အက်ပ်', application:'အက်ပလီကေးရှင်း', link:'လင့်ခ်', live:'လိုက်ဗ်', page:'ပေ့ချ်',
    account:'အကောင့်', email:'အီးမေးလ်', password:'ပတ်စ်ဝဒ်', login:'လော့ဂ်အင်', download:'ဒေါင်းလုဒ်',
    upload:'အပ်လုဒ်', update:'အပ်ဒိတ်', share:'ရှယ်', like:'လိုက်ခ်', follow:'ဖော်လို',
    subscribe:'ဆပ်စခရိုက်ဘ်', channel:'ချန်နယ်', comment:'ကွန်မန့်', video:'ဗီဒီယို', photo:'ဖိုတို',
    audio:'အော်ဒီယို', voice:'ဗွိုက်စ်', voiceover:'ဗွိုက်စ်အိုဗာ', sound:'ဆောင်းန်ဒ်', music:'မြူးဇစ်',
    text:'တက်စ်တ်', speech:'စပိချ်', studio:'စတူဒီယို', podcast:'ပေါ့ဒ်ကတ်စ်', story:'စတိုးရီ',
    hello:'ဟဲလို', hi:'ဟိုင်း', world:'ဝေါလ်ဒ်', welcome:'ဝဲလ်ကမ်း', good:'ဂွတ်', morning:'မောနင်း',
    thank:'သန့်ခ်', thanks:'သန့်ခ်စ်', you:'ယူ', love:'လပ်ဗ်', today:'တူဒေး', ok:'အိုကေ',
    yes:'ယက်စ်', no:'နိုး', new:'နယူး', free:'ဖရီး', pro:'ပရို', plus:'ပလပ်စ်',
    camera:'ကင်မရာ', edit:'အက်ဒစ်', editing:'အက်ဒစ်တင်', content:'ကွန်တန့်', creator:'ခရီအိတ်တာ',
    ai:'အေ အိုင်', api:'အေ ပီ အိုင်', usd:'အမေရိကန်ဒေါ်လာ', mmk:'ကျပ်', wav:'ဝေ့ဗ်',
    mp3:'အမ် ပီ သရီး', mp4:'အမ် ပီ ဖိုး', km:'ကီလိုမီတာ', kg:'ကီလိုဂရမ်', gb:'ဂစ်ဂါဘိုက်',
    mb:'မက်ဂါဘိုက်', min:'မိနစ်', mins:'မိနစ်', sec:'စက္ကန့်', hr:'နာရီ', hrs:'နာရီ'
  }
  const months='ဇန်နဝါရီ ဖေဖော်ဝါရီ မတ် ဧပြီ မေ ဇွန် ဇူလိုင် ဩဂုတ် စက်တင်ဘာ အောက်တိုဘာ နိုဝင်ဘာ ဒီဇင်ဘာ'.split(' ')
  const pause=/(\[pause (?:0\.5|1|1\.5|2|3|5)s\])/ig
  function replaceWords(input, entries){
    const rules = [...entries].filter(([k,v])=>k.trim()&&v.trim()).sort((a,b)=>b[0].length-a[0].length)
    if(!rules.length)return input
    const values=new Map(rules.map(([k,v])=>[k.normalize('NFC').toLowerCase(),v.normalize('NFC')]))
    const parts=[...values.keys()].map(key=>{
      const literal=key.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
      return (/^[A-Za-z]/.test(key)?'(?<![a-z])':'')+literal+(/[a-z]$/.test(key)?'(?![a-z])':'')
    })
    return input.replace(new RegExp(parts.join('|'),'giu'),word=>values.get(word.toLowerCase())??word)
  }
  function burmese(input,unknown){
    const date=(_,year,month,day)=>sayNumber(year)+'ခုနှစ် '+months[+month-1]+'လ '+sayNumber(String(+day))+'ရက်'
    return input
      .replace(/[၀-၉]/g,ch=>String(ch.charCodeAt(0)-0x1040))
      .replace(/မဂ်လာ/g,'မင်္ဂလာ').replace(/ယဥ်/g,'ယဉ်')
      .replace(/ဥ်/g,'ဉ်').replace(/ဥာဏ်/g,'ဉာဏ်').replace(/၎င်း/g,'လည်းကောင်း')
      .replace(/ဎ/g,'ဒ')
      .replace(/[“”‘’]/g,'').replace(/…|\.{3,}/g,'၊').replace(/[—–]/g,'၊')
      .replace(/\b(\d{4})[-/](0?[1-9]|1[0-2])[-/](0?[1-9]|[12]\d|3[01])\b/g,date)
      .replace(/\b(0?[1-9]|[12]\d|3[01])\/(0?[1-9]|1[0-2])\/(\d{4})\b/g,(m,d,mo,y)=>date(m,y,mo,d))
      .replace(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g,(_,hour,minute)=>sayNumber(String(+hour))+'နာရီ '+(+minute?sayNumber(String(+minute))+'မိနစ်':'တိတိ'))
      .replace(/\b(MMK|USD)\s*([0-9][\d,]*(?:\.\d+)?)/gi,'$2 $1')
      .replace(/\$([0-9][\d,]*(?:\.\d+)?)/g,'$1 ဒေါ်လာ')
      .replace(/wi-fi/gi,'wifi').replace(/\bMP([34])\b/gi,(_,n)=>lexicon['mp'+n])
      .replace(/(?:[0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:\.[0-9]+)?/g,sayNumber)
      .replace(/%/g,' ရာခိုင်နှုန်း ').replace(/&/g,' နှင့် ').replace(/\+/g,' အပေါင်း ')
      .replace(/[a-z]+/gi,word=>{
        const key=word.toLowerCase()
        if(Object.hasOwn(lexicon,key))return ' '+lexicon[key]+' '
        if(word.length>1&&(word!==word.toUpperCase()||word.length>5))unknown.add(word)
        return ' '+Array.from(word.toUpperCase(),ch=>letters[ch.charCodeAt(0)-65]).join(' ')+' '
      })
      .replace(/[^က-ဪါ-း္်ျ-ဿ၊-၏ၤ\n.,!?'":;()-]+/g,' ')
      .replace(/[ \t]+([၊။,.!?])/g,'$1')
  }
  function read(text,lang,rules=[]){
    const unknown=new Set()
    const parts=text.normalize('NFC').replace(/\r\n?/g,'\n').replace(/[\u200b\u00a0]/g,' ')
      .split(pause).map((part,index)=>{
        if(index%2)return part
        const replaced=replaceWords(part,rules)
        return lang==='my'?burmese(replaced,unknown):replaced
      })
    return {spoken:parts.join('').replace(/[ \t]+/g,' ').replace(/ *\n */g,'\n').trim(),unknown:[...unknown]}
  }
  globalThis.Reading={read}
})()
