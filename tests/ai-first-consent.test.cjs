const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const { test } = require('node:test');

function load(path, dependencies, globals = {}) {
  const exports = {};
  const { outputText } = ts.transpileModule(fs.readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  vm.runInNewContext(outputText, { exports, require: name => dependencies[name], Headers, ...globals });
  return exports;
}

test('first AI request waits for the consent dialog, decline sends nothing, and acceptance sends once', async () => {
  const auth = { currentUser: { uid: 'fresh-review-user', getIdToken: async () => 'token' }, authStateReady: async () => {} };
  const policy = load('lib/ai-consent.ts', {});
  let openDialog;
  function element() {
    return {
      children: [], setAttribute() {}, append(...children) { this.children.push(...children); },
      remove() {}, showModal() { openDialog = this; },
      addEventListener(name, callback) { this[name] = callback; },
      choose(value) { this.returnValue = value; this.close(); },
    };
  }
  const consent = load('lib/ai-consent-client.ts', { './ai-consent': policy, '@/app/firebase': { auth } }, {
    localStorage: { getItem: () => null, setItem() {} },
    document: { createElement: element, body: element() },
  });
  const sent = [];
  const { apiFetch } = load('lib/api-fetch.ts', {
    './ai-consent': policy, './ai-consent-client': consent, '@/app/firebase': { auth },
    './ai-live-location': { requestsLocationOff: () => false, aiLiveLocation: { current: () => null }, isLocationQuestion: () => false },
    './ai-weather-client': { weatherLocationForQuestion: async () => null },
    './review-activity-client': { isReviewTracking: () => false }, './review-activity': {},
  }, { fetch: async (url, options) => sent.push({ url, options }) });
  const first = apiFetch('/api/ai', { method: 'POST' });
  await new Promise(setImmediate);
  assert.equal(sent.length, 0);
  assert.ok(openDialog.children.some(child => child.textContent?.includes('Groq')));
  openDialog.choose('decline');
  await assert.rejects(first, /동의해야/);
  assert.equal(sent.length, 0);

  const second = apiFetch('/api/ai', { method: 'POST' });
  await new Promise(setImmediate);
  assert.equal(sent.length, 0);
  openDialog.choose('accept');
  await second;
  assert.equal(sent.length, 1);
  assert.equal(sent[0].options.headers.get(policy.AI_CONSENT_HEADER), policy.AI_CONSENT_VERSION.conversation);
});
