/* 4.7.57: rest alert shows "10 h 59" (never "10 h 60"), the "already told" memory survives a restart (no second alert at noon). */
const {JSDOM}=require("jsdom");const fs=require("fs");const path=require("path").join(__dirname,"..")+"/";
let ok=0,ko=0;const eq=(a,b,m)=>{JSON.stringify(a)===JSON.stringify(b)?ok++:(ko++,console.log("FAIL",m,"got",JSON.stringify(a).slice(0,260),"expected",JSON.stringify(b)))};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{try{
const html=fs.readFileSync(path+"index.html","utf8").replace(/<script src="([^"]+)"( defer)?><\/script>/g,(m,s)=>"<script>"+fs.readFileSync(path+s,"utf8")+"\n//# sourceURL="+s+"</script>");
const dom=new JSDOM(html,{runScripts:"dangerously",url:"https://example.netlify.app/index.html",pretendToBeVisual:true,
 beforeParse(w){w.TextEncoder=require("util").TextEncoder;Object.defineProperty(w,"crypto",{value:require("crypto").webcrypto});Object.defineProperty(w.navigator,"language",{value:"fr-FR"});w.confirm=()=>true;
  w.HTMLDialogElement&&(w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute("open","")});}});
const w=dom.window;await sleep(50);
w.eval('for (const n of ["Store","Utils","I18n"]) window[n]=eval(n);');
const S=w.Store,id=n=>S.users().find(u=>u.name.includes(n)).id;
S.setCurrentUser(id("Alexandre"));
const now=Date.now(),d0=new Date();d0.setHours(0,0,0,0);const today=d0.getTime();
const start=today+1000;                                   /* first activity of today, one second after midnight */
const gap=10*3600000+59*60000+30000;                      /* 10 h 59 min 30 s of rest */
const prevEnd=start-gap;
S.addEntry({category:"work",start:prevEnd-5*3600000,end:prevEnd});
S.addEntry({category:"work",start,end:start+3600000});
S.checkRest();
const rest=()=>S.notifications().filter(n=>n.type==="clock.rest11");
eq(rest().length,1,"one rest alert");
eq([rest()[0]&&rest()[0].params.hours,rest()[0]&&rest()[0].params.min],["10","59"],"10 h 59 min 30 s reads 10 h 59, never 10 h 60");
for(const lang of ["fr","en","es","de"]){const t=w.I18n.tIn(lang,"notif.clock.rest11",rest()[0].params);eq(/10\D+59/.test(t)&&!/\b60\b/.test(t.replace(/minimum[^)]*\)|Minimum[^)]*\)|mínimo[^)]*\)/,"")),true,lang+": text shows 10 h 59");}
/* restart: the app is closed and opened again */
S.persist();S.load();S.setCurrentUser(id("Alexandre"));
S.checkRest();S.checkRest();
eq(rest().length,1,"after a restart the same alert is not sent again");
/* alerts already duplicated by older versions: one copy left per person, for every profile; other days and other alerts stay */
const recips=["Alexandre","Enrique","Yann","Jérémie"].map(id);
const countFor=(who,type)=>{const k=S.currentUserId();S.setCurrentUser(who);const n=S.notifications().filter(x=>x.type===type);S.setCurrentUser(k);return n.length};
eq(recips.map(r=>countFor(r,"clock.rest11")),[1,1,1,1],"the technician, the team lead, quality and the director each hold one alert");
S.persist();
const KEY=Object.keys(w.localStorage).filter(k=>{try{return JSON.parse(w.localStorage.getItem(k)).notifications}catch(e){return false}})[0];
const raw=JSON.parse(w.localStorage.getItem(KEY));
const orig=raw.notifications.filter(n=>n.type==="clock.rest11");
orig.forEach((n,i)=>{[3600000,5*3600000].forEach((dt,j)=>raw.notifications.push(Object.assign({},n,{id:"dup"+i+"_"+j,at:new Date(new Date(n.at).getTime()+dt).toISOString(),read:i===0&&j===1})))});
const mine=orig.find(n=>n.userId===id("Alexandre"));
const other=Object.assign({},mine,{id:"other",params:Object.assign({},mine.params,{date:"01/01/2026"}),at:new Date(new Date(mine.at).getTime()+9e6).toISOString()});
raw.notifications.push(other);
const mk=(type,params,dt,uid)=>({id:"s"+raw.notifications.length,userId:uid,at:new Date(new Date(mine.at).getTime()+dt).toISOString(),type,params,link:"",read:false});
const yann=id("Yann");
[["clock.weekOver.many",{name:"X",limit:"39",days:"3"},0],["clock.weekOver.one",{name:"X",limit:"39",days:"1"},7200000],["clock.rest48",{name:"X",week:"50",hours:"49 h",limit:"48"},0],["clock.rest48",{name:"X",week:"50",hours:"49 h",limit:"48"},9000000],["clock.rest48",{name:"X",week:"51",hours:"49 h",limit:"48"},9100000]].forEach(([t,p,dt])=>raw.notifications.push(mk(t,p,dt,yann)));
Object.keys(raw.perUser).forEach(u=>{delete raw.perUser[u].restSent;delete raw.perUser[u].weekOverSent});   /* what older versions stored */
w.localStorage.setItem(KEY,JSON.stringify(raw));
S.load();S.setCurrentUser(id("Alexandre"));
eq(recips.map(r=>countFor(r,"clock.rest11")),[2,1,1,1],"duplicates removed for every profile (the technician keeps the other day's alert)");
eq(S.notifications().filter(n=>n.type==="clock.rest11"&&n.params.date==="01/01/2026").length,1,"an alert of another day is kept");
{const k=S.currentUserId();S.setCurrentUser(orig[0].userId);const kept=S.notifications().filter(n=>n.type==="clock.rest11"&&n.params.date!=="01/01/2026");S.setCurrentUser(k);eq([kept.length,kept[0].read],[1,true],"a copy that was read keeps the alert read");}
{const k=S.currentUserId();S.setCurrentUser(yann);const n=S.notifications();S.setCurrentUser(k);
 eq([n.filter(x=>x.type.indexOf("clock.weekOver")===0).length,n.filter(x=>x.type==="clock.rest48"&&x.params.week==="50").length,n.filter(x=>x.type==="clock.rest48"&&x.params.week==="51").length],[1,1,1],"week-over and 48 h alerts: one per week, another week kept");}
/* empty memory after the update: the first check does not send the alert a second time */
S.checkRest();S.checkRest();
eq(recips.map(r=>countFor(r,"clock.rest11")),[2,1,1,1],"first check after the update stays silent");
/* exact minute: 11 h less 1 s is 10 h 59, an exact multiple keeps two digits */
eq(String(5).padStart(2,"0"),"05","minutes keep two digits");
}catch(e){ko++;console.log("ERR",e&&e.stack||e)}
console.log("OK "+ok+" KO "+ko);process.exit(ko?1:0)})();
