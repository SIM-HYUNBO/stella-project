const { test } = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm');
function fixture() {
  const events = {}, shown = [], opened = [], imports = []; let background;
  const registration = { showNotification: async (...args) => shown.push(args) };
  vm.runInNewContext(fs.readFileSync('public/firebase-messaging-sw.js', 'utf8'), {
    self: { location: { origin: 'https://www.wagie.net' }, registration, addEventListener: (name, fn) => { events[name] = fn; } },
    importScripts: path => imports.push(path), firebase: { initializeApp() {}, messaging: () => ({ onBackgroundMessage: fn => { background = fn; } }) },
    clients: { matchAll: async () => [], openWindow: async url => opened.push(url) }, URL,
  });
  return { shown, opened, background: payload => background(payload), click: async data => { let work; events.notificationclick({ notification: { data, close() {} }, stopImmediatePropagation() {}, waitUntil: promise => { work = promise; } }); await work; } };
}
test('notification payloads are not shown twice; data-only payloads are displayed with the right text', async () => {
  const h = fixture(); await h.background({ notification: { title: 'FCM automatic' } }); assert.equal(h.shown.length, 0);
  await h.background({ data: { title: '친구', body: '안녕', url: '/avatar' }, messageId: 'one' });
  assert.equal(h.shown[0][0], '친구'); assert.equal(h.shown[0][1].body, '안녕');
});
test('Firebase nested notification data opens the conversation and external links are rejected', async () => {
  const h = fixture(); await h.click({ FCM_MSG: { data: { url: '/avatar?open=friend' } } }); assert.equal(h.opened[0], 'https://www.wagie.net/avatar?open=friend');
  await h.click({ url: 'https://attacker.example' }); assert.equal(h.opened[1], 'https://www.wagie.net/home');
});
test('offline worker imports the same push implementation and send handlers contain no send sound', () => {
  assert.match(fs.readFileSync('worker/index.js', 'utf8'), /importScripts\("\/firebase-messaging-sw.js"\)/);
  for (const page of ['avatar', 'groupchat', 'meetingroom', 'spyroom']) assert.doesNotMatch(fs.readFileSync(`app/${page}/page.tsx`, 'utf8'), /playSendSound|new Audio/);
});
