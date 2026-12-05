const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const source = fs.readFileSync(path.join(__dirname,'../public/audio/call-pitch-worklet.js'),'utf8');
const modulePromise = import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
function power(data, frequency, rate) {
  const coefficient = 2*Math.cos(2*Math.PI*frequency/rate); let a=0,b=0;
  for(const sample of data) { const next=sample+coefficient*a-b; b=a; a=next; }
  return a*a+b*b-coefficient*a*b;
}
function render(Shifter, rate, semitones, frequency=220) {
  const dsp = new Shifter(rate), result = new Float32Array(rate);
  for(let pos=0;pos<rate;pos+=128) { const count=Math.min(128,rate-pos), input=new Float32Array(count),output=new Float32Array(count);
    for(let i=0;i<count;i++)input[i]=0.3*Math.sin(2*Math.PI*frequency*(pos+i)/rate);
    dsp.process(input,output,semitones); result.set(output,pos);
  }
  return {dsp,result};
}
test('pitch presets actually raise/lower fundamental at 44.1/48kHz without changing duration or clipping',async()=>{
  const {VoicePitchShifter}=await modulePromise;
  for(const rate of [44100,48000])for(const semitones of [-7,-4,4,7]) {
    const {result}=render(VoicePitchShifter,rate,semitones), tail=result.subarray(result.length-16384);
    const expected=220*2**(semitones/12);let peak=0,best=0;
    for(let hz=Math.floor(expected-18);hz<=Math.ceil(expected+18);hz++){const energy=power(tail,hz,rate);if(energy>best){best=energy;peak=hz;}}
    assert.ok(Math.abs(peak-expected)<12,`${semitones} semitones at ${rate}: ${peak} vs ${expected}`);
    assert.ok(best>power(tail,220,rate)*8,'shifted voice must dominate original pitch');
    assert.equal(result.length,rate); assert.ok(result.every(v=>Number.isFinite(v)&&Math.abs(v)<=0.301));
  }
});
test('changing presets stays finite and silence flushes the audio history',async()=>{
 const {VoicePitchShifter}=await modulePromise; const {dsp}=render(VoicePitchShifter,48000,7);
 for(const semitones of [-7,4,-4,7]){const output=new Float32Array(128);dsp.process(new Float32Array(128).fill(.2),output,semitones);assert.ok(output.every(Number.isFinite));}
 let output;for(let i=0;i<100;i++){output=new Float32Array(128);dsp.process(null,output,-7);} assert.ok(output.every(v=>v===0));
});
