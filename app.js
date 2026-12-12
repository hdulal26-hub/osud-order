import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {getAuth,onAuthStateChanged,signInWithPopup,GoogleAuthProvider,signOut} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {getFirestore,collection,addDoc,doc,updateDoc,onSnapshot,query,where,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import {cfg,SELLER_EMAIL} from "./firebase-config.js";

const app=initializeApp(cfg),auth=getAuth(app),db=getFirestore(app);
const root=document.getElementById("app");
const money=n=>"৳"+(Math.round(n*100)/100).toFixed(2);
const h=(t,p={},...c)=>{const e=document.createElement(t);
  for(const[k,v]of Object.entries(p))k.startsWith("on")?e.addEventListener(k.slice(2),v):k==="class"?e.className=v:k==="list"?e.setAttribute(k,v):e[k]=v;
  c.flat().forEach(x=>e.append(x));return e};
let user,isSeller,meds=[],unsubs=[];

const notify=async(orderId,event)=>{
  try{const t=await auth.currentUser.getIdToken();
    await fetch("/api/notify",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+t},body:JSON.stringify({orderId,event})});}
  catch(e){console.error(e)}};

onAuthStateChanged(auth,u=>{unsubs.forEach(f=>f());unsubs=[];user=u;isSeller=!!u&&u.email===SELLER_EMAIL;u?start():login()});

function login(){root.replaceChildren(h("h1",{},"💊 ঔষধ অর্ডার"),
  h("button",{class:"btn",onclick:()=>signInWithPopup(auth,new GoogleAuthProvider())},"Google দিয়ে লগইন"))}

function start(){
  const list=h("div");
  root.replaceChildren(
    h("div",{class:"top"},h("b",{},user.displayName||user.email),h("button",{class:"btn alt",onclick:()=>signOut(auth)},"লগআউট")),
    isSeller?catalog():newOrder(),
    h("h2",{},isSeller?"অর্ডারসমূহ":"আমার অর্ডার"),list);
  unsubs.push(onSnapshot(collection(db,"medicines"),s=>{
    meds=s.docs.map(d=>d.data());
    document.getElementById("meds").replaceChildren(...meds.map(m=>h("option",{value:m.name})))}));
  const q=isSeller?collection(db,"orders"):query(collection(db,"orders"),where("buyerUid","==",user.uid));
  unsubs.push(onSnapshot(q,s=>{
    const o=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0));
    list.replaceChildren(...o.map(x=>isSeller&&x.status==="pending"?sellerCard(x):receipt(x)))}));
}

function catalog(){
  const n=h("input",{class:"n",placeholder:"ঔষধের নাম"}),p=h("input",{class:"q",type:"number",min:0,step:"any",placeholder:"দাম"});
  return h("section",{class:"card"},h("b",{},"ঔষধের তালিকা (ঐচ্ছিক, দাম অটো আসবে)"),
    h("div",{class:"row"},n,p,h("button",{class:"btn",onclick:async()=>{
      if(!n.value.trim())return;await addDoc(collection(db,"medicines"),{name:n.value.trim(),price:+p.value||0});n.value=p.value=""}},"যোগ")))}

function newOrder(){
  const rows=h("div"),msg=h("p",{class:"hint"});
  const add=()=>rows.append(h("div",{class:"row"},h("input",{class:"n",list:"meds",placeholder:"ঔষধের নাম"}),h("input",{class:"q",type:"number",min:1,value:1})));
  add();
  return h("section",{class:"card"},h("b",{},"নতুন অর্ডার"),rows,
    h("button",{class:"btn alt",onclick:add},"+ ঔষধ"),
    h("button",{class:"btn",onclick:async()=>{
      const items=[...rows.children].map(r=>({name:r.children[0].value.trim(),qty:+r.children[1].value})).filter(i=>i.name&&i.qty>0);
      if(!items.length)return;
      const ref=await addDoc(collection(db,"orders"),{buyerUid:user.uid,buyerName:user.displayName||"",buyerEmail:user.email,items,status:"pending",createdAt:serverTimestamp()});
      notify(ref.id,"new");rows.replaceChildren();add();msg.textContent="অর্ডার পাঠানো হয়েছে ✓"}},"অর্ডার পাঠান"),msg)}

function sellerCard(o){
  const rs=o.items.map(i=>({i,
    g:h("input",{type:"number",min:0,value:i.qty,placeholder:"দিলাম",class:"q"}),
    p:h("input",{type:"number",min:0,step:"any",placeholder:"দাম/পিস",class:"q",value:meds.find(m=>m.name.toLowerCase()===i.name.toLowerCase())?.price??""})}));
  const dt=h("select",{},h("option",{value:"pct"},"%"),h("option",{value:"amt"},"৳")),dv=h("input",{type:"number",min:0,step:"any",value:0,class:"q"}),tot=h("b");
  const calc=()=>{
    const lines=rs.map(({i,g,p})=>{const q=+g.value||0,pr=+p.value||0;return{name:i.name,req:i.qty,qty:q,price:pr,total:q*pr}});
    const subtotal=lines.reduce((a,l)=>a+l.total,0);
    const discount=dt.value==="pct"?subtotal*Math.min(+dv.value||0,100)/100:Math.min(+dv.value||0,subtotal);
    return{lines,subtotal,discount,total:subtotal-discount}};
  const upd=()=>tot.textContent="মোট: "+money(calc().total);
  [...rs.flatMap(r=>[r.g,r.p]),dt,dv].forEach(e=>e.addEventListener("input",upd));upd();
  return h("section",{class:"card"},h("b",{},(o.buyerName||o.buyerEmail)+" — অপেক্ষমাণ"),
    ...rs.map(r=>h("div",{class:"row"},h("span",{class:"n"},r.i.name+" (চেয়েছে "+r.i.qty+")"),r.g,r.p)),
    h("div",{class:"row"},h("span",{class:"n"},"ডিসকাউন্ট"),dv,dt),tot,h("br"),
    h("button",{class:"btn",onclick:async()=>{
      await updateDoc(doc(db,"orders",o.id),{...calc(),status:"confirmed",confirmedAt:serverTimestamp()});
      notify(o.id,"confirmed")}},"কনফার্ম ও রিসিট পাঠান"))}

function receipt(o){
  const c=o.status==="confirmed";
  return h("section",{class:"card"},
    h("b",{},(isSeller?(o.buyerName||o.buyerEmail)+" — ":"")+(c?"✅ কনফার্মড":"⏳ অপেক্ষমাণ")),
    ...(c?o.lines.map(l=>h("div",{class:"row"},h("span",{class:"n"},l.name+(l.qty?" × "+l.qty+" @ "+money(l.price):" — দেওয়া হয়নি")),h("span",{},l.qty?money(l.total):"")))
         :o.items.map(i=>h("div",{},i.name+" — "+i.qty))),
    c?h("div",{},"সাবটোটাল "+money(o.subtotal)+" | ডিসকাউন্ট −"+money(o.discount)):"",
    c?h("b",{},"সর্বমোট "+money(o.total)):"")}
