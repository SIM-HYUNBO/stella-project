const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const identityModule = { exports: {} };
vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/login-id.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, identityModule);
function pageHarness(kind, options = {}) {
 const hooks = []; let cursor = 0, tree;
 const calls = { signup: 0, login: 0, profile: [], routes: [], persistence: [], deleted: 0, resets: [] };
 const jsx = (type, props) => ({ type, ...props });
 const user = { uid: 'test-user', getIdToken: async () => 'test-only-token', delete: async () => { calls.deleted++; } };
 const react = {
  useEffect() {},
  useState(initial) { const key = cursor++; if (!(key in hooks)) hooks[key] = initial; return [hooks[key], value => { hooks[key] = typeof value === 'function' ? value(hooks[key]) : value; }]; },
  useRef(initial) { const key = cursor++; if (!(key in hooks)) hooks[key] = { current: initial }; return hooks[key]; },
 };
 const subject = {};
 const code = ts.transpileModule(fs.readFileSync(`app/${kind}/page.tsx`, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText;
 vm.runInNewContext(code, { exports: subject, navigator: {}, window: {}, alert() {}, fetch: async (url, requestOptions) => { calls.profile.push({ url, options: requestOptions }); if(url==='/api/auth/id-login') return {ok:true,json:async()=>options.totp&&JSON.parse(requestOptions.body).step!=='totp'?{challenge:'challenge',enrollmentId:'factor'}:{customToken:'token'}}; return options.conflictOnce && calls.profile.length === 1 ? { ok: false, status: 409, json: async () => ({error:'nickname taken'}) } : { ok: true }; }, require(name) {
  if (name === 'react') return react;
  if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx, Fragment: 'Fragment' };
  if (name === 'next/link') return { __esModule: true, default: 'Link' };
  if (name === 'next/navigation') return { useRouter: () => ({ replace: path => calls.routes.push(path), push: path => calls.routes.push(path) }) };
  if (name === 'firebase/auth') return { sendPasswordResetEmail: async (_auth, address) => { calls.resets.push(address); if (options.resetError) throw { code: options.resetError }; }, onAuthStateChanged: () => () => {}, browserLocalPersistence: 'local', browserSessionPersistence: 'session', setPersistence: async (_auth, value) => calls.persistence.push(value), signInWithCustomToken: async () => { calls.login++; return { user }; }, signInWithEmailAndPassword: async () => { calls.login++; return { user }; }, createUserWithEmailAndPassword: async () => { calls.signup++; return { user }; } };
  if (name === 'firebase/firestore') return { collection() {}, query() {}, where() {}, doc() {}, getDoc: async () => ({ exists: () => kind === 'login', data: () => ({nickname:'테스트'}) }), getDocs: async () => { await new Promise(setImmediate); return { empty: true }; } };
  if (name.includes('firebase')) return { auth: {}, db: {} };
  if (name.includes('usePushSubscription')) return { saveFCMToken: async () => {} };
  if (name.includes('AuthShell')) return { __esModule: true, default: 'AuthShell' };
  if (name.includes('SocialAuthButtons')) return { __esModule: true, default: 'SocialAuthButtons' };
  if (name.includes('AuthInput')) return { AuthInput: 'AuthInput', AuthPasswordInput: 'AuthPasswordInput' };
  if (name.endsWith('.css')) return { __esModule: true, default: {} };
  if (name === '@/lib/login-id') return identityModule.exports;
  if (name === '@/lib/firebase-totp') return { firebaseTotpChallenge: () => null };
  if (name === 'lucide-react') return {};
  throw Error(name);
 } });
 const render = () => { cursor = 0; tree = subject.default(); return tree; };
 function find(predicate, node = tree) { if (!node || typeof node !== 'object') return; if (predicate(node)) return node; for (const child of [node.children].flat(Infinity).filter(value => value != null)) { const found = find(predicate, child); if (found) return found; } }
 const change = (id, value) => { find(node => node.id === id).onChange({ target: { value } }); render(); };
 const submit = () => find(node => node.type === 'form').onSubmit({ preventDefault() {} });
 const settle = async () => { await new Promise(setImmediate); await new Promise(setImmediate); render(); };
 render(); if(kind==='signup') change('signup-login-id','Test_user'); return { render, find, change, submit, settle, calls, user };
}
test('signup goes basic → contact → agreement → signup with no empty fourth step or duplicate account', async () => {
 const h = pageHarness('signup');
 for (const [id,value] of [['signup-nickname','테스트'],['signup-email','sample@example.com'],['signup-password','sample123'],['signup-confirm-password','sample123']]) h.change(id,value);
 h.submit(); h.submit(); await h.settle();
 assert.ok(h.find(node => node.id === 'signup-birthdate')); assert.equal(h.calls.signup,0);
 h.change('signup-birthdate','2000-01-01'); h.change('signup-phone','010-1234-5678'); h.change('signup-address','테스트로 1'); h.submit(); await h.settle();
 const checkbox=h.find(node=>node.type==='checkbox');
 // The JSX input type is the HTML tag; its type prop is checkbox.
 checkbox.onChange({target:{checked:true}}); h.render(); h.submit(); h.submit(); await h.settle();
 assert.equal(h.calls.signup,1); assert.equal(h.calls.profile.length,1); assert.equal(h.calls.profile[0].url,'/api/signup-profile'); assert.equal(JSON.parse(h.calls.profile[0].options.body).phone,'01012345678'); assert.equal(JSON.parse(h.calls.profile[0].options.body).loginId,'test_user'); assert.equal(JSON.parse(h.calls.profile[0].options.body).address,'테스트로 1'); assert.deepEqual(h.calls.routes,['/home']);
});
test('signup rejects mismatched passwords before advancing', async()=>{
 const h=pageHarness('signup');for(const [id,value]of [['signup-nickname','테스트'],['signup-email','sample@example.com'],['signup-password','sample123'],['signup-confirm-password','different']])h.change(id,value);h.submit();await h.settle();assert.ok(h.find(node=>node.role==='alert'));assert.ok(h.find(node=>node.id==='signup-email'));assert.equal(h.calls.signup,0);
});
test('login keeps the selected persistence and only submits once',async()=>{
 const h=pageHarness('login');h.change('login-id','test_user');h.change('login-password','sample123');h.find(node=>node.role==='switch').onClick();h.render();h.submit();h.submit();await h.settle();assert.equal(h.calls.login,1);assert.deepEqual(h.calls.persistence,['session']);assert.deepEqual(h.calls.routes,['/home']);
});

test('password recovery validates email, sends only after user click, and does not sign in',async()=>{
 const h=pageHarness('login');
 const reset=()=>h.find(node=>node.type==='button'&&typeof node.children==='string'&&node.children==='비밀번호 재설정').onClick();
 assert.equal(h.calls.resets.length,0);
 reset();await h.settle();assert.equal(h.calls.resets.length,0);assert.ok(h.find(node=>node.role==='alert'));
 h.change('login-email',' sample@example.com ');reset();await h.settle();
 assert.deepEqual(h.calls.resets,['sample@example.com']);assert.ok(h.find(node=>node.role==='status'));assert.equal(h.calls.login,0);
});

test('password recovery does not disclose whether an email is registered',async()=>{
 const h=pageHarness('login',{resetError:'auth/user-not-found'});
 h.find(node=>node.type==='button'&&node.children==='기존 이메일로 로그인').onClick();h.render();
 h.change('login-email','unknown@example.com');h.find(node=>node.type==='button'&&typeof node.children==='string'&&node.children==='비밀번호 재설정').onClick();await h.settle();
 assert.ok(h.find(node=>node.role==='status'));assert.equal(h.find(node=>node.role==='alert'),undefined);
});

test('social signup completes a profile without creating a password account',async()=>{
 const h=pageHarness('signup');
 await h.find(node=>node.type==='SocialAuthButtons').onSuccess(h.user);h.render();
 assert.equal(h.find(node=>node.id==='signup-password'),undefined);
 h.change('signup-nickname','새친구');h.submit();await h.settle();
 h.change('signup-birthdate','2000-01-01');h.change('signup-phone','01012345678');h.submit();await h.settle();
 h.find(node=>node.type==='checkbox').onChange({target:{checked:true}});h.render();h.submit();await h.settle();
 assert.equal(h.calls.signup,0);assert.equal(h.calls.profile.length,1);assert.deepEqual(h.calls.routes,['/home']);
});

test('nickname conflict preserves authenticated social account and allows retry',async()=>{
 const h=pageHarness('signup',{conflictOnce:true});
 await h.find(node=>node.type==='SocialAuthButtons').onSuccess(h.user);h.render();
 h.change('signup-nickname','닉네임');h.submit();await h.settle();
 h.change('signup-birthdate','2000-01-01');h.change('signup-phone','01012345678');h.submit();await h.settle();
 h.find(node=>node.type==='checkbox').onChange({target:{checked:true}});h.render();h.submit();await h.settle();
 assert.equal(h.calls.deleted,0);assert.ok(h.find(node=>node.id==='signup-nickname'));
 h.change('signup-nickname','다른이름');h.submit();await h.settle();h.submit();await h.settle();h.submit();await h.settle();
 assert.equal(h.calls.signup,0);assert.equal(h.calls.profile.length,2);assert.deepEqual(h.calls.routes,['/home']);
});

test('login only asks for a six digit code after an MFA challenge', async () => {
 const h = pageHarness('login',{totp:true});
 assert.equal(h.find(node=>node.id==='login-totp'),undefined);
 h.change('login-id','test_user');h.change('login-password','sample123');h.submit();await h.settle();
 assert.equal(h.calls.login,0);assert.ok(h.find(node=>node.id==='login-totp'));
 h.change('login-totp','123456');h.submit();await h.settle();
 assert.equal(h.calls.login,1);assert.equal(JSON.parse(h.calls.profile[1].options.body).step,'totp');
});
