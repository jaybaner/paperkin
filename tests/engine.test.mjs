import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../docs/app/engine.js';
const T = (from, to, o = {}) => ({ id: from + to, people: ['a'], country: 'FR', from, to, ...o });
const D = E.toDay, days = (...t) => E.schengenDays(t, 'a');
const me = { id: 'a', schengen: 'free' };
const pass = { person: 'a', type: 'passport', issued: '2022-01-01', expiry: '2032-01-01' };

// The European Commission's own worked examples, from its calculator manual.
test('EU manual example 1: 29 Aug 2014 is the last lawful day', () => {
  const s = days(T('2014-01-01', '2014-01-01'), T('2014-06-01', '2014-09-20'));
  assert.equal(E.usedOn(s, D('2014-08-29')), 90);
  assert.equal(E.toIso(E.firstOverstay(s, D('2014-06-01'), D('2014-09-20'))), '2014-08-30');
});
test('EU manual example 2: 20, 20, 50 and 90 days', () => {
  const s = days(T('2015-01-01', '2015-01-10'), T('2015-03-01', '2015-03-30'), T('2015-05-01', '2015-06-09'));
  for (const [d, n] of [['2015-06-20', 20], ['2015-08-07', 20], ['2015-08-08', 50], ['2015-09-08', 90]])
    assert.equal(E.longestStay(s, D(d)), n, d);
});
test('Swiss government example: 1 Mar to 29 May, back on 28 Aug', () => {
  const s = days(T('2025-03-01', '2025-05-29'));
  assert.equal(s.size, 90);
  assert.equal(E.toIso(E.earliestStart(s, D('2025-05-30'), 90)), '2025-08-28');
});

// A second, deliberately different implementation, compared on random histories.
test('matches an independent brute-force counter on 3,000 random travel histories', () => {
  let seed = 7; const r = n => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
  const used = (ranges, day) => { let c = 0; for (let k = 0; k < 180; k++) { const x = day - k; if (ranges.some(([a, b]) => a <= x && x <= b)) c++; } return c; };
  for (let i = 0; i < 3000; i++) {
    const base = 20000 + r(900), ranges = Array.from({ length: 1 + r(6) }, () => { const a = base + r(400); return [a, a + r(60)]; });
    const s = days(...ranges.map(([a, b]) => T(E.toIso(a), E.toIso(b))));
    const q = base + r(600);
    assert.equal(E.usedOn(s, q), used(ranges, q));
    const start = Math.max(...ranges.map(x => x[1])) + 1 + r(200);
    let n = 0; while (n < 90 && used([...ranges, [start, start + n]], start + n) <= 90) n++;
    assert.equal(E.longestStay(s, start), n);
    const len = 1 + r(90), e = E.earliestStart(s, start, len);
    assert.ok(E.longestStay(s, e) >= len);
    if (e > start) assert.ok(E.longestStay(s, e - 1) < len);
  }
});

test('overlaps count once; shared border day counts once', () =>
  assert.equal(days(T('2026-01-01', '2026-01-10'), T('2026-01-10', '2026-01-12', { country: 'ES' })).size, 12));
test('joining dates: Croatia 2023, Romania and Bulgaria 31 Mar 2024; Ireland and Cyprus out', () => {
  assert.equal(days(T('2022-12-30', '2023-01-02', { country: 'HR' })).size, 2);
  assert.equal(days(T('2024-03-30', '2024-04-01', { country: 'RO' })).size, 2);
  assert.equal(days(T('2026-01-01', '2026-01-09', { country: 'IE' })).size, 0);
  assert.equal(Object.keys(E.SCHENGEN).length, 29);
});
test('other people and excluded stays are ignored', () =>
  assert.equal(days(T('2026-01-01', '2026-01-09', { people: ['b'] }), T('2026-02-01', '2026-02-09', { excluded: true })).size, 0));
test('dates: leap day, impossible dates, month ends', () => {
  assert.equal(D('2027-02-29'), null); assert.notEqual(D('2028-02-29'), null); assert.equal(D(''), null);
  assert.equal(E.toIso(E.addMonths(D('2026-11-30'), 3)), '2027-02-28');
  assert.equal(E.toIso(E.addMonths(D('2027-11-30'), 3)), '2028-02-29');
});

const run = (p, t, others = [], docs = [pass]) => E.checkPerson({ ...me, ...p }, t, [...others, t], docs);
const has = (r, level, text) => assert.ok(r.items.some(i => i.level === level && i.title.includes(text)), JSON.stringify(r));

test('clean trip is all clear', () => assert.equal(run({}, T('2026-06-01', '2026-06-14')).level, 'ok'));
test('90 days passes with a warning, 91 stops', () => {
  has(run({}, T('2026-06-01', '2026-08-29')), 'warn', '0 Schengen days');
  has(run({}, T('2026-06-01', '2026-08-30')), 'stop', 'Over the 90-day limit from 30 Aug 2026');
});
test('blocked trip offers a date that really works', () => {
  const past = T('2026-01-01', '2026-03-31'), t = T('2026-05-01', '2026-05-20'), r = run({}, t, [past]);
  const m = /starts (\d+ \w+ \d{4})/.exec(r.items[0].detail); assert.ok(m, r.items[0].detail);
  const s = new Date(m[1] + ' UTC').toISOString().slice(0, 10);
  assert.notEqual(run({}, T(s, E.toIso(D(s) + 19)), [past]).items[0].level, 'stop');
});
test('a new trip that breaks a later saved one is flagged', () =>
  has(run({}, T('2026-06-01', '2026-06-30'), [T('2026-08-01', '2026-10-20')]), 'warn', 'later trip'));
test('EU citizens are not limited', () => assert.equal(run({ schengen: 'exempt' }, T('2026-01-01', '2026-12-01')).level, 'ok'));

test('passport: exactly three months passes, a day less stops', () => {
  const t = T('2026-06-01', '2026-06-14');
  has(run({}, t, [], [{ ...pass, expiry: '2026-09-14' }]), 'ok', 'Schengen rules');
  has(run({}, t, [], [{ ...pass, expiry: '2026-09-13' }]), 'stop', 'too close');
});
test('passport: the published 10-year example is allowed, its 10th birthday is not', () => {
  // Issued 2 Dec 2011, valid to 2 Apr 2022, arriving 1 Dec 2021 for 20 days: allowed.
  const p = [{ ...pass, issued: '2011-12-02', expiry: '2022-04-02' }];
  has(run({}, T('2021-12-01', '2021-12-20'), [], p), 'ok', 'Schengen rules');
  has(run({}, T('2021-12-02', '2021-12-20'), [], p), 'stop', '10 years');
});
test('a second, better passport is used', () =>
  has(run({}, T('2026-06-01', '2026-06-14'), [], [{ ...pass, expiry: '2026-06-20' }, pass]), 'ok', 'Schengen rules'));
test('outside Schengen: six months is advice, not a stop', () =>
  has(run({}, T('2026-06-01', '2026-06-14', { country: 'TH' }), [], [{ ...pass, expiry: '2026-10-01' }]), 'warn', 'six months'));

test('Schengen visa: missing, wrong dates, too few days, fine', () => {
  const t = T('2026-06-01', '2026-06-14'), v = { person: 'a', type: 'schengen-visa', issued: '2026-05-20', expiry: '2026-07-20', days: 15 };
  has(run({ schengen: 'visa' }, t), 'stop', 'No Schengen visa');
  has(run({ schengen: 'visa' }, t, [], [pass, { ...v, expiry: '2026-06-13' }]), 'stop', 'does not cover');
  has(run({ schengen: 'visa' }, t, [], [pass, { ...v, days: 13 }]), 'stop', 'needs 14');
  has(run({ schengen: 'visa' }, t, [], [pass, v]), 'ok', 'Visa covers');
  has(run({ schengen: 'visa' }, t, [T('2026-05-21', '2026-05-23')], [pass, v]), 'stop', 'needs 17');
});
test('time away from home: 180 is allowed, 181 stops, back-to-back trips join', () => {
  const p = { home: 'AE', awayLimit: 180 }, c = { country: 'IN' };
  has(run(p, T('2026-01-01', '2026-06-29', c)), 'warn', 'Close');
  has(run(p, T('2026-01-01', '2026-06-30', c)), 'stop', 'Away from home');
  has(run(p, T('2026-04-01', '2026-07-15', c), [T('2026-01-01', '2026-03-31', { country: 'GB' })]), 'stop', 'Away from home');
  has(run(p, T('2026-04-03', '2026-07-15', c), [T('2026-01-01', '2026-03-31', { country: 'GB' })]), 'ok', 'Time away');
});
test('residence permit must outlast the trip', () => {
  const t = T('2026-06-01', '2026-06-14'), d = e => [pass, { person: 'a', type: 'residence', expiry: e }];
  has(run({ home: 'AE' }, t, [], d('2026-06-13')), 'stop', 'before you are back');
  has(run({ home: 'AE' }, t, [], d('2026-06-14')), 'warn', 'soon after');
  has(run({ home: 'AE' }, t, [], d('2027-06-14')), 'ok', 'valid on return');
});
test('reminders are only ever in the future', () => {
  const doc = { type: 'passport', expiry: '2027-01-10' }, r = E.reminderDays(doc, D('2026-12-29'));
  assert.deepEqual(r.map(x => x.before), [7, 1]);
});
