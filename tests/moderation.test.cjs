const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),ts=require('typescript');
function load(file,require,extra={}){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText,{exports,require,Date,Buffer,URL,Response,process:{env:{MODERATION_ENABLED:"true"}},...extra});return exports;}
const logic=load('lib/moderation.ts',require),guard=load('lib/moderation-server.ts',()=>logic);
class ApiError extends Error{constructor(status,message){super(message);this.status=status;}}
function fixture(){
 const store=new Map([['users/target',{nickname:'테스트 사용자'}]]),deleted=[];let n=0,authFailure=false;
 const snap=key=>({id:key.split('/').pop(),exists:store.has(key),data:()=>store.get(key)});
 const ref=key=>({key,id:key.split('/').pop(),get:async()=>snap(key),delete:async()=>store.delete(key),update:async data=>store.set(key,{...store.get(key),...data}),collection:name=>collection(key+'/'+name)});
 const collection=(key,filter)=>({doc:id=>ref(key+'/'+(id||'auto'+ ++n)),where:(field,op,value)=>collection(key,{field,value}),limit:()=>collection(key,filter),get:async()=>({docs:[...store.keys()].filter(k=>k.startsWith(key+'/')&&k.split('/').length===key.split('/').length+1&&(!filter||store.get(k)[filter.field]===filter.value)).map(snap)})});
 let chain=Promise.resolve();const db={doc:ref,collection,runTransaction:fn=>{const run=chain.then(async()=>{const writes=[];const out=await fn({get:r=>r.get(),set:(r,v,o)=>writes.push(()=>store.set(r.key,o?.merge?{...store.get(r.key),...v}:v)),update:(r,v)=>writes.push(()=>store.set(r.key,{...store.get(r.key),...v}))});writes.forEach(w=>w());return out;});chain=run.catch(()=>{});return run;}};
 const admin={firestore:{FieldValue:{serverTimestamp:()=>({toMillis:()=>Date.now()})},Timestamp:{fromMillis:value=>({toMillis:()=>value})}},auth:()=>({getUser:async uid=>{if(authFailure)throw Error('Auth unavailable');return{uid,customClaims:uid==='other-admin'?{admin:true}:{}};},deleteUser:async uid=>deleted.push(uid)})};
 const user=async req=>{if(!req.uid)throw new ApiError(401,'login');return{db,uid:req.uid,nickname:req.uid==='ordinary'?'Stella':'관리자',claims:req.uid==='admin'?{admin:true}:{},admin};};
 const deps=name=>name==='@/lib/account-message-cleanup'?load('lib/account-message-cleanup.ts',require):name==='next/server'?{NextResponse:Response}:name==='@/lib/api-user'?{apiUser:user,ApiError,apiRateLimit:async()=>{}}:name==='@/lib/moderation-server'?guard:name==='@/lib/moderation'?logic:require(name);
 const reports=load('app/api/reports/route.ts',deps),manage=load('app/api/admin/reports/route.ts',deps);
 const req=(uid,body={},query='')=>({uid,url:'https://www.wagie.net/api/admin/reports'+query,json:async()=>body});
 const seed=()=>store.set('moderationReports/report-1',{status:'pending',targetUid:'target',targetName:'테스트 사용자',reporterUid:'ordinary',reporterName:'신고자',reason:'욕설 및 비방'});
 return{store,deleted,reports,manage,req,seed,db,authFail:()=>{authFailure=true;}};
}
test('ordinary account named Stella cannot read or act on reports',async()=>{
 const f=fixture();f.seed();assert.equal((await f.manage.GET(f.req('ordinary'))).status,403);for(const action of Object.keys(logic.MODERATION_ACTIONS))assert.equal((await f.manage.POST(f.req('ordinary',{reportId:'report-1',action,confirm:'강제 탈퇴'}))).status,403);assert.equal(f.deleted.length,0);assert.equal(f.store.has('accountModeration/target'),false);
});
test('authenticated reporter cannot forge reporter identity or duplicate pending reports',async()=>{
 const f=fixture();const body={targetUid:'target',reason:'욕설 및 비방',reporterUid:'admin',details:'확인 요청'};
 assert.equal((await f.reports.POST(f.req(null,body))).status,401);assert.equal((await f.reports.POST(f.req('ordinary',body))).status,200);assert.equal((await f.reports.POST(f.req('ordinary',body))).status,409);
 const report=[...f.store.entries()].find(([key])=>key.startsWith('moderationReports/'))[1];assert.equal(report.reporterUid,'ordinary');assert.equal(report.status,'pending');
});
test('dismiss only resolves report; warning creates notice without suspension',async()=>{
 for(const action of ['dismiss','warn']){const f=fixture();f.seed();assert.equal((await f.manage.POST(f.req('admin',{reportId:'report-1',action}))).status,200);assert.equal(f.store.get('moderationReports/report-1').status,'resolved');if(action==='dismiss')assert.equal(f.store.has('accountModeration/target'),false);else{const state=f.store.get('accountModeration/target');assert.ok(state.warning);assert.equal(logic.accountBlocked(state),false);assert.ok([...f.store.keys()].some(k=>k.startsWith('notifications/')));}}
});
test('24h and 7d bans block until the exact deadline, then automatically expire',async()=>{
 for(const [action,days]of [['suspend24',1],['suspend7',7]]){const f=fixture();f.seed();const before=Date.now();assert.equal((await f.manage.POST(f.req('admin',{reportId:'report-1',action}))).status,200);const state=f.store.get('accountModeration/target'),until=state.suspendedUntil.toMillis();assert.ok(until>=before+days*86400000);assert.equal(logic.accountBlocked(state,until-1),true);assert.equal(logic.accountBlocked(state,until),false);await assert.rejects(guard.assertAccountActive(f.db,'target'),e=>e.status===403);}
});
test('server rejects unconfirmed termination; confirmed termination removes Auth and profile',async()=>{
 const f=fixture();f.seed();assert.equal((await f.manage.POST(f.req('admin',{reportId:'report-1',action:'terminate'}))).status,400);assert.equal(f.deleted.length,0);
 assert.equal((await f.manage.POST(f.req('admin',{reportId:'report-1',action:'terminate',confirm:'강제 탈퇴'}))).status,200);assert.deepEqual(f.deleted,['target']);assert.equal(f.store.has('users/target'),false);assert.equal(f.store.get('accountModeration/target').terminated,true);assert.equal(f.store.get('moderationReports/report-1').cleanupPending,false);
});
test('parallel resolution cannot apply two actions to the same pending report',async()=>{
 const f=fixture();f.seed();const results=await Promise.all(['warn','suspend24'].map(action=>f.manage.POST(f.req('admin',{reportId:'report-1',action}))));assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);assert.equal([...f.store.keys()].filter(k=>k.startsWith('moderationActions/')).length,1);
});
test('protected admin targets and Auth lookup errors prevent any action',async()=>{
 const f=fixture();f.seed();f.store.get('moderationReports/report-1').targetUid='other-admin';assert.equal((await f.manage.POST(f.req('admin',{reportId:'report-1',action:'warn'}))).status,403);
 f.store.get('moderationReports/report-1').targetUid='target';f.authFail();assert.equal((await f.manage.POST(f.req('admin',{reportId:'report-1',action:'terminate',confirm:'강제 탈퇴'}))).status,503);assert.equal(f.deleted.length,0);assert.equal(f.store.get('moderationReports/report-1').status,'pending');
});
