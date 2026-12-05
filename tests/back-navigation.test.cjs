const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const code = ts.transpileModule(fs.readFileSync('lib/back-navigation.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
test('back consumes settings/membership and profile/shop history instead of building a loop',()=>{
 for(const visits of [['/home','/tools','/upgrade'],['/home','/profile','/points'],['/home','/profile','/points','/upgrade']]){
  const entries=[...visits];let index=entries.length-1;const exports={};
  vm.runInNewContext(code,{exports,window:{history:{get length(){return entries.length;}}}});
  const router={back(){index--;},replace(){assert.fail('Existing history should be consumed');}};
  const actual=[];while(index>0){exports.navigateBack(router);actual.push(entries[index]);}
  assert.deepEqual(actual,visits.slice(0,-1).reverse()); assert.equal(entries.length,visits.length);
 }
});
test('a direct first visit falls back with replace, not push',()=>{
 const exports={},calls=[];vm.runInNewContext(code,{exports,window:{history:{length:1}}});
 exports.navigateBack({back(){assert.fail('No previous page');},replace(url){calls.push(url);}});
 assert.deepEqual(calls,['/home']);
});
