const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const {generateKeyPairSync}=require('node:crypto');
const fs=require('node:fs');

const pem=type=>generateKeyPairSync(type,type==='rsa'?{modulusLength:2048}:{namedCurve:'prime256v1'}).privateKey.export({format:'pem',type:'pkcs8'});
const valid={
 APP_STORE_CONNECT_ISSUER_ID:'00000000-0000-0000-0000-000000000000',
 APP_STORE_CONNECT_KEY_IDENTIFIER:'TESTKEY123',
 APP_STORE_CONNECT_PRIVATE_KEY:pem('ec'),
 CERTIFICATE_PRIVATE_KEY:pem('rsa'),
};
function check(values){return spawnSync(process.execPath,['scripts/check-ios-signing.mjs'],{env:{...process.env,...values},encoding:'utf8'});}
test('accepts structurally valid signing secrets without printing any key',()=>{
 const result=check(valid);assert.equal(result.status,0,result.stderr);
 assert.ok(!result.stdout.includes('PRIVATE KEY'));assert.ok(!result.stderr.includes('PRIVATE KEY'));
});
test('missing and incorrect key types fail without leaking their content',()=>{
 for(const patch of [{APP_STORE_CONNECT_ISSUER_ID:''},{APP_STORE_CONNECT_PRIVATE_KEY:valid.CERTIFICATE_PRIVATE_KEY},{CERTIFICATE_PRIVATE_KEY:'secret-must-not-be-logged'}]){
  const result=check({...valid,...patch});assert.equal(result.status,1);
  assert.match(result.stderr,/Missing or invalid GitHub Actions secret/);
  assert.ok(!result.stderr.includes('secret-must-not-be-logged'));
  assert.ok(!result.stderr.includes('BEGIN PRIVATE KEY'));
 }
});
test('signed workflow is manual and keeps credentials and archives out of source artifacts',()=>{
 const workflow=fs.readFileSync('.github/workflows/ios-testflight.yml','utf8');
 assert.match(workflow,/workflow_dispatch:/);assert.doesNotMatch(workflow,/\n  (push|pull_request|pull_request_target):/);
 assert.match(workflow,/github.ref == 'refs\/heads\/main'/);
 assert.match(workflow,/persist-credentials: false/);
 assert.doesNotMatch(workflow,/--app-store|--testflight/);
 assert.match(workflow,/path: output\/ios\/testflight\/ipa\/\*\.ipa/);
 const script=fs.readFileSync('scripts/build-ios-testflight.sh','utf8');
 assert.match(script,/--strict-match-identifier/);assert.doesNotMatch(script,/--delete-stale-profiles/);
 assert.match(script,/ALLOW_CREATE_SIGNING:-false/);
});
