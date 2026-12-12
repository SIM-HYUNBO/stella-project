const { test } = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
function moduleAt(file, require, extra = {}) { const exports = {}; vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText, { exports, require, Buffer, TextEncoder, Date, AbortSignal, process: { env: { POINTS_SIGNING_SECRET: 'unit-test-signing-key', OPENAI_API_KEY: 'unit-test-provider-key' } }, ...extra }); return exports; }
const catalog = moduleAt('lib/point-shop.ts'), membership = moduleAt('lib/membership.ts'), art = moduleAt('lib/ai-profile-art.ts');
class ApiError extends Error { constructor(status, message) { super(message); this.status = status; } }
function setup(providerFails = false) {
  const storage = new Map(), copy = value => value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  const snap = (path) => ({ exists: storage.has(path), id: path.split('/').at(-1), get ref() { return ref(path); }, data: () => copy(storage.get(path)) });
  const ref = (path) => ({ path, collection: name => col(`${path}/${name}`), get: async () => snap(path), update: async data => { storage.set(path, { ...storage.get(path), ...copy(data) }); } });
  const col = (path) => ({ doc: id => ref(`${path}/${id}`), where: (field, op, value) => { const get = async () => ({ docs: [...storage.keys()].filter(k => k.startsWith(path + '/') && k.split('/').length === path.split('/').length + 1 && (op === 'array-contains' ? storage.get(k)[field]?.includes(value) : storage.get(k)[field] === value)).map(snap) }); return { get, limit: () => ({ get }) }; } });
  let queue = Promise.resolve();
  const db = { collection: col, runTransaction(fn) { const running = queue.then(async () => { const writes = []; const tx = { get: async reference => snap(reference.path), set(reference, data) { writes.push(() => storage.set(reference.path, copy(data))); }, update(reference, data) { writes.push(() => storage.set(reference.path, { ...storage.get(reference.path), ...copy(data) })); } }; const result = await fn(tx); writes.forEach(write => write()); return result; }); queue = running.catch(() => {}); return running; } };
  storage.set('users/user1', { nickname: 'Sender' }); storage.set('users/user2', { nickname: 'Friend' }); storage.set('friends/friend-link', { users: ['user1', 'user2'] });
  const shared = { '@/lib/wallet-colors': moduleAt('lib/wallet-colors.ts'), '@/lib/api-user': { ApiError, apiUser: async () => ({ db, uid: 'user1', nickname: 'Sender' }), apiRateLimit: async () => {} }, '@/lib/membership': membership, '@/lib/point-shop': catalog, '@/lib/ai-profile-art': art };
  const fakeImage = 'data:image/jpeg;base64,' + Buffer.from([255,216,255,...Array(40).fill(0)]).toString('base64');
  const generator = moduleAt('lib/profile-image-generation.ts', require, { fetch: async () => ({ ok: !providerFails, status: providerFails ? 429 : 200, json: async () => providerFails ? { error: { code: 'credit_balance_exhausted' } } : { data: [{ b64_json: fakeImage.split(',')[1] }] } }) });
  shared['@/lib/profile-image-generation'] = generator;
  const server = moduleAt('lib/points-server.ts', name => shared[name] || require(name));
  shared['@/lib/points-server'] = server;
  const route = moduleAt('app/api/points/route.ts', name => name === '@/lib/ai-consent' ? moduleAt('lib/ai-consent.ts') : name === 'next/server' ? { NextResponse: { json: (body, options) => ({ body, status: options?.status || 200 }) } } : shared[name], { fetch: async () => ({ ok: !providerFails, json: async () => ({ choices: [{ message: { content: JSON.stringify({ animal: 'cat', color: '#bbaaff', accent: '#ffcc66', background: '#fff4dd', accessory: 'crown' }) } }] }) }) });
  shared['@/lib/push-delivery'] = { sendUserPush: async () => 'no_token' };
  shared['@/lib/couple-profiles'] = moduleAt('lib/couple-profiles.ts');
  let actingUid = 'user1';
  const coupleShared = { ...shared, '@/lib/api-user': { ApiError, apiUser: async () => ({ db, uid: actingUid, nickname: storage.get('users/' + actingUid)?.nickname || 'Unknown' }), apiRateLimit: async () => {} } };
  const coupleRoute = moduleAt('app/api/points/couple/route.ts', name => name === 'next/server' ? { NextResponse: { json: (body, options) => ({ body, status: options?.status || 200 }) } } : coupleShared[name]);
  return { couplePost: (body, uid = 'user1') => { actingUid = uid; return coupleRoute.POST({ json: async () => body }); }, coupleGet: (uid = 'user1') => { actingUid = uid; return coupleRoute.GET({}); }, packPointOrder: server.packPointOrder, storage, get: () => route.GET({}), post: (body, consent = 'image-v1') => route.POST({ headers: new Headers({ 'X-Wagie-AI-Consent': consent }), json: async () => body }) };
}
test('welcome credit occurs once, concurrent duplicate purchases charge once, and client prices are ignored', async () => {
  const api = setup();
  assert.equal((await api.get()).body.balance, 100);
  assert.equal((await api.get()).body.balance, 100);
  await Promise.all([api.post({ action: 'buy', itemId: 'frame-jelly', price: -999 }), api.post({ action: 'buy', itemId: 'frame-jelly' })]);
  const wallet = (await api.get()).body;
  assert.equal(wallet.balance, 85);
  assert.equal(wallet.owned.length, 1);
  assert.equal(wallet.equipped.frame, 'frame-jelly');
  assert.equal((await api.post({ action: 'equip', itemId: 'none', kind: 'frame' })).body.balance, 85);
  assert.equal((await api.post({ action: 'equip', itemId: 'frame-jelly' })).body.balance, 85);
});

test('AI image generation requires image consent before reserving points', async () => {
  const api = setup();
  assert.equal((await api.get()).body.balance, 100);
  const response = await api.post({ action: 'generate', prompt: '고양이' }, 'conversation-v1');
  assert.equal(response.status, 403);
  assert.equal((await api.get()).body.balance, 100);
});
test('unowned items cannot be equipped, unknown products fail, insufficient funds never go negative', async () => {
  const api = setup();
  assert.equal((await api.post({ action: 'equip', itemId: 'frame-star' })).status, 403);
  assert.equal((await api.post({ action: 'buy', itemId: 'free-money' })).status, 400);
  for (const item of catalog.POINT_ITEMS.filter(i => i.price === 20).slice(0, 5)) assert.equal((await api.post({ action: 'buy', itemId: item.id })).status, 200);
  assert.equal((await api.post({ action: 'buy', itemId: 'frame-star' })).status, 400);
  assert.equal((await api.get()).body.balance, 0);
});
test('home header trims can be purchased, cleared and re-equipped without another debit', async () => {
  const api = setup();
  const itemId = 'home-header-gold';
  assert.equal((await api.post({ action: 'equip', itemId })).status, 403);
  const purchase = await api.post({ action: 'buy', itemId });
  assert.equal(purchase.body.balance, 85);
  assert.equal(purchase.body.equipped.homeHeader, itemId);
  assert.equal(catalog.validCosmetics({ homeHeader: itemId }).homeHeader, itemId);
  assert.equal((await api.post({ action: 'equip', itemId: 'none', kind: 'homeHeader' })).body.equipped.homeHeader, undefined);
  const reapplied = await api.post({ action: 'equip', itemId });
  assert.equal(reapplied.body.equipped.homeHeader, itemId);
  assert.equal(reapplied.body.balance, 85);
});
test('Korean calendar monthly credits are idempotent, upgrade grants only the difference, expired/free trials receive none', () => {
  const before = Date.parse('2026-11-30T14:59:00Z'), next = Date.parse('2026-11-30T15:00:00Z');
  let wallet = catalog.settlePoints(null, 'light', true, before);
  assert.equal(wallet.balance, 110);
  wallet = catalog.settlePoints(wallet, 'light', true, before); assert.equal(wallet.balance, 110);
  wallet = catalog.settlePoints(wallet, 'premium', true, before); assert.equal(wallet.balance, 300);
  wallet = catalog.settlePoints(wallet, 'premium', true, next); assert.equal(wallet.balance, 500);
  assert.equal(catalog.settlePoints(null, 'light', false, next).balance, 100);
  assert.equal(catalog.settlePoints(null, 'free', false, next).balance, 100);
});
test('tampered signed wallet cannot create credit', async () => {
  const api = setup(); await api.get();
  const raw = api.storage.get('pointWallets/user1');
  const state = JSON.parse(raw.state); state.balance = 99999; raw.state = JSON.stringify(state);
  assert.equal((await api.get()).status, 409);
});
test('AI profile generation costs 20P once per request, applying is free, failure refunds once', async () => {
  const api = setup(), body = { action: 'generate', requestId: 'test-request-12345678', prompt: 'purple cat' };
  const image = await api.post(body); assert.equal(image.status, 200); assert.match(image.body.image, /^data:image\/jpeg;base64,/);
  assert.equal((await api.post(body)).status, 200);
  assert.equal((await api.get()).body.balance, 80);
  assert.equal((await api.post({ action: 'apply-ai', requestId: body.requestId })).status, 200);
  assert.equal((await api.get()).body.balance, 80);
  assert.ok(api.storage.get('users/user1').profileImage.startsWith('data:image/jpeg;base64,'));
  const failed = setup(true); assert.equal((await failed.post(body)).status, 503);
  assert.equal((await failed.get()).body.balance, 100);
  assert.equal((await failed.post(body)).status, 410);
  assert.equal((await failed.get()).body.balance, 100);
});
test('profile artwork uses allowlisted features and rejects SVG/color injection', () => {
  const uri = art.profileArtUri({ animal: '<script>', color: 'red" onload="evil' });
  assert.ok(!decodeURIComponent(uri).includes('<script>'));
  assert.ok(!decodeURIComponent(uri).includes('onload'));
});
test('opening the wallet refunds an interrupted AI request once, even after reloading', async () => {
  const api = setup(), requestId = 'interrupted-test-1234';
  await api.post({ action: 'generate', requestId, prompt: 'cat' });
  api.storage.set(`pointWallets/user1/orders/${requestId}`, api.packPointOrder('user1', requestId, { status: 'pending', createdAt: 0, charged: 20 }));
  assert.equal((await api.get()).body.balance, 100);
  assert.equal((await api.get()).body.balance, 100);
});
test('expired memberships do not receive monthly points and active premium credits are applied once across concurrent requests', async () => {
  const api = setup();
  api.storage.set('memberships/user1', { plan: 'premium', expiresAt: Date.now() - 1 });
  assert.equal((await api.get()).body.balance, 100);
  api.storage.set('memberships/user1', { plan: 'premium', expiresAt: Date.now() + 86400000 });
  await Promise.all([api.get(), api.get(), api.get()]);
  assert.equal((await api.get()).body.balance, 300);
});
test('longer image requests are not refunded at the old SVG-generation timeout', async () => {
  const api = setup(), requestId = 'long-image-test-1234';
  await api.post({ action: 'generate', requestId, prompt: 'duck' });
  api.storage.set(`pointWallets/user1/orders/${requestId}`, api.packPointOrder('user1', requestId, { status: 'pending', createdAt: Date.now() - 120000, expiresAt: Date.now() + 120000, charged: 20 }));
  assert.equal((await api.get()).body.balance, 80);
  assert.equal(api.storage.get(`pointWallets/user1/orders/${requestId}`).status, 'pending');
});
test('previously purchased SVG profiles remain readable and applicable without another charge', async () => {
  const api = setup(), requestId = 'legacy-profile-12345';
  await api.get();
  api.storage.set(`pointWallets/user1/orders/${requestId}`, api.packPointOrder('user1', requestId, { status: 'done', createdAt: 1, charged: 20, design: { animal: 'cat', color: '#bbaaff' } }));
  const gallery = (await api.get()).body.generated;
  assert.match(gallery[0].image, /^data:image\/svg\+xml/);
  assert.equal((await api.post({ action: 'apply-ai', requestId })).status, 200);
  assert.equal((await api.get()).body.balance, 100);
});
test('a gift transfers the exact amount and concurrent retries never charge twice', async () => {
  const api = setup(), body = { action: 'gift', toUid: 'user2', amount: 30, requestId: 'gift-request-12345678' };
  const results = await Promise.all([api.post(body), api.post(body)]);
  assert.ok(results.every(r => r.status === 200));
  assert.equal((await api.get()).body.balance, 70);
  const recipient = JSON.parse(api.storage.get('pointWallets/user2').state);
  assert.equal(recipient.balance, 130);
  assert.equal(recipient.history.filter(h => h.amount === 30).length, 1);
  assert.ok(recipient.history[0].label.includes('Sender'));
});
test('gift validation rejects self, nonfriends, fractional and nonpositive amounts', async () => {
  const api = setup(), body = { action: 'gift', toUid: 'user2', amount: 1, requestId: 'gift-request-12345678' };
  for (const amount of [0, -1, 1.5, '10', 1000001]) assert.equal((await api.post({ ...body, amount })).status, 400);
  assert.equal((await api.post({ ...body, toUid: 'user1' })).status, 400);
  assert.equal((await api.post({ ...body, toUid: 'outsider' })).status, 403);
  assert.equal((await api.get()).body.balance, 100);
});
test('concurrent gifts cannot overdraw the wallet and reused IDs cannot change the amount', async () => {
  const api = setup(), body = { action: 'gift', toUid: 'user2', amount: 70, requestId: 'gift-request-12345678' };
  const results = await Promise.all([api.post(body), api.post({ ...body, requestId: 'gift-request-87654321' })]);
  assert.equal(results.filter(r => r.status === 200).length, 1);
  assert.equal((await api.get()).body.balance, 30);
  assert.equal(JSON.parse(api.storage.get('pointWallets/user2').state).balance, 170);
  assert.equal((await api.post({ ...body, amount: 1 })).status, 409);
});
test('recipient validation failure rolls back the entire transfer', async () => {
  const api = setup(); await api.get();
  api.storage.set('pointWallets/user2', { state: '{}', signature: 'forged' });
  assert.equal((await api.post({ action: 'gift', toUid: 'user2', amount: 20, requestId: 'gift-request-12345678' })).status, 409);
  assert.equal((await api.get()).body.balance, 100);
  assert.ok(!api.storage.has('pointWallets/user1/gifts/gift-request-12345678'));
});
test('wallet colors are free, persisted, allowlisted and survive later purchases', async () => {
  const api = setup();
  assert.equal((await api.post({ action: 'wallet-color', color: 'lavender' })).body.balance, 100);
  assert.equal((await api.get()).body.walletColor, 'lavender');
  await api.post({ action: 'buy', itemId: 'frame-star' });
  assert.equal((await api.get()).body.walletColor, 'lavender');
  assert.equal((await api.post({ action: 'wallet-color', color: 'url(evil)' })).status, 400);
  assert.equal((await api.get()).body.balance, 85);
});


test('couple profile request costs 30P once and changes neither profile before consent', async () => {
  const api = setup();
  const body = { action: 'create', toUid: 'user2', theme: 'duck', requestId: 'couple-request-12345678' };
  const results = await Promise.all([api.couplePost(body), api.couplePost(body)]);
  assert.ok(results.every(r => r.status === 200));
  assert.equal((await api.get()).body.balance, 70);
  assert.equal(api.storage.get('users/user1').profileImage, undefined);
  assert.equal(api.storage.get('users/user2').profileImage, undefined);
  assert.equal((await api.coupleGet('user2')).body.items.length, 1);
});
test('couple consent applies complementary images; only the recipient can accept', async () => {
  const api = setup();
  const result = await api.couplePost({ action: 'create', toUid: 'user2', theme: 'rabbit', requestId: 'couple-request-12345678' });
  const id = result.body.item.id;
  assert.equal((await api.couplePost({ action: 'accept', id })).status, 403);
  assert.equal((await api.couplePost({ action: 'accept', id }, 'intruder')).status, 403);
  assert.equal((await api.couplePost({ action: 'accept', id }, 'user2')).status, 200);
  const mine = api.storage.get('users/user1').profileImage, theirs = api.storage.get('users/user2').profileImage;
  assert.notEqual(mine, theirs);
  assert.ok(decodeURIComponent(mine).includes('viewBox="0 0 512 512"'));
  assert.ok(decodeURIComponent(theirs).includes('viewBox="512 0 512 512"'));
  await api.couplePost({ action: 'apply', id });
  assert.equal((await api.get()).body.balance, 70);
  await api.couplePost({ action: 'cancel', id });
  assert.equal((await api.get()).body.balance, 70);
});
test('couple decline and cancellation refund once without changing existing photos', async () => {
  const api = setup();
  api.storage.set('users/user2', { nickname: 'Friend', profileImage: 'existing-photo' });
  const result = await api.couplePost({ action: 'create', toUid: 'user2', theme: 'bear', requestId: 'couple-request-12345678' });
  const id = result.body.item.id;
  assert.equal((await api.couplePost({ action: 'decline', id }, 'user2')).status, 200);
  await api.couplePost({ action: 'decline', id }, 'user2');
  await api.couplePost({ action: 'cancel', id });
  assert.equal((await api.get()).body.balance, 100);
  assert.equal(api.storage.get('users/user2').profileImage, 'existing-photo');
  assert.equal((await api.couplePost({ action: 'apply', id })).status, 400);
});
test('couple purchase validates friend, theme, balance and retry parameters', async () => {
  const api = setup();
  const body = { action: 'create', toUid: 'user2', theme: 'night', requestId: 'couple-request-12345678' };
  assert.equal((await api.couplePost({ ...body, toUid: 'user1' })).status, 400);
  assert.equal((await api.couplePost({ ...body, toUid: 'stranger' })).status, 403);
  assert.equal((await api.couplePost({ ...body, theme: '<svg>' })).status, 400);
  await api.couplePost(body);
  assert.equal((await api.couplePost({ ...body, theme: 'bear' })).status, 409);
  assert.equal((await api.get()).body.balance, 70);
  await api.post({ action:'buy',itemId:'background-rain' });
  await api.post({ action:'buy',itemId:'background-sunset' });
  await api.post({ action:'buy',itemId:'frame-star' });
  assert.equal((await api.couplePost({ ...body, requestId:'couple-request-other123' })).status, 400);
});

test('cancelling a pending couple request refunds exactly once; altered receipts are rejected', async () => {
  const api = setup();
  const { body } = await api.couplePost({ action:'create',toUid:'user2',theme:'duck',requestId:'couple-cancel-12345678' });
  const id = body.item.id;
  await Promise.all([api.couplePost({action:'cancel',id}),api.couplePost({action:'cancel',id})]);
  assert.equal((await api.get()).body.balance,100);
  const receipt = api.storage.get('coupleProfiles/'+id);
  const state = JSON.parse(receipt.state); state.design.status='accepted'; receipt.state=JSON.stringify(state);
  assert.equal((await api.couplePost({action:'apply',id})).status,409);
  assert.equal(api.storage.get('users/user1').profileImage,undefined);
});
