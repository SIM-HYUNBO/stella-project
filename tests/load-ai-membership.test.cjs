const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('vm'),fs=require('fs'),ts=require('typescript');
const subject={};vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/load-ai-membership.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports:subject,setTimeout});
const {loadAIMembership}=subject;
const ok=()=>Response.json({plan:'premium',expiresAt:null,source:'membership'});
test('retries transient server failures and returns verified plan',async()=>{let calls=0;const r=await loadAIMembership(async()=>++calls<3?Response.json({error:'temporary'},{status:503}):ok(),async()=>{},async()=>{});assert.equal(r.plan,'premium');assert.equal(calls,3)});
test('refreshes expired auth once, without bypassing denial',async()=>{let calls=0,refreshes=0;await assert.rejects(loadAIMembership(async()=>{calls++;return Response.json({error:'login expired'},{status:401})},async()=>{refreshes++},async()=>{}),/login expired/);assert.equal(refreshes,1);assert.equal(calls,2)});
test('does not retry membership rejection or invent access',async()=>{let calls=0;await assert.rejects(loadAIMembership(async()=>{calls++;return Response.json({error:'denied'},{status:403})},async()=>{},async()=>{}),/denied/);assert.equal(calls,1)});
test('stops after bounded connectivity retries',async()=>{let calls=0;await assert.rejects(loadAIMembership(async()=>{calls++;throw Error('offline')},async()=>{},async()=>{}));assert.equal(calls,3)});
test('rejects invalid plan data',async()=>{await assert.rejects(loadAIMembership(async()=>Response.json({plan:'premium'}),async()=>{},async()=>{}))});

test('does not retry exhausted database quota',async()=>{let calls=0;await assert.rejects(loadAIMembership(async()=>{calls++;return Response.json({error:'database quota',retryable:false},{status:503})},async()=>{},async()=>{}),/database quota/);assert.equal(calls,1)});

test('preserves a bounded cooldown without accepting invalid server values',async()=>{
  for(const [value,expected] of [[300,300],[9999,300],[-1,0],['300',0]]){
    await assert.rejects(loadAIMembership(async()=>Response.json({error:'limited',retryable:false,retryAfterSeconds:value},{status:503}),async()=>{},async()=>{}),e=>e.status===503&&e.retryAfterSeconds===expected);
  }
});

test('membership route does not call a generic resource limit a daily quota',async()=>{
  const route={}, logs=[];
  class ApiError extends Error{}
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('app/api/membership/route.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{
    exports:route,console:{error:(...args)=>logs.push(args)},require:name=>{
      if(name==='next/server')return{NextResponse:Response};
      if(name==='@/lib/api-user')return{ApiError,apiUser:async()=>{throw Object.assign(Error('resource error'),{code:8,details:'Quota exceeded. Bearer secret-value'});}};
      if(name==='@/lib/membership-server')return{};
      throw Error(name);
    }
  });
  const response=await route.GET({});
  const data=await response.json();
  assert.equal(response.status,503);
  assert.equal(response.headers.get('Retry-After'),'300');
  assert.equal(data.retryable,false);
  assert.ok(!data.error.includes('일일'));
  assert.ok(!JSON.stringify(data).includes('secret-value'));
  assert.ok(!JSON.stringify(logs).includes('secret-value'));
  assert.ok(JSON.stringify(logs).includes('Quota exceeded.'));
});
