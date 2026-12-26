// اللي يوصلنا من واتساب: حالة رسائلنا، وكلمة «إيقاف». وغيرها (محادثات الأهالي) ما ينحفظ ولا ينكتب في السجل.
// ما نقدر نتحقق من توقيع واتساب، لأن سره عند الشركة الوسيطة. فالحماية عنوان سري طويل، ورقم الحساب والجوال،
// وأقصى ما يسويه الواصل: يحدّث حالة رسالة أرسلناها، أو يوقف الرسائل عن رقم.
import { openBox } from './box.js';
import { CLEAR, LIVE, linked } from './jobs.js';
import { Oops, readText } from './oops.js';
import { pauseAll } from './send.js';
import { reason, stopsAll } from './wa.js';

const MAX = 256e3;
const STOP = new Set(['ايقاف', 'ايقاف الرسائل', 'اوقف', 'اوقفوا', 'اوقفوا الرسائل', 'stop']);
const START = new Set(['تفعيل', 'start']);
const STEP = { sent: ['sent', 2], delivered: ['got', 3], read: ['read', 4] };
const RANK = "CASE st WHEN 'read' THEN 4 WHEN 'got' THEN 3 WHEN 'sent' THEN 2 ELSE 1 END";

/** بدون تشكيل ولا مد ولا همزات ولا علامات، عشان كل كتابات الكلمة تنفهم */
const plain = text => text.normalize('NFKC').replace(/[\p{M}ـ]/gu, '').replace(/[أإآ]/g, 'ا').replace(/[^\p{L}]+/gu, ' ').trim().toLowerCase();

async function status({ DB }, box, now, x) {
  // رسالتنا برقمها، أو بعلامتها إذا وصلت الحالة قبل ما نعرف الرقم
  const mid = String(x.id), mine = '(mid=? OR id=?)', key = [mid, String(x.biz_opaque_callback_data ?? '')], q = [];
  if (Object.hasOwn(STEP, x.status)) {
    const [st, rank] = STEP[x.status];
    q.push(DB.prepare(`UPDATE job SET st=?, why=NULL, mid=?, at=COALESCE(at, ?), box=NULL, due=NULL, ts=? WHERE ${mine} AND st IN ('sending','sent','got','fail') AND ${RANK}<?`).bind(st, mid, now, now, ...key, rank));
  } else if (x.status === 'failed') {
    const why = reason(x.errors?.[0]?.code);
    q.push(DB.prepare(`UPDATE job SET st='fail', why=?, mid=?, box=NULL, due=NULL, ts=? WHERE ${mine} AND st IN ('sending','sent')`).bind(why, mid, now, ...key));
    if (stopsAll(why)) q.push(...pauseAll(DB, why));
  }
  if (x.recipient_user_id) q.push(DB.prepare(`INSERT INTO uid (u, p) SELECT ?, pk FROM job WHERE ${mine} AND pk IS NOT NULL ON CONFLICT (u) DO UPDATE SET p=excluded.p`).bind(await box.mark(x.recipient_user_id), ...key));
  return q;
}

async function message({ DB }, box, now, x) {
  const word = plain(String(x.text?.body ?? '')), stop = STOP.has(word);
  if (!stop && !START.has(word)) return [];
  // رقمه إذا كان ظاهر، والرقم اللي نعرفه من معرّفه
  const who = x.from ? [await box.mark(x.from)] : [];
  if (x.from_user_id) who.push(...(await DB.prepare('SELECT p FROM uid WHERE u=?').bind(await box.mark(x.from_user_id)).all()).results.map(r => r.p));
  const list = JSON.stringify(who), theirs = 'IN (SELECT value FROM json_each(?))';
  if (!stop) return [DB.prepare(`DELETE FROM stop WHERE p ${theirs}`).bind(list)];
  return [
    // وقت كتابتها هو المعتبر، لأن واتساب ممكن يعيد توصيل القديم
    DB.prepare('INSERT INTO stop (p, ts) SELECT value, ? FROM json_each(?) WHERE true ON CONFLICT (p) DO UPDATE SET ts=MAX(ts, excluded.ts)').bind(Math.min(now, x.timestamp * 1000 || now), list),
    DB.prepare(`UPDATE job SET st='off', why='stop', ${CLEAR}, ts=? WHERE ${LIVE} AND pk ${theirs}`).bind(now, list),
  ];
}

/** القيم تنلصق باليد في Cloudflare، فممكن يدخل معها سطر أو مسافة. وبدون هذا تضيع كلمة «إيقاف» وما ندري */
const pasted = (env, k) => env[k].trim();

async function changes(env, box, text, now) {
  // واتساب يرسل أنواع كثيرة ما تهمنا، فما نفتح إلا اللي فيه رسائل
  if (!text || !/"field"\s*:\s*"messages"/.test(text)) return [];
  let data;
  try { data = JSON.parse(text); } catch { return []; }
  const q = [], waba = pasted(env, 'WA_WABA_ID'), phone = pasted(env, 'WA_PHONE_ID'), ours = (data.entry || []).filter(e => e.id === waba).flatMap(e => e.changes || []);
  for (const { field, value } of ours) {
    if (field !== 'messages' || value?.metadata?.phone_number_id !== phone) continue;
    for (const x of value.statuses || []) q.push(...await status(env, box, now, x));
    for (const x of value.messages || []) q.push(...await message(env, box, now, x));
  }
  return q;
}

export async function hook(req, env, url, now) {
  if (!env.WA_HOOK || !env.WA_VERIFY || !env.BOX_KEY) throw new Oops(404, 'none');
  const box = await openBox(env.BOX_KEY), same = async (a, b) => await box.mark(a) === await box.mark(b);
  if (!(await same(url.pathname.slice('/w/'.length), pasted(env, 'WA_HOOK')))) throw new Oops(404, 'none');
  if (req.method === 'GET') {
    if (!(await same((url.searchParams.get('hub.verify_token') || '').trim(), pasted(env, 'WA_VERIFY')))) throw new Oops(403, 'word');
    return new Response(url.searchParams.get('hub.challenge'));
  }
  // التأكيد فوق يصير وقت ربط الرقم. واللي يوصل قبل ما يكتمل الربط ما نفتحه
  const q = linked(env) ? await changes(env, box, await readText(req, MAX), now) : [];
  if (q.length) await env.DB.batch(q);
  return new Response('ok');
}
