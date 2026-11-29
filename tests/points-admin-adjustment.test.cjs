const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
function setup({ admin = false, nickname = 'Stella', allowlist = '' } = {}) {
  const data = new Map();
  const ref = path => ({ path, collection: n => col(path + '/' + n), get: async () => ({ data: () => data.get(path) }) });
  const col = path => ({ doc: id => ref(path + '/' + id) });
  let queue = Promise.resolve();
  const db = { collection: col, runTransaction(fn) { const result = queue.then(async () => {
    const writes = [];
    const tx = { get: async r => ({ data: () => data.get(r.path) }), set: (r, v) => writes.push(() => data.set(r.path, JSON.parse(JSON.stringify(v)))) };
    const result = await fn(tx); writes.forEach(write => write()); return result;
  }); queue = result.catch(() => {}); return result; } };
  data.set('pointWallets/owner', { balance: 75, owned: ['frame-star'], equipped: { frame: 'frame-star' }, history: [] });
  class ApiError extends Error { constructor(status, message) { super(message); this.status = status; } }
  const modules = {
    'next/server': { NextResponse: { json: (body, options) => ({ body, status: options?.status || 200 }) } },
    '@/lib/api-user': { ApiError, apiUser: async () => ({ db, uid: 'owner', claims: { admin }, nickname }), apiRateLimit: async () => {} },
    '@/lib/points-server': { packWallet: (_, state) => state, transactionWallet: async (_, tx, uid) => ({ state: JSON.parse(JSON.stringify((await tx.get(ref('pointWallets/' + uid))).data())), walletRef: ref('pointWallets/' + uid) }), packPointOrder: (_, __, value) => value, readPointOrder: (_, __, value) => value || null }
  };
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('app/api/points/admin-adjustment/route.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, { exports, require: n => modules[n], process: { env: { ADMIN_UIDS: allowlist } }, Date });
  return { ...exports, data };
}
test('nickname alone does not grant permission and wrong account cannot use adjustment', async () => {
  const denied = setup(); assert.equal((await denied.POST({})).status, 403); assert.equal(denied.data.get('pointWallets/owner').balance, 75);
  assert.equal((await setup({ admin: true, nickname: 'Other' }).POST({})).status, 403);
});
test('admin adjustment is atomic, preserves purchases, and retries never replenish spent points', async () => {
  const api = setup({ admin: true });
  const results = await Promise.all([api.POST({}), api.POST({})]);
  assert.ok(results.every(r => r.status === 200));
  const wallet = api.data.get('pointWallets/owner');
  assert.equal(wallet.balance, 1000); assert.equal(wallet.owned[0], 'frame-star'); assert.equal(wallet.equipped.frame, 'frame-star');
  assert.equal(wallet.history.length, 1); assert.equal(wallet.history[0].amount, 925);
  wallet.balance = 980;
  assert.equal((await api.POST({})).body.balance, 980);
  assert.equal((await api.GET({})).body.applied, true);
});
test('existing ADMIN_UIDS allowlist is supported', async () => {
  const api = setup({ allowlist: 'other, owner ' });
  assert.equal((await api.GET({})).body.authorized, true);
  assert.equal((await api.POST({})).body.balance, 1000);
});
