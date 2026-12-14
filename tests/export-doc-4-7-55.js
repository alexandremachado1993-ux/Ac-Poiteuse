/* 4.7.55: timesheet export "A + D" layout (week + month). */
const {JSDOM}=require("jsdom");const fs=require("fs");const path=require("path").join(__dirname,"..")+"/";
let ok=0,ko=0;const eq=(a,b,m)=>{JSON.stringify(a)===JSON.stringify(b)?ok++:(ko++,console.log("FAIL",m,"got",JSON.stringify(a).slice(0,260),"expected",JSON.stringify(b)))};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{try{
const html=fs.readFileSync(path+"index.html","utf8").replace(/<script src="([^"]+)"( defer)?><\/script>/g,(m,s)=>"<script>"+fs.readFileSync(path+s,"utf8")+"\n//# sourceURL="+s+"</script>");
const dom=new JSDOM(html,{runScripts:"dangerously",url:"https://example.netlify.app/index.html",pretendToBeVisual:true,
 beforeParse(w){w.TextEncoder=require("util").TextEncoder;Object.defineProperty(w,"crypto",{value:require("crypto").webcrypto});Object.defineProperty(w.navigator,"language",{value:"fr-FR"});w.confirm=()=>true;w.alert=()=>{};w.scrollTo=()=>{}}});
const w=dom.window;await sleep(50);
w.eval('for (const n of ["Store","Utils","Exports"]) window[n]=eval(n);');
const S=w.Store,T=(d,h)=>new Date(d+"T"+h+":00").getTime();
S.setCurrentUser(S.users().find(u=>u.name.includes("Alexandre")).id);
const add=(d,a,b,c)=>S.addEntry({category:c,start:T(d,a),end:T(d,b)});
add("2026-12-07","07:58","13:15","travel");add("2026-12-07","13:15","13:56","break");add("2026-12-07","13:56","16:57","meeting");
add("2026-12-08","07:12","07:57","travel");add("2026-12-08","07:57","12:12","work");add("2026-12-08","12:12","13:34","lunch");add("2026-12-08","13:34","17:24","travel");
add("2026-12-02","08:00","16:00","work");
const wk=w.Exports.documentHtml(w.Exports.period({mode:"week",year:2026,week:50}));
const count=(h,re)=>(h.match(re)||[]).length;
eq(count(wk,/<h1>/g),1,"week: one title");
eq([wk.includes("Salarié"),wk.includes("Alexandre Machado"),wk.includes("Pas encore envoyée")],[true,true,true],"week: identity block and status badge");
eq(wk.includes("sign"),false,"week: no signature box");
eq([wk.includes("Pauses"),wk.includes("Total travaillé"),wk.includes("Journée 8 h 18")],[true,true,true],"recap has Pauses, detail grouped by day with day total");
eq([wk.includes("07:58 – 13:15"),wk.includes("5 h 17"),wk.includes("0 h 41")],[true,true,true],"line durations = difference of the shown times (13:15→13:56 = 0 h 41)");
eq(count(wk,/<th[^>]*>Client<\/th>/g),0,"empty Client column hidden");
eq(wk.includes("Heures faites"),false,"no duplicate 'Heures faites' without credits");
eq(wk.includes("restant à effectuer"),false,"completed week shows the gap, not the countdown");
eq(wk.includes("Colonnes masquées"),true,"hidden columns are announced");
eq(wk.includes("<strong>8 h 18</strong>")&&wk.includes(">17 h 08<"),true,"day total and week total add up (8 h 18 + 8 h 50 = 17 h 08)");
const mo=w.Exports.documentHtml(w.Exports.period({mode:"month",monthYear:2026,month:11}));
eq([mo.includes("Synthèse du mois"),mo.includes("Total du mois"),count(mo,/class="wk"/g)>=4],[true,true,true],"month: summary table then one block per week");
eq(mo.includes("Semaine à cheval"),true,"month: partial week note");
eq(count(mo,/Aucun segment terminé/g)>=1,true,"month: empty weeks are compact");
eq(mo.includes("Férié"),true,"month: holiday day shown in the recap");
const ts=fs.readFileSync(path+"js/exports.js","utf8");
eq(/localStorage/.test(ts),false,"no storage access in the export");
console.log("OK",ok,"KO",ko);process.exit(ko?1:0);
}catch(e){console.log("ERR",e.message);process.exit(1)}})();
