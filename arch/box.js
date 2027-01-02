/* أرشيف الفصول: يفتح موقع فصل سابق مثل ما كان وقته، للقراءة فقط.
   - يشتغل داخل إطار فوق الموقع، والموقع (WTD_ARCV في index.html) يعطيه نسخة بيانات الفصل، وكود الموقع وقتها، ووقت الفصل.
   - الصفحة هنا ما توصل لقاعدة البيانات ولا لذاكرة الموقع في الجهاز: كلها بدائل تنقرأ منها النسخة، وأي حفظ يتوقف عندها.
   - كود الفصول القديمة في هذا المجلد (v<رقم النسخة>)، فما ينحذف منه شي.
   index.html وtrips.html في هذا المجلد بوابات بس، والصفحة نفسها تنكتب من النص المحفوظ. */
(function () {
  var W = window, DC = document, T = /\/trips\.html$/.test(location.pathname), up = null, A = null;
  try { if (W.parent !== W) { up = W.parent; A = T ? up.ARCBOX : up.WTD_ARCV && up.WTD_ARCV.feed(); } } catch (e) {}
  /* انفتحت لحالها (رابط مباشر): ترجع للموقع */
  if (!A) { location.replace('../'); return; }

  /* ---- الساعة: وقت الفصل، وتمشي داخل نفس اليوم ---- */
  var D = Date, t0 = D.now(), end = new D(A.now); end.setHours(23, 59, 59, 0); end = +end;
  var now = T ? A.clock : function () { return Math.min(A.now + (D.now() - t0), end); };
  function Dt(a, b, c, d, e, f, g) {
    var n = arguments.length; if (!(this instanceof Dt)) return new D(now()).toString();
    return n === 0 ? new D(now()) : n === 1 ? new D(a) : new D(a, b, n > 2 ? c : 1, n > 3 ? d : 0, n > 4 ? e : 0, n > 5 ? f : 0, n > 6 ? g : 0);
  }
  Dt.prototype = D.prototype; Dt.now = now; Dt.parse = D.parse; Dt.UTC = D.UTC; W.Date = Dt;

  /* ---- ذاكرة الجهاز: نسخة مؤقتة لحالها، عشان ما تلمس تعديلات الموقع اللي ما انرسلت ---- */
  function Mem(o) { for (var k in o) this[k] = o[k]; }
  Mem.prototype = {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(this, k) ? this[k] : null; },
    setItem: function (k, v) { this[k] = String(v); }, removeItem: function (k) { delete this[k]; },
    clear: function () { for (var k in this) if (Object.prototype.hasOwnProperty.call(this, k)) delete this[k]; }
  };
  ['getItem', 'setItem', 'removeItem', 'clear'].forEach(function (k) { Object.defineProperty(Mem.prototype, k, { enumerable: false }); });
  W.arcLS = T ? up.arcLS : new Mem(A.mem || {}); W.arcSS = T ? up.arcSS : new Mem({}); W.arcSW = undefined; W.arcIDB = undefined;
  W.arcBC = function () { this.postMessage = this.close = function () {}; };

  /* ---- النت: ردود أولياء الأمور من النسخة، وما يطلع من الأرشيف إلا تقرير العطل (نوعه ومكانه بس) ---- */
  var net = W.fetch && W.fetch.bind(W);
  W.fetch = function (u, o) {
    u = String(u && u.url || u); if (!T && /\/r$/.test(u) && A.rp) return Promise.resolve(new Response(JSON.stringify({ r: A.rp }), { status: 200 }));
    if (net && o && /^https:\/\/[\w.-]+\.sentry\.io\/api\/\d+\/envelope\//.test(u)) return net(u, { method: 'POST', body: String(o.body).replace('"environment":"site"', '"environment":"archive"'), referrerPolicy: 'no-referrer', credentials: 'omit' });
    return Promise.reject(new TypeError('archive'));
  };
  W.XMLHttpRequest = function () { throw new TypeError('archive'); };

  /* ---- قاعدة البيانات: قراءة من النسخة ---- */
  if (!T) {
    var DB = JSON.parse(A.data), cp = function (v) { return v === undefined ? v : JSON.parse(JSON.stringify(v)); }, stop = function (p) { A.stop && A.stop(p); return new Promise(function () {}); };
    var snap = function (p, v, r) { return { id: p.split('/').pop(), ref: r, exists: v !== undefined, data: function () { return cp(v); }, metadata: { fromCache: false, hasPendingWrites: false } }; };
    var subs = function (a) { var i = typeof a[0] === 'function' ? 0 : 1; return a[i]; };
    var doc = function (p) {
      var r = { id: p.split('/').pop(), path: p,
        get: function () { var v = DB[p]; if (v === undefined && /^(app\/tph-|fin\/fin-)/.test(p) && A.photo) return A.photo(p).then(function (x) { return snap(p, x ? cp(x) : undefined, r); }); return Promise.resolve(snap(p, v, r)); },
        onSnapshot: function () { var f = subs(arguments), on = true; setTimeout(function () { if (on) f(snap(p, DB[p], r)); }, 0); return function () { on = false; }; },
        set: function () { return stop(p); }, update: function () { return stop(p); }, delete: function () { return stop(p); },
        collection: function (c) { return coll(p + '/' + c); } };
      return r;
    };
    var coll = function (c, ord, lim, wh, aft) {
      var L = function () {
        var n = c.split('/').length + 1, a = Object.keys(DB).filter(function (k) { return k.indexOf(c + '/') === 0 && k.split('/').length === n && (!wh || (DB[k] || {})[wh[0]] === wh[1]); }).map(function (k) { return snap(k, DB[k], doc(k)); });
        if (ord) { var g = ord[1] === 'desc' ? -1 : 1, by = function (x) { return DB[x.ref.path][ord[0]]; }; a.sort(function (x, y) { var p = by(x), q = by(y); return p < q ? -g : p > q ? g : 0; }); if (aft) a = a.filter(function (x) { return g < 0 ? by(x) < aft[0] : by(x) > aft[0]; }); }
        return lim ? a.slice(0, lim) : a;
      };
      var res = function () { var a = L(); return { docs: a, size: a.length, empty: !a.length, forEach: function (f) { a.forEach(f); }, docChanges: function () { return a.map(function (d) { return { type: 'added', doc: d }; }); }, metadata: { fromCache: false, hasPendingWrites: false } }; };
      return { where: function (f, o, v) { return coll(c, ord, lim, [f, v], aft); }, orderBy: function (f, d) { return coll(c, [f, d], lim, wh, aft); }, limit: function (n) { return coll(c, ord, n, wh, aft); }, startAfter: function (v) { return coll(c, ord, lim, wh, [v]); }, doc: function (i) { return doc(c + '/' + i); },
        add: function () { return stop(c); }, get: function () { return Promise.resolve(res()); },
        onSnapshot: function () { var f = subs(arguments), on = true; setTimeout(function () { if (on) f(res()); }, 0); return function () { on = false; }; } };
    };
    var ok = function () { return Promise.resolve(); };
    var fs = { doc: doc, collection: function (c) { return coll(c); }, collectionGroup: function () { return coll('-'); }, enablePersistence: ok, clearPersistence: ok, waitForPendingWrites: ok, runTransaction: function () { return stop('tx'); },
      batch: function () { var b = { set: function () { return b; }, update: function () { return b; }, delete: function () { return b; }, commit: function () { return stop('batch'); } }; return b; } };
    var FS = function () { return fs; }; FS.FieldPath = function () { this.p = [].slice.call(arguments); };
    FS.FieldValue = { delete: function () { return { del: 1 }; }, arrayUnion: function () { return { au: [].slice.call(arguments) }; }, arrayRemove: function () { return {}; }, increment: function () { return {}; }, serverTimestamp: function () { return now(); } };
    var usr = { email: A.me, emailVerified: true, getIdToken: function () { return Promise.resolve(''); }, reload: ok, sendEmailVerification: ok };
    var auth = { languageCode: 'ar', currentUser: usr, onAuthStateChanged: function (f) { setTimeout(function () { f(usr); }, 0); return function () {}; }, signOut: function () { return stop('out'); } };
    W.firebase = { initializeApp: function () {}, auth: function () { return auth; }, firestore: FS };
    /* الإطار الداخلي (الرحلات) ياخذ من هنا. وهذي الصفحة هي الأصل عنده، فما تشوف الموقع اللي تحتها */
    W.ARCBOX = { now: A.now, clock: now, tr: A.tr, name: A.name };
    W.WTD_ARC = { name: A.name, id: A.id, go: function (t, to) { A.go(t, to); } };
    try { W.parent = W; } catch (e) {}
    /* كم صفحة مشى داخل الفصل: زر الخروج يرجع قبلها كلها بضغطة */
    W.arcDep = 0; try { history.replaceState({ arc: 0 }, ''); } catch (e) {}
    W.addEventListener('hashchange', function () { var s = history.state; if (s && s.arc !== undefined) { W.arcDep = s.arc; return; } W.arcDep++; try { history.replaceState({ arc: W.arcDep }, ''); } catch (e) {} });
    /* يفتح المطلوب نفسه (رحلة أو بطولة...) أول ما تجهز الرحلات */
    if (A.to && A.to.k) { var n = 0, iv = setInterval(function () { try { var w = DC.getElementById('tripsF').contentWindow; if (w.WTD_open && w.WTD_find && w.WTD_find()) { clearInterval(iv); w.WTD_open(A.to.k, A.to.id); return; } } catch (e) {} if (++n > 200) clearInterval(iv); }, 60); }
  } else {
    W.WTD_ARC = up.WTD_ARC;
    /* خانات النص المقفلة: تنقرأ كاملة وتنسخ، وما تنكتب */
    var lock = function () {
      var L = DC.querySelectorAll('textarea:not([readonly]),input:not([readonly])'), i, e;
      for (i = 0; i < L.length; i++) { e = L[i]; if (/^(|text|tel|url|email|number)$/.test(e.getAttribute('type') || '') && !e.hasAttribute('onclick') && getComputedStyle(e).pointerEvents === 'none') { e.readOnly = true; e.classList.add('arc-r'); } }
    };
    new MutationObserver(function (M) { for (var i = 0; i < M.length; i++) if (M[i].addedNodes.length) { lock(); return; } }).observe(DC.documentElement, { childList: true, subtree: true });
  }

  /* ---- كود الموقع وقتها، وأسماء الذاكرة فيه تتحول للبدائل ---- */
  DC.documentElement.classList.add('arc');
  var t = (T ? A.tr : A.ix)
    .replace(/\blocalStorage\b/g, 'arcLS').replace(/\bsessionStorage\b/g, 'arcSS').replace(/\bindexedDB\b/g, 'arcIDB').replace(/\bBroadcastChannel\b/g, 'arcBC')
    .replace(/(['"])serviceWorker\1 in navigator/g, 'false').replace(/\bnavigator\.serviceWorker\b/g, 'arcSW');
  DC.write(t.replace(/<\/head>/, '<style>.arc-r{pointer-events:auto!important}</style></head>'));
})();
