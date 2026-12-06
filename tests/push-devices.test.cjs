const { test } = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript'), crypto = require('node:crypto');
test('registering a second device keeps the first, shared-device handoff removes only that device, and logout is scoped', async () => {
  const records = new Map(); let identity = { uid: 'alice-id', nickname: 'Alice' };
  const removed = { remove: true };
  const pathValue = (object, path) => path.split('.').reduce((value, key) => value?.[key], object);
  function setPath(object, path, value) {
    const parts = path.split('.'); let parent = object;
    for (const part of parts.slice(0, -1)) parent = parent[part] ||= {};
    if (value === removed) delete parent[parts.at(-1)]; else parent[parts.at(-1)] = value;
  }
  function ref(name) { return { name, get: async () => ({ data: () => records.get(name) }) }; }
  const db = { collection: () => ({ doc: ref, where: (field, _op, token) => ({ get: async () => ({ docs: Array.from(records).filter(([, data]) => pathValue(data, field) === token).map(([id]) => ({ id, ref: ref(id) })) }) }) }), runTransaction: async fn => {
    const writes = [];
    const result = await fn({ get: value => value.get(), update: (r, values) => writes.push(() => { for (const [key, value] of Object.entries(values)) setPath(records.get(r.name), key, value); }), set: (r, values) => writes.push(() => {
      const current = records.get(r.name) || {}; records.set(r.name, { ...current, ...values, devices: { ...current.devices, ...values.devices } });
    }) }); writes.forEach(write => write()); return result;
  } };
  const exports = {};
  class ApiError extends Error { constructor(status, message) { super(message); this.status = status; } }
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('app/api/push-device/route.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, { exports, Date, require: name => name === 'node:crypto' ? crypto : name === 'next/server' ? { NextResponse: { json: (data, options) => ({ data, status: options?.status || 200 }) } } : { ApiError, apiRateLimit: async () => {}, apiUser: async () => ({ ...identity, db, admin: { firestore: { FieldValue: { delete: () => removed, serverTimestamp: () => 1 } } } }) } });
  const request = body => ({ text: async () => JSON.stringify(body), json: async () => body });
  const first = 'first-web-device-token-123456789', second = 'second-web-device-token-123456789';
  const hash = token => crypto.createHash('sha256').update(token).digest('hex');
  assert.equal((await exports.POST(request({ token: first, platform: 'web' }))).status, 200);
  assert.equal((await exports.POST(request({ token: second, platform: 'web' }))).status, 200);
  assert.equal(Object.keys(records.get('Alice').devices).length, 2);
  identity = { uid: 'bob-id', nickname: 'Bob' };
  await exports.POST(request({ token: first, platform: 'web' }));
  assert.equal(records.get('Alice').devices[hash(first)], undefined);
  assert.equal(records.get('Alice').devices[hash(second)].token, second);
  assert.equal(records.get('Bob').devices[hash(first)].token, first);
  identity = { uid: 'alice-id', nickname: 'Alice' };
  await exports.DELETE(request({ token: second }));
  assert.equal(Object.keys(records.get('Alice').devices).length, 0);
  assert.equal(records.get('Bob').devices[hash(first)].token, first);
});
