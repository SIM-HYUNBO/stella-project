const {test}=require('node:test'),assert=require('node:assert/strict'),ts=require('typescript'),vm=require('vm'),fs=require('fs');
const subject={};vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/ai-voice-text.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:subject});
test('weather units and decimals become pronounceable Korean',()=>{
 assert.equal(subject.spokenAIText('현재 -3.5°C, 바람 2.4m/s, 강수확률 96%.'),'현재 영하 삼 점 오 도, 바람 초속 이 점 사 미터, 강수확률 구십육 퍼센트.');
 assert.equal(subject.spokenAIText('미세먼지 15μg/m³, 기압 1,013hPa, 거리 3km.'),'미세먼지 세제곱미터당 십오 마이크로그램, 기압 천십삼 헥토파스칼, 거리 삼 킬로미터.');
});
test('dates, clock times and counters use Korean readings',()=>{
 assert.equal(subject.spokenAIText('2026-12-06 15:30, 2명, 20개, 2,000원'),'이천이십육년 십이월 육일 오후 세 시 삼십 분, 두 명, 스무 개, 이천 원');
});
test('sentence chunks preserve decimal points and all words',()=>{
 assert.deepEqual(Array.from(subject.speechChunks('기온 3.5도야. 바람은 약해!')),['기온 3.5도야.','바람은 약해!']);
 const text=Array.from({length:120},(_,i)=>`단어${i}`).join(' ');
 const chunks=Array.from(subject.speechChunks(text));
 assert.equal(chunks.join(' '),text);assert.ok(chunks.every(v=>v.length<=220));
});
test('does not read headings, table markup, code, images or citation tokens',()=>{const result=subject.spokenAIText('## 요약\n**안녕!** 😊\n- 반가워.\n1. 잘 지냈어?\n| 항목 | 내용 |\n|---|---|\n```js\nconst x = 1;\n```\n![그림](https://example.com/a.png)\nciteturn1');assert.equal(result,'안녕! 반가워. 잘 지냈어?')});
test('keeps actual words while removing URL and highlight wrappers',()=>{assert.equal(subject.spokenAIText('[[중요한 말]]과 [기상청](https://weather.go.kr) 기준이야. [1]'),'중요한 말과 기상청 기준이야.')});
test('voice request opts into speaking instructions; text chat remains unchanged',()=>{const page=fs.readFileSync('app/robot/page.tsx','utf8');assert.ok(page.includes('...(voice ? { mode: "voice" } : {})'));assert.ok(page.includes('setStreamingText(t), !!voiceText'));const route=fs.readFileSync('app/api/ai/route.ts','utf8');assert.ok(route.includes('mode === "voice" ? VOICE_RESPONSE_STYLE'));assert.ok(subject.VOICE_RESPONSE_STYLE.includes('음성 대화'))});
