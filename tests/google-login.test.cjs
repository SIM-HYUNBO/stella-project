const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
function load(file, mocks, extra = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText,
    { exports, require: name => { if (name in mocks) return mocks[name]; throw Error(name); }, process: { env: {} }, URL, AbortSignal, Date, ...extra });
  return exports;
}
function route(existing, options = {}) {
  const calls = { created: 0, tokens: [], checked: 0 };
  const absent = () => Promise.reject({ code: 'auth/user-not-found' });
  const auth = {
    getUserByProviderUid: async () => { if (options.linked) return existing; throw { code: 'auth/user-not-found' }; },
    getUserByEmail: existing ? async () => existing : absent,
    createUser: async () => { calls.created++; if (options.race) throw { code: 'auth/email-already-exists' }; return { uid: 'new', providerData: [] }; },
    createCustomToken: async uid => { calls.tokens.push(uid); return 'test-token'; },
  };
  const handlers = load('app/api/auth/google/route.ts', {
    'next/server': { NextResponse: { json: (data, opts) => ({ data, status: opts.status }) } },
    '@/lib/firebaseAdmin': { __esModule: true, default: () => ({ auth: () => auth, firestore: () => ({}) }) },
    '@/lib/google-login-server': { googleClientId: async () => 'client', verifiedGoogleIdentity: async () => { if (options.invalid) throw Error('invalid'); return { sub: 'google-id', email: 'owner@example.com' }; } },
    '@/lib/moderation-server': { assertAccountActive: async () => { calls.checked++; } },
  });
  return { calls, post: (origin = 'https://www.wagie.net') => handlers.POST({ url: 'https://www.wagie.net/api/auth/google', headers: new Headers({ origin }), json: async () => ({ accessToken: 'test-google-token' }) }) };
}
test('existing password account requires authentication without any account mutation', async () => {
  const h = route({ uid: 'existing', providerData: [{ providerId: 'password' }] });
  const result = await h.post();
  assert.equal(result.data.needsPassword, true);
  assert.equal(h.calls.created, 0); assert.equal(h.calls.tokens.length, 0);
});
test('verified linked Google subject signs into the same UID without replacing credentials', async () => {
  const h = route({ uid: 'existing', providerData: [{ providerId: 'google.com' }, { providerId: 'password' }] }, { linked: true });
  assert.equal((await h.post()).status, 200); assert.deepEqual(h.calls.tokens, ['existing']); assert.equal(h.calls.created, 0);
});
test('unlinked social accounts and racing account creation fail closed', async () => {
  const other = route({ uid: 'apple-user', providerData: [{ providerId: 'apple.com' }] });
  assert.equal((await other.post()).status, 409); assert.equal(other.calls.tokens.length, 0);
  const race = route(null, { race: true }); assert.equal((await race.post()).status, 409); assert.equal(race.calls.tokens.length, 0);
});
test('invalid Google proof and foreign origins never create a user or session', async () => {
  const h = route(null, { invalid: true }); assert.equal((await h.post()).status, 401);
  assert.equal((await h.post('https://attacker.example')).status, 403);
  assert.equal(h.calls.created, 0); assert.equal(h.calls.tokens.length, 0);
});
test('new Google identities create one account while multi-factor accounts are never bypassed', async () => {
  const fresh = route(null); assert.equal((await fresh.post()).status, 200); assert.equal(fresh.calls.created, 1); assert.deepEqual(fresh.calls.tokens, ['new']);
  const mfa = route({ uid: 'mfa', providerData: [{ providerId: 'google.com' }], multiFactor: { enrolledFactors: [{}] } }, { linked: true });
  assert.equal((await mfa.post()).status, 403); assert.equal(mfa.calls.tokens.length, 0);
});
test('client verifies the existing password before linking Google and never calls direct provider sign-in', async () => {
  const calls = []; const user = { email: 'owner@example.com', providerData: [{ providerId: 'password' }] };
  const firebase = {
    GoogleAuthProvider: { credential: () => 'google-credential' },
    signInWithEmailAndPassword: async () => { calls.push('password'); return { user }; },
    linkWithCredential: async (target) => { assert.equal(target, user); calls.push('link'); },
    signOut: async () => calls.push('signOut'),
  };
  const client = load('lib/google-login.ts', { 'firebase/auth': firebase, '@/app/firebase': { auth: {} } });
  await client.connectGoogleWithPassword(new client.GooglePasswordRequired('owner@example.com', 'test-token'), 'test-password');
  assert.deepEqual(calls, ['password', 'link']);
  calls.length = 0; firebase.signInWithEmailAndPassword = async () => { calls.push('password'); throw Error('wrong-password'); };
  await assert.rejects(client.connectGoogleWithPassword(new client.GooglePasswordRequired('owner@example.com', 'test-token'), 'wrong'));
  assert.deepEqual(calls, ['password']);
});
test('Google proof verification rejects another OAuth client before reading identity', async () => {
  const requests = [];
  const server = load('lib/google-login-server.ts', {
    '@/lib/firebaseAdmin': { __esModule: true, default: () => ({ app: () => ({ options: { credential: { getAccessToken: async () => ({ access_token: 'server-token' }) } } }) }) },
  }, { fetch: async url => {
    requests.push(url);
    if (url.includes('defaultSupportedIdpConfigs')) return { ok: true, json: async () => ({ enabled: true, clientId: 'wagie-client' }) };
    return { ok: true, json: async () => ({ aud: 'another-client', expires_in: 300 }) };
  } });
  await assert.rejects(server.verifiedGoogleIdentity('test-only-token'));
  assert.equal(requests.some(url => url.includes('/userinfo')), false);
});
