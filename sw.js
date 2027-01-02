/* موقع وتد: يفتح من الجهاز على طول، مع نت ضعيف أو بدون نت، والنسخة الجديدة تنزل في الخلفية
 - C: صفحات هذي النسخة. ما تنفعّل إلا إذا نزلت كاملة، والنسخة اللي قبلها تبقى للصفحات المفتوحة عليها.
 - L: مكتبات الحسابات والخطوط: ثابتة، تنحفظ مرة وحدة وتبقى بين التحديثات.
 - A: كود المواقع القديمة اللي ينفتح بها «أرشيف الفصول» (arch/v*.txt): يبقى بين التحديثات، وما ينزل إلا لجهاز المشرف.
 - ولي الأمر تنحفظ له صفحته بس. والرحلات والمكتبات وأدوات التقارير تنحفظ لجهاز المشرف (رسالة full من الصفحة). */
var C="watad-tahdeer-v81";
var L="watad-tahdeer-libs";
var A="watad-arch";
var LITE=["./manifest.json","./logo.png"];
/* badge: أيقونة التنبيه الصغيرة، بيضا وشفافة لأن الأندرويد يلوّنها بنفسه */
var REST=["./badge.png","./icon-192.png","./icon-512.png","./arch/index.html","./arch/trips.html","./arch/box.js","./arch/logo.png"];
var FBV="https://www.gstatic.com/firebasejs/10.14.1/";
var LIBS=[FBV+"firebase-app-compat.js",FBV+"firebase-auth-compat.js",FBV+"firebase-firestore-compat.js"];
var FONT="https://fonts.googleapis.com/css2?family=Lalezar&family=Readex+Pro:wght@400;500;600;700&family=Rubik:wght@400;500;600;700&display=swap";
/* أدوات PDF والإكسل: تنحفظ إذا أمكن عشان التقارير تطلع بدون نت، ولو ما نزلت ما توقف التحديث */
var OPT=["https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js","https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"];
/* نفس الرابط اللي يفتحه المستخدم، عشان ما تنزل الصفحة مرتين في أول زيارة */
var HOME="./";
function abs(u){return new URL(u,self.registration.scope).href;}
function num(k){var m=/-v(\d+)$/.exec(k);return m?+m[1]:0;}
function wait(ms){return new Promise(function(r){setTimeout(r,ms);});}
/* نسخ الموقع المحفوظة، الأحدث أول */
function vers(){return caches.keys().then(function(ks){return ks.filter(function(k){return k.indexOf("watad-tahdeer-v")===0;}).sort(function(a,b){return num(b)-num(a);});});}
function each(a,f){return Promise.all(a.map(f));}
/* ينزّل الملف كامل قبل ما يرجعه: رد ناقص أو صفحة خطأ من الخادم ما تنحفظ */
function grab(u){return fetch(new Request(abs(u),{cache:"no-cache"})).then(function(r){if(!r.ok)throw new Error(u);
 return r.blob().then(function(b){var h={"content-type":r.headers.get("content-type")||"text/html; charset=utf-8"};["etag","last-modified"].forEach(function(k){var v=r.headers.get(k);if(v)h[k]=v;});return new Response(b,{headers:h});});});}
/* رابط صفحة الرحلات المكتوب داخل الصفحة الرئيسية، عشان ما تنحفظ وحدة قديمة مع وحدة جديدة */
function tripsOf(t){var m=/trips\.html\?v=[\w.-]+/.exec(t);return "./"+(m?m[0]:"trips.html");}
function pack(full){return grab(HOME).then(function(ix){return ix.clone().text().then(function(t){var A=LITE.concat(full?REST.concat(tripsOf(t)):[]);
 return each(A,grab).then(function(R){return [[HOME,ix]].concat(A.map(function(u,i){return [u,R[i]];}));});});});}
function save(P){return caches.open(C).then(function(c){return each(P,function(x){return c.put(abs(x[0]),x[1]);});});}
/* جهاز مشرف: محفوظة عنده صفحة الرحلات من أي نسخة */
function isFull(){return vers().then(function(ks){return each(ks,function(k){return caches.open(k).then(function(c){return c.match(abs("./trips.html"),{ignoreSearch:true});});});}).then(function(a){return a.some(Boolean);});}
function libs(){return caches.open(L).then(function(l){return each(LIBS,function(u){return l.match(u).then(function(m){if(m)return;
  return fetch(u,{mode:"cors"}).then(function(res){if(!res.ok)throw new Error(u);return l.put(u,res);});});})
 .then(function(){return fetch(FONT).then(function(res){if(!res.ok)return;return res.clone().text().then(function(t){var fs=t.match(/url\((https:[^)]+)\)/g)||[];
  return l.put(FONT,res).then(function(){return each(fs,function(x){var fu=x.slice(4,-1);return l.match(fu).then(function(m){if(m)return;return fetch(fu,{mode:"cors"}).then(function(r){if(r.ok)return l.put(fu,r);});}).catch(function(){});});});});}).catch(function(){});});});}
function tools(){return caches.open(L).then(function(l){return each(OPT,function(u){return l.match(u).then(function(m){if(!m)return fetch(u,{mode:"cors"}).then(function(r){if(r.ok)return l.put(u,r);});}).catch(function(){});});});}
self.addEventListener("install",function(e){e.waitUntil(isFull().then(function(full){return pack(full).then(save).then(function(){return full?libs():null;});}).then(function(){return self.skipWaiting();}));});
self.addEventListener("activate",function(e){e.waitUntil(vers().then(function(ks){var old=ks.filter(function(k){return num(k)<num(C);});
  return each(ks.filter(function(k){return k!==C&&k!==old[0];}),function(k){return caches.delete(k);});}).then(function(){return self.clients.claim();}).then(isFull).then(function(f){if(f)tools();}));});
/* المشرف فتح الموقع على هذا الجهاز: نكمّل له بقية الملفات عشان يشتغل بدون نت */
var fullP=null;
function full(){return fullP||(fullP=caches.open(C).then(function(c){return c.match(abs(HOME)).then(function(m){return m?m.text():null;}).then(function(t){if(!t)return pack(true).then(save);
  return each(REST.concat(tripsOf(t)),function(u){return c.match(abs(u)).then(function(m){return m?null:grab(u).then(function(r){return c.put(abs(u),r);});});});});}).then(libs).then(tools).then(function(){fullP=null;},function(){fullP=null;}));}
/* جهاز ولي أمر حفظت عنده النسخ القديمة صفحة الرحلات: تنشال، والنسخ الجاية ما تنزّلها له */
function lite(){caches.delete(A);return vers().then(function(ks){return each(ks,function(k){return caches.open(k).then(function(c){return c.keys().then(function(rs){return each(rs.filter(function(r){return /\/trips\.html/.test(r.url);}),function(r){return c.delete(r);});});});});});}
self.addEventListener("message",function(e){var d=e.data||{};if(d.t==="full")e.waitUntil(full());if(d.t==="lite")e.waitUntil(lite());if(d.t==="check")e.waitUntil(check());if(d.t==="ver"&&e.source)e.source.postMessage({t:"ver",v:num(C)});});
/* بعد كل فتحة: هل الصفحات على الموقع غير المحفوظة؟ تصلّح نشر انقطع بنصه، أو نشر ما تغيّر معه رقم النسخة. وإذا ما تغيّر شي الرد كم حرف بس */
var chkT=0;
function changed(c,u){return c.match(abs(u)).then(function(m){if(!m)return true;var et=m.headers.get("etag"),o=et?{cache:"no-store",headers:{"If-None-Match":et}}:{cache:"no-cache"};
 return fetch(abs(u),o).then(function(r){if(r.status===304||!r.ok)return false;return Promise.all([r.text(),m.text()]).then(function(t){return t[0]!==t[1];});});});}
function check(){if(Date.now()-chkT<6e4)return Promise.resolve();chkT=Date.now();var g=self.registration;
 return Promise.resolve(g.update&&g.update()).then(function(){if(g.installing||g.waiting)return;return caches.open(C).then(function(c){return isFull().then(function(f){return c.match(abs(HOME)).then(function(m){return m?m.text():"";}).then(function(t){
  return each(f&&t?[HOME,tripsOf(t)]:[HOME],function(u){return changed(c,u);}).then(function(a){if(!a.some(Boolean))return;
   return pack(f).then(function(P){if(g.installing||g.waiting)return;return save(P).then(function(){return self.clients.matchAll({type:"window"});}).then(function(W){W.forEach(function(w){w.postMessage({t:"new"});});});});});});});});}).catch(function(){});}
/* من النسخة هذي أول، ثم اللي قبلها */
function find(u,loose){return vers().then(function(ks){return [C].concat(ks.filter(function(k){return num(k)<num(C);})).reduce(function(p,k){return p.then(function(m){return m||caches.open(k).then(function(c){return c.match(u,{ignoreSearch:!!loose});});});},Promise.resolve());});}
/* مو محفوظ بالضبط: من النت، وإذا ما رد أو رد بخطأ ناخذ أقرب نسخة محفوظة */
function net(r,u,ms){return new Promise(function(ok){var done=false,end=function(x){if(!done&&x){done=true;ok(x);}},old=function(last){return find(u,true).then(function(m){end(m||last);});};
 var t=setTimeout(function(){old();},ms);
 fetch(r).then(function(res){clearTimeout(t);if(res.type==="opaqueredirect")return end(res);if(!res.ok)return old(res);var cp=res.clone();end(res);return caches.open(C).then(function(c){return c.put(u,cp);}).catch(function(){});},function(){clearTimeout(t);return old(Response.error());});});}
self.addEventListener("fetch",function(e){var r=e.request;if(r.method!=="GET")return;var u=new URL(r.url);
 /* مكتبات بأرقام نسخ ثابتة: من الجهاز أول، وإذا ما كانت محفوظة تنجاب من النت وتنحفظ */
 if(/^(www\.gstatic\.com|cdnjs\.cloudflare\.com|fonts\.gstatic\.com|fonts\.googleapis\.com)$/.test(u.hostname)){e.respondWith(caches.open(L).then(function(l){return l.match(r,{ignoreVary:true}).then(function(m){if(m)return m;
   return fetch(r).then(function(res){if(res&&(res.ok||res.type==="opaque"))l.put(r,res.clone());return res;});});}));return;}
 if(u.origin!==self.location.origin||/\/(demo|marathon)\//.test(u.pathname))return;
 var p=u.origin+u.pathname;
 /* الصفحة الرئيسية: المحفوظة على طول. و«إعادة تحميل نظيفة» (fresh) تتأكد من الخادم نفسه */
 if(p===abs(HOME)||p===abs("./index.html")){if(/[?&]fresh=/.test(u.search))return;
  e.respondWith(caches.open(C).then(function(c){return c.match(abs(HOME));}).then(function(m){return m||net(r,abs(HOME),6000);}));
  if(r.mode==="navigate")e.waitUntil(wait(5000).then(check));return;}
 if(p===abs("./trips.html")||LITE.concat(REST).some(function(x){return p===abs(x);})){var x=p+u.search;
  /* صفحة مفتوحة من نسخة قبل 74: كانت تحفظ الرحلات بدون رقم */
  e.respondWith(find(x).then(function(m){return m||(+u.searchParams.get("v")<1798400074?find(p):null);}).then(function(m){return m||net(r,x,6000);}));return;}
 /* كود فصل من الأرشيف: من الجهاز على طول. وبعد ما ينفتح نتأكد في الخلفية إنه ما انصلح فيه شي */
 if(p.indexOf(abs("./arch/v"))===0){var ac=caches.open(A),pull=function(){return grab(p).then(function(r){return ac.then(function(c){return c.put(p,r.clone());}).then(function(){return r;},function(){return r;});});},
  hit=ac.then(function(c){return c.match(p);});e.respondWith(hit.then(function(m){return m||pull();}));e.waitUntil(hit.then(function(m){return m&&wait(5000).then(pull);}).catch(function(){}));return;}
 /* أي شي ثاني (نسخة التجربة): من النت، والمحفوظ إذا تأخر */
 e.respondWith(net(r,p+u.search,3500));});
/* إشعار التحضير: يوصل بدون أي بيانات، والنص ثابت */
self.addEventListener("push",function(e){e.waitUntil(self.registration.showNotification("التحضير",{body:"لم تُحضَّر جلسة اليوم حتى الآن. اضغط لتحضيرها.",icon:"./icon-192.png",badge:"./badge.png",dir:"rtl",lang:"ar",tag:"tahdeer"}));});
self.addEventListener("notificationclick",function(e){e.notification.close();var u=abs("./#take");e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(function(L){for(var i=0;i<L.length;i++){if(L[i].url.indexOf(self.registration.scope)===0&&"focus" in L[i]){if("navigate" in L[i])L[i].navigate(u).catch(function(){});return L[i].focus();}}return self.clients.openWindow(u);}));});
