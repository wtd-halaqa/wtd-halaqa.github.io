/* موقع وتد: يفتح بدون إنترنت، ويجيب أحدث نسخة إذا توفر الإنترنت
 - C: صفحات الموقع. النسخة الجديدة ما تنفعّل إلا إذا نزلت كاملة، فلو النت ضعيف تبقى القديمة شغالة.
 - L: مكتبات الحسابات والخطوط: ثابتة، تنحفظ مرة وحدة وتبقى بين التحديثات. */
var C="watad-tahdeer-v68";
var L="watad-tahdeer-libs";
var CORE=["./","./index.html","./trips.html","./manifest.json","./logo.png","./icon-192.png","./icon-512.png"];
var FBV="https://www.gstatic.com/firebasejs/10.14.1/";
var LIBS=[FBV+"firebase-app-compat.js",FBV+"firebase-auth-compat.js",FBV+"firebase-firestore-compat.js"];
var FONT="https://fonts.googleapis.com/css2?family=Lalezar&family=Readex+Pro:wght@400;500;600;700&family=Rubik:wght@400;500;600;700&display=swap";
/* أدوات PDF والإكسل: تنحفظ إذا أمكن عشان التقارير تطلع بدون نت، ولو ما نزلت ما توقف التحديث */
var OPT=["https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js","https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"];
function abs(u){return new URL(u,self.registration.scope).href;}
self.addEventListener("install",function(e){e.waitUntil(caches.open(C).then(function(c){
  return Promise.all(CORE.map(function(u){return fetch(new Request(abs(u),{cache:"reload"})).then(function(res){if(!res.ok)throw new Error(u);return c.put(abs(u),res);});}));})
 .then(function(){return caches.open(L).then(function(l){return Promise.all(LIBS.map(function(u){return l.match(u).then(function(m){if(m)return;
   return fetch(u,{mode:"cors"}).then(function(res){if(!res.ok)throw new Error(u);return l.put(u,res);});});}))
  .then(function(){return fetch(FONT).then(function(res){if(!res.ok)return;return res.clone().text().then(function(t){var fs=t.match(/url\((https:[^)]+)\)/g)||[];
   return l.put(FONT,res).then(function(){return Promise.all(fs.map(function(x){var fu=x.slice(4,-1);return l.match(fu).then(function(m){if(m)return;return fetch(fu,{mode:"cors"}).then(function(r){if(r.ok)return l.put(fu,r);});}).catch(function(){});}));});});}).catch(function(){});});});})
 .then(function(){return self.skipWaiting();}));});
self.addEventListener("activate",function(e){e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k.indexOf("watad-tahdeer")===0&&k!==C&&k!==L;}).map(function(k){return caches.delete(k);}));}).then(function(){return self.clients.claim();}).then(function(){caches.open(L).then(function(l){OPT.forEach(function(u){l.match(u).then(function(m){if(!m)fetch(u,{mode:"cors"}).then(function(r){if(r.ok)l.put(u,r);}).catch(function(){});});});});}));});
self.addEventListener("fetch",function(e){var r=e.request;if(r.method!=="GET")return;var u=new URL(r.url);
 if(u.origin===location.origin&&u.pathname.indexOf("/demo/")===0)return;
 /* مكتبات بأرقام نسخ ثابتة: من الجهاز أول، وإذا ما كانت محفوظة تنجاب من النت وتنحفظ */
 if(/^(www\.gstatic\.com|cdnjs\.cloudflare\.com|fonts\.gstatic\.com|fonts\.googleapis\.com)$/.test(u.hostname)){e.respondWith(caches.open(L).then(function(l){return l.match(r).then(function(m){if(m)return m;
   return fetch(r).then(function(res){if(res&&(res.ok||res.type==="opaque"))l.put(r,res.clone());return res;});});}));return;}
 var same=u.origin===location.origin;if(!same)return;
 /* الصفحات: من النت إذا رد بسرعة، وإلا من الجهاز */
 var cached=function(){return caches.match(r,{ignoreSearch:true}).then(function(m){return m||(r.mode==="navigate"?caches.match(abs("./index.html")):undefined);});};
 var net=fetch(r).then(function(res){if(res&&(res.ok||res.type==="opaque")){var cp=res.clone();caches.open(C).then(function(c){c.put(r,cp);});}return res;});
 e.respondWith(new Promise(function(ok){var done=false;var t=setTimeout(function(){cached().then(function(m){if(m&&!done){done=true;ok(m);}});},3500);
  net.then(function(res){if(!done){done=true;clearTimeout(t);ok(res);}},function(){clearTimeout(t);cached().then(function(m){if(!done){done=true;ok(m||Response.error());}});});}));});
/* إشعار التحضير: يوصل بدون أي بيانات، والنص ثابت */
self.addEventListener("push",function(e){e.waitUntil(self.registration.showNotification("التحضير",{body:"جلسة اليوم ما تحضّرت للحين. اضغط وحضّرها.",icon:"./icon-192.png",badge:"./icon-192.png",dir:"rtl",lang:"ar",tag:"tahdeer"}));});
self.addEventListener("notificationclick",function(e){e.notification.close();var u=abs("./#take");e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(function(L){for(var i=0;i<L.length;i++){if(L[i].url.indexOf(self.registration.scope)===0&&"focus" in L[i]){if("navigate" in L[i])L[i].navigate(u).catch(function(){});return L[i].focus();}}return self.clients.openWindow(u);}));});
