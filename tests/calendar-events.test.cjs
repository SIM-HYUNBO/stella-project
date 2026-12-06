const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const exportsObject = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/calendar-events.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
}).outputText, { exports: exportsObject, Date });
const { eventOccursOn } = exportsObject;
test('daily recurrence starts on the saved date and continues across years', () => {
  const event = { date: '2026-12-06', repeat: 'daily' };
  assert.equal(eventOccursOn(event, '2026-12-05'), false);
  assert.equal(eventOccursOn(event, '2026-12-06'), true);
  assert.equal(eventOccursOn(event, '2027-01-01'), true);
});
test('monthly recurrence clamps to month end without shifting later months', () => {
  const event = { date: '2026-01-31', repeat: 'monthly' };
  for (const date of ['2026-02-28', '2026-03-31', '2026-04-30', '2028-02-29']) assert.equal(eventOccursOn(event, date), true);
  assert.equal(eventOccursOn(event, '2026-03-28'), false);
});
test('yearly leap-day recurrence uses February end in non-leap years', () => {
  const event = { date: '2024-02-29', repeat: 'yearly' };
  assert.equal(eventOccursOn(event, '2025-02-28'), true);
  assert.equal(eventOccursOn(event, '2028-02-29'), true);
  assert.equal(eventOccursOn(event, '2028-02-28'), false);
});
test('one-time events stay on their date and weekly recurrence uses local weekdays', () => {
  assert.equal(eventOccursOn({ date: '2026-12-06' }, '2026-12-07'), false);
  assert.equal(eventOccursOn({ date: '2026-12-06', repeat: 'weekly' }, '2026-12-13'), true);
  assert.equal(eventOccursOn({ date: '2026-12-06', repeat: 'weekly' }, '2026-12-12'), false);
});
