// الكلام مع واتساب: إرسال القالب المعتمد، وفهم رد الخطأ
// المرجع: developers.facebook.com/documentation/business-messaging/whatsapp/support/error-codes

const CODES = {
  // المشكلة في الربط نفسه: نوقف الإرسال كله وتبقى الرسائل تنتظر
  key: [0, 3, 10, 190, 131005],
  pay: [131042, 134011],
  tpl: [131063, 131064, 132000, 132001, 132005, 132007, 132012, 132015, 132016, 132018],
  acc: [33, 368, 130497, 131031, 131037, 131045, 131048, 133010],
  // المشكلة في رقم ولي الأمر
  nowa: [130403, 131021, 131026, 131030],
  // زحمة أو عطل مؤقت: نعيد المحاولة بعدين
  busy: [1, 2, 4, 80007, 130429, 131000, 131016, 131056, 131057, 133004, 134101, 2494100],
};
const WHY = new Map(Object.entries(CODES).flatMap(([why, list]) => list.map(c => [c, why])));

/** كلمة قصيرة لسبب الخطأ، أو رقمه إذا ما نعرفه */
export function reason(code) {
  if (!Number.isInteger(code)) return 'unk';
  return WHY.get(code) || (code >= 200 && code <= 299 ? 'key' : String(code));
}
export const stopsAll = why => ['key', 'pay', 'tpl', 'acc'].includes(why);

function template(env, id, [to, name, program, day]) {
  const text = (parameter_name, value) => ({ type: 'text', parameter_name, text: value });
  return {
    messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'template',
    template: { name: env.WA_TPL, language: { code: env.WA_LANG }, components: [{ type: 'body', parameters: [text('name', name), text('program', program), text('day', day)] }] },
    // يرجع لنا مع حالة الرسالة. ما فيه اسم ولا رقم
    biz_opaque_callback_data: id,
  };
}

/** يرجع { mid } إذا انقبلت، أو { why }. و unk معناها ما ندري انرسلت أو لا، فما تنعاد أبداً */
export async function post(env, id, data) {
  let res, out;
  try {
    res = await fetch(env.WA_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', [env.WA_HEAD]: (env.WA_PRE || '') + env.WA_KEY },
      body: JSON.stringify(template(env, id, data)),
      signal: AbortSignal.timeout(+env.WA_WAIT || 15e3),
    });
    out = await res.text();
  } catch { return { why: 'unk' }; }
  try { out = JSON.parse(out); } catch { out = null; }
  const mid = out?.messages?.[0]?.id, code = out?.error?.code;
  if (res.ok) return mid ? { mid } : { why: 'unk' };
  if (WHY.has(code)) return { why: WHY.get(code) };
  // مو من أخطاء واتساب، فالرد من الشركة الوسيطة نفسها. والكلمة معناها إنها ما وصّلت الطلب
  if (res.status === 429 || [code, out?.code].includes('temporarily_unavailable')) return { why: 'busy' };
  if (res.status === 402) return { why: 'pay' };
  if (Number.isInteger(code)) return { why: reason(code) };
  return { why: res.status < 500 ? 'key' : 'unk' };
}
