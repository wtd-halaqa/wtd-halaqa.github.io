(function(){if(window.firebase&&window.firebase.__mock)return;
const LSK='WTD_CUPPREV_FS',bc=new BroadcastChannel('wtd-cupprev-fs');
const load=()=>JSON.parse(localStorage.getItem(LSK)||'{}');const listeners=new Set();const notify=()=>listeners.forEach(f=>f());
const saveDB=d=>{localStorage.setItem(LSK,JSON.stringify(d));bc.postMessage(1);setTimeout(notify,30)};bc.onmessage=()=>setTimeout(notify,60);window.addEventListener('storage',e=>{if(e.key===LSK)notify()});
class FieldPath{constructor(...p){this.p=p}}const DEL={__del:1};const clone=o=>o===undefined?undefined:JSON.parse(JSON.stringify(o));
function docSnap(path,data){return {id:path.split('/').pop(),exists:data!==undefined,data:()=>clone(data),metadata:{fromCache:false,hasPendingWrites:false}}}
function err(code){const e=new Error(code);e.code=code;return e}
function docRef(path){return {get:async()=>docSnap(path,load()[path]),
 set:async(d,o)=>{const db=load();if(o&&o.merge&&db[path]){const dm=(a,b)=>{for(const k in b){if(b[k]&&typeof b[k]==='object'&&!Array.isArray(b[k])&&a[k]&&typeof a[k]==='object')dm(a[k],b[k]);else a[k]=clone(b[k])}};dm(db[path],d)}else db[path]=clone(d);saveDB(db)},
 update:async(...a)=>{const db=load();if(!(path in db))throw err('not-found');const o=db[path];
  if(a.length===1&&a[0]&&!a[0].p){const m=a[0];a=[];for(const k in m)a.push({p:k.split('.')},m[k])}for(let i=0;i<a.length;i+=2){const p=typeof a[i]==='string'?a[i].split('.'):a[i].p,v=a[i+1];let c=o;for(let j=0;j<p.length-1;j++)c=c[p[j]]=(c[p[j]]&&typeof c[p[j]]==='object')?c[p[j]]:{};if(v===DEL)delete c[p[p.length-1]];else if(v&&v.__au){const L=Array.isArray(c[p[p.length-1]])?c[p[p.length-1]]:[];v.__au.forEach(x=>{if(!L.includes(x))L.push(x)});c[p[p.length-1]]=L}else c[p[p.length-1]]=clone(v)}saveDB(db)},
 delete:async()=>{const db=load();delete db[path];saveDB(db)},
 onSnapshot:(o,n,e)=>{if(typeof o==='function'){e=n;n=o}let last=null;const f=()=>{const v=JSON.stringify(load()[path]);if(v===last)return;last=v;n(docSnap(path,load()[path]))};listeners.add(f);setTimeout(f,0);return()=>listeners.delete(f)}}}
function coll(path,ord,lim,wh){const items=()=>{const db=load();let r=Object.keys(db).filter(k=>k.startsWith(path+'/')&&k.split('/').length===path.split('/').length+1).filter(k=>!wh||(db[k]&&db[k][wh[0]]===wh[2])).map(k=>{const d=docSnap(k,db[k]);d.ref=docRef(k);return d});if(ord)r.sort((a,b)=>{const x=a.data()[ord[0]],y=b.data()[ord[0]];return (x<y?-1:x>y?1:0)*(ord[1]==='desc'?-1:1)});if(lim)r=r.slice(0,lim);return r};
 return {where:(f,o,v)=>coll(path,ord,lim,[f,o,v]),orderBy:(f,d)=>coll(path,[f,d],lim,wh),limit:n=>coll(path,ord,n),doc:id=>docRef(path+'/'+id),get:async()=>({docs:items()}),
 onSnapshot:(o,n,e)=>{if(typeof o==='function'){e=n;n=o}let prev=null;const f=()=>{const cur=items(),M={};cur.forEach(d=>M[d.id]=JSON.stringify(d.data()));const ch=[];const P=prev||{};
   Object.keys(M).forEach(id=>{if(!(id in P))ch.push({type:'added',doc:cur.find(x=>x.id===id)});else if(P[id]!==M[id])ch.push({type:'modified',doc:cur.find(x=>x.id===id)})});
   Object.keys(P).forEach(id=>{if(!(id in M))ch.push({type:'removed',doc:docSnap(path+'/'+id,JSON.parse(P[id]))})});
   const first=prev===null;prev=M;if(!ch.length&&!first)return;n({docs:cur,size:cur.length,empty:!cur.length,docChanges:()=>ch,metadata:{fromCache:false,hasPendingWrites:false}})};listeners.add(f);setTimeout(f,0);return()=>listeners.delete(f)}}}
const A=()=>JSON.parse(localStorage.getItem('WTD_DEMO_AUTH')||'{}'),sA=a=>localStorage.setItem('WTD_DEMO_AUTH',JSON.stringify(a));const cbs=[];let cur=sessionStorage.getItem('WTD_DEMO_CUR');
const mk=em=>({email:em,get emailVerified(){const a=A()[em];return !!(a&&a.verified)},sendEmailVerification:async()=>{},reload:async()=>{},getIdToken:async()=>'t'});
const auth={languageCode:'',get currentUser(){return cur?mk(cur):null},onAuthStateChanged:cb=>{cbs.push(cb);setTimeout(()=>cb(cur?mk(cur):null),0)},
 signInWithEmailAndPassword:async(em,pw)=>{em=em.toLowerCase();const a=A()[em];if(!a||a.pw!==pw)throw err('auth/invalid-credential');cur=em;sessionStorage.setItem('WTD_DEMO_CUR',em);cbs.forEach(c=>c(mk(em)))},
 createUserWithEmailAndPassword:async(em,pw)=>{em=em.toLowerCase();const a=A();if(a[em])throw err('auth/email-already-in-use');if(pw.length<6)throw err('auth/weak-password');a[em]={pw,verified:false};sA(a);cur=em;sessionStorage.setItem('WTD_DEMO_CUR',em);return {user:mk(em)}},
 sendPasswordResetEmail:async em=>{window.__reset=em},signOut:async()=>{cur=null;sessionStorage.removeItem('WTD_DEMO_CUR');cbs.forEach(c=>c(null))}};
const fs={enablePersistence:async()=>{},doc:docRef,collection:p=>coll(p),collectionGroup:n=>({get:async()=>{const db=load();return {docs:Object.keys(db).filter(k=>{const a=k.split('/');return a.length>=2&&a[a.length-2]===n}).map(k=>{const d=docSnap(k,db[k]);d.ref=Object.assign(docRef(k),{path:k});return d})}}})};const firestore=()=>fs;firestore.FieldPath=FieldPath;firestore.FieldValue={delete:()=>DEL,arrayUnion:(...x)=>({__au:x})};
window.firebase={__mock:1,initializeApp:()=>{},auth:()=>auth,firestore};
})();
