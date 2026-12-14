'use strict'
const $ = s => document.querySelector(s)
const $$ = s => [...document.querySelectorAll(s)]
const el = id => document.getElementById(id)
const on = (id, event, fn) => el(id).addEventListener(event,fn)
const click = (id,fn)=>on(id,'click',fn)
const esc = s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
function icon(name) {
  return '<svg class="icon '+name+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+icons[name]+'</svg>'
}
$$('[data-icon]').forEach(e=>e.outerHTML=icon(e.dataset.icon))
function read(key,defaultValue=null) {
  try {return JSON.parse(localStorage.getItem('voxa:'+key))??defaultValue}
  catch {return defaultValue}
}
function save(key,value) {
  try{localStorage.setItem('voxa:'+key,JSON.stringify(value))}
  catch{toast(tr('Browser storage full','သိမ်းဆည်းရန် နေရာမလောက်ပါ'))}
}
let locale=read('locale',navigator.language.startsWith('my')?'my':'en')
function tr(en,my){return locale==='en'?en:my}
const script=el('script'), track=el('track'), modal=el('modal')
let config, voices=[], current, generating=null, snippet=null, toastTimer, cleanup
let format=read('format','mp3')
let options=read('draft',{lang:'my',style:'natural',speed:1,pitch:0,id:''})
let historyItems=read('history',[])
const languages={
  my:['Burmese','မြန်မာ',''],en:['English','US','🇺🇸'], zh:['Mandarin','普通话','🇨🇳'],
  es:['Spanish','Español','🇪🇸'], fr:['French','Français','🇫🇷'],de:['German','Deutsch','🇩🇪'],vi:['Vietnamese','Tiếng Việt','🇻🇳']
}
const examples={
 en:'Good morning! Today, let’s explore the ancient temples of Bagan. As the sun rises, the golden pagodas begin to glow.',
 zh:'大家好！今天，让我们一起去探索蒲甘的古老寺庙。清晨的阳光照在金色的佛塔上，真是太美了。',
 es:'¡Buenos días! Hoy vamos a explorar los antiguos templos de Bagán. Con el amanecer, las pagodas doradas empiezan a brillar.',
 fr:'Bonjour ! Aujourd’hui, nous allons explorer les anciens temples de Bagan. Au lever du soleil, les pagodes dorées se mettent à briller.',
 de:'Guten Morgen! Heute erkunden wir die alten Tempel von Bagan. Im Licht der Morgensonne beginnen die goldenen Pagoden zu glänzen.',
 vi:'Xin chào! Hôm nay chúng ta cùng khám phá những ngôi đền cổ ở Bagan. Những ngôi chùa vàng rực sáng trong nắng sớm.'
}
function time(s){
  s=Math.max(0,Math.round(s||0))
  return (s>=3600?Math.floor(s/3600)+':':'')+(s>=3600?String(Math.floor(s/60)%60).padStart(2,'0'):Math.floor(s/60))+':'+String(s%60).padStart(2,'0')
}
function toast(msg,actionText,action) {
  clearTimeout(toastTimer)
  const box=el('toast')
  box.textContent=msg
  if(actionText){
    const btn=document.createElement('button')
    btn.className='link'
    btn.textContent=actionText
    btn.onclick=()=>{box.hidden=true;action()}
    box.append(btn)
  }
  box.hidden=false
  toastTimer=setTimeout(()=>box.hidden=true,actionText?6000:4000)
}
function showModal(title,markup,onClose){
  closeMenus()
  stopSample()
  track.pause()
  el('modalTitle').textContent=title
  el('content').innerHTML=markup
  cleanup=onClose
  modal.showModal()
}
click('close',()=>modal.close())
modal.onclose=()=>{cleanup?.();cleanup=null;el('content').innerHTML=''}
modal.onclick=e=>{if(e.target===modal){
 const b=modal.getBoundingClientRect()
 if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)modal.close()
}}
function help(){
  showModal(tr('Using Voxa','Voxa အသုံးပြုနည်း'),tr(
    '<p><b>Write or import a script.</b> Choose its language. Mark sentence endings and add pauses to shape the rhythm. For Burmese, use Unicode and spell foreign words phonetically. Open Pronunciation to check the spoken text and teach Voxa names. Unknown English words are spelled out until you give them a reading.</p><p><b>Use your own voice.</b> Choose Clone voice and record or upload a clear sample. Your voice, text and output stay in this browser. Speech is generated on this device. Similarity and pronunciation can vary.</p><p><b>Listen and export.</b> Natural keeps the model’s delivery. Calm and Lively adjust tempo and pauses. Test voice compares the first line or selected text with your recording. Try a few lines first. Keep this tab open during generation. Use Wi-Fi for your first voice download (about 200 MB for Burmese). On phones, start with shorter passages. The player keeps the last completed audio until you generate a new one.</p><p><b>Save your work.</b> Download the MP3 or WAV to keep a permanent copy. Clearing browser data removes your voices and history.</p>',
    '<p><b>စာရိုက်ပါ သို့မဟုတ် စာဖိုင်ထည့်ပါ။</b> ဖတ်မယ့် ဘာသာစကားကို ရွေးပါ။ မြန်မာစာအတွက် ယူနီကုဒ်ကို သုံးပြီး ပုဒ်ဖြတ်ပုဒ်ရပ်နဲ့ ခဏနားချိန် ထည့်ပေးပါ။ အသံထွက်ကို နှိပ်ပြီး ဖတ်မယ့်စာကို စစ်ပါ။ စာလုံးပေါင်းဖတ်နေတဲ့ နာမည်တွေကို မြန်မာလို အသံထွက် သတ်မှတ်နိုင်ပါတယ်။</p><p><b>ကိုယ့်အသံထည့်ရန်</b> ကိုနှိပ်ပြီး ကြည်လင်တဲ့ အသံနမူနာကို သွင်းပါ။ အသံနမူနာနဲ့ စာသားကို ဒီဘရောက်ဇာထဲမှာပဲ သုံးပါတယ်။ ပြင်ပကို မပို့ပါဘူး။ အသံတူညီမှုနဲ့ အသံထွက်က အနည်းငယ် ကွာနိုင်ပါတယ်။</p><p><b>အရင်စမ်းနားထောင်ပါ။</b> စာတစ်ကြောင်းကို ရွေးပြီး စမ်းနားထောင်ရန် နှိပ်ပါ။ ပြောဟန်အလိုက် အမြန်နှုန်းနဲ့ နားချိန် ပြောင်းပါတယ်။ မြန်မာအသံအတွက် ပထမဆုံး ဒေါင်းလုဒ် ၂၀၀ MB ခန့်ရှိလို့ Wi-Fi သုံးပါ။ အသံထုတ်နေစဉ် ဒီစာမျက်နှာကို ဖွင့်ထားပါ။ အသံသစ်မထုတ်ရသေးခင် အရင်ဖိုင်ကိုပဲ ဖွင့်ပေးပါတယ်။</p><p><b>သိမ်းဆည်းပါ။</b> MP3 သို့မဟုတ် WAV ကို ဒေါင်းလုဒ်လုပ်ထားပါ။ ဘရောက်ဇာဒေတာ ရှင်းလိုက်ရင် အသံနမူနာနဲ့ မှတ်တမ်းတွေ ပျက်သွားပါမယ်။</p>'
  ))
}
click('help',help)
function canvas(id){
 const c=el(id),d=Math.min(devicePixelRatio||1,2),w=c.clientWidth,h=c.clientHeight
 if(!w||!h)return []
 if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}
 const ctx=c.getContext('2d')
 ctx.setTransform(d,0,0,d,0,0)
 ctx.clearRect(0,0,w,h)
 return [ctx,w,h]
}
function artwork(){
 const [ctx,w,h]=canvas('art')
 if(!ctx)return
 const light=document.documentElement.classList.contains('light')
 const g=ctx.createLinearGradient(0,0,w,0)
 for (let [t,color] of [[0,'#39e6a500'],[.18,'#27e8ab66'],[.39,'#40efbb'],[.57,'#3edfd8'],[.72,'#509aff'],[.86,'#9370ffb0'],[1,'#b574ff00']])g.addColorStop(t,color)
 ctx.strokeStyle=g
 ctx.globalCompositeOperation=light?'source-over':'lighter'
 const scale=w<300?.60:1
 for(let j=0;j<45;j++){
   const k=j/44
   ctx.beginPath()
   for(let i=0;i<=w;i+=1.8){
     const x=i/w, tau=2*Math.PI
     const envelope=Math.exp(-Math.pow((x-.56)/.32,2))
     const wave=Math.sin((x*3.54+.19*Math.sin(x*10.4)+.11*k+.1)*tau)
     const fold=Math.sin((x*2.5-.29*k+.13)*tau)
     const y=.51+scale*(.06*Math.cos(15*x)+envelope*(.22*wave*(1-1.9*k)+.155*fold+.08*(k-.5)))
     ctx.lineTo(i,h*y)
   }
   ctx.lineWidth=.88
   ctx.globalAlpha=(light?.48:.31)*(.85+.15*Math.cos(k*6.28))
   ctx.stroke()
 }
 ctx.globalAlpha=1
 ctx.globalCompositeOperation='source-over'
}
function theme(mode){
 document.documentElement.classList.toggle('light',mode==='light')
 el('theme').innerHTML=icon(mode==='dark'?'sun':'moon')
 save('theme',mode)
 artwork();drawWave()
}
click('theme',()=>theme(read('theme')==='light'?'dark':'light'))
function localize(){
 document.documentElement.lang=locale
 $$('[data-en]').forEach(x=>x.textContent=x.dataset[locale])
 el('localeLabel').textContent=tr('မြန်မာ','English')
 script.placeholder=tr('Type or paste your script here…','ဖတ်မယ့်စာကို ဒီနေရာမှာ ထည့်ပါ…')
 renderControls()
 page()
}
click('locale',()=>{locale=tr('my','en');save('locale',locale);localize()})
function page(){
 const name=['voices','history'].includes(location.hash.slice(1))?location.hash.slice(1):'studio'
 $$('main>section').forEach(x=>x.hidden=x.id!==name)
 $$('nav a').forEach(x=>x.classList.toggle('active',x.hash==='#'+name))
 el('pageTitle').textContent=({studio:tr('Text to Speech','စာမှ အသံသို့'),voices:tr('My Voices','ကိုယ်ပိုင်အသံများ'),history:tr('History','မှတ်တမ်း')})[name]
 closeMenus()
 if(name!=='studio'){track.pause();expanded(false)}
 if(name==='history')historyPage()
 if(name==='voices')voicePage()
 requestAnimationFrame(drawWave)
}
window.onhashchange=()=>{stopSample();page();window.scrollTo(0,0)}
function closeMenus(){
 $$('.menu').forEach(m=>{m.hidden=true;m.parentElement.querySelector('button').setAttribute('aria-expanded','false')})
}
function menu(trigger,id,items,selected,choose){
 const target=el(id)
 target.replaceChildren()
 for (const [key,markup] of items){
   let btn=document.createElement('button')
   btn.innerHTML=markup+(key===selected?icon('check'):'')
   btn.setAttribute('aria-current',key===selected)
   btn.onclick=e=>{e.stopPropagation();closeMenus();choose(key)}
   target.append(btn)
 }
 const opener=el(trigger)
 opener.setAttribute('aria-expanded','false')
 opener.onclick=e=>{
   e.stopPropagation()
   const show=target.hidden
   closeMenus()
   target.hidden=!show
   opener.setAttribute('aria-expanded',show)
   if(show){
     let menuPos=target.parentElement.getBoundingClientRect()
     target.classList.toggle('up',window.innerHeight-menuPos.bottom<target.offsetHeight+12 && menuPos.top>window.innerHeight-menuPos.bottom)
   }
 }
}
document.addEventListener('click',closeMenus)
document.addEventListener('keydown',e=>{
 if(modal.open)return
 if(e.key==='Escape'){
   if($('.menu:not([hidden])'))closeMenus()
   else expanded(false)
 }
 if(!modal.open&&(e.metaKey||e.ctrlKey)&&e.key==='Enter'&&!el('studio').hidden){e.preventDefault();el('generate').click()}
})
const langLabel=code=>{
 const [name,native,flag]=languages[code]
 return '<span class="flag '+code+'">'+flag+'</span>'+name+' <span class="native">('+native+')</span>'
}
function wavBlob(pcm){
 // Keep only the part used for synthesis. Avoid retaining original file metadata.
 const header=new DataView(new ArrayBuffer(44))
 const write=(at,s)=>[...s].forEach((c,i)=>header.setUint8(at+i,c.charCodeAt(0)))
 write(0,'RIFF')
 header.setUint32(4,36+pcm.byteLength,true)
 write(8,'WAVEfmt ')
 header.setUint32(16,16,true)
 header.setUint16(20,1,true)
 header.setUint16(22,1,true)
 header.setUint32(24,44100,true)
 header.setUint32(28,88200,true)
 header.setUint16(32,2,true)
 header.setUint16(34,16,true)
 write(36,'data')
 header.setUint32(40,pcm.byteLength,true)
 return new Blob([header,pcm],{type:'audio/wav'})
}
const voiceLabel=(name,mine=false)=>'<span class="orb '+(mine?'mine':'')+'"></span><span class="name">'+esc(name)+'</span>'
function selectedVoice(){return voices.find(v=>v.id===options.id)}
function renderControls(){
 const lang=options.lang
 el('lang').innerHTML=langLabel(lang)+icon('chevron-down')
 menu('lang','langMenu',Object.keys(config.voices).map(c=>[c,langLabel(c)]),lang,code=>{
   if(script.value===examples[options.lang])script.value=examples[code]
   options.lang=code
   stopSample()
   renderControls()
 })
 const mine=selectedVoice()
 el('listen').title=mine?tr('Original recording','မူရင်းအသံ'):tr('Voice sample','နမူနာအသံ')
 el('listen').setAttribute('aria-label',el('listen').title)
 if(!mine)options.id=''
 el('voice').innerHTML=voiceLabel(mine?.name||config.voices[lang],!!mine)+icon('chevron-down')
 menu('voice','voicesMenu',[['',voiceLabel(config.voices[lang])],...voices.map(v=>[v.id,voiceLabel(v.name,true)]),['add',icon('plus')+tr('Clone voice','ကိုယ့်အသံထည့်ရန်')]],options.id,id=>{
   if(id==='add')return clone()
   options.id=id;stopSample();renderControls()
 })
 $$('[data-style]').forEach(x=>{
   x.classList.toggle('selected',x.dataset.style===options.style)
   x.setAttribute('aria-pressed',x.dataset.style===options.style)
 })
 for(const k of ['speed','pitch']){
   el(k).value=options[k]
   el(k).style.setProperty('--fill',100*(options[k]-el(k).min)/(el(k).max-el(k).min)+'%')
 }
 el('speedOut').value=options.speed.toFixed(2).replace(/(\.\d)0$/,'$1')+'×'
 el('pitchOut').value=(options.pitch>0?'+':'')+options.pitch+' st'
 menu('addpause','pauses',[.5,1,1.5,2,3,5].map(n=>[n,n+tr(n===1?' second':' seconds',' စက္ကန့်')]),null,n=>{
   const token=' [pause '+n+'s] '
   script.setRangeText(token,script.selectionStart,script.selectionEnd,'end')
   script.focus();changed()
 })
 changed()
}
for(const k of ['speed','pitch']){
 on(k,'input',()=>{
   options[k]=Number(el(k).value)
   renderControls()
 })
}
$$('[data-style]').forEach(x=>x.onclick=()=>{options.style=x.dataset.style;renderControls()})
click('reset',()=>{Object.assign(options,{style:'natural',pitch:0,speed:1});renderControls();toast(tr('Voice settings reset','ပြောဟန် မူလအတိုင်း ပြန်ထားပြီးပါပြီ'))})
let reviewTimer
function changed(){
 const text=script.value
 const pauses=/\[pause (0\.5|1|1\.5|2|3|5)s\]/gi
 let extra=0
 const clean=text.replace(pauses,(_,n)=>{extra+=Number(n);return ''}).trim()
 const unit={my:13,zh:4.1}[options.lang]||15
 const estimate=length=>{el('estimate').textContent='~'+time((length/unit)/options.speed/({natural:1,calm:.9,lively:1.065}[options.style])+extra)}
 estimate(clean.length)
 clearTimeout(reviewTimer)
 reviewTimer=setTimeout(()=>{
   const {unknown,spoken}=reading(text)
   el('reviewCount').hidden=!unknown.length
   el('reviewCount').textContent=unknown.length
   el('pronounce').title=unknown.length?tr('Check words that will be spelled out','စာလုံးပေါင်းဖတ်မယ့် စကားလုံးတွေကို စစ်ရန်'):''
   estimate(spoken.replace(pauses,'').trim().length)
 },250)
 el('chars').textContent=text.length.toLocaleString('en-US')+tr(' characters',' လုံး')
 el('generate').disabled=el('testVoice').disabled=!clean||!!generating
 script.lang=options.lang==='en'?'en-US':options.lang
 save('draft',{...options,text})
 if(current){
   const stale=!current.key||(current.readingVersion??0)!==read('soundsVersion-'+options.lang,0)||['lang','id','speed','pitch','style','text'].some(k=>current[k]!== (k==='text'?text:options[k]))
   el('trackname').hidden=!stale
   el('trackname').textContent=stale?(current.key?tr('Playing the last generated version.','နောက်ဆုံးထုတ်ထားသော အသံဖိုင် ဖြစ်ပါတယ်။'):tr('Sample audio • Generate speech to hear your changes.','နမူနာအသံ ဖြစ်ပါတယ်။ ပြောင်းလဲထားတာတွေ နားထောင်ဖို့ အသံဖန်တီးပါ။')):''
 }
}
on('script','input',changed)
function replaceText(text,msg){
 const old=script.value
 script.value=text;changed();script.focus()
 if(old)toast(msg,tr('Undo','မူလအတိုင်း'),()=>{script.value=old;script.focus();changed()})
}
click('clear',()=>replaceText('',tr('Script cleared','စာသား ဖျက်လိုက်ပါပြီ')))
click('import',()=>el('txt').click())
on('txt','change',async e=>{
 const file=e.target.files[0]
 if(!file)return
 e.target.value=''
 if(!/\.(txt|md)$/i.test(file.name)||file.size>500000)return toast(tr('Choose a UTF-8 .txt or .md file.','ယူနီကုဒ် .txt သို့မဟုတ် .md ဖိုင် ရွေးပါ။'))
 const text=await file.text()
 if(text.length>120000||text.includes('�'))return toast(tr('Use UTF-8 text up to 120,000 characters.','ယူနီကုဒ် စာလုံးရေ ၁၂၀,၀၀၀ အထိ ထည့်ပါ။'))
 replaceText(text,tr('Text imported','စာဖိုင် ထည့်ပြီးပါပြီ'))
})
function expanded(yes){
 $('.script').classList.toggle('expanded',yes)
 el('expand').innerHTML=icon(yes?'minimize-2':'maximize-2')
 el('expand').title=el('expand').ariaLabel=yes?'Collapse script':'Expand script'
 if(yes)script.focus()
}
click('expand',()=>expanded(!$('.script').classList.contains('expanded')))

// The full-resolution samples stay in IndexedDB, separate from the script history.
function voiceDB(mode,operation){
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open('voxa',1)
  open.onupgradeneeded=()=>open.result.createObjectStore('voices',{keyPath:'id'})
  open.onerror=()=>reject(open.error)
  open.onsuccess=()=>{
   const db=open.result, tx=db.transaction('voices',mode)
   const request=operation(tx.objectStore('voices'))
   tx.oncomplete=()=>{db.close();resolve(request.result)}
   tx.onabort=()=>{db.close();reject(tx.error)}
  }
 })
}
async function loadVoices(){
 voices=await voiceDB('readonly',s=>s.getAll()).catch(()=>[])
 voices.sort((a,b)=>b.created-a.created)
}
function stopSample(){
 if(snippet){
  snippet.pause()
  if(snippet.src.startsWith('blob:'))URL.revokeObjectURL(snippet.src)
  snippet=null
 }
 $$('button.playing').forEach(b=>{b.innerHTML=icon('play');b.classList.remove('playing')})
}
function listen(btn,sample){
 const playing=btn.classList.contains('playing')
 stopSample()
 if(playing)return
 track.pause()
 snippet=new Audio(sample?URL.createObjectURL(sample):'./samples/'+options.lang+'.mp3')
 snippet.onended=stopSample
 btn.classList.add('playing');btn.innerHTML=icon('pause')
 snippet.play().catch(()=>{stopSample();toast(tr('Unable to play this sample.','အသံနမူနာ ဖွင့်မရပါ။'))})
}
click('listen',()=>listen(el('listen'),selectedVoice()?.sample))
async function pcmBytes(blob){
 const ctx=new AudioContext()
 let audio
 try{audio=await ctx.decodeAudioData(await blob.arrayBuffer())}
 finally{await ctx.close()}
 if(audio.duration<4.95)throw Error(tr('Use a recording at least 5 seconds long.','အသံနမူနာ အနည်းဆုံး ၅ စက္ကန့် ထည့်ပါ။'))
 const off=new OfflineAudioContext(1,Math.ceil(Math.min(20,audio.duration)*44100),44100)
 const src=off.createBufferSource()
 src.buffer=audio;src.connect(off.destination);src.start(0)
 const data=(await off.startRendering()).getChannelData(0)
 const bytes=new Int16Array(data.length)
 for(let i=0;i<data.length;i++)bytes[i]=Math.max(-1,Math.min(1,data[i]))*32767
 ReferenceVoice.prepare(bytes)
 return bytes
}
function clone(){
 let recorder,stream,timer,sample,previewURL,started,disposed=false
 const done=()=>{
   clearInterval(timer)
   if(recorder?.state==='recording')recorder.stop()
   stream?.getTracks().forEach(t=>t.stop())
 }
 showModal(tr('Clone voice','ကိုယ့်အသံထည့်ရန်'),
  '<p>'+tr('Speak naturally for 10–20 seconds in a quiet room. Vary your tone and include a question. Avoid music, filters and other voices. Only the first 20 seconds are used.','တိတ်ဆိတ်တဲ့နေရာမှာ ပုံမှန်လေသံနဲ့ မေးခွန်းတစ်ခုပါ ထည့်ပြောပြီး ၁၀ မှ ၂၀ စက္ကန့် အသံသွင်းပါ။ သီချင်းနဲ့ တခြားပြောသံတွေ မပါပါစေနဲ့။ အစ စက္ကန့် ၂၀ ကိုသာ သုံးပါမယ်။')+'</p>'+
  '<label>'+tr('Voice name','အသံအမည်')+'<input id="voicename" class="field" maxlength="36" placeholder="'+tr('My voice','ကျွန်ုပ်အသံ')+'"></label>'+
  '<details id="prompt"><summary>'+tr('Need something to read?','အသံသွင်းရန် နမူနာစာသား')+'</summary><p>'+esc(examples[options.lang])+'</p></details>'+
  '<div class="split"><button class="outline" id="record">'+icon('mic')+tr('Record','အသံသွင်းရန်')+'</button><button id="upload" class="outline">'+icon('upload')+tr('Upload audio','အသံဖိုင်တင်ရန်')+'</button></div>'+
  '<input type="file" accept="audio/*,.wav,.mp3,.m4a,.webm" id="file" hidden><audio controls id="preview" hidden></audio>'+
  '<label class="consent"><input type="checkbox" id="consent">'+tr('This is my own voice. Save my sample in this browser and use it on this device.','ဒါဟာ ကျွန်ုပ်ရဲ့ ကိုယ်ပိုင်အသံပါ။ ဒီဘရောက်ဇာထဲမှာ သိမ်းပြီး အသုံးပြုဖို့ သဘောတူပါတယ်။')+'</label>'+
  '<p id="warning" role="alert" class="danger" hidden></p><button class="primary" id="savevoice">'+tr('Save and use voice','သိမ်းပြီး အသုံးပြုရန်')+'</button>',
  ()=>{disposed=true;done();if(previewURL)URL.revokeObjectURL(previewURL)})
 const rec=el('record'),preview=el('preview'),warn=el('warning'),submit=el('savevoice')
 const warning=msg=>{warn.textContent=msg;warn.hidden=!msg}
 function use(blob){
   if(disposed)return
   warning('')
   sample=null
   preview.hidden=true
   if(blob.size>30*1024*1024)return warning(tr('Choose a file under 30 MB.','၃၀ MB ထက်ငယ်တဲ့ ဖိုင်ရွေးပါ။'))
   sample=blob
   if(previewURL)URL.revokeObjectURL(previewURL)
   previewURL=URL.createObjectURL(blob)
   preview.src=previewURL;preview.hidden=false
 }
 click('upload',()=>el('file').click())
 on('file','change',e=>{if(e.target.files[0])use(e.target.files[0])})
 rec.onclick=async()=>{
   if(recorder?.state==='recording'){done();return}
   rec.disabled=true
   warning('')
   preview.pause()
   try{
     stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,autoGainControl:false,echoCancellation:false,noiseSuppression:false}})
     if(disposed){done();return}
     const chunks=[]
     recorder=new MediaRecorder(stream)
     recorder.ondataavailable=e=>chunks.push(e.data)
     recorder.onstop=()=>{
       if(disposed)return
       done()
       use(new Blob(chunks,{type:recorder.mimeType}))
       rec.classList.remove('live')
       rec.innerHTML=icon('mic')+tr('Re-record','ပြန်သွင်းရန်')
       submit.disabled=el('upload').disabled=false
     }
     recorder.start()
     started=Date.now()
     rec.classList.add('live')
     submit.disabled=el('upload').disabled=true
     const tick=()=>{
       const secs=Math.floor((Date.now()-started)/1000)
       rec.innerHTML=icon('square')+' '+time(secs)
       if(secs>=20)done()
     }
     tick();timer=setInterval(tick,200)
   }catch{
     done()
     warning(tr('Microphone unavailable. Allow mic access or upload an audio file.','မိုက်ခရိုဖုန်းသုံးခွင့် ပေးပါ သို့မဟုတ် အသံဖိုင်တင်ပါ။'))
   }finally{rec.disabled=false}
 }
 submit.onclick=async()=>{
   const name=el('voicename').value.trim()||tr('My voice','ကျွန်ုပ်အသံ')
   if(!sample)return warning(tr('Record or upload your voice first.','အသံနမူနာ အရင်ထည့်ပေးပါ။'))
   if(!el('consent').checked)return warning(tr('Confirm this is your voice to continue.','ကိုယ့်အသံဖြစ်ကြောင်း အတည်ပြုပါ။'))
   submit.disabled=true
   try{
     const id=crypto.randomUUID()
     const pcm=await pcmBytes(sample)
     if(disposed)return
     await voiceDB('readwrite',s=>s.put({id,name,sample:wavBlob(pcm),pcm,created:Date.now()}))
     await loadVoices()
     options.id=id
     renderControls()
     modal.close()
     location.hash='studio'
     toast(tr('Voice saved and selected','အသံကို သိမ်းပြီး ရွေးထားပြီးပါပြီ'))
   }catch(e){
     warning(e.name==='Error'?e.message:tr('Choose a playable WAV or MP3 and allow browser storage.','WAV၊ MP3 ဖိုင် ရွေးပြီး ဘရောက်ဇာတွင် သိမ်းဆည်းခွင့်ပေးပါ။'))
   }finally{submit.disabled=false}
 }
}
$$('.clone').forEach(b=>b.onclick=clone)
function confirmDelete(name,action){
 showModal(tr('Delete '+name+'? ',name+' ကို ဖျက်မှာလား။'),'<p>'+tr('This cannot be undone.','ဖျက်ပြီးရင် ပြန်ယူလို့ မရပါ။')+'</p><div class="split"><button class="outline" id="back">'+tr('Cancel','မဖျက်တော့ပါ')+'</button><button class="outline danger" id="remove">'+icon('trash-2')+tr('Delete','ဖျက်ရန်')+'</button></div>')
 click('back',()=>modal.close())
 click('remove',async()=>{try{await action();modal.close()}catch{el('content').querySelector('p').textContent=tr('Could not delete. Please retry.','ဖျက်မရပါ။ ပြန်ကြိုးစားပါ။')}})
}
function voicePage(){
 const box=el('voicesList')
 box.replaceChildren()
 if(!voices.length)box.innerHTML='<div class="card empty">'+icon('mic')+'<h2>'+tr('Add your first voice','ပထမဆုံး အသံထည့်ပါ')+'</h2><p>'+tr('Record or upload a sample, then select it in the studio. Your voices are saved in this browser.','ကိုယ့်အသံကို သွင်းပါ သို့မဟုတ် အသံနမူနာတင်ပါ။ ဒီဘရောက်ဇာမှာ သိမ်းထားပြီး စတူဒီယိုမှာ ပြန်သုံးနိုင်ပါတယ်။')+'</p></div>'
 for(const v of voices){
   const row=document.createElement('div')
   row.className='row card'
   row.innerHTML='<span class="orb mine"></span><div class="details"><h3>'+esc(v.name)+'</h3><p>'+time(v.pcm.length/44100)+' · '+tr('Personal voice','ကိုယ်ပိုင်အသံ')+'</p></div><button class="round" title="Play sample">'+icon('play')+'</button><button class="outline use">'+tr('Use voice','သုံးရန်')+'</button><button class="remove" title="Delete voice">'+icon('trash-2')+'</button>'
   row.querySelector('.round').onclick=e=>listen(e.currentTarget,v.sample)
   row.querySelector('.use').onclick=()=>{options.id=v.id;renderControls();location.hash='studio'}
   row.querySelector('.remove').onclick=()=>confirmDelete(v.name,async()=>{
     await voiceDB('readwrite',s=>s.delete(v.id));await loadVoices()
     renderControls();voicePage()
   })
   box.append(row)
 }
}
function drawWave(){
 if(!current)return
 const [ctx,w,h]=canvas('wave')
 if(!ctx)return
 const played=track.currentTime/current.duration
 const levels=current.peaks, max=Math.max(...levels)||1
 const accent=getComputedStyle(document.documentElement).getPropertyValue('--accent')
 const bars=Math.floor(w/4), step=w/bars
 for(let i=0;i<bars;i++){
   const a=Math.floor(i*levels.length/bars),b=Math.ceil((i+1)*levels.length/bars)
   const peak=Math.max(...levels.slice(a,b))/max
   const size=Math.max(3,Math.min(h-2, Math.pow(peak,.84)*(h-3)))
   const x=i*step
   ctx.fillStyle=i/bars<played?'#a1afff':accent
   ctx.beginPath()
   ctx.roundRect(x,(h-size)/2,2.55,size,2)
   ctx.fill()
 }
}
function url(item,fmt){return item.key?item.urls[fmt]:'./demo/speech.'+fmt}
function withLinks(item,files){
 const urls={mp3:URL.createObjectURL(files.mp3),wav:URL.createObjectURL(files.wav)}
 return {...item,urls,peaks:files.peaks,duration:files.duration}
}
function fileName(item,fmt){return 'Voxa-'+item.lang+'-'+(item.key?item.key.slice(0,7):'sample')+'.'+fmt}
function exportSettings(){
 el('formatLabel').textContent=format.toUpperCase()
 el('download').href=url(current,format)
 el('download').download=fileName(current,format)
 menu('format','formats',[['mp3','MP3'],['wav','WAV']],format,fmt=>{format=fmt;save('format',fmt);exportSettings()})
}
function playState(){
 el('play').innerHTML=icon(track.paused?'play':'pause')
 el('play').title=el('play').ariaLabel=track.paused?'Play':'Pause'
}
function loadTrack(item){
 stopSample()
 track.pause()
 if(current?.urls)Object.values(current.urls).forEach(u=>URL.revokeObjectURL(u))
 current=item
 track.src=url(item,'mp3')
 playState()
 el('duration').textContent=time(item.duration)
 el('seek').max=item.duration
 el('seek').value=0
 el('elapsed').textContent='0:00'
 exportSettings()
 changed()
 drawWave()
}
async function play(){
 stopSample()
 if(!track.paused)return track.pause()
 if(track.ended)track.currentTime=0
 try{await track.play()}catch{toast(tr('Audio unavailable. Generate again.','ဖိုင်ဖွင့်မရပါ။ အသံပြန်ဖန်တီးပါ။'))}
}
click('play',play)
track.onplay=track.onpause=playState
track.ontimeupdate=()=>{
  el('elapsed').textContent=time(track.currentTime)
  el('seek').value=track.currentTime
  drawWave()
}
on('seek','input',e=>{track.currentTime=Number(e.target.value);drawWave()})
click('volume',()=>{
 track.muted=!track.muted
 el('volume').innerHTML=icon(track.muted?'volume-x':'volume-2')
 el('volume').title=el('volume').ariaLabel=track.muted?'Unmute':'Mute'
})
new ResizeObserver(artwork).observe(el('art'))
new ResizeObserver(drawWave).observe(el('wavearea'))

function archive(mode,run) {
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open('voxa-local-exports',1)
  open.onupgradeneeded=()=>open.result.createObjectStore('audio')
  open.onerror=()=>reject(open.error)
  open.onsuccess=()=>{
   const db=open.result
   const tx=db.transaction('audio',mode)
   const req=run(tx.objectStore('audio'))
   tx.oncomplete=()=>{db.close();resolve(req.result)}
   tx.onabort=()=>{db.close();reject(tx.error)}
  }
 })
}
async function findFiles(item){
 const files=await archive('readonly',store=>store.get(item.key))
 if(!files)throw Error(tr('Audio unavailable in this browser.','ဒီဘရောက်ဇာမှာ အသံဖိုင် မရှိတော့ပါ။'))
 return files
}
function downloadFile(files,item,fmt){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(files[fmt])
 a.download=fileName(item,fmt)
 document.body.appendChild(a)
 a.click()
 a.remove()
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
function historyPage(){
 const box=el('historyList')
 box.replaceChildren()
 if(generating){
   const row=document.createElement('div')
   row.className='row card'
   row.innerHTML=icon('audio-lines')+'<div class="details"><h3>'+esc(generating.text)+'</h3><p>'+tr('Generating speech…','အသံထုတ်နေပါသည်…')+'</p></div><a class="link" href="#studio">'+tr('View progress','ကြည့်ရန်')+'</a>'
   box.append(row)
 }
 if(!historyItems.length&&!generating)box.innerHTML='<div class="card empty">'+icon('history')+'<h2>'+tr('No recordings yet','မှတ်တမ်းမရှိသေးပါ')+'</h2><p>'+tr('Generated audio will appear here. Download important recordings to keep them.','ဖန်တီးပြီးတဲ့ အသံဖိုင်တွေကို ဒီမှာ ကြည့်နိုင်ပါတယ်။ အရေးကြီးတဲ့ ဖိုင်တွေကို ဒေါင်းလုဒ်လုပ်ထားပါ။')+'</p><a class="primary" href="#studio">'+tr('Open studio','စတူဒီယို ဖွင့်ရန်')+'</a></div>'
 for(const item of historyItems){
   const row=document.createElement('div')
   row.className='row card'
   const stamp=new Date(item.created).toLocaleString(locale,{month:'short',day:'numeric',hour:'numeric',minute:'numeric'})
   row.innerHTML='<div class="details"><h3>'+esc(item.text.slice(0,160))+'</h3><p>'+esc([item.name,languages[item.lang][0],time(item.duration),stamp].join(' · '))+'</p></div><button class="outline open">'+icon('play')+tr('Open','ဖွင့်ရန်')+'</button>'+['mp3','wav'].map(f=>'<button class="outline" data-file="'+f+'">'+icon('download')+f.toUpperCase()+'</button>').join('')+'<button class="remove" title="Delete">'+icon('trash-2')+'</button>'
   row.querySelectorAll('[data-file]').forEach(btn=>btn.onclick=async()=>{
     try{downloadFile(await findFiles(item),item,btn.dataset.file)}catch(e){toast(e.message)}
   })
   row.querySelector('.open').onclick=async()=>{
     const reopen=async()=>{
       try{
        const info=await findFiles(item)
        const {lang,id,text,style,pitch,speed}=item
        if(id&&!voices.some(v=>v.id===id))toast(tr('Original voice removed. Select a voice for edits.','အသံဟောင်းမရှိတော့ပါ။ အသံပြန်ရွေးပါ။'))
        options={lang,id,style,pitch,speed}
        script.value=text;renderControls();loadTrack(withLinks(item,info))
        location.hash='studio'
        play()
       }catch(e){toast(e.message)}
     }
     if(script.value.trim()&&script.value!==examples[options.lang]&&script.value!==item.text){
       showModal(tr('Replace current script?','လက်ရှိစာသားကို ပြောင်းမှာလား။'),'<p>'+tr('This restores the selected script and its voice settings.','ရွေးထားတဲ့ စာသားနဲ့ အသံချိန်ညှိမှုတွေကို ပြန်ဖွင့်ပါမယ်။')+'</p><button id="replace" class="primary">'+tr('Open recording','ဖိုင်ဖွင့်ရန်')+'</button>')
       click('replace',()=>{modal.close();reopen()})
     }else reopen()
   }
   row.querySelector('.remove').onclick=()=>confirmDelete(tr('recording','အသံဖိုင်'),async()=>{
     await archive('readwrite',store=>store.delete(item.key))
     if(current.key===item.key)loadTrack(config.demo)
     historyItems=historyItems.filter(h=>h.key!==item.key)
     save('history',historyItems);historyPage()
   })
   box.append(row)
 }
}
function setBusy(item){
 generating=item
 el('generate').hidden=el('testVoice').hidden=!!item
 el('progress').hidden=!item
 el('cancel').disabled=!item?.key

 changed()
 historyPage()
}
function progress(label,fraction=0){
 el('progressbar').style.width=fraction*100+'%'
 el('progressText').textContent=label
}
click('generate',()=>renderSpeech(false))
click('testVoice',()=>renderSpeech(true))
async function renderSpeech(test){
 if(generating||!script.value.trim())return
 const voice=selectedVoice()
 const selection=script.value.slice(script.selectionStart,script.selectionEnd).trim()
 const item={...options,text:test&&selection?selection:script.value,name:voice?.name||config.voices[options.lang],created:Date.now(),readingVersion:read('soundsVersion-'+options.lang,0)}
 let spoken=reading(item.text).spoken
 if(test){
   const first=spoken.replace(/\[pause .*?\]/gi,' ').trim().match(/^[^။!?。！？\n]*?(?:[။!?。！？\n]|\.(?=\s|$)|$)/u)?.[0]||''
   const limit=item.lang==='my'?90:130
   spoken=first.length<=limit?first:first.slice(0,limit).replace(/\s+\S*$/u,'')
 }
 if(item.lang==='my'&&!/[က-ဪဿ၌-၏]/.test(spoken))return toast(tr('Enter Burmese text or select another language.','မြန်မာစာထည့်ပါ သို့မဟုတ် ဘာသာစကားပြောင်းပါ။'))
 if(item.lang!=='my'&&/[က-အ]/.test(item.text)&&!/[A-Za-z\u3400-\u9fff]/.test(item.text.replace(/\[pause .*?\]/g,'')))return toast(tr('Select Burmese for this script.','မြန်မာဘာသာစကား ရွေးပါ။'))

 track.pause()
 stopSample()
 expanded(false)
 item.key=crypto.randomUUID()
 setBusy(item)
 progress(tr('Preparing…','ပြင်ဆင်နေပါသည်…'))
 try{
   const files=await synthesize({...item,text:spoken},voice)
   if(generating!==item)return
   if(test){
     setBusy(null)
     const result=URL.createObjectURL(files.wav)
     const original=voice&&URL.createObjectURL(voice.sample)
     showModal(tr('Test voice','စမ်းနားထောင်ရန်'),
       '<p class="spoken">'+esc(spoken)+'</p><b>'+tr('Generated speech','ဖန်တီးထားတဲ့အသံ')+' · '+esc(item.name)+'</b><audio controls src="'+result+'"></audio>'+
       (original?'<b>'+tr('Original recording','မူရင်းအသံ')+'</b><audio controls src="'+original+'"></audio>':''),
       ()=>{URL.revokeObjectURL(result);if(original)URL.revokeObjectURL(original)})
     const clips=$$('#content audio')
     clips.forEach(a=>a.onplay=()=>clips.forEach(b=>{if(b!==a)b.pause()}))
     return
   }
   el('cancel').disabled=true
   progress(tr('Saving…','သိမ်းနေသည်…'),1)
   let archived=false
   try{
     await archive('readwrite',store=>store.put(files,item.key))
     item.duration=files.duration
     historyItems.unshift(item)
     save('history',historyItems)
     archived=true
   }catch{}
   setBusy(null)
   loadTrack(withLinks(item,files))
   if(archived)toast(tr('Speech ready','အသံဖိုင် ရပါပြီ'),tr('Play','နားထောင်ရန်'),()=>{location.hash='studio';play()})
   else toast(tr('History storage full. Download your files now.','နေရာမလောက်တဲ့အတွက် ယခုပင် ဒေါင်းလုဒ်လုပ်ပါ။'))
   if(!el('studio').hidden&&innerWidth<750)document.querySelector('.player').scrollIntoView({behavior:'smooth',block:'nearest'})
 }catch(e){
   if(generating!==item)return
   setBusy(null)
   showModal(tr('Generation interrupted','အသံထုတ်ခြင်း မပြီးပါ'),'<p>'+esc(e.message)+'</p>')
 }finally{
   if(!generating)releaseWakeLock()
 }
}
let stopWorker,wakeLock
async function keepAwake(){
 if(generating&&!document.hidden&&!wakeLock){
   try{
     const lock=await navigator.wakeLock.request('screen')
     if(!generating){lock.release();return}
     wakeLock=lock
     lock.onrelease=()=>{if(wakeLock===lock)wakeLock=null}
   }catch{}
 }
}
function releaseWakeLock(){wakeLock?.release().catch(()=>{});wakeLock=null}
document.addEventListener('visibilitychange',keepAwake)
function synthesize(item,voice){
 keepAwake()
 return new Promise((resolve,reject)=>{
   const w=new Worker('./worker.js?v=2')
   let prev=0
   const end=()=>{w.terminate();stopWorker=null}
   stopWorker=()=>{end();reject(Error('Canceled'))}
   w.onerror=e=>{
     end()
     reject(Error(e.message||tr('Please reload in a recent browser with enough memory.','ဘရောက်ဇာအသစ်နဲ့ ပြန်စမ်းပါ။')))
   }
   w.onmessage=({data})=>{
     const {phase,mb,count,done}=data
     if(phase==='done'){end();delete data.phase;resolve(data);return}
     if(phase==='error'){end();reject(Error(data.message));return}
     const label=phase==='loading'?tr('Loading voice','အသံရယူနေသည်')+' · '+mb+' MB'
        :phase==='encoding'?tr('Exporting','သိမ်းနေသည်')
        :tr('Generating','အသံထုတ်နေသည်')+' · '+done+'/'+count
     prev=Math.max(prev,data.progress)
     progress(label,prev)
   }
   w.postMessage({...item,reference:voice?.pcm})
 })
}
click('cancel',()=>{
 if(!generating)return
 stopWorker?.()
 releaseWakeLock()
 setBusy(null)
 toast(tr('Generation canceled','အသံထုတ်ခြင်း ရပ်လိုက်ပါပြီ'))
})
async function boot(){
 theme(read('theme','dark'))
 if(/Mac|iPhone|iPad/.test(navigator.platform))el('shortcut').textContent='⌘ ↵'
 await Promise.all([loadVoices(),fetch('./demo/info.json').then(r=>r.json()).then(c=>config=c)])
 config.demo={...config.demo,lang:'my',speed:1,pitch:0,style:'natural',id:''}
 examples.my=config.demo.text
 script.value=options.text??examples[options.lang]
 delete options.text
 localize()
 loadTrack(config.demo)
 if(historyItems.length){
   const item=historyItems[0]
   try{
     const files=await findFiles(item)
     if(!generating&&current===config.demo)loadTrack(withLinks(item,files))
   }catch{}
 }
}
boot().catch(e=>{console.error(e);toast(tr('Studio unavailable. Please refresh.','စတူဒီယို ဖွင့်မရပါ။ ပြန်ဖွင့်ပေးပါ။'))})

function reading(text){
 return Reading.read(text,options.lang,read('sounds-'+options.lang,[]))
}
click('pronounce',()=>{
 const lang=options.lang
 const key='sounds-'+lang
 let rules=read(key,[])
 showModal(tr('Pronunciation','အသံထွက်'),
   '<p>'+tr('Check what Voxa will read. Save a pronunciation for this language on this device. Your script stays unchanged.','ဖတ်မယ့်စာကို စစ်ပါ။ မူရင်းစာသား မပြောင်းဘဲ ဒီဘာသာစကားအတွက် အသံထွက်ကို ဒီစက်ထဲမှာ သိမ်းပေးပါမယ်။')+'</p>'+
   '<p id="spoken" class="spoken" lang="'+esc(lang)+'"></p><div id="unknown"></div>'+
   '<form id="ruleForm"><label>'+tr('Written word or phrase','မူရင်းစာလုံး သို့မဟုတ် စကားစု')+'<input class="field" id="word" required maxlength="80" placeholder="John"></label>'+
   '<label>'+tr('Read as','ဖတ်စေချင်တဲ့ အသံထွက်')+'<input class="field" id="sound" required maxlength="150" placeholder="'+(lang==='my'?'ဂျွန်':'Jon')+'"></label>'+
   '<button class="primary">'+tr('Save pronunciation','အသံထွက် သိမ်းရန်')+'</button></form><div id="rules"></div>')
 function refresh(){
   const {spoken,unknown}=reading(script.value)
   el('spoken').textContent=spoken
   el('spoken').hidden=!spoken
   el('unknown').hidden=!unknown.length
   el('unknown').innerHTML='<p>'+tr('Spelled out · Tap a word to change it','စာလုံးပေါင်းဖတ်မည့် စကားလုံးများကို နှိပ်ပြီး ပြင်နိုင်ပါတယ်။')+'</p>'
   for(const word of unknown.slice(0,30)){
     const button=document.createElement('button')
     button.className='small outline'
     button.textContent=word
     button.onclick=()=>{el('word').value=word;el('sound').focus()}
     el('unknown').append(button)
   }
   el('rules').replaceChildren()
   rules.forEach(([word,sound],index)=>{
     const line=document.createElement('div')
     line.className='row'
     line.innerHTML='<button class="link">'+esc(word)+' → '+esc(sound)+'</button><button class="remove" aria-label="'+tr('Remove','ဖျက်ရန်')+'">'+icon('trash-2')+'</button>'
     line.firstChild.onclick=()=>{el('word').value=word;el('sound').value=sound;el('sound').focus()}
     line.lastChild.onclick=()=>{rules.splice(index,1);persist()}
     el('rules').append(line)
   })
 }
 function persist(){
   save(key,rules)
   save('soundsVersion-'+lang,Date.now())
   el('ruleForm').reset()
   refresh()
   changed()
 }
 el('ruleForm').onsubmit=e=>{
   e.preventDefault()
   const word=el('word').value.trim().normalize()
   const sound=el('sound').value.trim().normalize()
   if(!word||!sound)return
   rules=rules.filter(([key])=>key.toLowerCase()!==word.toLowerCase())
   rules.unshift([word,sound])
   persist()
 }
 refresh()
})
