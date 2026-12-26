// دورة حياة الرسالة: تنجدول، تنتظر، تنلغي. والحقيقة دايم من بيانات الموقع
import { openBox } from './box.js';
import { riyadh, dayLabel, daysBetween } from './time.js';

const WAIT = 30 * 60e3;         // نص ساعة للتصحيح
const LAST = 23 * 60;           // آخر موعد يتجدول لحاله
const KEEP = 2;                 // بعد يومين من الجلسة ما تطلع رسائل جديدة
export const LIVE = "st IN ('wait','tap')";
export const CLEAR = 'box=NULL, pk=NULL, due=NULL';

export const linked = env => ['WA_URL', 'WA_HEAD', 'WA_KEY', 'WA_PHONE_ID', 'WA_WABA_ID', 'WA_TPL', 'WA_LANG', 'WA_HOOK', 'WA_VERIFY', 'BOX_KEY'].every(k => env[k]);

export async function settings(env) {
  const { results } = await env.DB.prepare('SELECT k, v FROM kv').all(), m = Object.fromEntries(results.map(r => [r.k, r.v])), ok = linked(env);
  return { on: ok && m.on === '1', mode: m.mode === 'auto' ? 'auto' : 'tap', linked: ok, pause: m.pause || null };
}

export async function change(env, { on, mode, resume }, now) {
  const put = (k, v) => env.DB.prepare('INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v').bind(k, v), q = [];
  if (on !== undefined) q.push(put('on', on ? '1' : '0'));
  if (on === false) q.push(env.DB.prepare(`UPDATE job SET st='off', why='set', ${CLEAR}, ts=? WHERE ${LIVE}`).bind(now));
  if (mode) q.push(put('mode', mode));
  if (mode === 'tap') q.push(env.DB.prepare("UPDATE job SET st='tap', why='try', due=NULL, ts=? WHERE st='wait'").bind(now));
  if (resume) q.push(env.DB.prepare("DELETE FROM kv WHERE k='pause'"));
  await env.DB.batch(q);
}

async function jobsOf(env, { w, k }) {
  const { results } = await env.DB.prepare('SELECT s, st, why, due, at FROM job WHERE w=? AND k=?').bind(w, k).all();
  return new Map(results.map(j => [j.s, j]));
}

/** يضيف بصمة رقم كل غايب، ومن طلب «إيقاف» يصير سببه stop. وموافقة ولي الأمر نفسه بعد الإيقاف ترجعها */
async function marks(env, box, absent) {
  for (const a of absent) a.pk ??= a.phone ? await box.mark(a.phone) : null;
  const { results } = await env.DB.prepare('SELECT p, ts FROM stop WHERE p IN (SELECT value FROM json_each(?))').bind(JSON.stringify(absent.map(a => a.pk).filter(Boolean))).all();
  const stop = new Map(results.map(r => [r.p, r.ts]));
  for (const a of absent) if (!a.why && stop.has(a.pk) && !(a.okBy === 'p' && a.okAt > stop.get(a.pk))) a.why = 'stop';
}

const outside = (sess, now) => { const age = daysBetween(sess.date, riyadh(now).date); return age < 0 ? 'soon' : age > KEEP ? 'old' : null; };

function opening(sess, conf, now) {
  const { date, min } = riyadh(now);
  if (conf.pause) return ['tap', 'pause', null];
  if (conf.mode !== 'auto') return ['tap', 'try', null];
  if (date !== sess.date || min + 30 > LAST) return ['tap', 'late', null];
  return ['wait', null, now + WAIT];
}

const waiting = j => j.st === 'wait' || j.st === 'tap';

/** غايبين الجلسة الحين ورسائلها، و q تلغي المنتظر اللي ما عاد يطابق التحضير */
async function match(env, sess, now) {
  const box = await openBox(env.BOX_KEY), absent = sess.live ? sess.absent : [], jobs = await jobsOf(env, sess);
  await marks(env, box, absent);
  const here = new Map(absent.map(a => [a.s, a])), idOf = s => `${sess.w}|${sess.k}|${s}`, q = [];
  for (const j of jobs.values()) {
    const a = here.get(j.s), why = a ? a.why : 'chg';
    if (why && waiting(j)) q.push(env.DB.prepare(`UPDATE job SET st='off', why=?, ${CLEAR}, ts=? WHERE id=? AND ${LIVE}`).bind(why, now, idOf(j.s)));
  }
  return { box, absent, jobs, idOf, q };
}

/** إلغاء بس، بدون إضافة. فأي مشرف يفتح الجلسة يوقف رسالة تصحّح غيابها من جهاز ثاني ما كلّمنا */
export async function tidy(env, sess, now) {
  const { q } = await match(env, sess, now);
  if (q.length) await env.DB.batch(q);
}

/** يطابق الرسائل المنتظرة مع التحضير الحالي، ويرجع الطلاب اللي انضافت رسائلهم. again: طالب أوقفه المشرف ويبغى يرجعه */
export async function sync(env, sess, conf, now, again) {
  const { box, absent, jobs, idOf, q } = await match(env, sess, now), add = [];
  const fresh = sess.full && !outside(sess, now), day = dayLabel(sess.date), [st, why, due] = opening(sess, conf, now);
  for (const a of absent) {
    if (a.why) continue;
    const j = jobs.get(a.s), id = idOf(a.s), old = j && waiting(j);
    if (!old && !(fresh && (!j || (j.st === 'off' && (j.why !== 'sup' || again === a.s))))) continue;
    const body = await box.lock(id, [a.phone, a.name, sess.program, day]);
    if (!old) add.push(a.s);
    // المنتظرة نجدد بياناتها فقط (لو تصحّح الاسم أو الرقم)، وموعدها يبقى
    q.push(old ? env.DB.prepare(`UPDATE job SET box=?, pk=? WHERE id=? AND ${LIVE}`).bind(body, a.pk, id)
      : env.DB.prepare(`INSERT INTO job (id, w, k, s, st, why, due, box, pk, ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT (id) DO UPDATE SET st=excluded.st, why=excluded.why, due=excluded.due, box=excluded.box, pk=excluded.pk, n=0, ts=excluded.ts WHERE job.st='off'`)
        .bind(id, sess.w, sess.k, a.s, st, why, due, body, a.pk, now));
  }
  if (q.length) await env.DB.batch(q);
  return add;
}

/** الجلسة انشالت من الجدول كله: ما يبقى لها رسالة تنتظر */
export async function drop(env, { w, k }, now) {
  await env.DB.prepare(`UPDATE job SET st='off', why='chg', ${CLEAR}, ts=? WHERE w=? AND k=? AND ${LIVE}`).bind(now, w, k).run();
}

export async function hold(env, sess, now, s) {
  await env.DB.prepare(`UPDATE job SET st='off', why='sup', ${CLEAR}, ts=? WHERE w=? AND k=? AND ${LIVE} AND (? IS NULL OR s=?)`).bind(now, sess.w, sess.k, s ?? null, s ?? null).run();
}

const monthStart = now => Date.parse(riyadh(now).date.slice(0, 8) + '01T00:00:00+03:00');

/** اللي يشوفه الموقع: إعدادات الخدمة، ومعها حالة كل غايب إذا انطلبت جلسة */
export async function view(env, conf, now, sess) {
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM job WHERE at >= ?').bind(monthStart(now)).first(), out = { ...conf, month: n };
  if (sess === undefined) return out;
  Object.assign(out, { date: sess?.date ?? null, live: !!sess?.live, full: !!sess?.full, list: [] });
  if (!sess || !conf.on) return out;
  const jobs = await jobsOf(env, sess), absent = sess.live ? sess.absent : [];
  await marks(env, await openBox(env.BOX_KEY), absent);
  const none = !sess.full ? 'open' : outside(sess, now) || 'new';
  for (const a of absent) {
    const j = jobs.get(a.s), done = j && !['wait', 'tap', 'off'].includes(j.st);
    if (j && (done || (!a.why && (j.st !== 'off' || j.why === 'sup')))) out.list.push(j);
    else out.list.push({ s: a.s, st: 'no', why: a.why || none, due: null, at: null });
  }
  const still = new Set(absent.map(a => a.s));
  // انرسلت له ثم تصحّح غيابه: الموقع يقترح على المشرف رسالة توضيح
  for (const j of jobs.values()) if (!still.has(j.s) && ['sending', 'sent', 'got', 'read'].includes(j.st)) out.list.push({ ...j, gone: true });
  return out;
}
