'use strict'
// One worker per export. Stopping the worker releases the voice and model memory.
importScripts('vendor/ort.wasm.min.js','reference.js?v=2','my.js?v=2','poly.js?v=2','tone.js','encode.js')
ort.env.wasm.numThreads=1
ort.env.wasm.wasmPaths=new URL('vendor/', self.location.href).href
const RATE=44100
function update(phase,progress,details={}) {
  postMessage({phase,progress,...details})
}
const netFetch=self.fetch.bind(self)
const cacheName='voxa-models-1'
let totalBytes=0,received=0
// Cache only the public models. Scripts, recordings and results never enter this cache.
async function modelFetch(path){
 const url=new URL(path,location.href).href
 let response,cache
 try{
   cache=await caches.open(cacheName)
   response=await cache.match(url)
 }catch{}
 const cached=!!response
 if(!response)response=await netFetch(url)
 if(!response.ok)throw Error('Voice download failed. Check your connection and try again.')
 if(!cached&&cache){
   // Save a copy as the consumer reads the network response.
   cache.put(url,response.clone()).catch(()=>{})
 }
 if(!response.body)return response
 const reader=response.body.getReader()
 let last=0
 return new Response(new ReadableStream({
   async pull(controller){
     const {value,done}=await reader.read()
     if(done){controller.close();return}
     received+=value.length
     if(performance.now()-last>180){
       last=performance.now()
       update('loading',.25*Math.min(received/totalBytes,1),{mb:Math.round(received/1e6)})
     }
     controller.enqueue(value)
   },
   cancel(){return reader.cancel()}
 }))
}
self.fetch=(url,options)=>typeof url==='string'&&url.startsWith('models/')&&url.includes('.onnx')?modelFetch(url):netFetch(url,options)
async function getSession(source){
 const data=typeof source==='string'?new Uint8Array(await (await modelFetch(source)).arrayBuffer()):source
 return ort.InferenceSession.create(data,{executionProviders:['wasm'],executionMode:'sequential',enableMemPattern:false,enableCpuMemArena:false})
}
function segments(text,lang){
 const result=[]
 for(const [index,part] of text.split(/\[pause (0\.5|1|1\.5|2|3|5)s\]/ig).entries()){
   if(index%2){result.push(Number(part));continue}
   if(!part.trim())continue
   const lines=(lang==='my'?Burmese:Poly).split(part,lang)
   for(const line of lines)result.push(line)
 }
 return result
}
function normalize(input){
 let peak=0,sum=0
 for(const value of input){peak=Math.max(peak,Math.abs(value));sum+=value*value}
 if(!Number.isFinite(peak)||peak<.0001)throw Error('No sound detected. Check the language or recording.')
 let start=0,end=input.length
 while(Math.abs(input[start])<.014*peak)start++
 while(Math.abs(input[end-1])<.014*peak)end--
 start=Math.max(0,start-2425)
 end=Math.min(input.length,end+4410)
 const gain=Math.min(.95/peak,12,.12/Math.sqrt(sum/(end-start)))
 const data=input.slice(start,end)
 for(let i=0;i<data.length;i++)data[i]*=gain*Math.min(1,i/380,(data.length-1-i)/380)
 return data
}
function upsample(x){
 const y=new Float32Array(2*x.length)
 for(let i=0;i<x.length;i++){
   const a=x[i],b=x[i+1]??a
   y[i*2]=a
   y[i*2+1]=(.5625*(a+b)-.0625*((x[i-1]??a)+(x[i+2]??b)))
 }
 return y
}
function summarize(){
 const buckets=[]
 let squares=0,n=0,stride=512
 return {
   add(audio){
     for(const value of audio){
       squares+=value*value
       if(++n===stride){
         buckets.push(Math.sqrt(squares/stride))
         n=squares=0
         if(buckets.length>=2048){
           for(let i=0;i<1024;i++)buckets[i]=Math.max(buckets[2*i],buckets[2*i+1])
           buckets.length=1024
           stride*=2
         }
       }
     }
   },
   read(){return buckets.map(v=>Math.round(v*32767))}
 }
}
async function generate({text,lang,reference,speed,pitch,style}){
 const items=segments(text,lang)
 const count=items.filter(i=>typeof i==='string').length
 if(!count)throw Error('Please enter text in the selected language.')
 const my=lang==='my'
 const ref=reference?ReferenceVoice.prepare(reference):null
 totalBytes=my?184e6:62e6+(ref?161e6:0)
 update('loading',0,{mb:0})
 const [tempo,gapScale]=({natural:[1,1],calm:[.90,1.35],lively:[1.065,.76]})[style]
 const encoder=await AudioOut.create()
 if(my)await Burmese.prepare(ref)
 else{
   await Poly.prepare(lang)
   if(ref)await Tone.prepare(ref)
 }
 const peaks=summarize()
 let samples=0,done=0,gap=0
 async function append(pcm){
   samples+=pcm.length
   if(samples>RATE*7200)throw Error('Audio exceeds two hours. Split the script into parts.')
   peaks.add(pcm)
   await encoder.append(pcm)
 }
 for(const item of items){
   if(typeof item==='number'){await append(new Float32Array(Math.round(item*RATE)));gap=0;continue}
   if(gap)await append(new Float32Array(Math.round(gap*RATE)))
   update('speaking',.25+.73*done/count,{done:done+1,count})
   let audio
   if(my)audio=await Burmese.synthesize(item,speed*tempo)
   else{
     audio=await Poly.synthesize(item,lang,speed*tempo)
     if(ref)audio=await Tone.convert(audio)
     audio=upsample(audio)
   }
   const pcm=normalize(audio)
   await append(pitch ? await AudioOut.effect(pcm,1,pitch) : pcm)
   done++
   const pause=/[?？]$|(?:လဲ|လား)။$/.test(item) ? .36 :
     /[!！]$/.test(item) ? .25 : /[.။。]$/.test(item) ? .3 :
     /[၊,;:，]$/.test(item) ? .14 : .08
   gap=pause*gapScale/speed
 }
 update('encoding',.99)
 const files=await encoder.finish()
 postMessage({phase:'done',...files,peaks:peaks.read(),duration:samples/RATE})
}
self.onmessage=e=>generate(e.data).catch(err=>postMessage({phase:'error',message:String(err.message||err)}))
