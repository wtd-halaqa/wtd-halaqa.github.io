window.SCEN={};
/* فحص آلي: تجاوز العرض، أزرار صغيرة، نص مقصوص، تباين ضعيف، خانات بدون اسم */
window.AUDIT=(W,T)=>{const res={ov:[],small:[],clip:[],con:[],lab:[],ov2:[]};const L=c=>{const m=c.match(/[\d.]+/g).map(Number);return {r:m[0],g:m[1],b:m[2],a:m[3]==null?1:m[3]}};const lum=c=>{const f=x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4};return .2126*f(c.r)+.7152*f(c.g)+.0722*f(c.b)};
 const nm=e=>(e.tagName+'.'+String(e.className&&e.className.baseVal===undefined?e.className:'')+' «'+(e.textContent||e.value||e.placeholder||e.getAttribute('aria-label')||'').trim().replace(/\s+/g,' ').slice(0,30)+'»').slice(0,90);
 const go=(w)=>{if(!w)return;const D=w.document,vw=w.innerWidth;if(D.documentElement.scrollWidth>vw+1)res.ov.push('PAGE '+D.documentElement.scrollWidth+'>'+vw);
 for(const e of D.body.querySelectorAll('*')){const s=w.getComputedStyle(e);if(s.display==='none'||s.visibility==='hidden')continue;const r=e.getBoundingClientRect();if(!r.width||!r.height)continue;if(e.closest('[hidden]'))continue;
  if((r.left<-2||r.right>vw+2)&&s.position!=='fixed'){let p=e.parentElement,sc=0;while(p){const o=w.getComputedStyle(p).overflowX;if(o==='auto'||o==='scroll'||o==='hidden'||o==='clip'&&p!==D.body){sc=1;break}p=p.parentElement}if(!sc)res.ov.push(nm(e)+' '+Math.round(r.left)+'..'+Math.round(r.right))}
  if(e.matches('button,a[href],select,input:not([type=hidden]),summary,[onclick]')&&vw<500&&(r.height<32||r.width<28)&&!(s.display==='inline'))res.small.push(nm(e)+' '+Math.round(r.width)+'x'+Math.round(r.height));
  if(e.matches('input:not([type=hidden]):not([type=file]),select,textarea')&&!(e.labels&&e.labels.length)&&!e.getAttribute('aria-label')&&!e.title)res.lab.push(nm(e)+'#'+e.id);
  if(e.matches('button,a[href]')&&!e.textContent.trim()&&!e.getAttribute('aria-label')&&!e.title)res.lab.push('NONAME '+e.outerHTML.slice(0,90));
  const own=[...e.childNodes].some(n=>n.nodeType===3&&n.nodeValue.trim());
  if(own){if(e.scrollWidth>e.clientWidth+2&&s.overflowX!=='visible'&&s.overflowX!=='auto'&&s.display!=='inline')res.clip.push(nm(e)+' '+e.scrollWidth+'>'+e.clientWidth);
   if(e.scrollWidth>e.clientWidth+2&&s.overflowX==='visible'&&s.display!=='inline')res.ov2.push(nm(e)+' '+e.scrollWidth+'>'+e.clientWidth);
   let p=e,bg=null,img=0,op=1;while(p){const q=w.getComputedStyle(p);op*=+q.opacity;if(!bg){if(q.backgroundImage!=='none'){img=1;break}const b=L(q.backgroundColor);if(b.a>.9)bg=b;else if(b.a>0){img=1;break}}p=p.parentElement}
   if(!img&&bg){const f=L(s.color);const a=lum(f),b=lum(bg),c=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);const big=parseFloat(s.fontSize)>=24||(parseFloat(s.fontSize)>=18.6&&+s.fontWeight>=700);if(c<(big?3:4.5))res.con.push(nm(e)+' '+c.toFixed(1)+' '+s.fontSize)}
   if(parseFloat(s.fontSize)<12)res.small.push('FONT '+s.fontSize+' '+nm(e))}}};
 const tf=W.document.getElementById('tripsF');go(W);if(T&&tf&&!tf.hidden)go(T);for(const k in res){const c={};res[k].forEach(x=>c[x]=(c[x]||0)+1);res[k]=Object.entries(c).slice(0,25).map(([a,b])=>b>1?a+' ×'+b:a)}return res};
