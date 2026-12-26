import test from 'node:test';
import assert from 'node:assert/strict';
import { readSession, firstName, phoneOf } from '../src/plan.js';

// كل الأسماء والأرقام هنا وهمية
const yes = (phone, more) => ({ v: 'y', t: 1000, by: 'p', p: phone.slice(-4), ...more });
const make = change => {
  const db = {
    config: {
      cur: 't1',
      terms: [{ id: 't1', name: 'الفصل', start: '2026-12-13', weeks: 3 }, { id: 'i9x', name: 'قديم', start: '2026-08-30', weeks: 9 }],
      programs: [{ id: 'halaqa', name: 'الحلقة', days: [0, 1, 2, 3] }, { id: 'tue', name: 'برنامج الثلاثاء', days: [2] }],
    },
    students: { list: [
      { id: 's1', name: 'عبدالله سالم', phone: '0500000001' },
      { id: 's2', name: 'خالد فهد', phone: '0500000002' },
      { id: 's3', name: 'سعد ناصر', phone: '0500000003' },
      { id: 'old', name: 'منقول', phone: '0500000009', arch: true },
    ] },
    week: { rec: { 'halaqa@3': { s1: 'a', s2: 'p', s3: 'l' } } },
    wa: { ok: { s1: yes('0500000001') } },
  };
  change?.(db);
  return db;
};
const absent = (db, k = 'halaqa@3', w = 'w2') => readSession(db, w, k).absent;

test('تاريخ الجلسة ينحسب من بداية الفصل ورقم الأسبوع واليوم', () => {
  assert.equal(readSession(make(), 'w2', 'halaqa@3').date, '2026-12-23');
  assert.equal(readSession(make(), 'i9x-w1', 'halaqa@0').date, '2026-08-30');
});

test('الغايب اللي وافق ولي أمره جاهز للإرسال باسمه الأول واسم البرنامج', () => {
  const s = readSession(make(), 'w2', 'halaqa@3');
  assert.equal(s.program, 'الحلقة');
  assert.equal(s.full, true);
  assert.deepEqual(s.absent, [{ s: 's1', name: 'عبدالله', phone: '966500000001', why: null, okAt: 1000, okBy: 'p' }]);
});

test('الحاضر والمتأخر والمعتذر والمحروم ما تطلع لهم رسالة', () => {
  assert.deepEqual(absent(make(d => { d.week.rec['halaqa@3'] = { s1: 'e', s2: 'm', s3: 'sh' }; })), []);
});

test('ما يكتمل التحضير إلا إذا تسجّل كل الطلاب غير المؤرشفين', () => {
  assert.equal(readSession(make(d => { delete d.week.rec['halaqa@3'].s2; }), 'w2', 'halaqa@3').full, false);
  assert.equal(readSession(make(d => { d.week.rec['halaqa@3'].old = 'a'; }), 'w2', 'halaqa@3').full, true);
});

test('الطالب المؤرشف ما تطلع له رسالة حتى لو كان مسجّل غايب', () => {
  assert.deepEqual(absent(make(d => { d.week.rec['halaqa@3'] = { s1: 'p', s2: 'p', s3: 'p', old: 'a' }; })), []);
});

test('جلسة لطلاب محددين: الباقين ما يدخلون لا في الاكتمال ولا في الرسائل', () => {
  const s = readSession(make(d => { d.week.only = { 'halaqa@3': ['s2', 's3'] }; d.week.rec['halaqa@3'] = { s1: 'a', s2: 'p', s3: 'p' }; }), 'w2', 'halaqa@3');
  assert.equal(s.full, true);
  assert.deepEqual(s.absent, []);
});

test('سبب عدم الإرسال: ما له جوال، ما وافق، رفض، أو تغيّر رقمه بعد الموافقة', () => {
  const why = change => absent(make(change))[0].why;
  assert.equal(why(d => { d.students.list[0].phone = ''; }), 'phone');
  assert.equal(why(d => { d.wa = null; }), 'ask');
  assert.equal(why(d => { d.wa.ok.s1 = yes('0500000001', { v: 'n' }); }), 'no');
  assert.equal(why(d => { d.students.list[0].phone = '0500000777'; }), 'num');
});

test('الجلسة الملغاة أو الإجازة أو اللي ما تنحسب ما فيها رسائل', () => {
  const live = change => readSession(make(change), 'w2', 'halaqa@3').live;
  assert.equal(live(), true);
  assert.equal(live(d => { d.week.cancel = { 'halaqa@3': true }; }), false);
  assert.equal(live(d => { d.week.nc = { 'halaqa@3': 1 }; }), false);
  assert.equal(live(d => { d.week.holiday = true; }), false);
});

test('جلسة ما لها وجود ترجع فاضية بدل ما ترسل شي', () => {
  assert.equal(readSession(make(), 'w2', 'nope@3'), null);
  assert.equal(readSession(make(), 'w2', 'halaqa@6'), null);
  assert.equal(readSession(make(), 'gone-w2', 'halaqa@3'), null);
  assert.equal(readSession(make(d => { d.config = null; }), 'w2', 'halaqa@3'), null);
});

test('لو المشرف نقل يوم البرنامج هذا الأسبوع، اليوم الجديد هو اللي ينحسب', () => {
  const db = make(d => { d.week.sched = { tue: [4] }; d.week.rec['tue@4'] = { s1: 'a', s2: 'p', s3: 'p' }; });
  assert.equal(readSession(db, 'w2', 'tue@4').date, '2026-12-24');
  assert.equal(readSession(db, 'w2', 'tue@2'), null);
});

test('أسبوع ما انحفظ فيه شي: ما فيه غايبين ولا اكتمال', () => {
  const s = readSession(make(d => { d.week = null; }), 'w2', 'halaqa@3');
  assert.equal(s.full, false);
  assert.deepEqual(s.absent, []);
});

test('الاسم الأول فقط، والأسماء المركبة تبقى كاملة', () => {
  assert.equal(firstName('  سعد   ناصر فهد '), 'سعد');
  assert.equal(firstName('عبد الله سالم'), 'عبد الله');
  assert.equal(firstName('أبو بكر صالح'), 'أبو بكر');
  assert.equal(firstName('سيف الدين عمر'), 'سيف الدين');
  assert.equal(firstName('عبد'), 'عبد');
});

test('رقم الجوال بكل الكتابات المعروفة، والناقص ينرفض', () => {
  for (const p of ['0500000001', '500000001', '966500000001', '+966 50 000 0001', '00966500000001', '9660500000001', '٠٥٠٠٠٠٠٠٠١']) assert.equal(phoneOf(p), '966500000001', p);
  assert.equal(phoneOf('+971 50 123 4567'), '971501234567');
  for (const p of ['', null, '050000', '0112345678', '966112345678', '05000000011111111']) assert.equal(phoneOf(p), '', String(p));
});
