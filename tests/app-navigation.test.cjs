const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const subject={};vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/app-navigation.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:subject});
const match=subject.matchAppNavigation;
test('Korean page requests and compact/fullwidth aliases resolve to actual routes',()=>{
 for(const [text,href] of [['친구 목록 열어 줘','/friendmenu'],['회의방으로 이동해 줘','/meetingroom'],['１：１ 채팅 열어줘','/avatar'],['Ｐ 상점 열어 줘','/points'],['프리미엄 멤버십 보여 줘','/upgrade'],['내 방으로 가 줘','/my-room'],['Q&A방 열어줘','/tools/contact']]){const result=match(text,true);assert.equal(result.kind,'target',text);assert.equal(result.page.href,href);}
});
test('specific destinations win over contained aliases without hiding unrelated destinations',()=>{
 assert.notEqual(match('학습용 AI 열어줘',true).page?.href,'/studyai');
 assert.equal(match('커플 프로필 열어줘',true).page.href,'/points?tab=couple');
 assert.equal(match('숨긴 친구 열어줘',true).page.href,'/friends/hidden');
 assert.equal(match('설정이랑 프로필 열어줘',true).kind,'ambiguous');
});
test('ordinary AI conversation, negation and quoted commands never redirect',()=>{
 for(const text of ['프로필에 대해 설명해 줘','설정 페이지는 어떻게 열어?','친구 페이지 열지 마','친구 페이지 열어주지 마','"설정 열어줘"라고 말하면 어떻게 돼?','오늘 친구랑 놀았어','프로필 사진 예쁘게 만드는 방법 알려줘'])assert.equal(match(text,true).kind,'none',text);
});
test('external URLs, executable schemes and hidden/admin pages are not navigation targets',()=>{
 for(const text of ['https://evil.example/설정 열어줘','javascript:alert(1) 친구 열어줘','관리자 페이지 열어줘','비밀방 열어줘','자물쇠 페이지 열어줘','<script>설정 열어줘</script>'])assert.equal(match(text,true).kind,'none',text);
});
test('home guide accepts a bare destination; AI chat requires an explicit command',()=>{
 assert.equal(match('P 상점').page.href,'/points');assert.equal(match('P 상점',true).kind,'none');
 assert.equal(match('').kind,'none');assert.equal(match('설정'.repeat(100)).kind,'none');
});
test('every allowlisted route has a real page and all aliases can resolve',()=>{
 for(const page of subject.APP_DESTINATIONS){const route=page.href.split('?')[0];assert.ok(['tsx','jsx','js'].some(ext=>fs.existsSync('app'+route+'/page.'+ext)),page.href);for(const alias of page.aliases)assert.equal(match(alias).kind,'target',alias);}
});
