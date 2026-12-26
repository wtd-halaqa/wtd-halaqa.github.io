// قفل بيانات الرسالة المنتظرة، وبصمة الرقم لقائمة «إيقاف». كلها من مفتاح سري واحد (BOX_KEY)
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = u8 => btoa(String.fromCharCode(...u8));
const un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

let made = {};
/** تجهيز المفاتيح مرة وحدة لكل تشغيل، مو مع كل طلب */
export async function openBox(secret) {
  if (made.secret !== secret) made = { secret, box: await makeBox(secret) };
  return made.box;
}

async function makeBox(secret) {
  if (!secret || secret.length < 32) throw new Error('BOX_KEY');
  const root = await crypto.subtle.importKey('raw', enc.encode(secret), 'HKDF', false, ['deriveKey']);
  const key = (info, alg, use) => crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(), info: enc.encode(info) }, root, alg, false, use);
  const lockKey = await key('box', { name: 'AES-GCM', length: 256 }, ['encrypt', 'decrypt']);
  const markKey = await key('mark', { name: 'HMAC', hash: 'SHA-256', length: 256 }, ['sign']);
  // اسم الرسالة داخل القفل: ما ينفتح محتوى رسالة لو انحط في رسالة ثانية
  const alg = (iv, id) => ({ name: 'AES-GCM', iv, additionalData: enc.encode(id) });
  return {
    async lock(id, value) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const body = new Uint8Array(await crypto.subtle.encrypt(alg(iv, id), lockKey, enc.encode(JSON.stringify(value))));
      const out = new Uint8Array(12 + body.length);
      out.set(iv);
      out.set(body, 12);
      return b64(out);
    },
    async open(id, text) {
      const all = un64(text);
      return JSON.parse(dec.decode(await crypto.subtle.decrypt(alg(all.slice(0, 12), id), lockKey, all.slice(12))));
    },
    async mark(value) {
      return b64(new Uint8Array(await crypto.subtle.sign('HMAC', markKey, enc.encode(value))));
    },
  };
}
