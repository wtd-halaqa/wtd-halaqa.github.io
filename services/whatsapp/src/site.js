// قراءة بيانات الموقع من فايربيس بدخول المشرف نفسه، فقواعد الحماية هي اللي تسمح أو ترفض
import { Oops } from './oops.js';

const FIELDS = ['admins', 'editors', 'viewers', 'programs', 'terms', 'list', 'ok', 'rec', 'only', 'cancel', 'nc', 'holiday', 'sched', 'sent'];

function value(v) {
  if ('mapValue' in v) return fields(v.mapValue.fields);
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(value);
  if ('integerValue' in v) return Number(v.integerValue);
  return 'nullValue' in v ? null : Object.values(v)[0];
}
const fields = f => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, value(v)]));

const roleOf = (acc, me) => ['admin', 'editor', 'viewer'].find(r => (acc?.[r + 's'] || []).includes(me)) || null;

/** يرجع صلاحية المشرف والوثائق المطلوبة. أي دخول غلط أو غريب يوقف هنا */
export async function readSite(env, authorization, paths) {
  const m = /^Bearer ([\w-]+\.([\w-]+)\.[\w-]*)$/.exec(authorization || '');
  if (!m) throw new Oops(401, 'auth');
  const root = `projects/${env.FB_PROJECT}/databases/(default)/documents`, all = ['meta/access', ...paths];
  let res, rows;
  try {
    res = await fetch(`${env.FB_URL}/${root}:batchGet`, {
      method: 'POST',
      headers: { authorization: 'Bearer ' + m[1], 'content-type': 'application/json' },
      body: JSON.stringify({ documents: all.map(p => `${root}/${p}`), mask: { fieldPaths: FIELDS } }),
      // قراءة أبطأ من كذا ما نعتمدها: ممكن مشرف ثاني صحّح التحضير أثناءها. والموقع يعيد المحاولة
      signal: AbortSignal.timeout(+env.DB_WAIT || 3e3),
    });
    rows = res.ok ? await res.json() : await res.body?.cancel();
  } catch { throw new Oops(502, 'db'); }
  if (res.status === 400 || res.status === 401) throw new Oops(401, 'auth');
  if (res.status === 403) throw new Oops(403, 'role');
  if (!res.ok) throw new Oops(502, 'db');
  const docs = Object.fromEntries(rows.filter(r => r.found).map(r => [r.found.name.split('/documents/')[1], fields(r.found.fields)]));
  // الرد ٢٠٠ معناه إن فايربيس تأكد من الدخول، فالإيميل اللي داخله صحيح
  const { email } = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[2].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
  const role = roleOf(docs['meta/access'], String(email || '').toLowerCase());
  if (!role) throw new Oops(403, 'role');
  return { role, docs };
}
