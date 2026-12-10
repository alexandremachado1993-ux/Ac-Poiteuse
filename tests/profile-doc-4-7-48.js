/* 4.7.48: library document "How the application works, by profile": filtered by profile, figures read from the rules, no placeholder left, 4 languages. */
const {JSDOM}=require("jsdom");const fs=require("fs");const path=require("path").join(__dirname,"..")+"/";
let ok=0,ko=0;const eq=(a,b,m)=>{JSON.stringify(a)===JSON.stringify(b)?ok++:(ko++,console.log("FAIL",m,"got",JSON.stringify(a).slice(0,220),"expected",JSON.stringify(b)))};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{try{
const html=fs.readFileSync(path+"index.html","utf8").replace(/<script src="([^"]+)"( defer)?><\/script>/g,(m,s)=>"<script>"+fs.readFileSync(path+s,"utf8")+"\n//# sourceURL="+s+"</script>");
const dom=new JSDOM(html,{runScripts:"dangerously",url:"https://example.netlify.app/index.html",pretendToBeVisual:true,
 beforeParse(w){w.TextEncoder=require("util").TextEncoder;Object.defineProperty(w,"crypto",{value:require("crypto").webcrypto});Object.defineProperty(w.navigator,"language",{value:"fr-FR"});w.confirm=()=>true;w.alert=()=>{};w.print=()=>{};w.scrollTo=()=>{};}});
const w=dom.window;await sleep(50);
w.eval('for (const n of ["Store","I18n","ProfileDoc"]) window[n]=eval(n);');
const {Store:S,I18n:I,ProfileDoc:P}=w;
const id=n=>S.users().find(u=>u.name===n).id;
const as=(n,fn)=>{S.setCurrentUser(id(n));return fn()};
const heads=h=>[...h.matchAll(/<h3>(.*?)<\/h3>/g)].map(m=>m[1]);
const T=as("Alexandre Machado",()=>P.bodyHtml()),L=as("Enrique Soler",()=>P.bodyHtml()),M=as("Yann Lefloc'h",()=>P.bodyHtml());
eq(P.groupOf(),"M","group of a manager");
eq(heads(T).includes("Pointer ses heures")&&!heads(T).includes("Équipe, rapports, documents et données")&&!heads(T).some(x=>x.includes("Je pars en congé")),true,"technician: clocking yes, team and away no");
eq(heads(L).some(x=>x.includes("Je pars en congé"))&&!heads(L).includes("Pointer ses heures")&&!heads(L).includes("Paiement des heures"),true,"team lead: away yes, clocking and payment no");
eq(heads(M).length>=12&&M.includes("Informer les techniciens")&&!T.includes("Informer les techniciens"),true,"manager sees the year-end alert, technician does not");
eq([M.includes("S23 → S40"),M.includes("15 minutes"),M.includes("2 jour(s) avant")],[true,true,true],"figures come from the time rules");
S.setCurrentUser(id("Yann Lefloc'h"));S.updateOrg({leaveNoticeShort:3,paidOvertimeFromWeek:20});
const M2=P.bodyHtml();eq([M2.includes("3 jour(s) avant"),M2.includes("S20 → S40")],[true,true],"the document follows the rules when they change");
eq((M.match(/dépendra de la synchronisation|sera mise en place quand la plateforme/g)||[]).length>=3,true,"synchronisation mentioned several times");
eq([heads(T).includes("Quand les responsables sont absents"),heads(L).includes("Quand les responsables sont absents"),M.includes("Relais : quand les absences"),L.includes("Relais : quand les absences"),T.includes("Dernier responsable présent")],[true,true,true,false,false],"4.7.53: section when managers are away, filtered by profile");
eq(M.includes("1er mai")&&!/\{[a-z0-9]+\}/.test(M)&&!/\{[a-z0-9]+\}/.test(T)&&!/\{[a-z0-9]+\}/.test(L),true,"no placeholder left (FR)");
["en","es","de","fr"].forEach(l=>I.withLanguage(l,()=>["Alexandre Machado","Enrique Soler","Yann Lefloc'h"].forEach(n=>{const h=as(n,()=>P.bodyHtml());eq(!/\{[a-z0-9]+\}/.test(h)&&!/\bpd\./.test(h)&&h.length>1500,true,"language "+l+": complete body for "+n)})));
const doc=P.documentHtml();eq([doc.includes("<details open>"),doc.includes("brand-head")],[true,true],"download keeps every answer open and the logo");
{ const html=P.documentHtml(); eq([/max-width:1000px/.test(html),html.includes('class="cols"'),html.includes("clamp(")],[false,true,true],"4.7.50: document adapts to the screen (no fixed 1000 px, columns on wide screens)");
  const T2=as("Alexandre Machado",()=>P.bodyHtml());
  eq([T2.includes("Pointage"),T2.includes("« Pointer »"),/Les autres profils \(([^)]*)\)/.exec(T2)[1].includes("Technicien")],[false,true,false],"4.7.50: technician text names the real menu entry and does not list its own profile"); }
}catch(x){ko++;console.log("EXCEPTION",x.stack)}
console.log("OK",ok,"KO",ko);process.exit(ko?1:0);})();
