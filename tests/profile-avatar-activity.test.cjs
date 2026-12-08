const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),vm=require('node:vm');
function load(file){const subject={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:subject});return subject}
const activity=load('lib/profile-activity.ts');
const adminActivity = load('lib/admin-activity.ts');

test('screen activity stores the allowed screen label and bounds history to the recent window', () => {
  const now = Date.now();
  assert.equal(adminActivity.screenForPath('/groupchat/room-id'), 'groupchat');
  assert.equal(adminActivity.screenForPath('/locked'), null);
  const current = Array.from({ length: 110 }, (_, index) => ({ screen: 'robot', at: now - 110 + index }));
  const recent = adminActivity.recentScreenEvents([
    { screen: 'home', at: now - adminActivity.ACTIVITY_WINDOW_MS - 1 },
    ...current,
    { screen: 'unknown', at: now },
    { screen: 'home', at: now + 1 },
  ], now);
  assert.equal(recent.length, 100);
  assert.equal(recent[0].at, current[10].at);
  assert.ok(recent.every(event => event.screen === 'robot'));
});

test('dashboard buckets deduplicate visitors and count only events inside the chosen period', () => {
  const now = Date.UTC(2026, 11, 8, 10);
  const dashboard = adminActivity.activityDashboardScreens([
    { id: 'a', nickname: 'A', lastVisitAt: now, events: [
      { screen: 'home', at: now - 1000 },
      { screen: 'home', at: now - 2000 },
      { screen: 'events', at: now - 61 * 60_000 },
    ] },
    { id: 'b', nickname: 'B', lastVisitAt: now - 1000, events: [{ screen: 'robot', at: now - 1000 }] },
  ], now, 1);
  assert.equal(dashboard.timeline.length, 12);
  assert.equal(dashboard.timeline.at(-1).screens, 3);
  assert.equal(dashboard.timeline.at(-1).visitors, 2);
  assert.equal(dashboard.screens[0].screen, 'home');
  assert.equal(dashboard.screens[0].users, 1);
  assert.equal(dashboard.feed.length, 3);
});
test('week includes exactly seven Korean calendar dates ending today',()=>{const week=activity.profileWeek(Date.parse('2026-11-21T16:00:00Z'));assert.equal(week.length,7);assert.equal(week[0].date,'2026-11-16');assert.equal(week[6].date,'2026-11-22');assert.equal(week[6].start,Date.parse('2026-11-21T15:00:00Z'));assert.equal(week[0].end,week[1].start)});
test('Korean midnight changes buckets and handles year boundaries',()=>{assert.equal(activity.profileWeek(Date.parse('2026-12-31T14:59:59Z'))[6].date,'2026-12-31');assert.equal(activity.profileWeek(Date.parse('2026-12-31T15:00:00Z'))[6].date,'2027-01-01')});
test('activity endpoint aggregates authenticated user only and never returns message contents',async()=>{
 const subject={}, seen=[];
 class ApiError extends Error {}
 const db={collectionGroup(name){
  assert.equal(name,'messages');
  return {
   where(field,op,value){seen.push({field,op,value});return this},
   count(){return {get:async()=>({data:()=>({count:4})})}}
  };
 }};
 const code=ts.transpileModule(fs.readFileSync('app/api/profile-activity/route.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(code,{exports:subject,require(name){
  if(name==='next/server')return {NextResponse:{json:(body,options)=>({body,status:options?.status||200})}};
  if(name==='firebase-admin/firestore')return {Timestamp:{fromMillis:value=>value}};
  if(name==='@/lib/profile-activity')return activity;
  if(name==='@/lib/api-user')return {ApiError,apiUser:async()=>({uid:'me',profile:{createdAt:{toMillis:()=>1234}},db})};
  throw Error(name);
 }});
 const result=await subject.GET({url:'https://wagie.net/api/profile-activity?uid=somebody-else'});
 assert.equal(result.status,200);assert.equal(result.body.days.length,7);assert.equal(result.body.days[0].count,4);
 assert.equal(seen.filter(x=>x.field==='fromUid'&&x.value==='me').length,7);
 assert.ok(!JSON.stringify(result.body).includes('content'));assert.equal(result.body.joinedAt,1234);
});
