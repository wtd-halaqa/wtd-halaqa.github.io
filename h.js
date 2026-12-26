/* فحص بالشاشات: أسماء وهمية، وما يلمس بيانات الموقع */
(async()=>{const C=window.CHK,R='https://raw.githubusercontent.com/wtd-halaqa/wtd-halaqa.github.io/';const g=u=>fetch(u).then(r=>{if(!r.ok)throw new Error(u+r.status);return r.text()});
const src=C.ref?R+C.ref+'/':'/';const ck=R+C.ck+'/';
const [ix,tr,fb,seed,scen]=await Promise.all([g(src+'index.html'),g(src+'trips.html'),g(ck+'fb.js'),g(ck+(C.sf||'seed2.json')),g(ck+'scen.js')]);
const pre=`<script>window.addEventListener('error',e=>{(top.__ERR=top.__ERR||[]).push((window.__TN||'')+' '+e.message+' @'+e.lineno)});window.alert=m=>{(top.__ERR=top.__ERR||[]).push('ALERT '+m)};window.confirm=()=>true;window.prompt=(m,d)=>d||'';<\/script>`;
const trB=URL.createObjectURL(new Blob([tr.replace('<head>','<head>'+pre).replace(/(["'(])logo\.png/g,'$1'+location.origin+'/logo.png')],{type:'text/html'}));
const ixH=ix.replace('<head>','<head>'+pre).replace('function loadFirebase(){','function loadFirebase(){return Promise.resolve();').replace(/src='trips\.html\?v=\d+#/g,"src='"+trB+"#").replace(/navigator\.serviceWorker\.register\([^)]*\)/g,'Promise.resolve()');
document.documentElement.style.cssText='background:#999';document.body.innerHTML='';document.body.style.cssText='margin:0;padding:6px;display:flex;flex-wrap:wrap;gap:6px;align-items:flex-start;width:'+(C.vw||1600)+'px';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));window.sleep=sleep;(0,eval)(scen);
const out=[];
await Promise.all(C.tiles.map(async(t,i)=>{const f=document.createElement('iframe');f.style.cssText=`border:0;width:${t.w}px;height:${t.h}px;background:#fff;flex:none`;document.body.appendChild(f);const w=f.contentWindow;
 let data=JSON.parse(seed);const RP0=data.__rp;delete data.__rp;let H=ixH;if(t.ptok)H=H.replace("const PTOK=location.hash.startsWith('#p-')","const PTOK=1?'"+t.ptok+"':location.hash.startsWith('#p-')");if(RP0)H=H.replace('<head>','<head><script>window.WTD_RLY="https://relay.test";(function(){var f=window.fetch.bind(window),R='+JSON.stringify(RP0).replace(/</g,'\\u003c')+';window.fetch=function(u,o){if(String(u).indexOf("https://relay.test")!==0)return f(u,o);var p=String(u).slice(18),b={};try{b=JSON.parse(o.body)}catch(e){}var x=p==="/r"?{r:R}:p==="/p"?{m:(R[b.t]||{}).m||[]}:{ok:1,k:"x"};return Promise.resolve(new Response(JSON.stringify(x)))}})();<\/script>');if(t.seed)data=(await window.SCEN[t.seed](data))||data;
 const d=f.contentDocument;d.open();w.__TN='#'+i;w.__STORE={data,subs:new Set(),writes:[],warn:[]};w.__USER=t.user||'demo@example.com';w.eval(fb);
 const nw=()=>f.contentWindow;d.write(H);d.close();const W=nw();if(!W.firebase)W.eval(fb);
 await sleep(1800);if(!t.ptok)W.location.hash=t.v||'take';await sleep(t.wait||2200);const tf=()=>{const x=W.document.getElementById('tripsF');return x&&x.contentWindow};
 if(t.act){try{for(const a of [].concat(t.act)){const fn=typeof a==='string'?new Function('W','T','sleep','d','return (async()=>{'+a+'})()'):a;await fn(W,tf(),sleep,W.document);await sleep(350)}}catch(e){(window.__ERR=window.__ERR||[]).push('act '+i+' '+e.message)}}
 if(t.y!=null)W.scrollTo(0,t.y);if(C.audit)out.push([t.v,t.w,window.AUDIT(W,tf())]);}));
await sleep(500);const j=document.createElement('pre');j.id='OUT';j.textContent=JSON.stringify({out,err:window.__ERR||[]});if(!C.audit)j.style.cssText='width:100%;font:11px monospace;max-height:60px;overflow:hidden;margin:0';document.body.appendChild(j);
const k=document.createElement('i');k.id='DONE';document.body.appendChild(k)})().catch(e=>{document.body.innerHTML='<pre id=OUT>'+e.stack+'</pre><i id=DONE></i>'});
