// الوقت كله بتوقيت الرياض (ما فيها توقيت صيفي)، والتاريخ المعروض هجري مثل الموقع
const DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const MONTHS = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];
const HIJRI = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', timeZone: 'UTC' });
const DAY = 864e5;

const arabicDigits = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const utc = date => Date.parse(date + 'T00:00:00Z');

/** تاريخ الرياض، والدقيقة من بداية يومها */
export function riyadh(now) {
  const d = new Date(now + 3 * 36e5);
  return { date: d.toISOString().slice(0, 10), min: d.getUTCHours() * 60 + d.getUTCMinutes() };
}

export const addDays = (date, n) => new Date(utc(date) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (from, to) => Math.round((utc(to) - utc(from)) / DAY);

/** «الأربعاء ١٤ رجب» */
export function dayLabel(date) {
  const d = new Date(utc(date)), p = Object.fromEntries(HIJRI.formatToParts(d).map(x => [x.type, x.value]));
  return `${DAYS[d.getUTCDay()]} ${arabicDigits(p.day)} ${MONTHS[p.month - 1]}`;
}
