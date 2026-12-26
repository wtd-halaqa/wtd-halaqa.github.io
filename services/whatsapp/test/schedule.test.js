import test from 'node:test';
import assert from 'node:assert/strict';
import { rig, live, at, brief, W, K } from './rig.js';

test('الخدمة مقفلة من البداية: ما تجدول ولا ترسل', async t => {
  const r = await rig(t);
  const v = await r.sync();
  assert.equal(v.on, false);
  assert.deepEqual(v.list, []);
  assert.deepEqual(r.env.DB.rows('SELECT * FROM job'), []);
});

test('بعد اكتمال التحضير: رسالة لكل غايب بعد نص ساعة', async t => {
  const r = await live(t);
  const v = await r.sync(at('20:15'));
  assert.deepEqual(v.list, [{ s: 's1', st: 'wait', why: null, due: at('20:45'), at: null }, { s: 's2', st: 'wait', why: null, due: at('20:45'), at: null }]);
  assert.equal(v.full, true);
  assert.equal(v.date, '2026-12-23');
});

test('المحفوظ في الخدمة ما فيه رقم ولا اسم مكشوف', async t => {
  const r = await live(t);
  await r.sync();
  const all = JSON.stringify([r.env.DB.rows('SELECT * FROM job'), r.env.DB.rows('SELECT * FROM kv')]);
  for (const x of ['500000001', 'عبدالله', 'خالد', 'الحلقة', 'ed@x.test']) assert.ok(!all.includes(x), x);
});

test('قبل اكتمال التحضير ما ينجدول شي', async t => {
  const r = await live(t);
  r.mark('s4');
  assert.deepEqual(brief(await r.sync()), { s1: 'no:open', s2: 'no:open' });
});

test('الأسبوع التجريبي: كل رسالة تنتظر ضغطة المشرف', async t => {
  const r = await live(t, null, 'tap');
  assert.deepEqual(brief(await r.sync()), { s1: 'tap:try', s2: 'tap:try' });
});

test('إعادة الحفظ ما تأخر الموعد ولا تكرر الرسالة', async t => {
  const r = await live(t);
  await r.sync(at('20:15'));
  const v = await r.sync(at('20:40'));
  assert.deepEqual(v.list.map(x => x.due), [at('20:45'), at('20:45')]);
  assert.equal(r.env.DB.rows('SELECT * FROM job').length, 2);
});

test('لو تصحّح الغياب قبل الموعد: تلغى رسالته وينمسح رقمه من الخدمة', async t => {
  const r = await live(t);
  await r.sync(at('20:15'));
  r.mark('s1', 'l');
  assert.deepEqual(brief(await r.sync(at('20:20'))), { s2: 'wait' });
  const j = r.job('s1');
  assert.deepEqual([j.st, j.why, j.box, j.pk], ['off', 'chg', null, null]);
});

test('لو رجع وسجّله غايب بعد التصحيح: ينتظر نص ساعة جديدة', async t => {
  const r = await live(t);
  await r.sync(at('20:15'));
  r.mark('s1', 'l'); await r.sync(at('20:20'));
  r.mark('s1', 'a');
  assert.equal((await r.sync(at('20:25'))).list[0].due, at('20:55'));
});

test('لو انمسحت حالة طالب ثاني بعد الاكتمال: الرسائل المنتظرة تبقى', async t => {
  const r = await live(t);
  await r.sync(at('20:15'));
  r.mark('s4');
  assert.deepEqual(brief(await r.sync(at('20:16'))), { s1: 'wait', s2: 'wait' });
});

test('إلغاء الجلسة أو تحويلها إجازة يلغي رسائلها', async t => {
  const r = await live(t);
  await r.sync();
  r.docs['weeks/w2'].cancel = { [K]: true };
  const v = await r.sync();
  assert.equal(v.live, false);
  assert.deepEqual(v.list, []);
  assert.deepEqual(r.env.DB.rows('SELECT DISTINCT st, why, box FROM job'), [{ st: 'off', why: 'chg', box: null }]);
});

test('لو انشال يوم الجلسة من الأسبوع: تلغى رسائلها', async t => {
  const r = await live(t);
  await r.sync();
  r.docs['weeks/w2'].sched = { halaqa: [0, 1, 2] };
  const v = await r.sync();
  assert.deepEqual([v.date, v.live, v.list], [null, false, []]);
  assert.deepEqual(r.env.DB.rows('SELECT DISTINCT st, why, box FROM job'), [{ st: 'off', why: 'chg', box: null }]);
});

test('لو أرسلها المشرف بنفسه من جواله: ما تنرسل مرة ثانية', async t => {
  const r = await live(t);
  await r.sync();
  r.docs['weeks/w2'].sent = { [K]: { s1: 1766500000000 } };
  assert.deepEqual(brief(await r.sync()), { s1: 'no:man', s2: 'wait' });
  assert.equal(r.job('s1').box, null);
});

test('آخر الليل ما ينجدول إرسال تلقائي، ينتظر المشرف', async t => {
  const r = await live(t);
  assert.deepEqual(brief(await r.sync(at('22:30'))), { s1: 'wait', s2: 'wait' });
  const q = await live(t);
  assert.deepEqual(brief(await q.sync(at('22:31'))), { s1: 'tap:late', s2: 'tap:late' });
});

test('لو وصل التحضير اليوم الثاني: ينتظر موافقة المشرف', async t => {
  const r = await live(t);
  assert.deepEqual(brief(await r.sync(at('09:00', '2026-12-24'))), { s1: 'tap:late', s2: 'tap:late' });
});

test('الجلسات القديمة والجاية ما تطلع لها رسائل', async t => {
  const r = await live(t);
  assert.deepEqual(brief(await r.sync(at('20:00', '2026-12-26'))), { s1: 'no:old', s2: 'no:old' });
  assert.deepEqual(brief(await r.sync(at('20:00', '2026-12-22'))), { s1: 'no:soon', s2: 'no:soon' });
  assert.deepEqual(r.env.DB.rows('SELECT * FROM job'), []);
});

test('اللي ما وافق أو ما له جوال: السبب واضح وما تنجدول رسالته', async t => {
  const r = await live(t, d => { delete d['app/wa'].ok.s1; d['app/students'].list[1].phone = ''; });
  assert.deepEqual(brief(await r.sync()), { s1: 'no:ask', s2: 'no:phone' });
  assert.deepEqual(r.env.DB.rows('SELECT * FROM job'), []);
});

test('لو سحب ولي الأمر موافقته والرسالة تنتظر: تلغى', async t => {
  const r = await live(t);
  await r.sync();
  r.docs['app/wa'].ok.s1.v = 'n';
  assert.deepEqual(brief(await r.sync()), { s1: 'no:no', s2: 'wait' });
  assert.equal(r.job('s1').box, null);
});

test('لو وافق بعد ما اكتمل التحضير: تنجدول رسالته', async t => {
  const r = await live(t, d => { d['app/wa'].ok.s1.v = 'n'; });
  await r.sync(at('20:15'));
  r.docs['app/wa'].ok.s1.v = 'y';
  assert.deepEqual(brief(await r.sync(at('20:20'))), { s1: 'wait', s2: 'wait' });
});

test('مشاهدة الحالة ما تغيّر شي', async t => {
  const r = await live(t);
  assert.deepEqual(brief(await r.state()), { s1: 'no:new', s2: 'no:new' });
  assert.deepEqual(r.env.DB.rows('SELECT * FROM job'), []);
  await r.sync();
  assert.deepEqual(brief(await r.state()), { s1: 'wait', s2: 'wait' });
});

test('الحالة بدون جلسة: إعدادات الخدمة فقط', async t => {
  const r = await live(t);
  assert.deepEqual(await r.call('/state', {}), { code: 200, on: true, mode: 'auto', linked: true, pause: null, month: 0 });
});

test('المشرف يوقف رسالة واحدة أو رسائل الجلسة كلها، وتبقى موقفة', async t => {
  const r = await live(t);
  await r.sync();
  assert.deepEqual(brief(await r.hold(undefined, 's1')), { s1: 'off:sup', s2: 'wait' });
  assert.deepEqual(brief(await r.sync()), { s1: 'off:sup', s2: 'wait' });
  assert.deepEqual(brief(await r.hold()), { s1: 'off:sup', s2: 'off:sup' });
  assert.equal(r.job('s2').box, null);
});

test('إيقاف الخدمة يلغي كل الرسائل المنتظرة فوراً', async t => {
  const r = await live(t);
  await r.sync();
  assert.equal((await r.set({ on: false })).on, false);
  assert.deepEqual(r.env.DB.rows('SELECT DISTINCT st, why, box, pk FROM job'), [{ st: 'off', why: 'set', box: null, pk: null }]);
});

test('الرجوع للتجريبي يحوّل المنتظر إلى ضغطة المشرف', async t => {
  const r = await live(t);
  await r.sync();
  await r.set({ mode: 'tap' });
  assert.deepEqual(brief(await r.state()), { s1: 'tap:try', s2: 'tap:try' });
});

test('ما ينفتح التشغيل قبل ما يكتمل ربط واتساب', async t => {
  const r = await rig(t);
  delete r.env.WA_KEY;
  assert.deepEqual(await r.set({ on: true }), { code: 409, e: 'link' });
  assert.equal((await r.state()).linked, false);
});

test('إعداد غلط ينرفض', async t => {
  const r = await rig(t);
  for (const b of [{}, { on: 'yes' }, { mode: 'fast' }]) assert.deepEqual(await r.set(b), { code: 400, e: 'bad' }, JSON.stringify(b));
});

test('الموقع يعرف وش اللي انجدول الحين بس، عشان ما يكرره في السجل', async t => {
  const r = await live(t);
  assert.deepEqual((await r.sync(at('20:15'))).add, ['s1', 's2']);
  assert.deepEqual((await r.sync(at('20:20'))).add, []);
  r.mark('s1', 'l'); await r.sync(at('20:21'));
  r.mark('s1', 'a');
  assert.deepEqual((await r.sync(at('20:22'))).add, ['s1']);
});

test('تصحّح الغياب من جهاز ما كلّم الخدمة: تلغى أول ما أي مشرف يفتح الجلسة', async t => {
  const r = await live(t);
  await r.sync(at('20:15'));
  r.mark('s1', 'l');
  const v = await r.call('/state', { w: W, k: K }, 'view@x.test', at('20:20'));
  assert.deepEqual(v.list, [{ s: 's2', st: 'wait', why: null, due: at('20:45'), at: null }]);
  const j = r.job('s1');
  assert.deepEqual([j.st, j.why, j.box, j.pk], ['off', 'chg', null, null]);
});

test('فتح الجلسة ما يضيف رسائل، ولا يأخر موعد الموجود', async t => {
  const r = await live(t);
  await r.sync(at('20:15'));
  r.mark('s3', 'a');
  assert.deepEqual(brief(await r.state(at('20:20'))), { s1: 'wait', s2: 'wait', s3: 'no:new' });
  assert.equal(r.job('s3'), undefined);
  assert.equal(r.job('s1').due, at('20:45'));
});

test('انشالت الجلسة من الجدول: فتحها يلغي رسائلها', async t => {
  const r = await live(t);
  await r.sync(at('20:15'));
  r.docs['weeks/w2'].sched = { halaqa: [0, 1] };
  await r.state(at('20:20'));
  assert.deepEqual([r.job('s1').st, r.job('s2').st], ['off', 'off']);
});

test('قراءة تأخرت كثير ما نعتمدها، لأن التحضير ممكن تصحّح أثناءها', async t => {
  const r = await live(t);
  r.env.DB_WAIT = '60';
  r.fb.slow = 400;
  assert.deepEqual(await r.sync(at('20:15')), { code: 502, e: 'db' });
  assert.deepEqual(r.env.DB.rows('SELECT * FROM job'), []);
});
