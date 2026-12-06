const {test}=require('node:test'),assert=require('node:assert/strict'),ts=require('typescript'),vm=require('vm'),fs=require('fs');
const voiceText={};vm.runInNewContext(ts.transpileModule(fs.readFileSync("lib/ai-voice-text.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:voiceText});
function load(){
 const workers=[],sources=[],subject={};
 class Worker{constructor(){workers.push(this);this.messages=[];}postMessage(m){this.messages.push(m)}terminate(){this.terminated=true}reply(data){this.onmessage({data:{voiceId:this.messages.find(m=>m.id===data.id)?.voiceId,...data}})}}
 class AudioContext{resume(){return Promise.resolve()}close(){return Promise.resolve()}createBuffer(_c,n){return {length:n,getChannelData(){return new Float32Array(n)}}}createBufferSource(){const s={connect(){},disconnect(){},start(){if(s.buffer?.length>1)sources.push(s);queueMicrotask(()=>s.onended?.())},stop(){s.onended?.()}};return s}}
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/natural-ai-voice.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:subject,Worker,AudioContext,Float32Array,Error,setTimeout,clearTimeout,require(name){if(name==="./ai-voice-text")return voiceText;throw Error(name)}});
 return {...subject,workers,sources};
}
test('speech text removes markdown and URLs, keeping Korean words',()=>{const h=load();assert.equal(h.spokenAIText('**안녕** [출처](https://example.com)'),'안녕 출처')});
test('model preparation is shared and reports progress',async()=>{const h=load(),voice=new h.NaturalAIVoice(),progress=[];voice.unlock();const ready=voice.prepare(m=>progress.push(m));assert.equal(voice.prepare(()=>{}),ready);const w=h.workers[0],id=w.messages[0].id;w.reply({id,type:'progress',message:'1/4'});w.reply({id,type:'ready'});await ready;assert.deepEqual(progress,['1/4']);voice.dispose()});
test('closing before generated audio arrives never plays it',async()=>{const h=load(),voice=new h.NaturalAIVoice();voice.unlock();let started=0;const cancel=voice.speak('안녕',()=>started++,()=>{},()=>{});const w=h.workers[0],id=w.messages[0].id;cancel();w.reply({id,type:'audio',samples:Float32Array.from([0.1,0.2]),sampleRate:44100});await Promise.resolve();await Promise.resolve();assert.equal(started,0);assert.equal(h.sources.length,0);voice.dispose()});
test('audio playback calls start and end and uses actual generated samples',async()=>{const h=load(),voice=new h.NaturalAIVoice();voice.unlock();let started=0,ended=0;voice.speak('안녕!',()=>started++,()=>ended++,()=>{});const w=h.workers[0];w.reply({id:w.messages[0].id,type:'audio',samples:Float32Array.from([0.1,0.2]),sampleRate:44100});await new Promise(setImmediate);assert.equal(started,1);assert.equal(ended,1);voice.dispose()});
test('sentences prefetch and complete as one spoken turn',async()=>{const h=load(),voice=new h.NaturalAIVoice();voice.unlock();let started=0,ended=0;voice.speak('안녕! 잘 지냈어?',()=>started++,()=>ended++,()=>{});const w=h.workers[0];w.reply({id:w.messages[0].id,type:'audio',samples:Float32Array.from([0.1,0.2]),sampleRate:44100});await new Promise(setImmediate);assert.equal(w.messages.length,2);w.reply({id:w.messages[1].id,type:'audio',samples:Float32Array.from([0.1,0.2]),sampleRate:44100});await new Promise(setImmediate);assert.equal(started,1);assert.equal(ended,1);voice.dispose()});
test('chosen gender selects its real voice preset and defaults to female',()=>{const h=load(),voice=new h.NaturalAIVoice();voice.unlock();const cancel=voice.speak('안녕',()=>{},()=>{},()=>{});assert.equal(h.workers[0].messages[0].voiceId,'F1');cancel();voice.setVoice('male');voice.speak('안녕',()=>{},()=>{},()=>{});assert.equal(h.workers[0].messages[1].voiceId,'M1');voice.dispose()});
test('changing selection mid-answer applies to next answer, not remaining sentences',async()=>{const h=load(),voice=new h.NaturalAIVoice();voice.unlock();voice.setVoice('male');voice.speak('안녕! 잘 지냈어?',()=>{},()=>{},()=>{});const w=h.workers[0];voice.setVoice('female');w.reply({id:w.messages[0].id,type:'audio',samples:Float32Array.from([0.1,0.2]),sampleRate:44100});await new Promise(setImmediate);assert.equal(w.messages[0].voiceId,'M1');assert.equal(w.messages[1].voiceId,'M1');w.reply({id:w.messages[1].id,type:'audio',samples:Float32Array.from([0.1,0.2]),sampleRate:44100});await new Promise(setImmediate);voice.speak('다음 답변',()=>{},()=>{},()=>{});assert.equal(w.messages[2].voiceId,'F1');voice.dispose()});

test('rejects cached workers that return the wrong gender',async()=>{const h=load(),voice=new h.NaturalAIVoice();voice.setVoice('male');const ready=voice.prepare(()=>{});const w=h.workers[0];w.reply({id:w.messages[0].id,type:'ready',voiceId:'F1'});await assert.rejects(ready);voice.dispose()});
test('worker crash reports playback failure instead of silently invalidating it',async()=>{
 const h=load(),voice=new h.NaturalAIVoice();voice.unlock();let failed=0;
 voice.speak('안녕',()=>{},()=>{},()=>failed++);h.workers[0].onerror();
 await new Promise(setImmediate);assert.equal(failed,1);assert.equal(h.workers[0].terminated,true);voice.dispose();
});
test('silent generated audio is rejected instead of showing speaking',async()=>{
 const h=load(),voice=new h.NaturalAIVoice();voice.unlock();let failed=0,started=0;
 voice.speak('안녕',()=>started++,()=>{},()=>failed++);
 const w=h.workers[0];w.reply({id:w.messages[0].id,type:'audio',samples:new Float32Array(32),sampleRate:44100});
 await new Promise(setImmediate);assert.equal(failed,1);assert.equal(started,0);voice.dispose();
});
