import test from 'node:test';
import assert from 'node:assert/strict';
import { live, at, brief, W, K } from './rig.js';

const err = (http, code) => [http, { error: { message: 'x', type: 'OAuthException', code, fbtrace_id: 'f' } }];
const statuses = r => Object.fromEntries(r.env.DB.rows('SELECT s, st, why FROM job ORDER BY s').map(j => [j.s, j.why ? `${j.st}:${j.why}` : j.st]));
const many = n => d => {
  d['app/students'].list = Array.from({ length: n }, (_, i) => ({ id: 'm' + i, name: 'طالب ' + i, phone: '05000001' + String(i).padStart(2, '0') }));
  d['app/wa'].ok = Object.fromEntries(d['app/students'].list.map(s => [s.id, { v: 'y', t: 1, by: 'p', p: s.phone.slice(-4) }]));
  d['weeks/w2'].rec[K] = Object.fromEntries(d['app/students'].list.map(s => [s.id, 'a']));
};

test('قبل الموعد ما ينرسل شي، وعند الموعد تنرسل رسالة وحدة لكل غايب', async t => {
  const r = await live(t);
  await r.sync(at('20:15'));
  await r.tick(at('20:40'));
  assert.equal(r.wa.sent.length, 0);
  await r.tick(at('20:45'));
  assert.deepEqual(r.wa.sent.map(m => m.to).sort(), ['966500000001', '966500000002']);
  assert.deepEqual(statuses(r), { s1: 'sent', s2: 'sent' });
  await r.tick(at('20:50'));
  assert.equal(r.wa.sent.length, 2);
});

test('شكل الرسالة مثل ما تطلبه واتساب: القالب المعتمد مع الاسم والبرنامج واليوم', async t => {
  const r = await live(t, d => { d['weeks/w2'].rec[K].s2 = 'p'; });
  await r.sync(at('20:15'));
  await r.tick(at('20:45'));
  assert.deepEqual(r.wa.sent, [{
    url: '/v25.0/111/messages', auth: 'Bearer fake-key',
    messaging_product: 'whatsapp', recipient_type: 'individual', to: '966500000001', type: 'template',
    template: { name: 'ghiyab_1', language: { code: 'ar' }, components: [{ type: 'body', parameters: [
      { type: 'text', parameter_name: 'name', text: 'عبدالله' },
      { type: 'text', parameter_name: 'program', text: 'الحلقة' },
      { type: 'text', parameter_name: 'day', text: 'الأربعاء ١٤ رجب' }] }] },
    biz_opaque_callback_data: 'w2|halaqa@3|s1',
  }]);
});

test('بعد الإرسال ينمسح الرقم والاسم من الخدمة ويبقى وقت الإرسال', async t => {
  const r = await live(t);
  await r.sync(at('20:15'));
  await r.tick(at('20:45'));
  const j = r.job('s1');
  assert.equal(j.box, null);
  assert.equal(j.at, at('20:45'));
  assert.match(j.mid, /^wamid\./);
});

test('عدد رسائل الشهر يزيد مع كل إرسال، ويبدأ من جديد مع الشهر الجديد', async t => {
  const r = await live(t);
  await r.sync(at('20:15'));
  await r.tick(at('20:45'));
  assert.equal((await r.state(at('21:00'))).month, 2);
  assert.equal((await r.state(at('21:00', '2027-01-01'))).month, 0);
});

test('مرتين بنفس اللحظة: كل رسالة تنرسل مرة وحدة', async t => {
  const r = await live(t);
  await r.sync(at('20:15'));
  await Promise.all([r.tick(at('20:45')), r.tick(at('20:45')), r.go(at('20:45'))]);
  assert.equal(r.wa.sent.length, 2);
});

test('لو تصحّح الغياب قبل الموعد ما تنرسل رسالته', async t => {
  const r = await live(t);
  await r.sync(at('20:15'));
  r.mark('s1', 'e');
  await r.sync(at('20:30'));
  await r.tick(at('20:45'));
  assert.deepEqual(r.wa.sent.map(m => m.to), ['966500000002']);
});

test('لو تصحّح الرقم أو الاسم والرسالة تنتظر: تنرسل بالصحيح', async t => {
  const r = await live(t);
  await r.sync(at('20:15'));
  r.docs['app/students'].list[0] = { id: 's1', name: 'عبدالرحمن سالم', phone: '0555550001' };
  await r.sync(at('20:30'));
  await r.tick(at('20:45'));
  const m = r.wa.sent.find(x => x.to === '966555550001');
  assert.equal(m.template.components[0].parameters[0].text, 'عبدالرحمن');
  assert.ok(!r.wa.sent.some(x => x.to === '966500000001'));
});

test('الخدمة المقفلة ما ترسل حتى لو باقي رسائل', async t => {
  const r = await live(t);
  await r.sync(at('20:15'));
  await r.env.DB.batch([r.env.DB.prepare("DELETE FROM kv WHERE k='on'")]);
  await r.tick(at('20:45'));
  assert.equal(r.wa.sent.length, 0);
});

test('توقف بسبب مشكلة في نفس لحظة الجدولة: الدورة ما ترسل اللي بقى ينتظر', async t => {
  const r = await live(t);
  await r.sync(at('20:15'));
  await r.env.DB.batch([r.env.DB.prepare("INSERT INTO kv (k, v) VALUES ('pause', 'pay')")]);
  await r.tick(at('20:45'));
  assert.equal(r.wa.sent.length, 0);
});

test('آخر الليل وأول الصباح ما ينرسل شي لحاله: ينتظر المشرف', async t => {
  for (const when of [at('23:20'), at('03:00', '2026-12-24')]) {
    const r = await live(t);
    await r.sync(at('20:15'));
    await r.tick(when);
    assert.equal(r.wa.sent.length, 0);
    assert.deepEqual(statuses(r), { s1: 'tap:late', s2: 'tap:late' });
  }
});

test('الموعد عند ١١ بالضبط ينرسل لو تأخرت الخدمة دقايق', async t => {
  const r = await live(t);
  await r.sync(at('22:30'));
  await r.tick(at('23:04'));
  assert.equal(r.wa.sent.length, 2);
});

test('رسالة فات موعدها بأكثر من ثلاث ساعات ما تنرسل لحالها', async t => {
  const r = await live(t);
  await r.sync(at('16:00'));
  await r.tick(at('19:31'));
  assert.deepEqual(statuses(r), { s1: 'tap:late', s2: 'tap:late' });
});

test('كل دورة ترسل ٢٥ كحد أقصى، والباقي في اللي بعدها', async t => {
  const r = await live(t, many(40));
  await r.sync(at('20:15'));
  await r.tick(at('20:45'));
  assert.equal(r.wa.sent.length, 25);
  await r.tick(at('20:50'));
  assert.equal(r.wa.sent.length, 40);
});

test('الحد اليومي يوقف الزايد وينتظر المشرف', async t => {
  const r = await live(t, many(10));
  r.env.DAY_MAX = '6';
  await r.sync(at('20:15'));
  await r.tick(at('20:45'));
  await r.tick(at('20:50'));
  assert.equal(r.wa.sent.length, 6);
  assert.deepEqual(r.env.DB.rows("SELECT why, COUNT(*) AS n FROM job WHERE st='tap' GROUP BY why"), [{ why: 'cap', n: 4 }]);
});

test('رقم ما عليه واتساب: السبب واضح وما تنعاد', async t => {
  const r = await live(t);
  await r.sync(at('20:15'));
  r.wa.next = [err(400, 131026)];
  await r.tick(at('20:45'));
  await r.tick(at('21:30'));
  assert.equal(r.wa.sent.length, 2);
  assert.deepEqual(Object.values(statuses(r)).sort(), ['fail:nowa', 'sent']);
});

test('مشكلة في الربط نفسه توقف الإرسال كله وتنتظر، بدون ما تضيع أي رسالة', async t => {
  for (const [code, why] of [[190, 'key'], [131042, 'pay'], [132001, 'tpl'], [131031, 'acc']]) {
    const r = await live(t, many(12));
    await r.sync(at('20:15'));
    r.wa.next = Array.from({ length: 12 }, () => err(400, code));
    await r.tick(at('20:45'));
    assert.ok(r.wa.sent.length <= 5, `${code}: ${r.wa.sent.length}`);
    assert.deepEqual(r.env.DB.rows('SELECT st, why, COUNT(*) AS n FROM job WHERE box IS NOT NULL GROUP BY st, why'), [{ st: 'tap', why: 'pause', n: 12 }], String(code));
    assert.equal((await r.state(at('20:46'))).pause, why);
    const n = r.wa.sent.length;
    await r.tick(at('20:50'));
    assert.deepEqual(await r.go(at('20:51')), { code: 409, e: 'pause' });
    assert.equal(r.wa.sent.length, n);
  }
});

test('المفتاح الغلط بدون رقم خطأ يوقف الإرسال كله', async t => {
  const r = await live(t);
  await r.sync(at('20:15'));
  r.wa.next = [[401, 'Unauthorized'], [401, 'Unauthorized']];
  await r.tick(at('20:45'));
  assert.equal((await r.state(at('20:46'))).pause, 'key');
});

test('بعد حل المشكلة والاستئناف: المشرف يرسلها بضغطة', async t => {
  const r = await live(t);
  await r.sync(at('20:15'));
  r.wa.next = [err(401, 190), err(401, 190)];
  await r.tick(at('20:45'));
  assert.equal((await r.set({ resume: true })).pause, null);
  assert.deepEqual(brief(await r.go(at('20:55'))), { s1: 'sent', s2: 'sent' });
});

test('زحمة مؤقتة عند واتساب: يعيد المحاولة لاحقاً ثلاث مرات ثم يوقف', async t => {
  const r = await live(t, d => { d['weeks/w2'].rec[K].s2 = 'p'; });
  await r.sync(at('20:15'));
  r.wa.next = [err(429, 130429), err(429, 130429), err(429, 130429)];
  await r.tick(at('20:45'));
  assert.deepEqual(statuses(r), { s1: 'wait' });
  await r.tick(at('20:46'));
  assert.equal(r.wa.sent.length, 1);
  await r.tick(at('20:55'));
  await r.tick(at('21:00'));
  assert.equal(r.wa.sent.length, 2, 'المحاولة الثالثة تنتظر أكثر من الثانية');
  await r.tick(at('21:30'));
  await r.tick(at('22:30'));
  assert.equal(r.wa.sent.length, 3);
  assert.deepEqual(statuses(r), { s1: 'fail:busy' });
});

test('الشركة الوسيطة تقول «طلبات كثيرة» بدون رقم خطأ: زحمة، مو مشكلة في الربط', async t => {
  const r = await live(t);
  await r.sync(at('20:15'));
  r.wa.next = [[429, 'Too many requests']];
  await r.tick(at('20:45'));
  await r.tick(at('20:50'));
  assert.deepEqual(statuses(r), { s1: 'sent', s2: 'sent' });
  assert.equal(r.wa.sent.length, 3);
});

// Dualhook: رقم خطأ من عندها للزحمة، وكلمة إذا ما وصّلت الطلب لواتساب أصلاً (dualhook.com/docs/runtime-api-reference)
for (const [name, reply] of [
  ['زحمة برقم خطأ منها', [429, { error: { code: 2001, message: 'x' } }]],
  ['ما وصّلت الطلب', [503, { error: { code: 'temporarily_unavailable', message: 'x' } }]],
  ['ما وصّلت الطلب، والكلمة برا', [503, { error: { message: 'x' }, code: 'temporarily_unavailable' }]],
]) {
  test('الشركة الوسيطة مشغولة، ' + name + ': يعيد المحاولة ويرسلها مرة وحدة', async t => {
    const r = await live(t, d => { d['weeks/w2'].rec[K].s2 = 'p'; });
    await r.sync(at('20:15'));
    r.wa.next = [reply];
    await r.tick(at('20:45'));
    assert.deepEqual(statuses(r), { s1: 'wait' });
    await r.tick(at('20:50'));
    await r.tick(at('20:55'));
    assert.deepEqual(statuses(r), { s1: 'sent' });
    assert.equal(r.wa.sent.length, 2);
  });
}

test('الشركة الوسيطة تقول فيه مشكلة دفع: يوقف الإرسال، والسبب الدفع مو المفتاح', async t => {
  const r = await live(t);
  await r.sync(at('20:15'));
  r.wa.next = [[402, { error: { message: 'x' } }], [402, { error: { message: 'x' } }]];
  await r.tick(at('20:45'));
  assert.equal((await r.state(at('20:46'))).pause, 'pay');
});

test('مشرفين ضغطوا «أرسلها الحين» بنفس اللحظة: رسالة وحدة لكل غايب', async t => {
  const r = await live(t), batch = r.env.DB.batch;
  // الثاني قرأ الحالة قبل ما ينجدول شي، وما كتب إلا بعد ما خلص الأول كله
  let first = true;
  r.env.DB.batch = async list => {
    if (first) { first = false; await r.go(at('20:15')); }
    return batch(list);
  };
  await r.go(at('20:15'));
  assert.equal(r.wa.sent.length, 2);
  assert.deepEqual(statuses(r), { s1: 'sent', s2: 'sent' });
});

test('لو انقطع الرد وما ندري انرسلت أو لا: ما تنعاد أبداً عشان ما توصل مرتين', async t => {
  const r = await live(t, d => { d['weeks/w2'].rec[K].s2 = 'p'; });
  await r.sync(at('20:15'));
  r.wa.next = [[502, '<html>bad gateway</html>']];
  await r.tick(at('20:45'));
  await r.tick(at('21:30'));
  assert.equal(r.wa.sent.length, 1);
  assert.deepEqual(statuses(r), { s1: 'fail:unk' });
});

test('الانتظار الطويل بدون رد ينحسب نفس الشي', async t => {
  const r = await live(t, d => { d['weeks/w2'].rec[K].s2 = 'p'; });
  r.env.WA_WAIT = '200';
  await r.sync(at('20:15'));
  r.wa.next = [['hang']];
  await r.tick(at('20:45'));
  assert.deepEqual(statuses(r), { s1: 'fail:unk' });
});

test('لو توقفت الخدمة في نص الإرسال: الرسالة العالقة ما تنعاد', async t => {
  const r = await live(t);
  await r.sync(at('20:15'));
  await r.env.DB.batch([r.env.DB.prepare("UPDATE job SET st='sending', ts=? WHERE s='s1'").bind(at('20:45'))]);
  await r.tick(at('20:46'));
  assert.equal(r.job('s1').st, 'sending');
  await r.tick(at('20:56'));
  assert.deepEqual([r.job('s1').st, r.job('s1').why, r.job('s1').box], ['fail', 'unk', null]);
  assert.deepEqual(r.wa.sent.map(m => m.to), ['966500000002']);
});

test('«أرسلها الحين»: تنرسل فوراً وترجع الحالة', async t => {
  const r = await live(t, null, 'tap');
  await r.sync(at('20:15'));
  assert.deepEqual(brief(await r.go(at('20:16'))), { s1: 'sent', s2: 'sent' });
  assert.equal(r.wa.sent.length, 2);
  await r.go(at('20:17'));
  assert.equal(r.wa.sent.length, 2);
});

test('«أرسلها الحين» لطالب واحد ما تمس الباقين، وترجّع اللي أوقفه المشرف', async t => {
  const r = await live(t);
  await r.sync(at('20:15'));
  await r.hold(at('20:16'));
  assert.deepEqual(brief(await r.go(at('20:17'), 's1')), { s1: 'sent', s2: 'off:sup' });
  assert.deepEqual(r.wa.sent.map(m => m.to), ['966500000001']);
});

test('«أرسلها الحين» للكل ما ترجّع اللي أوقفه المشرف', async t => {
  const r = await live(t);
  await r.sync(at('20:15'));
  await r.hold(at('20:16'), 's1');
  assert.deepEqual(brief(await r.go(at('20:17'))), { s1: 'off:sup', s2: 'sent' });
});

test('قبل الإرسال اليدوي نراجع التحضير: اللي تصحّح ما تنرسل له', async t => {
  const r = await live(t, null, 'tap');
  await r.sync(at('20:15'));
  r.mark('s1', 'p');
  await r.go(at('20:20'));
  assert.deepEqual(r.wa.sent.map(m => m.to), ['966500000002']);
});

test('آخر الليل ما ينفع حتى بضغطة المشرف، وترجع تنفع الصبح', async t => {
  const r = await live(t, null, 'tap');
  await r.sync(at('20:15'));
  assert.deepEqual(await r.go(at('23:30')), { code: 409, e: 'night' });
  assert.deepEqual(await r.go(at('06:00', '2026-12-24')), { code: 409, e: 'night' });
  assert.equal(r.wa.sent.length, 0);
  assert.deepEqual(brief(await r.go(at('08:05', '2026-12-24'))), { s1: 'sent', s2: 'sent' });
});

test('«أرسلها الحين» والخدمة مقفلة: ترفض', async t => {
  const r = await live(t);
  await r.set({ on: false });
  assert.deepEqual(await r.go(), { code: 409, e: 'off' });
});

test('لو تصحّح الغياب بعد الإرسال: يبقى ظاهر عشان المشرف يوضح لولي الأمر', async t => {
  const r = await live(t);
  await r.sync(at('20:15'));
  await r.tick(at('20:45'));
  r.mark('s1', 'l');
  const v = await r.sync(at('20:50'));
  assert.deepEqual(v.list.find(x => x.s === 's1'), { s: 's1', st: 'sent', why: null, due: null, at: at('20:45'), gone: true });
  r.mark('s1', 'a');
  await r.sync(at('20:55'));
  await r.tick(at('21:30'));
  assert.equal(r.wa.sent.length, 2);
});

test('الرسالة اللي ما انضغطت تنمسح بياناتها بعد ثلاث أيام، والصفوف القديمة تنحذف', async t => {
  const r = await live(t, null, 'tap');
  await r.sync(at('20:15'));
  await r.tick(at('20:00', '2026-12-26'));
  assert.equal(r.job('s1').st, 'tap');
  await r.tick(at('20:20', '2026-12-26'));
  assert.deepEqual([r.job('s1').st, r.job('s1').why, r.job('s1').box, r.job('s1').pk], ['off', 'old', null, null]);
  await r.tick(at('20:20', '2027-05-10'));
  assert.deepEqual(r.env.DB.rows('SELECT * FROM job'), []);
});

test('التنظيف يشتغل حتى لو الخدمة مقفلة أو موقفة', async t => {
  const r = await live(t, null, 'tap');
  await r.sync(at('20:15'));
  await r.env.DB.batch([r.env.DB.prepare("INSERT INTO kv VALUES ('pause', 'key')")]);
  await r.tick(at('20:20', '2026-12-26'));
  assert.equal(r.job('s1').box, null);
});

test('لو تغيّر مفتاح القفل: الرسالة ما تنرسل غلط، وتطلع كخطأ', async t => {
  const r = await live(t, d => { d['weeks/w2'].rec[K].s2 = 'p'; });
  await r.sync(at('20:15'));
  r.env.BOX_KEY = 'another-key-for-tests-only-0123456789abc';
  await r.tick(at('20:45'));
  assert.equal(r.wa.sent.length, 0);
  assert.deepEqual(statuses(r), { s1: 'fail:box' });
});

test('سجل الخدمة ما ينكتب فيه رقم ولا اسم', async t => {
  const r = await live(t), lines = [], keep = [console.log, console.error];
  console.log = console.error = x => lines.push(String(x));
  try {
    await r.sync(at('20:15'));
    r.wa.next = [err(400, 131026)];
    await r.tick(at('20:45'));
  } finally { [console.log, console.error] = keep; }
  const all = lines.join('\n');
  assert.ok(lines.length > 0);
  for (const x of ['500000001', '500000002', 'عبدالله', 'خالد']) assert.ok(!all.includes(x), x);
});
