const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
function setup(systemAvailable=false,manualTimers=false){
 const exports={},voices=[],system=[],timers=new Map();let timerId=0;
 const text={}; vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/ai-voice-text.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:text});
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/ai-read-aloud.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports,setTimeout:manualTimers?(fn)=>{timers.set(++timerId,fn);return timerId}:setTimeout,clearTimeout:manualTimers?(id)=>timers.delete(id):clearTimeout,require:name=>name==='./system-ai-voice'?{systemAIReadAloud:(text,gender,start,end,fail)=>{system.push({text,gender,start,end,fail});if(!systemAvailable)fail('기기 음성 사용 불가');return()=>{system.at(-1).cancelled=true}}}:{NaturalAIVoice:class{},spokenAIText:text.spokenAIText},localStorage:{getItem:()=> 'male'}});
 const control=new exports.AIReadAloud(()=>{let resolve,reject;const ready=new Promise((r,j)=>{resolve=r;reject=j});const voice={disposed:false,unlocked:false,setVoice(g){this.gender=g},unlock(){this.unlocked=true},prepare(progress){this.progress=progress;return ready},speak(text,start,end,fail){this.text=text;this.start=start;this.end=end;this.fail=fail;return()=>{this.cancelled=true}},dispose(){this.disposed=true},resolve,reject};voices.push(voice);return voice;});
 return {control,voices,system,timers};
}
test('read button uses saved soft voice, reports loading and becomes stoppable during playback',async()=>{
 const {control,voices}=setup(),errors=[];const pending=control.toggle('answer1','**안녕** 반가워',e=>errors.push(e));
 assert.equal(voices[0].gender,'male');assert.equal(voices[0].unlocked,true);assert.equal(control.snapshot().phase,'loading');
 voices[0].progress('준비 중');assert.equal(control.snapshot().progress,'준비 중');voices[0].resolve();await pending;
 voices[0].start();assert.equal(control.snapshot().phase,'speaking');await control.toggle('answer1','안녕',()=>{});
 assert.equal(control.snapshot().phase,'idle');assert.equal(voices[0].cancelled,true);assert.equal(voices[0].disposed,true);assert.equal(errors.length,0);
});
test('switching answers cancels preparation and stale completion cannot start the previous answer',async()=>{
 const {control,voices}=setup();const first=control.toggle('first','첫 답변',()=>{});const second=control.toggle('second','다음 답변',()=>{});
 assert.equal(voices[0].disposed,true);voices[0].resolve();await first;assert.equal(voices[0].text,undefined);
 voices[1].resolve();await second;voices[1].start();assert.equal(control.snapshot().id,'second');
 control.stopOwner('first');assert.equal(control.snapshot().id,'second');control.stopOwner('second');assert.equal(control.snapshot().phase,'idle');
});
test('completion and failure reset buttons and resources; markup-only content never starts a model',async()=>{
 const {control,voices}=setup(),errors=[];await control.toggle('code','```js\nconst x=1\n```',e=>errors.push(e));assert.equal(voices.length,0);assert.equal(errors.length,1);
 const pending=control.toggle('answer','읽어줘',e=>errors.push(e));voices[0].resolve();await pending;voices[0].end();assert.equal(control.snapshot().phase,'idle');assert.equal(voices[0].disposed,true);
 const failed=control.toggle('other','다시 읽어줘',e=>errors.push(e));voices[1].reject(Error('failed'));await failed;assert.equal(control.snapshot().phase,'idle');assert.equal(voices[1].disposed,true);assert.equal(errors.length,2);
});
test('model failure uses device speech and next tap bypasses model loading',async()=>{
 const {control,voices,system}=setup(true),errors=[];
 const pending=control.toggle('one','안녕',e=>errors.push(e));voices[0].reject(Error('worker failed'));await pending;
 assert.equal(system.length,1);assert.equal(voices[0].disposed,true);system[0].start();assert.equal(control.snapshot().phase,'speaking');
 system[0].end();assert.equal(control.snapshot().phase,'idle');
 await control.toggle('two','다음 답변',e=>errors.push(e));assert.equal(voices.length,1);assert.equal(system.length,2);
 control.stop();assert.equal(system[1].cancelled,true);assert.equal(errors.length,0);
});
test('slow model falls back once and late model events cannot overwrite device playback',async()=>{
 const {control,voices,system,timers}=setup(true,true),errors=[];
 const pending=control.toggle('one','안녕',e=>errors.push(e));
 Array.from(timers.values())[0]();assert.equal(system.length,1);assert.equal(timers.size,0);
 system[0].start();voices[0].progress('늦은 모델 진행률');assert.equal(control.snapshot().phase,'speaking');
 voices[0].resolve();await pending;assert.equal(voices[0].text,undefined);
 control.stop();assert.equal(system[0].cancelled,true);assert.equal(errors.length,0);
});
