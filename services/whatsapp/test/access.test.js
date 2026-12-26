import test from 'node:test';
import assert from 'node:assert/strict';
import { rig, live, W, K, token } from './rig.js';

const S = { w: W, k: K };

test('بدون دخول أو بدخول غلط: ما يمر شي', async t => {
  const r = await rig(t);
  assert.deepEqual(await r.call('/state', S, null), { code: 401, e: 'auth' });
  const res = await r.send('/state', { method: 'POST', headers: { authorization: 'Bearer abc.def.ghi' }, body: JSON.stringify(S) });
  assert.equal(res.status, 401);
  const odd = await r.send('/state', { method: 'POST', headers: { authorization: 'Basic ' + token('ed@x.test') }, body: JSON.stringify(S) });
  assert.equal(odd.status, 401);
});

test('حساب مو من مشرفي الحلقة: مرفوض', async t => {
  const r = await rig(t);
  assert.deepEqual(await r.call('/state', S, 'stranger@x.test'), { code: 403, e: 'role' });
});

test('المطّلع يشوف الحالة، وما يجدول ولا يرسل ولا يوقف', async t => {
  const r = await live(t);
  assert.equal((await r.call('/state', S, 'view@x.test')).code, 200);
  for (const p of ['/sync', '/go', '/hold']) assert.deepEqual(await r.call(p, S, 'view@x.test'), { code: 403, e: 'role' }, p);
  assert.deepEqual(r.env.DB.rows('SELECT * FROM job'), []);
  assert.equal(r.wa.sent.length, 0);
});

test('التشغيل والإيقاف للمشرف الرئيسي فقط', async t => {
  const r = await rig(t);
  assert.deepEqual(await r.call('/set', { on: true }, 'ed@x.test'), { code: 403, e: 'role' });
  assert.equal((await r.call('/set', { on: true }, 'admin@x.test')).on, true);
});

test('الإيميل بحروف كبيرة ينحسب نفس الحساب', async t => {
  const r = await rig(t);
  assert.equal((await r.call('/set', { on: true }, 'Admin@X.test')).code, 200);
});

test('ما ترد إلا على عنوان الموقع نفسه', async t => {
  const r = await rig(t);
  const pre = o => r.send('/sync', { method: 'OPTIONS', headers: { origin: o, 'access-control-request-method': 'POST' } });
  const good = await pre('https://site.test');
  assert.equal(good.status, 204);
  assert.equal(good.headers.get('access-control-allow-origin'), 'https://site.test');
  assert.match(good.headers.get('access-control-allow-headers'), /authorization/);
  assert.equal((await pre('https://evil.test')).headers.get('access-control-allow-origin'), null);
});

test('طلب ناقص أو مشوّه ينرفض قبل ما نقرأ أي بيانات', async t => {
  const r = await live(t), n = r.fb.calls;
  for (const b of [{}, { w: W }, { w: '../x', k: K }, { w: W, k: 'halaqa' }, { w: W, k: K, s: 5 }, { w: 'w'.repeat(80), k: K }]) assert.deepEqual(await r.call('/sync', b), { code: 400, e: 'bad' }, JSON.stringify(b));
  const raw = await r.send('/sync', { method: 'POST', headers: { authorization: 'Bearer ' + token('ed@x.test') }, body: 'x'.repeat(5000) });
  assert.equal(raw.status, 400);
  assert.equal(r.fb.calls, n);
});

test('طلب كبير ما يعلن حجمه: نوقف قراءته من أوله', async t => {
  const r = await rig(t);
  let given = 0;
  const flood = new ReadableStream({ pull(c) { given++; if (given > 200) c.close(); else c.enqueue(new Uint8Array(1000).fill(32)); } });
  const res = await r.send('/sync', { method: 'POST', duplex: 'half', headers: { authorization: 'Bearer ' + token('ed@x.test') }, body: flood });
  assert.equal(res.status, 400);
  assert.ok(given < 10, `قرأ ${given} جزء`);
});

test('صفحة ما لها وجود أو طريقة غلط', async t => {
  const r = await rig(t);
  assert.equal((await r.send('/nope', { method: 'POST', body: '{}' })).status, 404);
  assert.equal((await r.send('/sync')).status, 404);
  assert.equal((await r.send('/')).status, 404);
});

test('الطلبات الكثيرة من مكان واحد توقف مؤقتاً، والعد لكل مكان لحاله', async t => {
  const r = await rig(t), seen = {};
  r.env.RL.limit = async ({ key }) => ({ success: (seen[key] = (seen[key] || 0) + 1) <= 2 });
  const from = ip => r.send('/state', { method: 'POST', headers: { 'cf-connecting-ip': ip, authorization: 'Bearer ' + token('ed@x.test') }, body: JSON.stringify(S) }).then(x => x.status);
  assert.deepEqual([await from('1.1.1.1'), await from('1.1.1.1'), await from('1.1.1.1'), await from('2.2.2.2')], [200, 200, 429, 200]);
});

test('لو قاعدة البيانات ما ترد: خطأ واضح بدون إرسال', async t => {
  const r = await live(t);
  r.fb.down = true;
  assert.deepEqual(await r.call('/go', S), { code: 502, e: 'db' });
  assert.equal(r.wa.sent.length, 0);
});

test('الخطأ الداخلي ما يكشف تفاصيل للي يطلب ولا في السجل', async t => {
  const r = await live(t), lines = [], keep = console.error;
  r.env.DB.prepare = () => { throw new Error('سر 0500000001'); };
  console.error = x => lines.push(String(x));
  try { assert.deepEqual(await r.call('/state', S), { code: 500, e: 'x' }); } finally { console.error = keep; }
  assert.equal(lines.length, 1);
  assert.ok(!lines[0].includes('0500000001'));
});
