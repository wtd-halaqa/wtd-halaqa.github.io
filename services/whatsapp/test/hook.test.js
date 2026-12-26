import test from 'node:test';
import assert from 'node:assert/strict';
import { rig, live, at, brief, HOOK, VERIFY, W, K } from './rig.js';

const state = r => ['s1', 's2'].map(s => { const j = r.job(s); return j && (j.why ? `${j.st}:${j.why}` : j.st); });
const mid = (r, s) => r.job(s).mid;
const status = (id, st, more) => ({ statuses: [{ id, status: st, timestamp: '1798307100', recipient_id: '966500000001', recipient_user_id: 'SA.111', ...more }] });
const text = (body, who = { from: '966500000001' }) => ({ contacts: [{ profile: { name: 'ولي أمر وهمي' }, user_id: 'SA.111' }], messages: [{ from_user_id: 'SA.111', id: 'wamid.in', timestamp: '1798307100', type: 'text', text: { body }, ...who }] });
async function sent(t) {
  const r = await live(t);
  await r.sync(at('20:15'));
  await r.tick(at('20:45'));
  return r;
}

test('واتساب يتأكد من عنوان الخدمة بالكلمة السرية فقط', async t => {
  const r = await rig(t), get = (path, word) => r.send(`/w/${path}?hub.mode=subscribe&hub.challenge=77123&hub.verify_token=${word}`);
  const good = await get(HOOK, VERIFY);
  assert.deepEqual([good.status, await good.text()], [200, '77123']);
  assert.equal((await get(HOOK, 'wrong')).status, 403);
  assert.equal((await get('wrong', VERIFY)).status, 404);
  assert.equal((await r.send('/w/')).status, 404);
});

test('القيم انلصقت في Cloudflare ومعها سطر أو مسافة: التأكيد والحالات و«إيقاف» تشتغل', async t => {
  const r = await sent(t);
  for (const k of ['WA_HOOK', 'WA_VERIFY', 'WA_PHONE_ID', 'WA_WABA_ID']) r.env[k] = ` ${r.env[k]}\n`;
  assert.equal((await r.send(`/w/${HOOK}?hub.mode=subscribe&hub.challenge=1&hub.verify_token=${VERIFY}`)).status, 200);
  await r.hook(status(mid(r, 's1'), 'delivered'));
  assert.deepEqual(state(r), ['got', 'sent']);
  await r.hook(text('إيقاف'));
  assert.equal(r.env.DB.rows('SELECT * FROM stop').length, 1);
});

test('عنوان غلط ما يقبل أي حالة ولا كلمة', async t => {
  const r = await sent(t);
  assert.equal(await r.hook(status(mid(r, 's1'), 'read'), { path: 'guess' }), 404);
  assert.equal(await r.hook(text('إيقاف'), { path: 'guess' }), 404);
  assert.deepEqual(state(r), ['sent', 'sent']);
  assert.deepEqual(r.env.DB.rows('SELECT * FROM stop'), []);
});

test('الحالة تتقدم: انرسلت، وصلت، انقرت. وما ترجع لورا لو وصلت الحالات بترتيب غلط', async t => {
  const r = await sent(t), id = mid(r, 's1');
  assert.equal(await r.hook(status(id, 'delivered')), 200);
  assert.deepEqual(state(r), ['got', 'sent']);
  await r.hook(status(id, 'read'));
  await r.hook(status(id, 'delivered'));
  await r.hook(status(id, 'sent'));
  await r.hook(status(id, 'failed', { errors: [{ code: 131026 }] }));
  assert.deepEqual(state(r), ['read', 'sent']);
});

test('وصلت ثم جت «انرسلت» متأخرة: تبقى وصلت', async t => {
  const r = await sent(t), id = mid(r, 's1');
  await r.hook(status(id, 'delivered'));
  await r.hook(status(id, 'sent'));
  assert.deepEqual(state(r), ['got', 'sent']);
});

test('لو رفضها واتساب بعد الإرسال يطلع السبب', async t => {
  const r = await sent(t);
  await r.hook(status(mid(r, 's1'), 'failed', { errors: [{ code: 131026, title: 'Message undeliverable' }] }));
  assert.deepEqual(state(r), ['fail:nowa', 'sent']);
});

test('لو كان الرفض من مشكلة الدفع: يتوقف الإرسال كله والمنتظر يبقى للمشرف', async t => {
  const r = await live(t);
  await r.sync(at('20:15'));
  await r.go(at('20:16'), 's1');
  await r.hook(status(mid(r, 's1'), 'failed', { errors: [{ code: 131042 }] }));
  assert.deepEqual(state(r), ['fail:pay', 'tap:pause']);
  assert.equal((await r.state()).pause, 'pay');
});

test('حالة رقم أو حساب ثاني ما تمس رسائلنا', async t => {
  const r = await sent(t), id = mid(r, 's1');
  await r.hook(status(id, 'read'), { waba: '999' });
  await r.hook({ ...status(id, 'read'), metadata: { phone_number_id: '999' } });
  await r.hook(status(id, 'read'), { field: 'message_echoes' });
  assert.deepEqual(state(r), ['sent', 'sent']);
});

test('حالة وصلت قبل ما نحفظ رقم الرسالة، أو بعد ما انقطع الرد: تنعرف من علامتها', async t => {
  const r = await live(t);
  await r.sync(at('20:15'));
  r.wa.next = [[502, 'x'], [502, 'x']];
  await r.tick(at('20:45'));
  assert.deepEqual(state(r), ['fail:unk', 'fail:unk']);
  await r.hook(status('wamid.late', 'delivered', { biz_opaque_callback_data: `${W}|${K}|s1` }));
  assert.deepEqual(state(r), ['got', 'fail:unk']);
  assert.equal(mid(r, 's1'), 'wamid.late');
  assert.ok(r.job('s1').at > 0);
});

test('كلمة «إيقاف»: توقف المنتظر لهذا الرقم فوراً، وما ينجدول له شي بعدها', async t => {
  const r = await live(t);
  await r.sync(at('20:15'));
  assert.equal(await r.hook(text('إيقاف'), { now: at('20:20') }), 200);
  assert.deepEqual(state(r), ['off:stop', 'wait']);
  assert.equal(r.job('s1').box, null);
  assert.deepEqual(brief(await r.sync(at('20:21'))), { s1: 'no:stop', s2: 'wait' });
  await r.tick(at('20:50'));
  assert.deepEqual(r.wa.sent.map(m => m.to), ['966500000002']);
  assert.ok(!JSON.stringify(r.env.DB.rows('SELECT * FROM stop')).includes('500000001'));
});

test('كتابات «إيقاف» المعروفة كلها تنفهم، والكلام العادي ما ينحسب إيقاف', async t => {
  for (const w of ['ايقاف', 'إيقاف.', ' إِيقاف ', 'إيقـــاف', 'ايقاف الرسائل', 'أوقفوا الرسائل', 'STOP']) {
    const r = await rig(t);
    await r.hook(text(w));
    assert.equal(r.env.DB.rows('SELECT * FROM stop').length, 1, w);
  }
  for (const w of ['السلام عليكم، ابني مريض وما يقدر يحضر', 'وقف', 'لا توقفون الرسائل', 'متى إيقاف التسجيل؟', '']) {
    const r = await rig(t);
    await r.hook(text(w));
    assert.deepEqual(r.env.DB.rows('SELECT * FROM stop'), [], w);
  }
});

test('كلمة «تفعيل» ترجع الرسائل', async t => {
  const r = await live(t);
  await r.hook(text('إيقاف'), { now: at('19:00') });
  await r.hook(text('تفعيل'), { now: at('19:30') });
  assert.deepEqual(brief(await r.sync(at('20:15'))), { s1: 'wait', s2: 'wait' });
});

test('لو رجع ولي الأمر ووافق من صفحته بعد «إيقاف»: ترجع. وتسجيل المشرف ما يكفي', async t => {
  const r = await live(t);
  await r.hook(text('إيقاف'), { now: at('19:00') });
  Object.assign(r.docs['app/wa'].ok.s1, { t: at('19:30'), by: 'ed@x.test' });
  assert.deepEqual(brief(await r.sync(at('20:15'))), { s1: 'no:stop', s2: 'wait' });
  r.docs['app/wa'].ok.s1.by = 'p';
  assert.deepEqual(brief(await r.sync(at('20:16'))), { s1: 'wait', s2: 'wait' });
});

test('لو واتساب أخفى رقم ولي الأمر: كلمة «إيقاف» توصل من معرّفه', async t => {
  const r = await sent(t);
  await r.hook(status(mid(r, 's1'), 'delivered'));
  await r.hook(text('إيقاف', { from: undefined }), { now: at('21:00') });
  assert.equal(r.env.DB.rows('SELECT * FROM stop').length, 1);
  assert.equal((await r.state(at('21:01'))).list.find(x => x.s === 's1').st, 'got');
  r.docs['weeks/w3'] = { rec: { 'halaqa@0': { s1: 'a', s2: 'p', s3: 'p', s4: 'p' } } };
  const v = await r.call('/sync', { w: 'w3', k: 'halaqa@0' }, undefined, at('20:00', '2026-12-27'));
  assert.deepEqual(brief(v), { s1: 'no:stop' });
});

test('معرّف ما نعرفه: ما ينحفظ عنه شي', async t => {
  const r = await rig(t);
  assert.equal(await r.hook(text('إيقاف', { from: undefined, from_user_id: 'SA.999' })), 200);
  assert.deepEqual(r.env.DB.rows('SELECT * FROM stop'), []);
});

test('محادثات الأهالي ما تنحفظ ولا تنكتب في السجل', async t => {
  const r = await sent(t), lines = [], keep = [console.log, console.error], dump = () => JSON.stringify(['job', 'stop', 'uid', 'kv'].map(x => r.env.DB.rows('SELECT * FROM ' + x)));
  const before = dump();
  console.log = console.error = x => lines.push(String(x));
  try {
    await r.hook(text('ابني مريض ورقمي الثاني 0500000088'));
    await r.hook({ messages: [{ from: '966500000001', id: 'wamid.i', type: 'image', image: { id: '5', caption: 'صورة' } }] });
  } finally { [console.log, console.error] = keep; }
  assert.equal(dump(), before);
  assert.deepEqual(lines, []);
});

test('الرد على واتساب يسبق جوابه لنا: وصلت الحالة قبل ما ينتهي طلب الإرسال', async t => {
  const r = await live(t), first = (st, more) => (m, id) => r.hook(status(id, st, { biz_opaque_callback_data: m.biz_opaque_callback_data, ...more }));
  await r.sync(at('20:15'));
  r.wa.next = [first('delivered')];
  await r.go(at('20:16'), 's1');
  r.wa.next = [first('failed', { errors: [{ code: 131026 }] })];
  await r.go(at('20:17'), 's2');
  assert.deepEqual(state(r), ['got', 'fail:nowa']);
});

test('واتساب يعيد نفس الرسالة أحياناً: «إيقاف» القديمة ما تلغي موافقة جت بعدها', async t => {
  const r = await live(t), old = text('إيقاف', { from: '966500000001', timestamp: String(at('19:00') / 1000) });
  await r.hook(old, { now: at('19:00') });
  Object.assign(r.docs['app/wa'].ok.s1, { t: at('19:30'), by: 'p' });
  await r.hook(old, { now: at('20:00') });
  assert.deepEqual(brief(await r.sync(at('20:15'))), { s1: 'wait', s2: 'wait' });
});

test('«إيقاف» مرة ثانية بعد الموافقة: آخر كلام هو المعتبر', async t => {
  const r = await live(t), say = (hm, now = hm) => r.hook(text('إيقاف', { from: '966500000001', timestamp: String(at(hm) / 1000) }), { now: at(now) });
  await say('19:00');
  Object.assign(r.docs['app/wa'].ok.s1, { t: at('19:30'), by: 'p' });
  await say('19:45');
  await say('19:00', '20:00');
  assert.deepEqual(brief(await r.sync(at('20:15'))), { s1: 'no:stop', s2: 'wait' });
});

test('نوع ثاني من التنبيهات في نفس الطلب: ما ينحسب كلام من ولي الأمر', async t => {
  const r = await rig(t), metadata = { phone_number_id: '111' };
  const changes = [{ field: 'messages', value: { metadata } }, { field: 'smb_message_echoes', value: { metadata, ...text('إيقاف') } }];
  assert.equal((await r.send('/w/' + HOOK, { method: 'POST', body: JSON.stringify({ entry: [{ id: '222', changes }] }) })).status, 200);
  assert.deepEqual(r.env.DB.rows('SELECT * FROM stop'), []);
});

test('قبل ما يكتمل الربط: عنوان واتساب مقفل بأي مسار', async t => {
  const r = await rig(t);
  delete r.env.WA_HOOK;
  for (const path of ['', 'undefined', HOOK]) assert.equal((await r.send(`/w/${path}?hub.challenge=1&hub.verify_token=${VERIFY}`)).status, 404, path);
});

// بعض الشركات تطلب العنوان وكلمة التأكيد قبل ربط الرقم، وواتساب يتأكد وقتها ونحن ما نعرف رقم الحساب ولا الجوال
test('التأكيد يشتغل قبل ما ينربط الرقم، واللي يوصل وقتها ما يسوي شي', async t => {
  const r = await rig(t), get = word => r.send(`/w/${HOOK}?hub.mode=subscribe&hub.challenge=77123&hub.verify_token=${word}`);
  for (const k of ['WA_URL', 'WA_KEY', 'WA_PHONE_ID', 'WA_WABA_ID']) r.env[k] = '';
  const good = await get(VERIFY);
  assert.deepEqual([good.status, await good.text()], [200, '77123']);
  assert.equal((await get('wrong')).status, 403);
  assert.equal(await r.hook(text('إيقاف')), 200);
  assert.equal(await r.hook({ ...text('إيقاف'), metadata: { phone_number_id: '' } }, { waba: '' }), 200);
  assert.deepEqual(r.env.DB.rows('SELECT * FROM stop'), []);
});

test('كلام غير مفهوم أو كبير جداً: يرد تمام بدون ما يسوي شي', async t => {
  const r = await rig(t), post = b => r.send('/w/' + HOOK, { method: 'POST', body: b }).then(x => x.status);
  assert.equal(await post('{"field":"messages"'), 200);
  assert.equal(await post(''), 200);
  assert.equal(await post('{"entry":[{"id":"222","changes":[{"field":"messages"}]}]}'), 200);
  assert.equal(await post(JSON.stringify({ x: 'ا'.repeat(1.2e6), ...JSON.parse('{"entry":[{"id":"222","changes":[{"field":"messages","value":{"metadata":{"phone_number_id":"111"},"messages":[{"from":"966500000001","type":"text","text":{"body":"stop"}}]}}]}]}') })), 200);
  assert.deepEqual(r.env.DB.rows('SELECT * FROM stop'), []);
});

test('لو تعطلت قاعدة الخدمة: نطلب من واتساب يعيد، عشان ما تضيع كلمة «إيقاف»', async t => {
  const r = await rig(t), keep = console.error, lines = [];
  console.error = x => lines.push(String(x));
  const batch = r.env.DB.batch;
  r.env.DB.batch = async () => { throw new Error('down'); };
  try { assert.equal(await r.hook(text('إيقاف')), 500); } finally { console.error = keep; }
  assert.deepEqual(lines, ['{"ev":"error","at":"/w","name":"Error"}'], 'العطل ينكتب بدون العنوان السري');
  r.env.DB.batch = batch;
  assert.equal(await r.hook(text('إيقاف')), 200);
  assert.equal(r.env.DB.rows('SELECT * FROM stop').length, 1);
});

test('رسالة ناقصة ما توقف الخدمة، وإلا واتساب يعيد إرسالها أيام', async t => {
  const r = await live(t);
  for (const x of [{ type: 'text' }, { type: 'text', text: {} }, { type: 'text', text: { body: null } }, {}]) assert.equal(await r.hook({ messages: [{ from: '966500000001', id: 'x', timestamp: '1', ...x }] }), 200, JSON.stringify(x));
  assert.deepEqual(r.env.DB.rows('SELECT * FROM stop'), []);
});
