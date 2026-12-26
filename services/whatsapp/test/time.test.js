import test from 'node:test';
import assert from 'node:assert/strict';
import { riyadh, dayLabel, daysBetween } from '../src/time.js';

const at = s => Date.parse(s);

test('وقت الرياض يسبق غرينتش بثلاث ساعات', () => {
  assert.deepEqual(riyadh(at('2026-12-23T17:15:00Z')), { date: '2026-12-23', min: 20 * 60 + 15 });
});

test('بعد منتصف الليل في الرياض يصير يوم جديد', () => {
  assert.deepEqual(riyadh(at('2026-12-23T21:30:00Z')), { date: '2026-12-24', min: 30 });
});

test('اسم اليوم مع التاريخ الهجري مثل ما هو في نص الرسالة', () => {
  assert.equal(dayLabel('2026-12-23'), 'الأربعاء ١٤ رجب');
  assert.equal(dayLabel('2026-06-16'), 'الثلاثاء ١ محرم');
  assert.equal(dayLabel('2027-02-08'), 'الإثنين ١ رمضان');
});

test('عدد الأيام بين تاريخين', () => {
  assert.equal(daysBetween('2026-12-23', '2026-12-24'), 1);
  assert.equal(daysBetween('2026-12-31', '2027-01-02'), 2);
  assert.equal(daysBetween('2026-12-24', '2026-12-23'), -1);
});
