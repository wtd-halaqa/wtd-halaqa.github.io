/** خطأ متوقع: يرجع للطالب برقمه وكلمته القصيرة */
export class Oops extends Error {
  constructor(code, word) {
    super(word);
    this.code = code;
  }
}

/** نص الطلب، أو null إذا كان أكبر من الحد. نوقف القراءة عند الحد بدل ما نحمّله كله */
export async function readText(req, max) {
  if (+req.headers.get('content-length') > max) return null;
  const parts = [];
  let size = 0;
  for await (const part of req.body || []) {
    if ((size += part.length) > max) return null;
    parts.push(part);
  }
  return new Blob(parts).text();
}
