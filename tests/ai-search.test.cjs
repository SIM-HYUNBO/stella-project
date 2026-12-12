const assert=require('node:assert/strict');
const fs=require('node:fs');const vm=require('node:vm');const ts=require('typescript');
const retryModule={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync("lib/ai-retry-delay.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,retryModule);
const { PRACTICE_PROMPTS } = require("../lib/study-practice.ts");
const { AI_STUDY_PROMPT } = require("../lib/ai-study-prompt.ts");
let membershipCalls = 0;
let payload;
const context={exports:{},require:name=>name==='@/lib/study-practice'?{PRACTICE_PROMPTS}:name==='@/lib/ai-study-prompt'?{AI_STUDY_PROMPT}:name==='@/lib/ai-consent'?{hasAIConsent:()=>true}:name==='@/lib/membership-server'?{requireAIMembership:async()=>{membershipCalls++;}}:name==='@/lib/ai-retry-delay'?retryModule.exports:name==='@/lib/api-user'?{apiUser:async()=>({db:{},uid:'test'}),apiRateLimit:async()=>{},ApiError:class extends Error{constructor(status,message){super(message);this.status=status;}}}:({NextResponse:{json:(body,options)=>Response.json(body,options)}}),Response,Date,process:{env:{GROQ_API_KEY:'test'}},fetch:async(_,options)=>{payload=JSON.parse(options.body);return new Response('data: [DONE]\n',{status:200});}};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('app/api/ai/route.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,context);
(async()=>{
 const run=body=>context.exports.POST({json:async()=>({messages:[{role:'user',content:'hello'}],...body})});
 await run({});assert.equal(payload.model,'openai/gpt-oss-120b');assert.equal(payload.tools[0].type,'browser_search');
 let expectedMembershipCalls = membershipCalls;
 assert.equal((await run({mode:'study'})).status,200);
 assert.equal(membershipCalls,++expectedMembershipCalls);
 assert.equal(payload.tools[0].type,'browser_search');
 assert.ok(payload.messages[0].content.startsWith(AI_STUDY_PROMPT));
 for(const practice of ["generate", "grade"]){
  assert.equal((await run({mode:"study",practice})).status,200);
  assert.equal(membershipCalls,++expectedMembershipCalls);
  assert.equal(payload.tools,undefined);
  assert.ok(payload.messages[0].content.startsWith(PRACTICE_PROMPTS[practice]));
 }
 await run({webSearch:false});assert.equal(payload.tools[0].type,'browser_search');assert.equal(payload.model,'openai/gpt-oss-120b');
 await run({webSearch:'true'});assert.equal(payload.tools[0].type,'browser_search');
 await run({mode:'profile',webSearch:true});assert.equal(payload.tools,undefined);
 const calls=[];
 context.fetch=async(_,options)=>{calls.push(JSON.parse(options.body)); return calls.length===1 ? Response.json({error:{message:'rate limit'}},{status:429,headers:{'retry-after':'120'}}) : new Response('data: [DONE]\n');};
 const recovered=await run({mode:'study'});assert.equal(recovered.status,200);assert.equal(calls.length,2);assert.equal(calls[1].model,'openai/gpt-oss-20b');assert.equal(calls[1].tools[0].type,'browser_search');
 let attempts=0;
 context.fetch=async()=>{attempts++;return Response.json({error:{message:'rate limit'}},{status:429,headers:{'retry-after':attempts===1?'60':'180'}});};
 const limited=await run({});assert.equal(limited.status,429);assert.equal(attempts,2);assert.equal(limited.headers.get('retry-after'),'60');
 attempts=0;context.fetch=async()=>{attempts++;return Response.json({error:{message:'unauthorized'}},{status:401});};
 assert.equal((await run({})).status,401);assert.equal(attempts,1);
 console.log('AI search routing and study access checks passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
