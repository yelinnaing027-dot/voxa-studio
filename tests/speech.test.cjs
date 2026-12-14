const assert = require('node:assert/strict')
const test = require('node:test')
require('../reading.js')
require('../reference.js')

test('Burmese readings preserve pauses and flag unfamiliar names',()=>{
 const input='မဂ်လာပါ။ [pause 1.5s] John နဲ့ YouTube'
 const {spoken,unknown}=Reading.read(input,'my')
 assert.deepEqual(unknown,['John'])
 assert.match(spoken,/မင်္ဂလာပါ။ \[pause 1\.5s\]/)
 assert.match(spoken,/ယူကျုဘ်/)
 const fixed=Reading.read(input,'my',[['john','ဂျွန်']])
 assert.equal(fixed.spoken,'မင်္ဂလာပါ။ [pause 1.5s] ဂျွန် နဲ့ ယူကျုဘ်')
 assert.deepEqual(fixed.unknown,[])
})
test('Read dates, times, currency, percentages and leading zeroes',()=>{
 const {spoken}=Reading.read('၂၀၂၆-၁၂-၁၄ 10:30 MMK 1,500 ၂.၅% ၀၉','my')
 for(const part of ['ဒီဇင်ဘာလ','ဆယ် နာရီ သုံးဆယ် မိနစ်','တစ်ထောင် ငါးရာ ကျပ်','နှစ် ဒဿမ ငါး ရာခိုင်နှုန်း','သုည ကိုး'])assert.ok(spoken.includes(part),spoken)
 assert.doesNotMatch(spoken,/[0-9၀-၉]/)
})
test('Pronunciation rules are literal, longest first and applied once',()=>{
 assert.equal(Reading.read('J.J. John Smith Johnny John','en',[['John','Jon'],['Jon','J'],['John Smith','Jack'],['J.J.','Jay']]).spoken,'Jay Jack Johnny Jon')
})
test('Reference validation checks silence, clipping and long gaps',()=>{
 const rate=44100
 assert.throws(()=>ReferenceVoice.prepare(new Int16Array(6*rate)),/quiet/)
 assert.throws(()=>ReferenceVoice.prepare(new Int16Array(6*rate).map((_,i)=>i%2?32767:-32768)),/distorted/)
 const signal=Int16Array.from({length:rate*9},(_,i)=>i>=rate*3&&i<rate*6?0:10000*Math.sin(i*200*2*Math.PI/rate))
 const cleaned=ReferenceVoice.prepare(signal)
 assert.ok(cleaned.length>=rate*6&&cleaned.length<rate*6.5)
 assert.ok(cleaned.every(v=>Math.abs(v)<=.931))
})
