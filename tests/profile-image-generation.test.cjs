const { test } = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const code = ts.transpileModule(fs.readFileSync('lib/profile-image-generation.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
const jpeg = Buffer.from([255,216,255,...Array(40).fill(0)]).toString('base64');
function load(fetch) { const exports = {}; vm.runInNewContext(code, { exports, fetch, Buffer, AbortSignal, process: { env: { OPENAI_API_KEY: 'test-key' } } }); return exports; }
test('calls the actual image endpoint once and returns a JPEG, not a template or remote arbitrary URL', async () => {
  const calls = [];
  const generator = load(async (url, options) => { calls.push({ url, body: JSON.parse(options.body) }); return { ok: true, json: async () => ({ data: [{ b64_json: jpeg }] }) }; });
  const result = await generator.generateProfileImage('a duck');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.openai.com/v1/images/generations');
  assert.equal(calls[0].body.n, 1);
  assert.equal(calls[0].body.output_format, 'jpeg');
  assert.equal(calls[0].body.size, '1024x1024');
  assert.equal(result.image, `data:image/jpeg;base64,${jpeg}`);
});
test('credit exhaustion is distinguished from traffic throttling and not retried', async () => {
  let calls = 0;
  const generator = load(async () => { calls++; return { ok: false, status: 429, json: async () => ({ error: { code: 'credit_balance_exhausted' } }) }; });
  await assert.rejects(generator.generateProfileImage('a duck'), e => e.status === 503 && e.message.includes('크레딧'));
  assert.equal(calls, 1);
});
test('rejects missing, non-image and oversized image responses before storing them', async () => {
  for (const value of [undefined, 'https://example.com/not-an-image', Buffer.from('<svg>evil</svg>').toString('base64'), 'A'.repeat(800001)]) {
    const generator = load(async () => ({ ok: true, json: async () => ({ data: [{ b64_json: value }] }) }));
    await assert.rejects(generator.generateProfileImage('a duck'), e => e.code === 'invalid_image');
  }
});
