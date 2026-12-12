const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
function setup(){let sent,weatherCalls=0;const exports={};class ApiError extends Error{};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('app/api/ai/route.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports,Date,Response,process:{env:{GROQ_API_KEY:'test'}},require:name=>{
 if(name==='@/lib/ai-consent')return{hasAIConsent:()=>true};
 if(name==='next/server')return{NextResponse:{json:(b,o)=>Response.json(b,o)}};
 if(name==='@/lib/api-user')return{ApiError,apiUser:async()=>({db:{},uid:'test'}),apiRateLimit:async()=>{}};
 if(name==='@/lib/membership-server')return{requireAIMembership:async()=>{}};
 if(name==='@/lib/ai-weather-server')return{buildWeatherContext:async()=>{weatherCalls++;return 'VERIFIED_WEATHER';}};
 if(name==='@/lib/ai-retry-delay')return{aiRetrySeconds:()=>null};
 return{VOICE_RESPONSE_STYLE:'voice'};
 },fetch:async(_,options)=>{sent=JSON.parse(options.body);return new Response('data: [DONE]\n');}});
 return{run:async body=>{const res=await exports.POST({json:async()=>({messages:[{role:'user',content:'내 주변 카페 알려줘'}],...body})});assert.equal(res.status,200);return sent.messages[0].content;},weatherCalls:()=>weatherCalls};}
test('only fresh coarse coordinates enter AI context; stale or invalid locations are not treated as current',async()=>{
 const api=setup(),loc={status:'ok',latitude:37.56651,longitude:126.97831,updatedAt:Date.now()};
 const prompt=await api.run({currentLocation:loc});assert.ok(prompt.includes('37.57'));assert.ok(!prompt.includes('37.56651'));assert.ok(prompt.includes('browser_search'));
 const stale=await api.run({currentLocation:{...loc,updatedAt:Date.now()-600001}});assert.ok(!stale.includes('37.57'));assert.ok(stale.includes('현재 위치 확인 불가'));
 const invalid=await api.run({currentLocation:{...loc,latitude:999}});assert.ok(!invalid.includes('위도 999'));
});
test('explicit opt-out is acknowledged; weather lookup is conditional and profile mode excludes location',async()=>{
 const api=setup();assert.ok((await api.run({currentLocation:{status:'disabled'}})).includes('위치 사용 중지'));
 await api.run({messages:[{role:'user',content:'오늘 날씨 알려줘'}],weatherLocation:{status:'denied'}});assert.equal(api.weatherCalls(),1);
 const profile=await api.run({mode:'profile',currentLocation:{status:'ok',latitude:37,longitude:127,updatedAt:Date.now()}});assert.ok(!profile.includes('위도 37'));assert.equal(api.weatherCalls(),1);
});
