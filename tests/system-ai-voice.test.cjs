const {test}=require('node:test'),assert=require('node:assert/strict'),ts=require('typescript'),vm=require('node:vm'),fs=require('node:fs');
function setup(supported=true){
 const text={};vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/ai-voice-text.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:text});
 const subject={},spoken=[],timers=new Map();let cancelled=0,sequence=0;
 class Utterance{constructor(text){this.text=text;}}
 const synth={speak(u){spoken.push(u)},resume(){},cancel(){cancelled++},getVoices(){return [{lang:'en-US',name:'English'},{lang:'ko-KR',name:'Microsoft SunHi'},{lang:'ko-KR',name:'Microsoft InJoon'}]}};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/system-ai-voice.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:subject,require:()=>text,window:supported?{speechSynthesis:synth}:{},SpeechSynthesisUtterance:Utterance,setTimeout(fn){timers.set(++sequence,fn);return sequence},clearTimeout(id){timers.delete(id)}});
 return {...subject,spoken,timers,cancelled:()=>cancelled};
}
test('device speech reads Korean units using a Korean voice at audible volume',()=>{
 const h=setup();let started=0,ended=0;
 h.systemAIReadAloud('현재 **9°C**야. 비 올 확률은 96%야.','male',()=>started++,()=>ended++,()=>assert.fail());
 assert.equal(h.spoken[0].text,'현재 구 도야.');assert.equal(h.spoken[0].lang,'ko-KR');assert.equal(h.spoken[0].volume,1);assert.match(h.spoken[0].voice.name,/InJoon/);
 h.spoken[0].onstart();h.spoken[0].onend();assert.equal(h.spoken[1].text,'비 올 확률은 구십육 퍼센트야.');
 h.spoken[1].onstart();h.spoken[1].onend();assert.equal(ended,1);assert.equal(started,2);assert.equal(h.timers.size,0);
});
test('stopping device speech prevents remaining chunks and stale callbacks',()=>{
 const h=setup();let ended=0;const stop=h.systemAIReadAloud('첫 문장. 다음 문장.','female',()=>{},()=>ended++,()=>assert.fail());
 stop();h.spoken[0].onend();assert.equal(h.spoken.length,1);assert.equal(ended,0);assert.equal(h.timers.size,0);
});
test('missing or blocked device speech gives an actionable error instead of infinite loading',()=>{
 const errors=[];const unsupported=setup(false);unsupported.systemAIReadAloud('안녕','female',()=>{},()=>{},e=>errors.push(e));
 assert.equal(errors.length,1);
 const h=setup();h.systemAIReadAloud('안녕','female',()=>assert.fail(),()=>{},e=>errors.push(e));
 Array.from(h.timers.values())[0]();assert.equal(errors.length,2);assert.match(errors[1],/다시 눌러/);assert.equal(h.timers.size,0);
});
