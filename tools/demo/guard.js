/* نسخة العرض: تشتغل قبل أي شي في الصفحة.
   ١) ذاكرة الجهاز كلها لحالها، لأن الموقع الأصلي على نفس العنوان: أي مفتاح أو قاعدة أو نسخة محفوظة تنكتب من هنا لها بادئة.
   ٢) ما يطلع شي من هنا إلى خدمة حقيقية: المسموح قائمة معروفة، وغيرها يتوقف.
   ٣) أرقام الجوال وهمية، فما ينفتح عليها اتصال ولا محادثة. */
(function () {
  var W = window, P = 'athar:', B = new URL('./', location.href).pathname, mem = {};
  try { if (W.parent !== W && W.parent.DEMOMEM) mem = W.parent.DEMOMEM; } catch (e) {} W.DEMOMEM = mem; // متصفح يمنع التخزين: الصفحتان تشتركان في ذاكرة مؤقتة
  /* ---- الذاكرة (داخل أرشيف الفصول: arch/box.js عازلها أصلاً، ومعها النت) ---- */
  if (!W.WTD_ARC) (function () {
  function box(name) {
    var R = null; try { R = W[name]; R.setItem(P + '_', '1'); R.removeItem(P + '_'); } catch (e) { R = null; }
    var M = mem[name] = mem[name] || {}, own = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
    var get = function (k) { return R ? R.getItem(P + k) : own(M, k) ? M[k] : null; }, set = function (k, v) { if (R) R.setItem(P + k, String(v)); else M[k] = String(v); }, del = function (k) { if (R) R.removeItem(P + k); else delete M[k]; };
    var keys = function () { if (!R) return Object.keys(M); for (var i = 0, a = []; i < R.length; i++) { var k = R.key(i); if (k && k.indexOf(P) === 0) a.push(k.slice(P.length)); } return a; };
    var api = { getItem: get, setItem: set, removeItem: del, clear: function () { keys().forEach(del); }, key: function (i) { var k = keys()[i]; return k === undefined ? null : k; } };
    return new Proxy({}, {
      get: function (t, k) { if (typeof k !== 'string') return undefined; if (k === 'length') return keys().length; if (own(api, k)) return api[k]; var v = get(k); return v === null ? undefined : v; },
      set: function (t, k, v) { set(k, v); return true; }, deleteProperty: function (t, k) { del(k); return true; },
      has: function (t, k) { return own(api, k) || k === 'length' || get(k) !== null; }, ownKeys: keys,
      getOwnPropertyDescriptor: function (t, k) { var v = typeof k === 'string' ? get(k) : null; return v === null ? undefined : { value: v, writable: true, enumerable: true, configurable: true }; }
    });
  }
  function put(name, v) { Object.defineProperty(W, name, { configurable: true, get: function () { return v; } }); return W[name] === v; }
  var raw = null; try { raw = W.localStorage; } catch (e) {}
  if (!put('localStorage', box('localStorage')) || !put('sessionStorage', box('sessionStorage'))) { document.write('<p dir="rtl">لا يعمل العرض على هذا المتصفح. افتحه من متصفح أحدث.</p>'); W.stop(); throw new Error('demo storage'); }
  /* بقايا نسخة العرض القديمة */
  if (raw && W === W.top) try { Object.keys(raw).filter(function (k) { return /^(wa[t]ad-demo-|ATHAR_DEMO_FS$|WTD_DEMO_AUTH$|trips_demo_v1$)/.test(k); }).forEach(function (k) { raw.removeItem(k); }); } catch (e) {}
  if (W.indexedDB) { var idb = W.indexedDB; put('indexedDB', { open: function (n, v) { return v === undefined ? idb.open(P + n) : idb.open(P + n, v); }, deleteDatabase: function (n) { return idb.deleteDatabase(P + n); }, cmp: function (a, b) { return idb.cmp(a, b); } }); }
  if (W.BroadcastChannel) { var BC = W.BroadcastChannel, bc = function (n) { return new BC(P + n); }; bc.prototype = BC.prototype; W.BroadcastChannel = bc; }
  if (W.caches) { var ca = W.caches; put('caches', { open: function (n) { return ca.open(P + n); }, has: function (n) { return ca.has(P + n); }, delete: function (n) { return ca.delete(P + n); }, keys: function () { return ca.keys().then(function (L) { return L.filter(function (k) { return k.indexOf(P) === 0; }).map(function (k) { return k.slice(P.length); }); }); }, match: function (r, o) { return ca.match(r, o); } }); }
  try { var sw = navigator.serviceWorker, regs = sw && sw.getRegistrations && sw.getRegistrations.bind(sw); if (regs) sw.getRegistrations = function () { return regs().then(function (L) { return L.filter(function (r) { return new URL(r.scope).pathname.indexOf(B) === 0; }); }); }; } catch (e) {}
  })();
  /* ---- النت ---- */
  var OK = /^(cdnjs\.cloudflare\.com|fonts\.(googleapis|gstatic)\.com|api\.open-meteo\.com|router\.project-osrm\.org|routes\.googleapis\.com|api\.tomtom\.com|[\w-]+\.ingest\.(de\.)?sentry\.io|[a-c]\.tile\.openstreetmap\.org)$/;
  var can = function (u) { u = new URL(u, location.href); return u.origin === location.origin || /^(data|blob):$/.test(u.protocol) || OK.test(u.hostname); }, net = W.fetch && W.fetch.bind(W);
  W.fetch = function (r, o) {
    if (W.WTD_ARC) return net(r, o);
    var u = String(r && r.url || r), f = null; try { f = (W.DEMO || W.parent.DEMO).fetch(new URL(u, location.href), o || {}); } catch (e) {}
    if (f) return f; return can(u) ? net(r, o) : Promise.reject(new TypeError('demo: blocked'));
  };
  if (W.XMLHttpRequest) { var xo = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function (m, u) { if (!can(u)) throw new TypeError('demo: blocked'); return xo.apply(this, arguments); }; }
  if (navigator.sendBeacon) try { navigator.sendBeacon = function () { return true; }; } catch (e) {}
  /* ---- الأرقام الوهمية: واتساب يفتح والنص جاهز، بدون رقم ---- */
  var wa = function (u) { return String(u).replace(/^((?:https?:\/\/)?(?:wa\.me|api\.whatsapp\.com)\/)\+?\d+/, '$1'); };
  var note = function () { try { (W.parent.toast || W.toast || W.alert)('هذا رقم وهمي في نسخة العرض'); } catch (e) {} };
  var open = W.open && W.open.bind(W); if (open) W.open = function (u, a, b) { return u === undefined ? open() : b === undefined ? open(wa(u), a) : open(wa(u), a, b); };
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href]'), h = a && a.getAttribute('href') || ''; if (!h) return;
    if (/^(tel|sms|mailto):/i.test(h)) { e.preventDefault(); note(); } else if (wa(h) !== h) a.setAttribute('href', wa(h));
  }, true);
})();
