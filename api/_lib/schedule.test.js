import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dueAt, nextAt } from './schedule.js';
import { check, Invalid } from './validate.js';

const TZ = 'Asia/Tashkent'; // UTC+5
const all = [1, 2, 3, 4, 5, 6, 7];
const r = (over = {}) => ({ id: 'a', title: 'Suv', text: '', time: '08:00', days: all, start: '2026-12-01', url: '/', ...over });
const at = (s) => Date.parse(s);
const iso = (ms) => new Date(ms).toISOString().slice(0, 16);

test('today if still ahead, otherwise tomorrow', () => {
  assert.equal(iso(nextAt([r()], TZ, at('2026-12-26T02:00:00Z'))), '2026-12-26T03:00');
  assert.equal(iso(nextAt([r()], TZ, at('2026-12-26T03:00:00Z'))), '2026-12-27T03:00');
});
test('local midnight is another UTC day', () => {
  assert.equal(iso(nextAt([r({ time: '00:10' })], TZ, at('2026-12-26T18:00:00Z'))), '2026-12-26T19:10');
});
test('only the chosen weekdays, a whole week ahead if needed', () => {
  // 2026-12-26 is a Saturday
  assert.equal(iso(nextAt([r({ days: [1] })], TZ, at('2026-12-26T02:00:00Z'))), '2026-12-28T03:00');
  assert.equal(iso(nextAt([r({ days: [6] })], TZ, at('2026-12-26T04:00:00Z'))), '2027-01-02T03:00');
});
test('waits for the start date; the earliest of several wins', () => {
  assert.equal(iso(nextAt([r({ start: '2027-02-01' })], TZ, at('2026-12-26T02:00:00Z'))), '2027-02-01T03:00');
  assert.equal(iso(nextAt([r(), r({ time: '07:30' })], TZ, at('2026-12-26T02:00:00Z'))), '2026-12-26T02:30');
  assert.equal(nextAt([], TZ, 0), null);
});
test('everything set to the same minute rings together', () => {
  const list = [r(), r({ id: 'b' }), r({ id: 'c', time: '08:01' }), r({ id: 'd', days: [1] })];
  assert.deepEqual(dueAt(list, TZ, at('2026-12-26T03:00:00Z')).map((x) => x.id), ['a', 'b']);
});
test('keeps the wall clock across a DST change, also for a skipped hour', () => {
  const tz = 'Europe/Berlin';
  assert.equal(iso(nextAt([r()], tz, at('2027-03-27T08:00:00Z'))), '2027-03-28T06:00');
  const skipped = r({ time: '02:30' });
  const t = nextAt([skipped], tz, at('2027-03-28T00:00:00Z'));
  assert.equal(dueAt([skipped], tz, t).length, 1);
});

const body = () => ({ timezone: TZ, reminders: [r()], subscription: { endpoint: 'https://web.push.apple.com/abc', keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } } });
test('accepts a normal request', () => assert.equal(check(body()).reminders.length, 1));
test('refuses foreign hosts and broken values', () => {
  const bad = [
    (b) => (b.subscription.endpoint = 'https://example.com/x'),
    (b) => (b.subscription.endpoint = 'https://web.push.apple.com.evil.com/x'),
    (b) => (b.subscription.endpoint = 'http://web.push.apple.com/x'),
    (b) => (b.subscription.endpoint = 'https://web.push.apple.com:8080/x'),
    (b) => (b.subscription.keys.auth = ''),
    (b) => (b.timezone = 'Mars/One'),
    (b) => (b.reminders[0].time = '25:00'),
    (b) => (b.reminders[0].days = []),
    (b) => (b.reminders[0].start = '2026-13-01'),
    (b) => (b.reminders[0].url = 'https://example.com'),
    (b) => (b.reminders = Array(401).fill(r())),
  ];
  for (const change of bad) {
    const b = body();
    change(b);
    assert.throws(() => check(b), Invalid, String(change));
  }
  assert.throws(() => check(null), Invalid);
});

test('a single-day reminder (a prayer time) rings only on that day', () => {
  const one = r({ days: [6], start: '2026-12-26', end: '2026-12-26' });
  assert.equal(iso(nextAt([one], TZ, at('2026-12-26T02:00:00Z'))), '2026-12-26T03:00');
  assert.equal(nextAt([one], TZ, at('2026-12-26T03:00:00Z')), null);
});
