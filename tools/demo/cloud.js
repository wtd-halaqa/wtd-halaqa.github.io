/* نسخة العرض: بديل الحسابات وقاعدة البيانات. كل شي ينحفظ في هذا الجهاز بس، ويرجع لأوله بزر أو لحاله بعد أسبوعين. */
(function () {
  if (window.WTD_ARC) return; // فصل مفتوح من الأرشيف: بياناته من نسخته (arch/box.js)
  var W = window, LS = W.localStorage, SS = W.sessionStorage, DBK = 'demo-db', VK = 'demo-seed', ME = 'demo@example.com', PW = 'demo-demo', DAY = 864e5;
  var SEED = /*SEED*/null, VER = '/*VER*/';
  var clone = function (o) { return o === undefined ? undefined : JSON.parse(JSON.stringify(o)); };
  /* ---- البيانات: تنزاح بالأسابيع لين يصير الأسبوع العاشر هو أسبوع اليوم. والجمعة والسبت على الأسبوع اللي بعده، عشان تبقى فيه رحلة قادمة ---- */
  function fresh() {
    var n = new Date(), dow = n.getDay(), today = Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()), sun = today - dow * DAY + (dow > 4 ? 7 * DAY : 0), days = Math.round((sun - Date.UTC(2026, 10, 8)) / DAY);
    var iso = function (t) { return new Date(t).toISOString().slice(0, 10); }, td = iso(today), last = Date.now() - 36e5;
    var mv = function (v, k) {
      if (typeof v === 'string') return v.replace(/\b(20\d\d)-(\d\d)-(\d\d)\b/g, function (m, y, mo, d) { var t = Date.UTC(+y, mo - 1, +d) + days * DAY; return iso(/^(created|d|added|dn|paid)$/.test(k) && t > today ? today : t); });
      if (typeof v === 'number') return v > 1.7e12 && v < 1.9e12 ? Math.min(v + days * DAY, last) : v;
      if (Array.isArray(v)) return v.map(function (x) { return mv(x, k); });
      if (v && typeof v === 'object') { var o = {}; Object.keys(v).forEach(function (a) { o[mv(a, '')] = mv(v[a], k === 'sc' || k === 'done' ? '' : a); }); return o; }
      return v;
    };
    var D = {}; Object.keys(SEED).forEach(function (p) { D[mv(p, '')] = mv(SEED[p], ''); });
    /* ما يطلع تحضير ليوم ما جاء */
    var cur = D['weeks/w10']; ['rec', 'tas'].forEach(function (f) { Object.keys(cur[f]).forEach(function (k) { if (sun + +k.split('@')[1] * DAY > today) delete cur[f][k]; }); });
    Object.keys(D).forEach(function (p) { if (p.indexOf('log/') === 0 && p.slice(4) > td) delete D[p]; });
    /* تقارير الأهالي بالشهر الهجري، فتنحسب هنا: اللي قبل انرسلت، والأخير بعضه */
    try {
      var s = D['app/trips'].semesters.semA, F = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'UTC' }), K = [], ids = D['app/students'].list.map(function (x) { return x.id; });
      for (var t = sun - 63 * DAY; t <= today; t += DAY) { var h = {}; F.formatToParts(new Date(t)).forEach(function (x) { h[x.type] = x.value; }); var key = parseInt(h.year || h.relatedYear, 10) + '-' + (+h.month); if (K.indexOf(key) < 0) K.push(key); }
      s.reps = {}; K.forEach(function (key, i) { var o = s.reps[key] = {}; if (i < K.length - 1) ids.forEach(function (id) { o[id] = { id: id, at: iso(today - (K.length - 1 - i) * 20 * DAY), by: 'sup2' }; }); else { ids.slice(1, 5).forEach(function (id) { o[id] = { id: id, at: td, by: 'sup2' }; }); o.s1 = { id: 's1', n_sup1: 'من خيرة الطلاب خلقاً، ونتمنى تشجيعه على مراجعة ورده كل يوم.' }; } });
    } catch (e) {}
    return D;
  }
  function seed() {
    Object.keys(LS).forEach(function (k) { if (!/theme|^wtd-installed$/.test(k)) LS.removeItem(k); });
    LS.setItem(DBK, JSON.stringify(fresh())); LS.setItem(VK, VER + '|' + Date.now()); SS.setItem('demo-me', ME); SS.removeItem('demo-out');
  }
  var was = (LS.getItem(VK) || '').split('|'); if (was[0] !== VER || Date.now() - was[1] > 14 * DAY || !LS.getItem(DBK)) seed();
  if (!SS.getItem('demo-out') && !SS.getItem('demo-me')) SS.setItem('demo-me', ME);

  /* ---- القاعدة ---- */
  var MEM = null, LIS = [], bc = null; try { bc = new BroadcastChannel('demo-db'); } catch (e) {}
  function load() { if (MEM) return MEM; try { MEM = JSON.parse(LS.getItem(DBK) || '{}'); } catch (e) { MEM = {}; } return MEM; }
  function tell() { LIS.slice().forEach(function (f) { f(); }); }
  /* الصور الكبيرة تبقى إلى أن تنقفل الصفحة، عشان ما تمتلي ذاكرة الجهاز */
  function save(d) { MEM = d; try { var s = JSON.stringify(d); if (s.length < 24e5) LS.setItem(DBK, s); } catch (e) {} if (bc) bc.postMessage(1); setTimeout(tell, 20); }
  if (bc) bc.onmessage = function () { MEM = null; setTimeout(tell, 40); };
  function Path() { this.p = [].slice.call(arguments); }
  var DEL = { __del: 1 }, err = function (c) { var e = new Error(c); e.code = c; return e; }, later = function (f) { return new Promise(function (r, j) { setTimeout(function () { try { r(f()); } catch (e) { j(e); } }, 1); }); };
  var META = { fromCache: false, hasPendingWrites: false }, snap = function (p, d) { return { id: p.split('/').pop(), ref: ref(p), exists: d !== undefined, data: function () { return clone(d); }, metadata: META }; };
  function dm(a, b) { for (var k in b) { var v = b[k]; if (v && v.__del) delete a[k]; else if (v && v.__au) { var L = Array.isArray(a[k]) ? a[k] : []; v.__au.forEach(function (x) { if (!L.some(function (y) { return JSON.stringify(y) === JSON.stringify(x); })) L.push(x); }); a[k] = clone(L); } else if (v && v.__ar) a[k] = (a[k] || []).filter(function (y) { return !v.__ar.some(function (x) { return JSON.stringify(y) === JSON.stringify(x); }); }); else if (v && v.__inc) a[k] = (+a[k] || 0) + v.__inc; else if (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) dm(a[k], v); else if (v && typeof v === 'object' && !Array.isArray(v)) dm(a[k] = {}, v); else if (v !== undefined) a[k] = clone(v); } }
  function up(o, a) {
    if (a.length === 1 && a[0] && !a[0].p) { var m = a[0]; a = []; for (var k in m) a.push({ p: k.split('.') }, m[k]); }
    for (var i = 0; i < a.length; i += 2) { var p = typeof a[i] === 'string' ? a[i].split('.') : a[i].p, c = o, l = p[p.length - 1], t = {}; for (var j = 0; j < p.length - 1; j++) c = c[p[j]] = c[p[j]] && typeof c[p[j]] === 'object' ? c[p[j]] : {}; if (a[i + 1] && typeof a[i + 1] === 'object' && !a[i + 1].__au && !a[i + 1].__ar && !a[i + 1].__inc) delete c[l]; t[l] = a[i + 1]; dm(c, t); }
  }
  function listen(read) { var last = null, on = true, f = function () { if (on) read(function (sig, give) { if (sig !== last) { last = sig; give(); } }); }; LIS.push(f); setTimeout(f, 0); return function () { on = false; var i = LIS.indexOf(f); if (i >= 0) LIS.splice(i, 1); }; }
  var cb = function (a) { return typeof a[0] === 'function' ? a[0] : a[0] && a[0].next ? a[0].next : typeof a[1] === 'function' ? a[1] : a[1].next; };
  function ref(p) {
    return { id: p.split('/').pop(), path: p, get: function () { return later(function () { return snap(p, load()[p]); }); },
      set: function (d, o) { return later(function () { var db = load(); if (o && o.merge && db[p]) dm(db[p], d); else dm(db[p] = {}, d); save(db); }); },
      update: function () { var a = [].slice.call(arguments); return later(function () { var db = load(); if (!(p in db)) throw err('not-found'); up(db[p], a); save(db); }); },
      delete: function () { return later(function () { var db = load(); delete db[p]; save(db); }); },
      collection: function (c) { return coll(p + '/' + c, {}); },
      onSnapshot: function () { var n = cb(arguments); return listen(function (go) { var d = load()[p]; go(JSON.stringify(d) || '-', function () { n(snap(p, d)); }); }); } };
  }
  function coll(path, q) {
    var w = function (o) { return coll(path, Object.assign({}, q, o)); }, cmp = { '==': function (a, b) { return a === b; }, '!=': function (a, b) { return a !== b; }, '<': function (a, b) { return a < b; }, '<=': function (a, b) { return a <= b; }, '>': function (a, b) { return a > b; }, '>=': function (a, b) { return a >= b; }, 'in': function (a, b) { return b.indexOf(a) >= 0; }, 'array-contains': function (a, b) { return (a || []).indexOf(b) >= 0; } };
    var all = function () {
      var db = load(), n = path.split('/').length + 1, r = Object.keys(db).filter(function (k) { return q.group ? k.split('/').length > 1 && k.split('/').slice(-2)[0] === path : k.indexOf(path + '/') === 0 && k.split('/').length === n; });
      (q.wh || []).forEach(function (x) { r = r.filter(function (k) { return cmp[x[1]]((db[k] || {})[x[0]], x[2]); }); });
      if (q.ord) { var g = q.ord[1] === 'desc' ? -1 : 1, by = function (k) { return db[k][q.ord[0]]; }; r.sort(function (a, b) { return by(a) < by(b) ? -g : by(a) > by(b) ? g : 0; }); if ('aft' in q) r = r.filter(function (k) { return g < 0 ? by(k) < q.aft : by(k) > q.aft; }); }
      return (q.lim ? r.slice(0, q.lim) : r).map(function (k) { return snap(k, db[k]); });
    }, res = function (d, ch) { return { docs: d, size: d.length, empty: !d.length, forEach: function (f) { d.forEach(f); }, docChanges: function () { return ch; }, metadata: META }; }, add = function (d) { return { type: 'added', doc: d }; };
    return { where: function (f, o, v) { return w({ wh: (q.wh || []).concat([[f, o, v]]) }); }, orderBy: function (f, d) { return w({ ord: [f, d] }); }, limit: function (n) { return w({ lim: n }); }, startAfter: function (v) { return w({ aft: v }); },
      doc: function (i) { return ref(path + '/' + (i || Math.random().toString(36).slice(2))); }, add: function (d) { var r = this.doc(); return r.set(d).then(function () { return r; }); }, get: function () { return later(function () { var d = all(); return res(d, d.map(add)); }); },
      onSnapshot: function () {
        var n = cb(arguments), prev = {}; return listen(function (go) {
          var d = all(), M = {}; d.forEach(function (x) { M[x.id] = JSON.stringify(x.data()); });
          go(JSON.stringify(M), function () { var ch = d.filter(function (x) { return prev[x.id] !== M[x.id]; }).map(function (x) { return { type: x.id in prev ? 'modified' : 'added', doc: x }; }); Object.keys(prev).forEach(function (i) { if (!(i in M)) ch.push({ type: 'removed', doc: snap(path + '/' + i, JSON.parse(prev[i])) }); }); prev = M; n(res(d, ch)); });
        });
      } };
  }
  var ok = function () { return Promise.resolve(); };
  function batch() { var w = [], b = {}; ['set', 'update', 'delete'].forEach(function (k) { b[k] = function (r) { w.push([k, r, [].slice.call(arguments, 1)]); return b; }; }); b.commit = function () { return Promise.all(w.map(function (x) { return x[1][x[0]].apply(x[1], x[2]); })); }; return b; }
  var fs = { doc: ref, collection: function (p) { return coll(p, {}); }, collectionGroup: function (p) { return coll(p, { group: 1 }); }, batch: batch, settings: function () {}, enablePersistence: ok, clearPersistence: ok, waitForPendingWrites: ok, enableNetwork: ok, disableNetwork: ok, terminate: ok,
    runTransaction: function (f) { var b = batch(); b.get = function (r) { return r.get(); }; return Promise.resolve(f(b)).then(function (v) { return b.commit().then(function () { return v; }); }); } };
  var FS = function () { return fs; }; FS.FieldPath = Path; FS.FieldValue = { delete: function () { return DEL; }, arrayUnion: function () { return { __au: [].slice.call(arguments) }; }, arrayRemove: function () { return { __ar: [].slice.call(arguments) }; }, increment: function (n) { return { __inc: n }; }, serverTimestamp: function () { return Date.now(); } };
  /* ---- الحساب ---- */
  var who = SS.getItem('demo-me'), acc = []; function accs() { try { return JSON.parse(LS.getItem('demo-accs') || '{}'); } catch (e) { return {}; } }
  var usr = function () { return who ? { email: who, emailVerified: true, sendEmailVerification: ok, reload: ok, getIdToken: function () { return Promise.resolve('-'); } } : null; }, turn = function (em) { who = em; if (em) { SS.setItem('demo-me', em); SS.removeItem('demo-out'); } else { SS.removeItem('demo-me'); SS.setItem('demo-out', '1'); } acc.forEach(function (f) { f(usr()); }); };
  var auth = { languageCode: '', get currentUser() { return usr(); }, onAuthStateChanged: function (f) { acc.push(f); setTimeout(function () { f(usr()); }, 0); return function () {}; }, setPersistence: ok, sendPasswordResetEmail: ok,
    signInWithEmailAndPassword: function (em, pw) { return later(function () { em = em.toLowerCase(); if ((em === ME ? PW : accs()[em]) !== pw) throw err('auth/invalid-credential'); turn(em); }); },
    createUserWithEmailAndPassword: function (em, pw) { return later(function () { em = em.toLowerCase(); var a = accs(); if (em === ME || a[em]) throw err('auth/email-already-in-use'); a[em] = pw; LS.setItem('demo-accs', JSON.stringify(a)); who = em; SS.setItem('demo-me', em); return { user: usr() }; }); },
    signOut: function () { return later(function () { turn(null); }); } };
  W.firebase = { initializeApp: function () {}, auth: function () { return auth; }, firestore: FS };

  /* ---- بدائل الخدمات: صفحة ولي الأمر، والردود، والإشعار. يناديها guard.js ---- */
  var J = function (o, s) { return Promise.resolve(new Response(JSON.stringify(o), { status: s || 200, headers: { 'content-type': 'application/json' } })); };
  function val(v) { if (v === null || v === undefined) return { nullValue: null }; if (typeof v === 'boolean') return { booleanValue: v }; if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }; if (typeof v === 'string') return { stringValue: v }; if (Array.isArray(v)) return { arrayValue: { values: v.map(val) } }; return { mapValue: { fields: fld(v) } }; }
  function fld(o) { var r = {}; Object.keys(o).forEach(function (k) { r[k] = val(o[k]); }); return r; }
  W.DEMO = { reset: function () { seed(); location.reload(); }, fetch: function (u, o) {
    if (u.hostname === 'firestore.googleapis.com') { var p = decodeURIComponent(u.pathname.split('/documents/')[1] || ''), d = load()[p]; return d === undefined ? J({}, 404) : J({ name: p, fields: fld(d) }); }
    if (u.hostname !== 'relay.demo.invalid') return null;
    var b = {}; try { b = JSON.parse(o.body || '{}'); } catch (e) {} var db = load(), M = (db['relay/m'] = db['relay/m'] || { m: {} }).m, a = u.pathname;
    if (a === '/r') { var r = {}; (b.t || []).forEach(function (t) { if (M[t]) r[t] = M[t]; }); return J({ r: r }); }
    if (a === '/p') { var t = M[b.t] = M[b.t] || { s: 0, m: [] }; t.s = Date.now(); if (b.k !== 'seen') { t.m = t.m.filter(function (x) { return !(x.k === b.k && x.d === b.d); }); if (b.v) t.m.push({ k: b.k, d: b.d, v: b.v, x: b.x || '', ts: Date.now() }); } save(db); return J({ m: t.m }); }
    if (a === '/m') return J({ p: { lat: 24.70, lng: 46.76 } });
    if (a === '/v') return J({ k: 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U' });
    if (a === '/s' && !b.off) setTimeout(function () { navigator.serviceWorker.ready.then(function (g) { g.showNotification('التحضير', { body: 'لم تُحضَّر جلسة اليوم حتى الآن. اضغط لتحضيرها.', icon: './icon-192.png', badge: './badge.png', dir: 'rtl', lang: 'ar', tag: 'tahdeer' }); }).catch(function () {}); }, 6000);
    return J({ ok: 1 });
  } };

  /* ---- الشريط العلوي، وخانتا الدخول جاهزتان ---- */
  document.addEventListener('DOMContentLoaded', function () {
    var b = document.createElement('div'); b.className = 'demobar'; b.innerHTML = '<span>نسخة عرض، كل ما فيها وهمي</span><button type="button">إرجاع البيانات</button>';
    var css = document.createElement('style'); css.textContent = '.demobar{background:#FCBE14;color:#383735;padding:3px 12px;font-size:14px;line-height:1.5;display:flex;gap:2px 12px;flex-wrap:wrap;justify-content:center;align-items:center}.demobar button{font:inherit;font-weight:600;border:0;border-radius:9px;padding:2px 12px;min-height:32px;cursor:pointer;background:#383735;color:#fff}body.tv .demobar,body.pmode .demobar button{display:none}@media print{.demobar{display:none}}';
    document.head.appendChild(css); document.body.insertBefore(b, document.body.firstChild);
    b.querySelector('button').onclick = function () { var go = function (y) { if (y) W.DEMO.reset(); }; try { Promise.resolve(W.ask('إرجاع البيانات الوهمية كما كانت؟ يُمسح كل ما جرّبته هنا.', 'إرجاع')).then(go); } catch (e) { go(confirm('إرجاع البيانات الوهمية كما كانت؟')); } };
    var fill = function () { var e = document.getElementById('aEm'), p = document.getElementById('aPw'); if (e && p && !e.dataset.demo) { e.dataset.demo = '1'; if (!e.value) { e.value = e.defaultValue = ME; p.value = p.defaultValue = PW; } } };
    new MutationObserver(fill).observe(document.getElementById('main') || document.body, { childList: true }); fill();
  });
})();
