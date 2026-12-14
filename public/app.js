import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {getFirestore,collection,addDoc,doc,updateDoc,onSnapshot,query,where,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import * as C from "./firebase-config.js";
const cfg=C.cfg,SELLER_EMAIL=C.SELLER_EMAIL,ADMIN_WHATSAPP=(C.ADMIN_WHATSAPP||"").replace(/\D/g,"");

const app=initializeApp(cfg),auth=getAuth(app),db=getFirestore(app);
const root=document.getElementById("app");
const money=n=>"৳"+(Math.round(n*100)/100).toFixed(2);
const h=(t,p={},...c)=>{const e=document.createElement(t);
  for(const[k,v]of Object.entries(p))k.startsWith("on")?e.addEventListener(k.slice(2),v):k==="class"?e.className=v:k==="list"?e.setAttribute(k,v):e[k]=v;
  c.flat().forEach(x=>e.append(x));return e};
let user,isSeller,meds=[],unsubs=[];
const DEFAULT_MEDS=["Napa 500mg","Napa Extra","Ace 500mg","Ace Plus","Seclo 20mg","Seclo 40mg","Maxpro 20mg","Losectil 20mg","Sergel 20mg","Fexo 120mg","Fexo 180mg","Monas 10mg","Alatrol 10mg","Histacin 4mg","Cef-3 200mg","Azithromycin 500mg","Ciprofloxacin 500mg","Amoxicillin 500mg","Metformin 500mg","Gliclazide 80mg","Amlodipine 5mg","Amdocal 5mg","Losartan 50mg","Atenolol 50mg","Bisoprolol 5mg","Atorvastatin 10mg","Rosuvastatin 10mg","Clopidogrel 75mg","Ecosprin 75mg","Furosemide 40mg","Domperidone 10mg","Ostocal-D","Calcium + Vitamin D3","Neuro-B","Vitamin B Complex","Vitamin C 500mg","Multivitamin","ORS Saline","Bisacodyl 5mg","Lactulose Syrup"];
const medNames=()=>[...new Set([...DEFAULT_MEDS,...meds.map(m=>m.name)])].sort((a,b)=>a.localeCompare(b));
function fillSel(sel){const v=sel.value;sel.replaceChildren(h("option",{value:""},"ঔষধ বাছুন"),...medNames().map(n=>h("option",{value:n},n)),h("option",{value:"__other"},"অন্য (নিজে লিখুন)"));sel.value=v}


const notify=async(orderId,event)=>{
  try{const t=await auth.currentUser.getIdToken();
    await fetch("/api/notify",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+t},body:JSON.stringify({orderId,event})});}
  catch(e){console.error(e)}};

onAuthStateChanged(auth,u=>{unsubs.forEach(f=>f());unsubs=[];user=u;isSeller=!!u&&u.email===SELLER_EMAIL;u?start():login()});

function login(){
  const u=h("input",{placeholder:"ইউজারনেম",autocomplete:"username"}),p=h("input",{type:"password",placeholder:"পাসওয়ার্ড",autocomplete:"current-password"}),m=h("p",{class:"hint"});
  p.style.marginTop="8px";
  const go=async()=>{m.textContent="";try{await signInWithEmailAndPassword(auth,u.value.trim().toLowerCase()+"@osud.app",p.value)}catch(e){m.textContent="ইউজারনেম বা পাসওয়ার্ড ভুল।"}};
  p.addEventListener("keydown",e=>{if(e.key==="Enter")go()});
  root.replaceChildren(h("h1",{},"💊 ঔষধ অর্ডার"),h("section",{class:"card"},u,p,h("button",{class:"btn",onclick:go},"লগইন"),m))}

const who=()=>who().split("@")[0];

function start(){
  const list=h("div");
  root.replaceChildren(
    h("div",{class:"top"},h("b",{},who()),h("button",{class:"btn alt",onclick:()=>signOut(auth)},"লগআউট")),
    isSeller?catalog():newOrder(),
    h("h2",{},isSeller?"অর্ডারসমূহ":"আমার অর্ডার"),list);
  unsubs.push(onSnapshot(collection(db,"medicines"),s=>{meds=s.docs.map(d=>d.data());document.querySelectorAll(".medsel").forEach(fillSel)}));
  const q=isSeller?collection(db,"orders"):query(collection(db,"orders"),where("buyerUid","==",user.uid));
  unsubs.push(onSnapshot(q,s=>{
    const o=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0));
    list.replaceChildren(...o.map(x=>isSeller&&x.status==="pending"?sellerCard(x):receipt(x)))}));
}

function catalog(){
  const n=h("input",{class:"n",placeholder:"ঔষধের নাম"}),p=h("input",{class:"q",type:"number",min:0,step:"any",placeholder:"দাম"});
  const bulk=h("textarea",{rows:5,placeholder:"প্রতি লাইনে একটি: নাম, দাম (দাম না দিলেও চলবে)\nNapa 500mg, 1.2\nSeclo 20mg, 6"});
  bulk.style.cssText="width:100%;padding:9px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink);font:inherit";
  const msg=h("p",{class:"hint"});
  const exists=nm=>meds.some(m=>m.name.toLowerCase()===nm.toLowerCase());
  return h("section",{class:"card"},h("b",{},"ঔষধের তালিকা ও দাম"),
    h("div",{class:"row"},n,p,h("button",{class:"btn",onclick:async()=>{
      if(!n.value.trim()||exists(n.value.trim()))return;await addDoc(collection(db,"medicines"),{name:n.value.trim(),price:+p.value||0});n.value=p.value=""}},"যোগ")),
    bulk,h("button",{class:"btn alt",onclick:async()=>{
      let c=0;for(const line of bulk.value.split("\n")){const[nm,pr]=line.split(",").map(x=>x.trim());if(!nm||exists(nm))continue;await addDoc(collection(db,"medicines"),{name:nm,price:+pr||0});c++}
      bulk.value="";msg.textContent=c+"টি যোগ হয়েছে ✓"}},"সব একসাথে যোগ করুন"),msg)}

function newOrder(){
  const rows=h("div"),msg=h("p",{class:"hint"});
  const add=()=>{
    const sel=h("select",{class:"n medsel"}),txt=h("input",{class:"n",placeholder:"ঔষধের নাম লিখুন"}),q=h("input",{class:"q",type:"number",min:1,value:1});
    txt.style.display="none";fillSel(sel);
    sel.addEventListener("change",()=>{txt.style.display=sel.value==="__other"?"":"none"});
    rows.append(h("div",{class:"row"},sel,txt,q))};
  add();
  return h("section",{class:"card"},h("b",{},"নতুন অর্ডার"),rows,
    h("button",{class:"btn alt",onclick:add},"+ আরেকটি ঔষধ"),
    h("button",{class:"btn",onclick:async()=>{
      const items=[...rows.children].map(r=>({name:(r.children[0].value==="__other"?r.children[1].value:r.children[0].value).trim(),qty:+r.children[2].value})).filter(i=>i.name&&i.qty>0);
      if(!items.length)return;
      const ref=await addDoc(collection(db,"orders"),{buyerUid:user.uid,buyerName:who(),buyerEmail:user.email,items,status:"pending",createdAt:serverTimestamp()});
      notify(ref.id,"new");rows.replaceChildren();add();const t="আসসালামু আলাইকুম ভাই, আমি ঔষধের অর্ডার দিয়েছি। সাইটে দেখে কনফার্ম করুন: "+location.origin;
      msg.replaceChildren("অর্ডার পাঠানো হয়েছে ✓ ",ADMIN_WHATSAPP?h("a",{href:"https://wa.me/"+ADMIN_WHATSAPP+"?text="+encodeURIComponent(t),target:"_blank",rel:"noopener"},"WhatsApp এ আসাদ ভাইকে জানান"):"")}},"অর্ডার পাঠান"),msg)}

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
      notify(o.id,"confirmed");
      for(const l of calc().lines)if(l.price>0&&!meds.some(m=>m.name.toLowerCase()===l.name.toLowerCase()))addDoc(collection(db,"medicines"),{name:l.name,price:l.price})}},"কনফার্ম ও রিসিট পাঠান"))}

function receipt(o){
  const c=o.status==="confirmed",no=o.id.slice(0,6).toUpperCase(),ts=o.confirmedAt||o.createdAt;
  const when=ts?.seconds?new Date(ts.seconds*1000).toLocaleDateString("bn-BD",{year:"numeric",month:"long",day:"numeric"}):"";
  const card=h("section",{class:"card"},
    h("b",{},(isSeller?(o.buyerName||o.buyerEmail)+" — ":"")+(c?"🧾 বিল #"+no+" ("+when+")":"⏳ অপেক্ষমাণ")),
    ...(c?o.lines.map(l=>h("div",{class:"row"},h("span",{class:"n"},l.name+(l.qty?" × "+l.qty+" @ "+money(l.price):" — দেওয়া হয়নি")),h("span",{},l.qty?money(l.total):"")))
         :o.items.map(i=>h("div",{},i.name+" — "+i.qty))),
    c?h("div",{},"সাবটোটাল "+money(o.subtotal)+" | ডিসকাউন্ট −"+money(o.discount)):"",
    c?h("b",{},"সর্বমোট "+money(o.total)):"");
  if(c)card.append(h("div",{},h("button",{class:"btn alt",onclick:()=>printBill(o,no,when)},"🖨️ বিল প্রিন্ট / PDF")));
  return card}

function printBill(o,no,when){
  let a=document.getElementById("printArea");
  if(!a){a=h("div",{id:"printArea"});document.body.append(a);
    const st=document.createElement("style");
    st.textContent="#printArea{display:none}@media print{body>*:not(#printArea){display:none!important}#printArea{display:block;color:#000;background:#fff;font:15px/1.6 sans-serif;padding:16px}#printArea table{width:100%;border-collapse:collapse}#printArea td,#printArea th{border-bottom:1px solid #999;padding:5px;text-align:left}}";
    document.head.append(st)}
  const rows=o.lines.filter(l=>l.qty>0).map((l,i)=>h("tr",{},...[i+1,l.name,l.qty,money(l.price),money(l.total)].map(x=>h("td",{},String(x)))));
  a.replaceChildren(h("h2",{},"ঔষধের বিল"),h("p",{},"বিল নং: "+no+" | তারিখ: "+when),h("p",{},"ক্রেতা: "+(o.buyerName||o.buyerEmail)),
    h("table",{},h("tr",{},...["ক্রম","ঔষধ","পরিমাণ","দাম","মোট"].map(x=>h("th",{},x))),...rows),
    h("p",{},"সাবটোটাল: "+money(o.subtotal)),h("p",{},"ডিসকাউন্ট: −"+money(o.discount)),h("h3",{},"সর্বমোট: "+money(o.total)));
  window.print()}
