// Firebase for the Painel de Lucro site outside Claude: email login and a small
// database layer with the same doc/collection calls the page already makes.
import {initializeApp,deleteApp} from 'firebase/app';
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut,sendPasswordResetEmail,createUserWithEmailAndPassword,updatePassword,EmailAuthProvider,reauthenticateWithCredential,connectAuthEmulator,inMemoryPersistence,setPersistence,sendEmailVerification,reload} from 'firebase/auth';
import {initializeFirestore,persistentLocalCache,persistentMultipleTabManager,memoryLocalCache,doc,collection,getDoc,getDocs,setDoc,deleteDoc,onSnapshot,connectFirestoreEmulator,writeBatch,deleteField,FieldPath} from 'firebase/firestore';

let CFG=null,app=null,auth=null,fs=null;

// the page reads these codes in its error messages
const CODES={'permission-denied':'invalid_argument','resource-exhausted':'quota_exceeded','unavailable':'unavailable','invalid-argument':'invalid_argument'};
const wrapErr=e=>{const o=new Error(e&&e.message||String(e));o.code=CODES[e&&e.code]||e&&e.code||'unknown';o.fbCode=e&&e.code;return o};
const p=pr=>pr.catch(e=>{throw wrapErr(e)});

const meta=s=>({fromCache:!!(s.metadata&&s.metadata.fromCache),hasPendingWrites:!!(s.metadata&&s.metadata.hasPendingWrites)});
const docSnap=s=>({id:s.id,exists:s.exists(),data:()=>s.data(),metadata:meta(s)});
const qSnap=q=>({docs:q.docs.map(docSnap),size:q.size,empty:q.empty,metadata:meta(q)});

// Products and listings are packed many to a document (each item as JSON text under m.<id>), so opening
// the site reads a few dozen documents instead of hundreds, and a big import is one write per document.
const PACK={products:16,anuncios:24};
const packed=path=>{const m=/^(.+\/lists)\/(products|anuncios)$/.exec(path);return m?{coll:m[1]+'/pk_'+m[2],n:PACK[m[2]]}:null};
const bucket=(pk,id)=>{let h=2166136261;for(let i=0;i<id.length;i++){h^=id.charCodeAt(i);h=Math.imul(h,16777619)}return pk.coll+'/b'+String((h>>>0)%pk.n).padStart(2,'0')};
let PEND=new Map(),ptimer=0;
function pwrite(pk,id,v){id=String(id);return new Promise((res,rej)=>{const bp=bucket(pk,id);let m=PEND.get(bp);if(!m)PEND.set(bp,m=new Map());const e=m.get(id)||{w:[]};e.v=v;e.w.push([res,rej]);m.set(id,e);if(!ptimer)ptimer=setTimeout(pflush,50)})}
async function pflush(){ptimer=0;const all=[...PEND];PEND=new Map();const waits=[];
 for(let i=0;i<all.length;i+=400){const batch=writeBatch(fs),w=[];
  for(const [bp,m] of all.slice(i,i+400)){const data={m:{}},fps=[];
   for(const [id,e] of m){data.m[id]=e.v===undefined?deleteField():JSON.stringify(e.v);fps.push(new FieldPath('m',id));w.push(...e.w)}
   batch.set(doc(fs,bp),data,{mergeFields:fps})}
  waits.push(batch.commit().then(()=>{for(const [r] of w)r()},er=>{const x=wrapErr(er);for(const [,j] of w)j(x)}))}
 await Promise.all(waits)}
const parse=raw=>{if(typeof raw!=='string')return undefined;try{return JSON.parse(raw)}catch(e){return undefined}};
function unpack(q){const docs=[],md=meta(q);for(const s of q.docs){const m=(s.data()||{}).m||{};for(const id in m){const v=parse(m[id]);if(v!==undefined)docs.push({id,exists:true,data:()=>v,metadata:md})}}return{docs,size:docs.length,empty:!docs.length,metadata:md}}
function PD(pk,id){id=String(id);const ref=()=>doc(fs,bucket(pk,id));
 const pick=s=>{const v=s.exists()?parse(((s.data()||{}).m||{})[id]):undefined;return{id,exists:v!==undefined,data:()=>v,metadata:meta(s)}};
 return{id,path:pk.coll+'/'+id,
  get:()=>p(getDoc(ref()).then(pick)),
  set:v=>pwrite(pk,id,JSON.parse(JSON.stringify(v))),
  delete:()=>pwrite(pk,id,undefined),
  onSnapshot:(cb,err)=>onSnapshot(ref(),{includeMetadataChanges:true},s=>cb(pick(s)),e=>err&&err(wrapErr(e)))}}

function D(path){return{path,id:path.split('/').pop(),
 get:()=>p(getDoc(doc(fs,path)).then(docSnap)),
 set:(v,o)=>p(setDoc(doc(fs,path),v,o||{})),
 delete:()=>p(deleteDoc(doc(fs,path))),
 onSnapshot:(cb,err)=>onSnapshot(doc(fs,path),{includeMetadataChanges:true},s=>cb(docSnap(s)),e=>err&&err(wrapErr(e))),
 collection:n=>C(path+'/'+n)}}
function C(path){const pk=packed(path);if(pk)return{path,
 doc:id=>PD(pk,id),
 get:()=>p(getDocs(collection(fs,pk.coll)).then(unpack)),
 onSnapshot:(cb,err)=>onSnapshot(collection(fs,pk.coll),{includeMetadataChanges:true},q=>cb(unpack(q)),e=>err&&err(wrapErr(e)))};
 return{path,
 doc:id=>D(path+'/'+id),
 get:()=>p(getDocs(collection(fs,path)).then(qSnap)),
 onSnapshot:(cb,err)=>onSnapshot(collection(fs,path),{includeMetadataChanges:true},q=>cb(qSnap(q)),e=>err&&err(wrapErr(e)))}}

function init(cfg){
 if(app)return;CFG=cfg;app=initializeApp({apiKey:cfg.apiKey,authDomain:cfg.authDomain,projectId:cfg.projectId,appId:cfg.appId,storageBucket:cfg.storageBucket,messagingSenderId:cfg.messagingSenderId});
 auth=getAuth(app);auth.languageCode='pt-BR';
 let cache;try{cache=persistentLocalCache({tabManager:persistentMultipleTabManager()})}catch(e){cache=memoryLocalCache()}
 fs=initializeFirestore(app,{localCache:cache,ignoreUndefinedProperties:true});
 if(cfg.emulator){connectAuthEmulator(auth,'http://'+cfg.emulator.auth,{disableWarnings:true});const [h,pt]=cfg.emulator.firestore.split(':');connectFirestoreEmulator(fs,h,+pt)}
}

// who may do what: the owner is listed in the rules; everyone else has a document in "acesso"
async function role(){const u=auth.currentUser;if(!u)return null;const em=(u.email||'').toLowerCase();let off=false;
 // a project whose Firestore database was never created answers not-found
 try{const q=await getDocs(collection(fs,'acesso'));if(!q.metadata.fromCache)return{email:em,owner:true,edit:true};off=true}catch(e){if(e.code==='not-found')return{email:em,setup:true};if(e.code==='unavailable')off=true}
 try{const s=await getDoc(doc(fs,'acesso',em));if(s.exists()){const d=s.data()||{};if(!u.emailVerified)return{email:em,owner:false,edit:false,verify:true};return{email:em,owner:false,edit:d.edita===true}}if(s.metadata.fromCache)off=true}catch(e){if(e.code==='unavailable')off=true}
 return off?{email:em,owner:false,edit:true,offline:true}:{email:em,owner:false,edit:false,none:true}}

// add a person: their login is made in a second, throwaway app so the owner stays signed in;
// they get an email to confirm the address, and the rules let them in only once it is confirmed
async function addPerson(email,pass,edit){email=String(email||'').trim().toLowerCase();
 const tmp=initializeApp(app.options,'add-'+Date.now());const a2=getAuth(tmp);await setPersistence(a2,inMemoryPersistence);
 if(CFG.emulator)connectAuthEmulator(a2,'http://'+CFG.emulator.auth,{disableWarnings:true});
 let made=false;
 try{const c=await createUserWithEmailAndPassword(a2,email,pass);made=true;await sendEmailVerification(c.user).catch(()=>{})}
 catch(e){if(e.code!=='auth/email-already-in-use'){await deleteApp(tmp).catch(()=>{});throw e}}
 finally{await signOut(a2).catch(()=>{});await deleteApp(tmp).catch(()=>{})}
 await p(setDoc(doc(fs,'acesso',email),{edita:!!edit,desde:new Date().toISOString().slice(0,10)}));
 return{made}}
const listPeople=()=>p(getDocs(collection(fs,'acesso')).then(q=>q.docs.map(d=>({email:d.id,...d.data()}))));
const setPerson=(email,edit)=>p(setDoc(doc(fs,'acesso',email),{edita:!!edit},{merge:true}));
const removePerson=email=>p(deleteDoc(doc(fs,'acesso',email)));
async function refreshUser(){const u=auth.currentUser;if(!u)return false;await reload(u);await u.getIdToken(true);return !!(auth.currentUser&&auth.currentUser.emailVerified)}
async function changePass(cur,next){const u=auth.currentUser;await reauthenticateWithCredential(u,EmailAuthProvider.credential(u.email,cur));await updatePassword(u,next)}

window.FB={init,
 onAuth:cb=>onAuthStateChanged(auth,cb),
 user:()=>auth.currentUser,
 signIn:(e,s)=>signInWithEmailAndPassword(auth,String(e||'').trim(),s),
 signOut:()=>signOut(auth),
 reset:e=>sendPasswordResetEmail(auth,String(e||'').trim()),
 verifyAgain:()=>sendEmailVerification(auth.currentUser),refreshUser,
 changePass,role,addPerson,listPeople,setPerson,removePerson,
 db:()=>({doc:D,collection:C})};
