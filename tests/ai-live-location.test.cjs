const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
function setup(){const exports={},events={},cleared=[],watches=[];const document={hidden:false,addEventListener:(n,f)=>events[n]=f,removeEventListener:n=>delete events[n]};
 const navigator={permissions:{query:async()=>({state:'prompt'})},geolocation:{watchPosition(ok,fail,options){watches.push({ok,fail,options});return watches.length;},clearWatch:id=>cleared.push(id)}};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/ai-live-location.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports,navigator,document,window:{isSecureContext:true},Date,setTimeout,clearTimeout});
 return {...exports,document,events,cleared,watches};}
test('watch starts only after consent, rounds updates, pauses hidden and stops on unmount',()=>{
 const h=setup(),end=h.aiLiveLocation.mount();assert.equal(h.watches.length,0);h.aiLiveLocation.enable();assert.equal(h.watches.length,1);
 h.watches[0].ok({coords:{latitude:37.56651,longitude:126.97831}});assert.equal(h.aiLiveLocation.current().latitude,37.57);
 h.document.hidden=true;h.events.visibilitychange();assert.equal(h.cleared.length,1);assert.equal(h.aiLiveLocation.current(),undefined);
 h.document.hidden=false;h.events.visibilitychange();assert.equal(h.watches.length,2);end();assert.equal(h.cleared.length,2);assert.equal(h.aiLiveLocation.current(),undefined);
});
test('manual off clears coordinates and does not silently re-enable for later questions',async()=>{
 const h=setup(),end=h.aiLiveLocation.mount();h.aiLiveLocation.enable();h.watches[0].ok({coords:{latitude:37.5,longitude:127}});h.aiLiveLocation.disable();
 assert.equal(h.aiLiveLocation.current(),undefined);assert.equal((await h.aiLiveLocation.request()).status,'denied');assert.equal(h.watches.length,1);end();
});
test('location questions can obtain a fresh watch fix; stale watch callbacks after leaving are ignored',async()=>{
 const h=setup(),end=h.aiLiveLocation.mount();const request=h.aiLiveLocation.request();h.watches[0].ok({coords:{latitude:35.1,longitude:129.1}});assert.equal((await request).status,'ok');end();h.watches[0].ok({coords:{latitude:1,longitude:1}});assert.equal(h.aiLiveLocation.current(),undefined);
 assert.ok(h.isLocationQuestion('내 주변 카페 알려줘'));assert.ok(h.isLocationQuestion('내 위치가 어디야?'));
});
