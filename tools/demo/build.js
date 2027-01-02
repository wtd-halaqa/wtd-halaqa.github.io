/* يبني «برنامج الأثر» (مجلد demo) من ملفات الموقع نفسها: نفس الصفحات ونفس المزايا، ببيانات وهمية وبدون الاسم الأصلي.
   node tools/demo/build.js [مجلد الناتج]
   يشتغل لحاله بعد كل تحديث ينزل في main (.github/workflows/demo.yml). لا تعدّل مجلد demo بيدك: أي تعديل فيه ينمسح. */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..'), OUT = path.resolve(process.argv[2] || path.join(ROOT, 'demo')), HERE = __dirname;
const SKIP = new Set(['demo', 'test', 'marathon', 'tools', 'README.md', 'CLAUDE.md', 'node_modules']);
const rd = f => fs.readFileSync(f, 'utf8'), TEXT = /\.(html|js|json|txt|css|webmanifest|svg)$/;
const walk = d => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(e => e.name[0] === '.' || (!d && SKIP.has(e.name)) ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const die = m => { throw new Error(m + '. عدّل السطر الخاص به في tools/demo/build.js'); };

/* ---- الأسماء: الاسم الأصلي يتبدل في كل مكان، وأي كنية مو من أسماء البيانات الوهمية تصير «أبو محمد» ---- */
const A = 'ء-غف-يً-ْ';
const { KUNYA } = require('./names');
const names = s => s
  .replace(/الوتد المتين/g, 'المتين').replace(/شعار وتد/g, 'الشعار').replace(/(?:برنامج|موقع|منصة موقع) وتد/g, 'برنامج الأثر')
  .replace(new RegExp(`(?<![${A}])([وف]?)([لبك]?)(?:ال)?وتد(?![${A}])`, 'g'), (m, a, b) => a + (b === 'ل' ? 'للأثر' : b + 'الأثر'))
  .replace(new RegExp(`(?<![${A}])([وفلبك]?)(أبو|أبي|ابو) ([${A}]+)(?: المنصور| الشبل)?`, 'g'), (m, p, ab, n) => KUNYA.has(n) ? m : `${p}${ab} محمد`)
  .replace(/watad/g, 'athar').replace(/Watad/g, 'Athar').replace(/WATAD/g, 'ATHAR')
  .replace(/(?<!\d)05\d{8}(?!\d)/g, '0500000000')
  .replace(/[\w.-]+@(?!example\.com)[\w-]+\.(com|net|org|sa)\b/g, 'demo@example.com');
/* ---- الخدمات الحقيقية: ما يبقى منها عنوان ولا مفتاح ---- */
const services = s => s
  .replace(/https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\//g, 'data:text/javascript,//')
  .replace(/https:\/\/[\w.-]+\.workers\.dev/g, 'https://relay.demo.invalid')
  .replace(/https:\/\/[0-9a-f]{32}@[\w.]+\.sentry\.io\/\d+/g, 'https://0@relay.demo.invalid/0')
  .replace(/https:\/\/console\.firebase\.google\.com\/[^'"`\s]*/g, '#')
  .replace(/(const FB=)\{"apiKey"[^}]*\}/g, '$1{"apiKey":"demo","projectId":"demo"}')
  .replace(/(['"])https:\/\/wtd-halaqa\.github\.io\/(?:\?h=wtd)?\1/g, "new URL('./',location.href).href")
  .replace(/environment:'site'/g, "environment:'demo'").replace(/"environment":"site"/g, '"environment":"demo"')
  .replace(/wtd-halaqa/g, 'demo');
/* ---- اللي يخص الموقع الأصلي داخل صفحة الرحلات ---- */
const FAM = ['النجوم', 'الأبطال', 'الفرسان', 'الصقور'], real = ((/const FAM_COLORS = \{([^}]*)\}/.exec(rd(path.join(ROOT, 'trips.html'))) || die('أسماء الأسر FAM_COLORS ما لقيناها في trips.html'))[1].match(/'[^']+'(?=:)/g) || []).map(x => x.slice(1, -1));
const HOME = 'const HOME_LOC = {lat:24.70, lng:46.76};';
const local = s => real.reduce((t, n, i) => t.replace(new RegExp(`(?<![${A}])([وفلبك]?)${n}(?![${A}])`, 'g'), (m, p) => p + (FAM[i] || 'الأسرة')), s).replace(/const HOME_LOC = \{[^}]*\};/g, HOME);
const js = s => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');

const guard = js(rd(path.join(HERE, 'guard.js')));
const SEED = JSON.stringify(require('./seed').seed()).replace(/</g, '\\u003c'), crypto = require('crypto');
const cloud = js(rd(path.join(HERE, 'cloud.js'))).replace('/*SEED*/null', () => SEED).replace('/*VER*/', () => crypto.createHash('sha1').update(SEED).digest('hex').slice(0, 8));
const page = (s, extra) => { const m = /<meta charset="utf-8">/i.exec(s.slice(0, 2000)) || die('ما لقينا بداية الصفحة'), at = m.index + m[0].length;
  return `${s.slice(0, at)}\n<meta name="robots" content="noindex,nofollow">\n<script>\n${guard}</script>${extra ? `\n<script>\n${extra}</script>` : ''}${s.slice(at)}`; };

const files = {};
for (const f of walk('')) {
  const base = path.basename(f), img = path.join(HERE, 'img', base);
  if (!TEXT.test(f)) { // أي صورة جديدة ما لها بديل وهمي في img تاخذ شعار الأثر، عشان ما تطلع صورة من الموقع الأصلي
    if (!fs.existsSync(img)) console.log(`تنبيه: ${f} ما لها بديل في tools/demo/img، وحطينا مكانها شعار الأثر`);
    files[f] = fs.readFileSync(fs.existsSync(img) ? img : path.join(HERE, 'img/logo.png')); continue; }
  let s = local(services(names(rd(path.join(ROOT, f)))));
  if (f === 'index.html') { s = page(s, cloud).replace(/\(test\|demo\)/g, '(test)'); if (/gstatic\.com\/firebasejs/.test(s)) die('عنوان مكتبة الحسابات تغيّر شكله في index.html'); }
  if (f === 'trips.html') s = page(s);
  if (f === 'sw.js') {
    s = s.replace(/var LIBS=\[[^\]]*\];/, 'var LIBS=[];'); if (/firebase-app-compat/.test(s)) die('قائمة LIBS في sw.js تغيّر شكلها');
    s = s.replace('/(demo|marathon)\\/', '/marathon\\/'); if (/\bdemo\b/.test(s)) die('ملف sw.js يستثني مجلد demo بشكل جديد');
    s = `/* نسخ العرض لحالها، وما تلمس نسخ الموقع الأصلي */
(function(){var P="athar:",c=self.caches,o={open:function(n){return c.open(P+n)},has:function(n){return c.has(P+n)},delete:function(n){return c.delete(P+n)},match:function(r,x){return c.match(r,x)},keys:function(){return c.keys().then(function(L){return L.filter(function(k){return k.indexOf(P)===0}).map(function(k){return k.slice(P.length)})})}};
Object.defineProperty(self,"caches",{configurable:true,get:function(){return o}});
self.addEventListener("activate",function(e){e.waitUntil(c.keys().then(function(L){return Promise.all(L.filter(function(k){return k.indexOf("wa"+"tad-demo")===0}).map(function(k){return c.delete(k)}))}))})})();\n` + s;
  }
  files[f] = s;
}
for (const f of ['index.html', 'trips.html', 'sw.js', 'manifest.json']) if (!files[f]) throw new Error('ملف ناقص في الموقع: ' + f);
const ver = (/V='(\d+)'/.exec(files['index.html']) || [])[1] || '';
files['version.json'] = JSON.stringify({ v: ver }) + '\n';
fs.rmSync(OUT, { recursive: true, force: true });
for (const f in files) { const p = path.join(OUT, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, files[f]); }
console.log(`برنامج الأثر: نسخة ${ver}، ${Object.keys(files).length} ملف في ${path.relative(process.cwd(), OUT) || '.'}`);
