// الإرسال: يحجز الرسالة أول، ثم يرسلها. فما تنرسل مرتين حتى لو اشتغلت دورتين بنفس اللحظة
import { openBox } from './box.js';
import { CLEAR, LIVE, settings, sync } from './jobs.js';
import { Oops } from './oops.js';
import { riyadh } from './time.js';
import { post, stopsAll } from './wa.js';

const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR;
const EACH = 25;        // أقصى عدد في الدورة (الخطة المجانية ٥٠ طلب خارجي)
const SIDE = 5;         // كم رسالة مع بعض
const TRIES = 3;

/** من ١١:١٥ الليل إلى ٨ الصبح ما ينرسل شي */
const quiet = now => { const { min } = riyadh(now); return min >= 23 * 60 + 15 || min < 8 * 60; };
const dayStart = now => Date.parse(riyadh(now).date + 'T00:00:00+03:00');

async function flush(env, now, w = null, k = null, s = null) {
  const { DB } = env, scope = "st='wait' AND due<=? AND (? IS NULL OR (w=? AND k=?)) AND (? IS NULL OR s=?)", args = [now, w, w, k, s, s];
  const { n } = await DB.prepare('SELECT COUNT(*) AS n FROM job WHERE at >= ?').bind(dayStart(now)).first(), room = (+env.DAY_MAX || 120) - n;
  if (room <= 0) return DB.prepare(`UPDATE job SET st='tap', why='cap', due=NULL WHERE ${scope}`).bind(...args).run();
  const { results: mine } = await DB.prepare(`UPDATE job SET st='sending', n=n+1, ts=? WHERE id IN (SELECT id FROM job WHERE ${scope} ORDER BY due, id LIMIT ?) RETURNING id, box, n`).bind(now, ...args, Math.min(EACH, room)).all();
  if (!mine.length) return;
  const box = await openBox(env.BOX_KEY), tally = {};
  const save = (j, set, ...v) => DB.prepare(`UPDATE job SET ${set} WHERE id=?`).bind(...v, j.id);
  async function one(j) {
    let data;
    try { data = await box.open(j.id, j.box); } catch { return { j, why: 'box' }; }
    return { j, ...(await post(env, j.id, data)) };
  }
  function result({ j, mid, why }) {
    const word = why || 'sent';
    tally[word] = (tally[word] || 0) + 1;
    // لو سبقتنا حالة أحدث من واتساب (وصلت أو انقرت) تبقى
    if (mid) return save(j, "why=CASE WHEN st='sending' THEN NULL ELSE why END, st=CASE WHEN st='sending' THEN 'sent' ELSE st END, mid=?, at=?, box=NULL, due=NULL, ts=?", mid, now, now);
    if (stopsAll(why)) return save(j, "st='tap', why='pause', due=NULL, ts=?", now);
    if (why === 'busy' && j.n < TRIES) return save(j, "st='wait', due=?, ts=?", now + 5 * MIN * 2 ** (j.n - 1), now);
    return save(j, "st='fail', why=?, box=NULL, due=NULL, ts=?", why, now);
  }
  for (let i = 0; i < mine.length; i += SIDE) {
    const done = await Promise.all(mine.slice(i, i + SIDE).map(one)), stop = done.find(d => stopsAll(d.why))?.why, q = done.map(result);
    if (stop) q.push(...mine.slice(i + SIDE).map(j => result({ j, why: stop })), ...pauseAll(DB, stop));
    await DB.batch(q);
    if (stop) break;
  }
  console.log(JSON.stringify({ ev: 'send', ...tally }));
}

/** مشكلة في الربط: يتوقف كل الإرسال، والمنتظر يبقى للمشرف */
export const pauseAll = (DB, why) => [
  DB.prepare("INSERT INTO kv (k, v) VALUES ('pause', ?) ON CONFLICT (k) DO UPDATE SET v=excluded.v").bind(why),
  DB.prepare("UPDATE job SET st='tap', why='pause', due=NULL WHERE st='wait'"),
];

/** «أرسلها الحين»: نراجع التحضير أول، ثم نرسل المنتظر في هذي الجلسة (أو طالب واحد) */
export async function go(env, sess, conf, now, s = null) {
  if (!conf.on) throw new Oops(409, 'off');
  if (conf.pause) throw new Oops(409, 'pause');
  if (quiet(now)) throw new Oops(409, 'night');
  if (!sess) return;
  await sync(env, sess, conf, now, s);
  await env.DB.prepare(`UPDATE job SET st='wait', why=NULL, due=? WHERE w=? AND k=? AND ${LIVE} AND (? IS NULL OR s=?)`).bind(now, sess.w, sess.k, s, s).run();
  await flush(env, now, sess.w, sess.k, s);
}

/** كل خمس دقايق: تنظيف، ثم إرسال اللي حل موعده */
export async function tick(env, now) {
  // اللي فات موعده بثلاث ساعات ينتظر المشرف. وفي وقت الهدوء كل اللي حل موعده
  const late = quiet(now) ? now : now - 3 * HOUR;
  await env.DB.batch([
    env.DB.prepare("UPDATE job SET st='fail', why='unk', box=NULL, due=NULL, ts=? WHERE st='sending' AND ts<?").bind(now, now - 10 * MIN),
    env.DB.prepare(`UPDATE job SET st='off', why='old', ${CLEAR}, ts=? WHERE ${LIVE} AND ts<?`).bind(now, now - 3 * DAY),
    env.DB.prepare("UPDATE job SET st='tap', why='late', due=NULL WHERE st='wait' AND due<=?").bind(late),
    env.DB.prepare('DELETE FROM job WHERE ts<?').bind(now - 120 * DAY),
  ]);
  const conf = await settings(env);
  if (conf.on && !conf.pause) await flush(env, now);
}
