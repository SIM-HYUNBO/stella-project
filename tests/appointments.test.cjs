const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
function load(file, mocks = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText,
    { exports, require: name => { if (name in mocks) return mocks[name]; throw Error(name); }, Date, Buffer, URL, process: { env: {} } });
  return exports;
}
const logic = load('lib/appointments.ts');
const draft = { id: 'appointment_test_123', action: 'create', title: '같이 밥 먹자', date: '2099-12-06', startTime: '18:00', endTime: '19:00', location: '학교 앞', context: { kind: 'dm', peerUid: 'peer' } };
class ApiError extends Error { constructor(status, message) { super(message); this.status = status; } }
function fixture() {
  const records = new Map([
    ['users/owner', { nickname: '만든사람' }], ['users/peer', { nickname: '친구' }],
    ['friends/relationship', { users: ['owner', 'peer'] }],
    ['group_rooms/room', { members: ['만든사람', '친구'] }],
    ['meeting_rooms/room', { members: ['만든사람', '친구'] }],
  ]);
  let uid = 'owner';
  function snapshot(path) { return { id: path.split('/').pop(), exists: records.has(path), data: () => records.get(path) }; }
  function ref(path, filters = []) {
    return { path, doc: id => ref(path + '/' + id), collection: name => ref(path + '/' + name),
      where: (key, op, value) => ref(path, [...filters, [key, op, value]]), limit() { return this; },
      get: async () => {
        if (path.split('/').length % 2 === 0) return snapshot(path);
        return { docs: Array.from(records.keys()).filter(key => key.startsWith(path + '/') && key.split('/').length === path.split('/').length + 1).filter(key => filters.every(([field, op, value]) => {
          const actual = records.get(key)[field]; return op === 'array-contains' ? actual?.includes(value) : op === 'in' ? value.includes(actual) : actual === value;
        })).map(snapshot) };
      },
    };
  }
  const db = { collection: name => ref(name), runTransaction: async callback => {
    const changes = []; let writing = false;
    const tx = { get: async r => { if (writing) throw Error('Read after write'); return r.get(); },
      set: (r, value) => { writing = true; changes.push(['set', r.path, value]); },
      update: (r, value) => { writing = true; changes.push(['set', r.path, { ...records.get(r.path), ...value }]); },
      delete: r => { writing = true; changes.push(['delete', r.path]); },
    };
    const value = await callback(tx);
    for (const [kind, path, data] of changes) if (kind === 'delete') records.delete(path); else records.set(path, data);
    return value;
  } };
  const api = load('app/api/appointments/route.ts', {
    'next/server': { NextResponse: { json: (data, options) => ({ data, status: options.status }) } },
    '@/lib/api-user': { ApiError, apiRateLimit: async () => {}, apiUser: async () => ({ db, uid, nickname: records.get('users/' + uid)?.nickname || '외부인', admin: { firestore: { FieldValue: { serverTimestamp: () => 1 } } } }) },
    '@/lib/appointments': logic,
  });
  return { records, as: value => { uid = value; }, post: body => api.POST({ text: async () => JSON.stringify(body) }) };
}
test('appointment dates reject invalid calendar dates, past times, and reversed time ranges', () => {
  assert.ok(logic.appointmentInput(draft, Date.parse('2026-12-06')));
  assert.equal(logic.appointmentInput({ ...draft, date: '2099-02-30' }, 0), null);
  assert.equal(logic.appointmentInput({ ...draft, endTime: '17:00' }, 0), null);
  assert.equal(logic.appointmentInput({ ...draft, date: '2026-01-01' }, Date.parse('2026-12-06')), null);
});
test('all three chat types atomically create a card and organizer calendar without duplicate retries', async () => {
  for (const context of [{ kind: 'dm', peerUid: 'peer' }, { kind: 'group', roomId: 'room' }, { kind: 'meeting', roomId: 'room' }]) {
    const h = fixture(); const body = { ...draft, context };
    assert.equal((await h.post(body)).status, 200);
    assert.equal(h.records.get('appointments/' + draft.id).responses.peer, 'pending');
    assert.ok(h.records.has(`calendar_events/appointment_${draft.id}_owner`));
    const path = context.kind === 'dm' ? 'messages' : `${context.kind === 'group' ? 'group_rooms' : 'meeting_rooms'}/room/messages`;
    assert.equal(h.records.get(path + '/' + draft.id).appointmentId, draft.id);
    assert.equal((await h.post(body)).data.created, false);
    assert.equal(Array.from(h.records.keys()).filter(key => key.startsWith('calendar_events/')).length, 1);
  }
});
test('attendance changes add and remove only the current participant calendar; owner cancellation clears all', async () => {
  const h = fixture(); await h.post(draft); h.as('peer');
  assert.equal((await h.post({ id: draft.id, action: 'respond', response: 'going' })).status, 200);
  assert.ok(h.records.has(`calendar_events/appointment_${draft.id}_peer`));
  assert.equal((await h.post({ id: draft.id, action: 'cancel' })).status, 403);
  await h.post({ id: draft.id, action: 'respond', response: 'declined' });
  assert.equal(h.records.has(`calendar_events/appointment_${draft.id}_peer`), false);
  assert.ok(h.records.has(`calendar_events/appointment_${draft.id}_owner`));
  h.as('owner'); await h.post({ id: draft.id, action: 'cancel' });
  assert.equal(h.records.get('appointments/' + draft.id).status, 'cancelled');
  assert.equal(Array.from(h.records.keys()).some(key => key.startsWith('calendar_events/')), false);
  h.as('peer'); assert.equal((await h.post({ id: draft.id, action: 'respond', response: 'going' })).status, 409);
});
test('outsiders and removed room members cannot RSVP or create appointments', async () => {
  const h = fixture(); h.as('outsider'); assert.equal((await h.post(draft)).status, 403);
  h.as('owner'); await h.post({ ...draft, context: { kind: 'meeting', roomId: 'room' } });
  h.as('outsider'); assert.equal((await h.post({ id: draft.id, action: 'respond', response: 'going' })).status, 403);
  h.as('peer'); h.records.set('meeting_rooms/room', { members: ['만든사람'] });
  assert.equal((await h.post({ id: draft.id, action: 'respond', response: 'going' })).status, 403);
  assert.equal(h.records.get('appointments/' + draft.id).responses.peer, 'pending');
});
test('existing messages cannot be overwritten and DM calendar links point to the other participant', async () => {
  const h = fixture(); h.records.set('messages/' + draft.id, { content: '기존 대화' });
  assert.equal((await h.post(draft)).status, 409); assert.equal(h.records.get('messages/' + draft.id).content, '기존 대화');
  h.records.delete('messages/' + draft.id); await h.post(draft);
  assert.equal(h.records.get(`calendar_events/appointment_${draft.id}_owner`).sourceUrl, '/avatar?open=' + encodeURIComponent('친구'));
  h.as('peer'); await h.post({ id: draft.id, action: 'respond', response: 'going' });
  assert.equal(h.records.get(`calendar_events/appointment_${draft.id}_peer`).sourceUrl, '/avatar?open=' + encodeURIComponent('만든사람'));
});
