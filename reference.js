// Choose an active, unclipped section before extracting voice characteristics.
// 20 ms power measurements retain soft consonants and natural breaths.
;(() => {
  const rate=44100, frame=882
  function prepare(input) {
    const data = new Float32Array(input.length)
    const amp = input instanceof Int16Array ? 1/32768 : 1
    const power=[], clip=[]
    let last=0, prev=0
    // Remove DC, handling noise and low-frequency rumble below the voice.
    const alpha=Math.exp(-2*Math.PI*45/rate)
    for(let i=0;i<data.length;i+=frame){
      let energy=0, clipped=0
      for(let j=i;j<Math.min(i+frame,data.length);j++){
        const x=input[j]*amp
        if(Math.abs(x)>=.998)clipped++
        last=alpha*(last+x-prev)
        prev=x
        data[j]=last
        energy+=last*last
      }
      power.push(Math.sqrt(energy/frame))
      clip.push(clipped/frame)
    }
    const ranks=power.slice().sort((a,b)=>a-b)
    const level=ranks[Math.floor(.95*ranks.length)]||0
    const gate=Math.max(.001,level*.085)
    if(level<.002)throw Error('Recording too quiet. Please speak closer to the microphone.')
    const width=Math.min(750,power.length)
    let best=-Infinity, start=0, score=0
    const scores=power.map((p,i)=>Math.min(1,p/(gate*2))-Math.min(4,clip[i]*100))
    for(let i=0;i<scores.length;i++){
      score+=scores[i]
      if(i>=width)score-=scores[i-width]
      if(i>=width-1&&score>best){start=i-width+1;best=score}
    }
    let end=start+width, active=0, distorted=0
    for(let i=start;i<end;i++)if(power[i]>gate){active++;distorted+=clip[i]}
    if(active<110)throw Error('Too little speech. Read a full sentence without long pauses.')
    if(distorted/active>.025)throw Error('The recording is distorted. Move slightly away from the microphone and record again.')
    // Cut only long stretches of silence. Preserve 120ms on both sides.
    const sections=[]
    while(power[start]<gate)start++
    while(power[end-1]<gate)end--
    let from=Math.max(0,start-6),silence=0
    for(let i=start;i<end;i++){
      if(power[i]<gate){silence++;continue}
      if(silence>30){sections.push([from,i-silence+6]);from=i-6}
      silence=0
    }
    sections.push([from,Math.min(power.length,end+6)])
    const result=new Float32Array(data.length)
    let at=0,peak=0
    for(const [a,b] of sections){
      const segment=data.subarray(a*frame,b*frame)
      for(let i=0;i<segment.length;i++){
        const value=segment[i]*Math.min(1,i/300,(segment.length-i-1)/300)
        result[at++]=value
        peak=Math.max(peak,Math.abs(value))
      }
    }
    // Normalize the headroom without compressing the speaker's dynamics.
    for(let i=0;i<at;i++)result[i]*=.93/peak
    return result.slice(0,at)
  }
  globalThis.ReferenceVoice={prepare}
})()
