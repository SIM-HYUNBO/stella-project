const { test } = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
function load(file) { const exports = {}; vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, { exports }); return exports; }
test('deleted users no longer count; a reused nickname cannot resurrect a deleted UID', () => {
  const { existingSenderCounts } = load('lib/unread-messages.ts');
  const result = existingSenderCounts([
    { from: '친구', fromUid: 'live', readBy: [] }, { from: '친구', fromUid: 'live', readBy: ['나'] },
    { from: '탈퇴', fromUid: 'gone', readBy: [] }, { from: '탈퇴', readBy: [] },
    { from: '재사용', fromUid: 'old-uid', readBy: [] }, { from: '나', fromUid: 'me', readBy: [] },
  ], '나', [{ uid: 'live', nickname: '친구' }, { uid: 'new-uid', nickname: '재사용' }, { uid: 'me', nickname: '나' }]);
  assert.equal(JSON.stringify(result), JSON.stringify({ '친구': 1 }));
});
test('paged account cleanup removes only unread departing DMs and preserves read history and reused nicknames', async () => {
  const rows = new Map();
  for (let i = 0; i < 450; i++) rows.set(String(i).padStart(3, '0'), { from: '탈퇴', fromUid: 'gone', to: '친구', readBy: i % 2 ? ['친구'] : [] });
  rows.set('legacy', { from: '탈퇴', to: '친구', readBy: [] });
  rows.set('new-owner', { from: '탈퇴', fromUid: 'new-user', to: '친구', readBy: [] });
  const snapshot = id => ({ id, ref: { id }, data: () => rows.get(id) });
  const collection = (field, value, cursor = '', limit = 200) => ({ where: (f, _op, v) => collection(f, v), startAfter: doc => collection(field, value, doc.id), limit: count => collection(field, value, cursor, count), get: async () => ({ docs: Array.from(rows.keys()).sort().filter(id => id > cursor && rows.get(id)[field] === value).slice(0, limit).map(snapshot) }) });
  const db = { collection: () => collection(), batch: () => { const ids = []; return { delete: ref => ids.push(ref.id), commit: async () => { for (const id of ids) rows.delete(id); } }; } };
  await load('lib/account-message-cleanup.ts').deleteUnreadAccountMessages(db, 'gone', '탈퇴');
  assert.equal(rows.size, 226); assert.ok(rows.has('001')); assert.ok(rows.has('new-owner')); assert.equal(rows.has('legacy'), false);
});
