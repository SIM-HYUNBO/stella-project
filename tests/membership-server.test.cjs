const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function setup() {
  let now = 1000, reads = 0, fail = false;
  const membership = {};
  const server = {};
  const compile = file => ts.transpileModule(fs.readFileSync(`${__dirname}/../lib/${file}.ts`, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  vm.runInNewContext(compile('membership'), { exports: membership });
  class ApiError extends Error {}
  vm.runInNewContext(compile('membership-server'), {
    exports: server, Date: { now: () => now },
    require: name => {
      if (name.endsWith('/membership')) return membership;
      if (name.endsWith('/api-user')) return { ApiError };
      if (name.endsWith('/chat-king')) return { CHAT_KING: { id: 'event' } };
      throw Error(name);
    },
  });
  function database() {
    const chain = { collection: () => chain, doc: () => chain, get: async () => {
      reads++;
      if (fail) throw Error('quota');
      return { data: () => ({ plan: 'premium', expiresAt: 2000 }) };
    } };
    return chain;
  }
  return { ...server, db: database(), database, reads: () => reads, time: value => { now = value; }, fail: value => { fail = value; } };
}

test('concurrent calls share two reads, while users and databases stay isolated', async () => {
  const s = setup();
  await Promise.all(Array.from({ length: 10 }, () => s.getMembership(s.db, 'a')));
  assert.equal(s.reads(), 2);
  await s.getMembership(s.db, 'b');
  await s.getMembership(s.database(), 'a');
  assert.equal(s.reads(), 6);
});

test('cached membership expires at its actual deadline and refreshes after 30 seconds', async () => {
  const s = setup();
  assert.equal((await s.getMembership(s.db, 'a')).plan, 'premium');
  s.time(2000);
  assert.equal((await s.getMembership(s.db, 'a')).plan, 'free');
  assert.equal(s.reads(), 2);
  s.time(31000);
  await s.getMembership(s.db, 'a');
  assert.equal(s.reads(), 4);
});

test('quota failure never grants access and is not cached after recovery', async () => {
  const s = setup();
  s.fail(true);
  await assert.rejects(s.getMembership(s.db, 'a'), /quota/);
  s.fail(false);
  assert.equal((await s.getMembership(s.db, 'a')).plan, 'premium');
  assert.equal(s.reads(), 4);
});
