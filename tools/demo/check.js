/* يفحص «برنامج الأثر» بعد بنائه، قبل ما ينزل: node tools/demo/check.js [المجلد] [--static]
   ١) الملفات: بدون الاسم الأصلي، ولا كنية من خارج الأسماء الوهمية، ولا رقم أو بريد أو عنوان خدمة حقيقية.
   ٢) في المتصفح: كل قسم يفتح بدون عطل، بالنت وبدون نت، وما يلمس بيانات الموقع الأصلي المحفوظة في نفس الجهاز.
   SHOTS=مجلد يحفظ صور الأقسام، W=عرض الشاشة، FONTS=مجلد خطوط محلية (للصور بس). */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), vm = require('vm'), { execFileSync } = require('child_process');
const A = process.argv.slice(2), DIR = path.resolve(A.find(x => x[0] !== '-') || path.join(__dirname, '../../demo')), bad = [], say = m => { bad.push(m); console.log('✗ ' + m); };
const { KUNYA } = require('./names');
const HOSTS = new Set(['wa.me', 'cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com', 'www.w3.org', 'www.google.com', 'maps.google.com', 'maps.app.goo.gl', 'goo.gl', 'routes.googleapis.com', 'router.project-osrm.org', 'api.tomtom.com', 'api.open-meteo.com', 'firestore.googleapis.com', 'relay.demo.invalid', 'example.com']);
const NAME = /(?<![ء-غف-يً-ْ])[وفلبك]{0,2}(?:ال)?وتد(?![ء-غف-يً-ْ])|watad|wtd-halaqa|azz1448/i;
const ls = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? ls(path.join(d, e.name)) : [path.join(d, e.name)]);
const near = (s, i) => s.slice(Math.max(0, i - 40), i + 50).replace(/\s+/g, ' ');

function files() {
  for (const f of ls(DIR)) {
    const r = path.relative(DIR, f); if (!/\.(html|js|json|txt|css|svg)$/.test(f)) continue;
    const s = fs.readFileSync(f, 'utf8'); let m;
    if ((m = NAME.exec(s))) say(`${r}: الاسم الأصلي ظاهر: ${near(s, m.index)}`);
    for (m of s.matchAll(/(?<![ء-ي])[وفلبك]?(?:أبو|أبي|ابو) ([ء-غف-ي]+)/g)) if (!KUNYA.has(m[1])) say(`${r}: كنية مو من الأسماء الوهمية: ${near(s, m.index)}`);
    for (m of s.matchAll(/(?<![\d.])(?:05|9665|\+9665)\d{8}(?!\d)/g)) if (!/^(05|9665|\+9665)0{2}/.test(m[0])) say(`${r}: رقم جوال: ${near(s, m.index)}`);
    for (m of s.matchAll(/[\w.+-]+@([\w-]+\.)+(com|net|org|sa)\b/g)) if (!/@example\.com$/.test(m[0])) say(`${r}: بريد: ${m[0]}`);
    for (m of s.matchAll(/https?:\/\/([\w-]+(?:\.[\w-]+)+)/g)) if (!HOSTS.has(m[1])) say(`${r}: عنوان خدمة ما نعرفها: ${m[1]}. إذا كانت آمنة ضفها في HOSTS داخل tools/demo/check.js و guard.js`);
    if (/AIza[\w-]{20}/.test(s)) say(`${r}: مفتاح خدمة حقيقي`);
    const js = /\.js$/.test(f) ? [s] : /\.html$/.test(f) ? [...s.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*type="(?!text\/javascript))[^>]*>([\s\S]*?)<\/script>/g)].map(x => x[1]) : [];
    js.forEach((c, i) => { try { new vm.Script(c); } catch (e) { say(`${r}: سكربت ${i + 1}: ${e.message}`); } });
    if (/\.json$/.test(f)) try { JSON.parse(s); } catch (e) { say(`${r}: ${e.message}`); }
  }
}

function serve() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-')), T = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', json: 'application/json', png: 'image/png' };
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=localhost', '-keyout', tmp + '/k', '-out', tmp + '/c'], { stdio: 'ignore' });
  const s = require('https').createServer({ key: fs.readFileSync(tmp + '/k'), cert: fs.readFileSync(tmp + '/c') }, (q, r) => {
    let p = decodeURIComponent(new URL(q.url, 'https://x').pathname), end = (c, t, b) => { r.writeHead(c, { 'content-type': T[t] || 'application/octet-stream', 'cache-control': 'no-cache' }); r.end(b); };
    if (p === '/') return end(200, 'html', '<!doctype html><title>x</title>'); if (p === '/sw.js') return end(200, 'js', 'self.addEventListener("activate",()=>{})');
    if (!p.startsWith('/demo/')) return end(404, 'html', ''); p = path.join(DIR, path.normalize(p.slice(6) || 'index.html'));
    p.startsWith(DIR) && fs.existsSync(p) && fs.statSync(p).isFile() ? end(200, p.split('.').pop(), fs.readFileSync(p)) : end(404, 'html', '');
  });
  return new Promise(ok => s.listen(0, () => ok({ s, url: `https://localhost:${s.address().port}/` })));
}

async function browser() {
  let pw; try { pw = require('playwright-core'); } catch (e) { pw = require('playwright'); }
  const { s, url } = await serve(), b = await pw.chromium.launch(Object.assign({ args: ['--ignore-certificate-errors'] }, process.env.CHANNEL ? { channel: process.env.CHANNEL } : {}));
  try {
    const W = +process.env.W || 390, mob = W < 900, SH = process.env.SHOTS, c = await b.newContext({ ignoreHTTPSErrors: true, viewport: { width: W, height: mob ? 844 : 900 }, isMobile: mob, hasTouch: mob, deviceScaleFactor: SH ? 2 : 1, locale: 'ar-SA', timezoneId: 'Asia/Riyadh' });
    if (SH) fs.mkdirSync(SH, { recursive: true });
    await c.route(u => u.hostname !== 'localhost', r => { const u = new URL(r.request().url()), F = process.env.FONTS;
      if (F && u.hostname === 'fonts.googleapis.com') return r.fulfill({ contentType: 'text/css', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(F + '/all.css') });
      if (F && u.hostname === 'fonts.gstatic.com') { const f = F + '/' + u.pathname.slice(1).replace(/\//g, '_'); if (fs.existsSync(f)) return r.fulfill({ contentType: 'font/woff2', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(f) }); }
      if (!/^(fonts\.(googleapis|gstatic)\.com|cdnjs\.cloudflare\.com|api\.open-meteo\.com)$/.test(u.hostname)) say('طلب خرج لخدمة حقيقية: ' + u.hostname + u.pathname.slice(0, 40));
      return r.abort(); });
    const p = await c.newPage(); let at = 'البداية'; const errs = new Set();
    p.on('pageerror', e => errs.add(`${at}: ${String(e.message).slice(0, 160)}`)); p.on('dialog', d => d.dismiss());
    /* الموقع الأصلي في نفس الجهاز: نحط له بيانات، ولازم تبقى مثل ما هي في الآخر */
    const real = () => p.evaluate(async () => JSON.stringify([Object.keys(localStorage).filter(k => !/^athar:/.test(k)).sort().map(k => [k, localStorage[k]]), (await caches.keys()).filter(k => !/^athar:/.test(k)).sort(), (await navigator.serviceWorker.getRegistrations()).map(r => new URL(r.scope).pathname).filter(x => !/^\/demo\//.test(x))]));
    await p.goto(url); await p.evaluate(async () => { for (const k of ['watad-tahdeer', 'watad-x', 'wtd-y', 'trips_v1']) localStorage[k] = 'real'; await (await caches.open('watad-tahdeer-v1')).put('/x', new Response('1')); await navigator.serviceWorker.register('/sw.js'); await navigator.serviceWorker.ready; }); const before = await real();
    const open = async (u, what) => { at = what; await p.goto(u, { waitUntil: 'load' }); await p.waitForSelector('#tripsF', { state: 'attached', timeout: 20000 }).catch(() => say(what + ': ما فتح')); await p.waitForTimeout(1500); };
    const text = async () => (await Promise.all(p.frames().map(async f => { if (f.parentFrame() && !(await (await f.frameElement()).isVisible().catch(() => false))) return ''; return f.evaluate(() => document.body ? document.body.innerText : '').catch(() => ''); }))).join('\n');
    const shot = async n => { if (SH) await p.screenshot({ path: path.join(SH, n + '.png'), fullPage: false }); };
    const look = async n => { const t = await text(), m = NAME.exec(t); if (m) say(`${n}: الاسم الأصلي ظاهر: ${near(t, m.index)}`); for (const k of t.matchAll(/(?<![ء-ي])[وفلبك]?(?:أبو|أبي|ابو) ([ء-غف-ي]+)/g)) if (!KUNYA.has(k[1])) say(`${n}: كنية غريبة: ${near(t, k.index)}`); if (/\b(undefined|NaN)\b|\[object/.test(t)) say(`${n}: كلمة برمجية ظاهرة: ${near(t, t.search(/\b(undefined|NaN)\b|\[object/))}`); };
    await open(url + 'demo/', 'الصفحة الأولى'); await look(at); await shot('00-first');
    const secs = await p.evaluate(() => [...new Set([...document.querySelectorAll('[data-v]')].map(x => x.dataset.v))]); if (secs.length < 10) say('أقسام الموقع ما ظهرت: ' + secs);
    let n = 0, nt = 0; for (const v of secs) {
      at = v; await p.evaluate(v => { location.hash = v; }, v); await p.waitForTimeout(700); await look(v); await shot(String(++n).padStart(2, '0') + '-' + v);
const inT = await p.evaluate(() => { const f = document.getElementById('tripsF'); return !!f && f.getClientRects().length > 0 && !f.hidden; }), F = inT ? p.frames().find(f => /trips\.html/.test(f.url())) : p.mainFrame();
      if (await F.evaluate(() => ((document.getElementById('main') || {}).innerText || '').trim().length) < 20) say(`${v}: القسم فاضي`);
      if (!inT) continue; const tabs = await F.evaluate(() => [...document.querySelectorAll('#main nav.tabs button')].map(b => b.textContent.trim())); nt += tabs.length;
      for (let i = 1; i < tabs.length; i++) { at = v + ' / ' + tabs[i]; await F.evaluate(i => { const b = document.querySelectorAll('#main nav.tabs button')[i]; if (b) b.click(); }, i); await p.waitForTimeout(150); await look(at); await shot(`${String(n).padStart(2, '0')}-${v}-${i}`); }
    }
    /* بدون نت */
    at = 'بدون نت'; await p.evaluate(() => Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(r, 4000))])); await p.waitForTimeout(1500); await c.setOffline(true); s.closeAllConnections && s.closeAllConnections();
    await open(url + 'demo/#trips', 'بدون نت'); await look(at); await shot('90-offline'); if (!/الرحلات/.test(await text())) say('بدون نت: الرحلات ما فتحت'); await c.setOffline(false);
    /* أرشيف الفصول: الفصل ينتقل، وينفتح ببياناته هو (ومعها تعديل الزائر) وبدون أعطال */
    at = 'أرشيف الفصول'; await open(url + 'demo/#settings', at);
    const tf = re => p.frames().find(f => re.test(f.url())), till = async (what, g, ms) => { for (const t = Date.now(); Date.now() - t < ms; await p.waitForTimeout(200)) { const v = await Promise.resolve().then(g).catch(() => 0); if (v) return v; } say('أرشيف الفصول: ' + what); };
    const cur = await p.evaluate(() => WTD.S.cfg.cur), tid = await till('الرحلات ما فتحت', () => tf(/demo\/trips\.html/).evaluate(() => { const t = db.trips.find(t => t.date < todayIso()); t.notes = 'علامة الفحص'; persist(); return t.id; }), 15000);
    await p.evaluate(() => { const e = document.getElementById('ntName'); e.closest('details').open = true; e.value = 'فصل الفحص'; document.querySelector('[data-act=newterm]').click(); });
    await till('سؤال بداية الفصل ما طلع', () => p.evaluate(() => { const b = [...document.querySelectorAll('.ov [data-a="1"]')].pop(); if (b) b.click(); return !!b; }), 9000);
    if (await till('الفصل ما انتقل', () => p.evaluate(c => WTD.S.cfg.cur !== c && !!WTD.arc.of(c), cur), 60000)) {
      await p.evaluate(c => WTD.arc.go(c, { v: 'trips' }), cur); if (await till('الفصل ما انفتح', () => tf(/arch\/trips\.html/).evaluate(() => db.trips.length > 0 && RO()), 30000)) {
        if (!await tf(/arch\/trips\.html/).evaluate(i => db.trips.find(t => t.id === i).notes === 'علامة الفحص', tid)) say('أرشيف الفصول: انفتح ببيانات غير بيانات الفصل'); await look(at); await shot('91-arch'); }
    }
    /* الخروج والدخول ما يمسّ الموقع الأصلي */
    at = 'الخروج'; await open(url + 'demo/#settings', 'الخروج'); await p.evaluate(() => window.DEMO.reset()).catch(() => 0); await p.waitForTimeout(2500); await p.waitForSelector('#tripsF', { state: 'attached', timeout: 20000 }).catch(() => say('إرجاع البيانات: ما فتح بعده'));
    await p.goto(url); const after = await real(); if (after !== before) say(`بيانات الموقع الأصلي تغيّرت:\n${before}\n${after.slice(0, 400)}`);
    errs.forEach(e => say('عطل في ' + e)); console.log(`المتصفح: ${secs.length} قسم و${nt} تبويب`);
  } finally { await b.close(); s.close(); }
}

(async () => { files(); if (!A.includes('--static')) await browser(); console.log(bad.length ? `\n${bad.length} ملاحظة، والنسخة ما تنزل لين تنحل.` : '\n✓ «برنامج الأثر» سليم.'); process.exit(bad.length ? 1 : 0); })().catch(e => { console.error(e); process.exit(1); });
