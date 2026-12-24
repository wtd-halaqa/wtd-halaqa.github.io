/* ماراثون التحفيزي: يفتح نسخة «قراءة فقط» من الموقع داخل marathon/site/
 - ملفات الموقع نفسها تنقرأ من مكانها، وينضاف لها حارس (GUARD) قبل أي كود، فما تكتب لا في القاعدة ولا في الجهاز.
 - وفوقه هنا: أي طلب إرسال لغير تسجيل الدخول أو القراءة ينرفض، حتى لو تعدى الحارس.
 - بدون هذا الملف ما فيه marathon/site أصلاً، فما ينفتح شي بدون حماية. */
var C = 'marathon', ROOT = new URL('./', self.registration.scope), SITE = new URL('site/', ROOT).pathname, UP = new URL('../', ROOT).pathname;
// داخل صفحات الموقع: التخزين نسخة مؤقتة في الذاكرة، والنسخ القديمة المحفوظة في الجهاز ما تنقرأ
var GUARD = '<script>(' + function () {
  window.__ro = 1; var M = new Map(), SP = Storage.prototype, get = SP.getItem, keep = /^(firebase:|watad-hid$)/;
  SP.getItem = function (k) { k = String(k); return M.has(k) ? M.get(k) : keep.test(k) ? get.call(this, k) : null; };
  SP.setItem = function (k, v) { M.set(String(k), String(v)); }; SP.removeItem = function (k) { M.set(String(k), null); }; SP.clear = function () { M.clear(); };
  // قاعدة تسجيل الدخول بس تبقى باسمها، والباقي ينفتح باسم ثاني فارغ
  var F = IDBFactory.prototype, open = F.open, del = F.deleteDatabase, nm = function (n) { return /^firebase(LocalStorage|-heartbeat|-app)/.test(n) ? n : 'marathon-tmp-' + n; };
  F.open = function (n, v) { return v === undefined ? open.call(this, nm(n)) : open.call(this, nm(n), v); }; F.deleteDatabase = function (n) { return del.call(this, nm(n)); };
  try { ServiceWorkerContainer.prototype.register = function () { return new Promise(function () {}); }; ServiceWorkerContainer.prototype.getRegistrations = function () { return Promise.resolve([]); }; } catch (e) {}
  try { CacheStorage.prototype.delete = function () { return Promise.resolve(false); }; } catch (e) {}
  navigator.sendBeacon = function () { return false; }; window.WebSocket = function () { throw new Error('ro'); };
  window.alert = function () {}; window.confirm = function () { return false; }; window.prompt = function () { return null; };
} + ')();</' + 'script>';
// بعد مكتبة القاعدة: كل أوامر الكتابة والحذف ما تسوي شي، وما تتخزن في طابور ينرسل بعدين
var PATCH = ';(' + function () {
  var F = firebase.firestore, D = F.DocumentReference.prototype, Q = F.Query.prototype, no = function () { return Promise.resolve(); };
  D.set = D.update = D.delete = no; F.CollectionReference.prototype.add = no; F.WriteBatch.prototype.commit = no;
  F.Firestore.prototype.runTransaction = function () { return new Promise(function () {}); };
  F.Firestore.prototype.enablePersistence = F.Firestore.prototype.enableMultiTabIndexedDbPersistence = no;
  // «ما فيه بيانات» بدون رد من الخادم ما تنحسب
  [D, Q].forEach(function (P) { var on = P.onSnapshot; P.onSnapshot = function () { var a = [].slice.call(arguments).map(function (f, i, L) { return typeof f === 'function' && L.findIndex(function (x) { return typeof x === 'function'; }) === i ? function (s) { if (s.metadata.fromCache && (s.exists === false || s.empty)) return; return f(s); } : f; }); return on.apply(this, a); }; });
  window.__roDB = 1;
} + ')();';
self.addEventListener('install', function (e) { e.waitUntil(caches.open(C).then(function (c) { return c.add(new Request(ROOT.href, {cache:'reload'})); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
var no = function () { return Response.error(); };
function text(u, type, f) { return fetch(u, {cache:'no-cache'}).then(function (r) { if (!r.ok) return no(); return r.text().then(function (t) { return new Response(f(t), {headers:{'content-type':type}}); }); }); }
self.addEventListener('fetch', function (e) {
  var r = e.request, u = new URL(r.url), h = u.href;
  if (r.method !== 'GET' && r.method !== 'HEAD') { if (/^OPTIONS$/.test(r.method)) return; if (!/\/google\.firestore\.v1\.Firestore\/Listen\/channel|\/documents(\/[^?]*)?:(runQuery|batchGet)|(identitytoolkit|securetoken)\.googleapis\.com\//.test(h)) e.respondWith(no()); return; }
  if (/\/google\.firestore\.v1\.Firestore\/Write\//.test(h)) return e.respondWith(no());
  if (/\/firebase-firestore-compat\.js$/.test(u.pathname)) return e.respondWith(text(h, 'text/javascript', function (t) { return t + PATCH; }).catch(no));
  if (u.origin !== location.origin) return;
  if (u.pathname.indexOf(SITE) === 0) {
    var real = UP + u.pathname.slice(SITE.length) + u.search;
    if (/\.html$/.test(u.pathname)) return e.respondWith(text(real, 'text/html; charset=utf-8', function (t) { return /<head[^>]*>/i.test(t) ? t.replace(/<head[^>]*>/i, function (m) { return m + GUARD; }) : GUARD + t; }).catch(no));
    return e.respondWith(fetch(real).catch(no));
  }
  // صفحة الماراثون نفسها: الجديدة من النت، والمحفوظة إذا ما فيه نت
  if (r.mode === 'navigate' && (u.pathname === ROOT.pathname || u.pathname === ROOT.pathname + 'index.html')) e.respondWith(new Promise(function (ok, bad) {
    var old = function () { return caches.open(C).then(function (c) { return c.match(ROOT.href); }); }, t = setTimeout(function () { old().then(function (m) { if (m) ok(m); }); }, 5000);
    fetch(r).then(function (res) { clearTimeout(t); if (res.ok) { var cp = res.clone(); caches.open(C).then(function (c) { c.put(ROOT.href, cp); }); } ok(res); }, function (x) { clearTimeout(t); old().then(function (m) { m ? ok(m) : bad(x); }); });
  }));
});
