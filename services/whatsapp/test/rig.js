// أدوات التجربة: قاعدة D1 وهمية فوق sqlite، وفايربيس وهمي، وواتساب وهمي. ما فيها أي اتصال برا الجهاز
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { handle, tick } from '../src/service.js';

const SCHEMA = readFileSync(new URL('../schema.sql', import.meta.url), 'utf8');
export const HOOK = 'hook-path-secret-for-tests', VERIFY = 'verify-word-for-tests';

/** نفس واجهة D1 اللي نستخدمها: prepare/bind/all/first/run/batch */
function d1() {
  const db = new DatabaseSync(':memory:');
  db.exec(SCHEMA);
  const stmt = (sql, args = []) => ({
    now: () => db.prepare(sql).all(...args).map(r => ({ ...r })),
    bind: (...a) => stmt(sql, a),
    async all() { return { results: this.now() }; },
    async first() { return this.now()[0] ?? null; },
    async run() { return { meta: { changes: Number(db.prepare(sql).run(...args).changes) } }; },
  });
  return {
    prepare: sql => stmt(sql),
    // دفعة وحدة ما يدخل بينها شي، مثل D1 الحقيقية
    async batch(list) {
      db.exec('BEGIN');
      try {
        const out = list.map(s => ({ results: s.now() }));
        db.exec('COMMIT');
        return out;
      } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
    rows: sql => db.prepare(sql).all().map(r => ({ ...r })),
  };
}

const enc = v => v === null ? { nullValue: null }
  : typeof v === 'boolean' ? { booleanValue: v }
  : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
  : typeof v === 'string' ? { stringValue: v }
  : Array.isArray(v) ? { arrayValue: v.length ? { values: v.map(enc) } : {} }
  : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([a, b]) => [a, enc(b)])) } };

const body = q => new Promise(r => { let s = ''; q.on('data', c => { s += c; }).on('end', () => r(s)); });
const listen = fn => new Promise(r => {
  const s = http.createServer(async (q, p) => {
    const [code, out] = await fn(q, await body(q));
    if (code === 'hang') return;
    p.writeHead(code, { 'content-type': 'application/json' });
    p.end(typeof out === 'string' ? out : JSON.stringify(out));
  });
  s.listen(0, '127.0.0.1', () => { s.unref(); r(s); });
});

export const token = email => ['h', Buffer.from(JSON.stringify({ email })).toString('base64url'), 's'].join('.');

/** يوم الجلسة في كل التجارب: الأربعاء ٢٣ ديسمبر ٢٠٢٦، بتوقيت الرياض */
export const at = (hm, date = '2026-12-23') => Date.parse(`${date}T${hm}:00+03:00`);
export const W = 'w2', K = 'halaqa@3';

export async function rig(t, change) {
  const docs = {
    'meta/access': { admins: ['admin@x.test'], editors: ['ed@x.test'], viewers: ['view@x.test'] },
    'app/config': { cur: 't1', terms: [{ id: 't1', name: 'الفصل', start: '2026-12-13', weeks: 3 }], programs: [{ id: 'halaqa', name: 'الحلقة', days: [0, 1, 2, 3] }] },
    'app/students': { list: [1, 2, 3, 4].map(i => ({ id: 's' + i, name: ['عبدالله سالم', 'خالد فهد', 'سعد ناصر', 'فهد ماجد'][i - 1], phone: '050000000' + i, hl: 'ملاحظة صحية وهمية' })) },
    'app/wa': { ok: Object.fromEntries([1, 2, 3, 4].map(i => ['s' + i, { v: 'y', t: 1000, by: 'p', p: '000' + i }])) },
    'weeks/w2': { rec: { 'halaqa@3': { s1: 'a', s2: 'a', s3: 'p', s4: 'l' } } },
  };
  change?.(docs);
  const fb = { down: false, calls: 0 };
  // نفس رد القاعدة الحقيقية مع قواعد الحماية المنشورة: الغريب ٤٠٣، والدخول الغلط ٤٠١
  const fire = await listen(async (q, text) => {
    fb.calls++;
    if (fb.slow) await new Promise(ok => setTimeout(ok, fb.slow));
    if (fb.down) return [503, { error: { code: 503 } }];
    if (!q.url.endsWith(':batchGet')) return [404, {}];
    let me;
    try { me = JSON.parse(Buffer.from(q.headers.authorization.split('.')[1], 'base64url')).email.toLowerCase(); } catch { return [401, { error: { code: 401, status: 'UNAUTHENTICATED' } }]; }
    const acc = docs['meta/access'], req = JSON.parse(text);
    if (![...acc.admins, ...acc.editors, ...acc.viewers].includes(me)) return [403, { error: { code: 403, status: 'PERMISSION_DENIED' } }];
    return [200, req.documents.map(name => {
      const d = docs[name.split('/documents/')[1]];
      if (!d) return { missing: name, readTime: '2026-12-23T17:00:00Z' };
      return { found: { name, fields: Object.fromEntries(Object.entries(d).filter(([f]) => req.mask.fieldPaths.includes(f)).map(([f, v]) => [f, enc(v)])) }, readTime: '2026-12-23T17:00:00Z' };
    })];
  });
  const wa = { sent: [], next: [] };
  const meta = await listen(async (q, text) => {
    wa.sent.push({ url: q.url, auth: q.headers.authorization, ...JSON.parse(text) });
    const r = wa.next.shift();
    if (typeof r === 'function') await r(JSON.parse(text), 'wamid.' + wa.sent.length);
    else if (r) return r;
    const { to } = JSON.parse(text);
    return [200, { messaging_product: 'whatsapp', contacts: [{ input: to, wa_id: to }], messages: [{ id: 'wamid.' + wa.sent.length }] }];
  });
  t.after(() => { fire.closeAllConnections(); fire.close(); meta.closeAllConnections(); meta.close(); });
  const env = {
    DB: d1(),
    RL: { limit: async () => ({ success: true }) },
    ORIGINS: 'https://site.test',
    FB_URL: `http://127.0.0.1:${fire.address().port}/v1`, FB_PROJECT: 'demo',
    WA_URL: `http://127.0.0.1:${meta.address().port}/v25.0/111/messages`, WA_HEAD: 'Authorization', WA_PRE: 'Bearer ', WA_KEY: 'fake-key',
    WA_PHONE_ID: '111', WA_WABA_ID: '222', WA_TPL: 'ghiyab_1', WA_LANG: 'ar', WA_HOOK: HOOK, WA_VERIFY: VERIFY,
    BOX_KEY: 'box-key-for-tests-only-0123456789abcdef',
  };
  const send = (path, init, now = at('20:15')) => handle(new Request('https://rasael.test' + path, init), env, now);
  const r = {
    env, docs, fb, wa, send,
    async call(path, data, who = 'ed@x.test', now) {
      const res = await send(path, { method: 'POST', headers: { origin: 'https://site.test', ...(who && { authorization: 'Bearer ' + token(who) }) }, body: JSON.stringify(data) }, now);
      return { code: res.status, ...(await res.json()) };
    },
    sync: (now, k = K) => r.call('/sync', { w: W, k }, undefined, now),
    state: now => r.call('/state', { w: W, k: K }, undefined, now),
    go: (now, s) => r.call('/go', { w: W, k: K, s }, undefined, now),
    hold: (now, s) => r.call('/hold', { w: W, k: K, s }, undefined, now),
    set: (data, now) => r.call('/set', data, 'admin@x.test', now),
    async hook(value, { path = HOOK, now, field = 'messages', waba = '222' } = {}) {
      const data = { object: 'whatsapp_business_account', entry: [{ id: waba, changes: [{ value: { messaging_product: 'whatsapp', metadata: { display_phone_number: '966500000000', phone_number_id: '111' }, ...value }, field }] }] };
      return (await send('/w/' + path, { method: 'POST', body: JSON.stringify(data) }, now)).status;
    },
    tick: now => tick(env, now),
    job: s => env.DB.rows(`SELECT * FROM job WHERE s='${s}'`)[0],
    mark: (s, v) => { const x = docs['weeks/w2'].rec['halaqa@3']; if (v) x[s] = v; else delete x[s]; },
  };
  return r;
}

/** الخدمة شغالة وتجدول لحالها */
export async function live(t, change, mode = 'auto') {
  const r = await rig(t, change);
  const s = await r.set({ on: true, mode });
  if (s.code !== 200) throw new Error('set ' + JSON.stringify(s));
  return r;
}
export const brief = v => Object.fromEntries(v.list.map(x => [x.s, x.why ? x.st + ':' + x.why : x.st]));
