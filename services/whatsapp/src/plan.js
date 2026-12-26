// مين تنرسل له رسالة الغياب: قراءة فقط من بيانات الموقع، بنفس قواعد صفحة التحضير
import { addDays } from './time.js';

const LATIN = s => String(s ?? '').replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632);

/** رقم دولي بدون علامة +، أو فاضي إذا الرقم ناقص أو مو جوال */
export function phoneOf(raw) {
  let d = LATIN(raw).replace(/\D/g, '').replace(/^00/, '');
  if (/^05\d{8}$/.test(d)) d = '966' + d.slice(1);
  else if (/^5\d{8}$/.test(d)) d = '966' + d;
  else if (/^96605\d{8}$/.test(d)) d = '966' + d.slice(4);
  if (d.startsWith('966')) return /^9665\d{8}$/.test(d) ? d : '';
  return /^[1-9]\d{10,14}$/.test(d) ? d : '';
}

/** الاسم الأول فقط، والمركب كامل: عبد الله، أبو بكر، سيف الدين */
export function firstName(full) {
  const [a = '', b] = String(full ?? '').trim().split(/\s+/);
  return b && (/^(عبد|أبو|ابو)$/.test(a) || b === 'الدين') ? `${a} ${b}` : a;
}

function dateOf(config, w, day) {
  const m = /^(?:(.+)-)?w(\d+)$/.exec(w), term = m && (config.terms || []).find(t => t.id === (m[1] || 't1'));
  return term ? addDays(term.start, 7 * (m[2] - 1) + day) : null;
}

function whyNot(phone, ok, byHand) {
  if (byHand) return 'man';
  if (!phone) return 'phone';
  if (!ok || !ok.v) return 'ask';
  if (ok.v !== 'y') return 'no';
  return ok.p === phone.slice(-4) ? null : 'num';
}

/**
 * الجلسة مثل ما هي في بيانات الموقع الحين. null إذا ما لها وجود.
 * live: ما هي ملغاة ولا إجازة. full: كل طلابها مسجّلين. absent: الغايبين، و why سبب عدم الإرسال إن وجد.
 */
export function readSession(db, w, k) {
  const { config } = db, week = db.week || {}, at = k.lastIndexOf('@'), pid = k.slice(0, at), day = +k.slice(at + 1);
  const program = config && (config.programs || []).find(p => p.id === pid);
  if (!program || !((week.sched || {})[pid] || program.days || []).includes(day)) return null;
  const date = dateOf(config, w, day);
  if (!date) return null;
  const only = (week.only || {})[k], rec = (week.rec || {})[k] || {}, sent = (week.sent || {})[k] || {}, ok = (db.wa || {}).ok || {};
  const list = ((db.students || {}).list || []).filter(s => !s.arch && (!only?.length || only.includes(s.id)));
  return {
    w, k, date,
    program: program.name,
    live: !week.holiday && !(week.cancel || {})[k] && !(week.nc || {})[k],
    full: list.length > 0 && list.every(s => rec[s.id]),
    absent: list.filter(s => rec[s.id] === 'a').map(s => {
      const phone = phoneOf(s.phone), o = ok[s.id];
      return { s: s.id, name: firstName(s.name), phone, why: whyNot(phone, o, sent[s.id]), okAt: o?.t || 0, okBy: o?.by || '' };
    }),
  };
}
