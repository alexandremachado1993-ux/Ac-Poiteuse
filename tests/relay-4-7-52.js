/* 4.7.52: temporary manager ("relay") when the absences of the managers cross: detection, proposal, grants, notifications, recalculation. */
const {JSDOM}=require("jsdom");const fs=require("fs");const path=require("path").join(__dirname,"..")+"/";
let ok=0,ko=0;const eq=(a,b,m)=>{JSON.stringify(a)===JSON.stringify(b)?ok++:(ko++,console.log("FAIL",m,"got",JSON.stringify(a).slice(0,260),"expected",JSON.stringify(b)))};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{try{
const html=fs.readFileSync(path+"index.html","utf8").replace(/<script src="([^"]+)"( defer)?><\/script>/g,(m,s)=>"<script>"+fs.readFileSync(path+s,"utf8")+"\n//# sourceURL="+s+"</script>");
const dom=new JSDOM(html,{runScripts:"dangerously",url:"https://example.netlify.app/index.html",pretendToBeVisual:true,
 beforeParse(w){w.TextEncoder=require("util").TextEncoder;Object.defineProperty(w,"crypto",{value:require("crypto").webcrypto});Object.defineProperty(w.navigator,"language",{value:"fr-FR"});w.confirm=()=>true;w.alert=()=>{};w.print=()=>{};w.scrollTo=()=>{};}});
const w=dom.window,doc=w.document;await sleep(50);
w.eval('for (const n of ["Store","Utils","Permissions","LeavePage"]) window[n]=eval(n);');
const S=w.Store,U=w.Utils,P=w.Permissions,L=w.LeavePage;
const id=n=>S.users().find(u=>u.name.includes(n)).id;
const yann=id("Yann"),jer=id("Jérémie"),enr=id("Enrique"),ale=id("Alexandre");
const today=U.isoLocal(Date.now()),D=n=>U.addDays(today,n);
const grantsOf=u=>S.grants().filter(g=>g.userId===u&&g.relayOf&&!g.revokedAt);
const notifs=(u,t)=>{S.setCurrentUser(u);return S.notifications().filter(n=>n.type===t).length};
// Jérémie declares first: no other manager away, nothing to cover
S.setCurrentUser(jer);eq(S.declareAway(D(10),D(20),{calendar:false}),true,"Jérémie declares");
S.setCurrentUser(yann);
eq(S.uncoveredPeriod(yann,D(5),D(30)),{from:D(10),to:D(20),away:["Jérémie Augé"]},"Yann: the days Jérémie is away are uncovered");
eq(S.uncoveredPeriod(yann,D(5),D(8)),null,"no crossing: nothing to propose");
eq(S.relayCandidates(D(10),D(20))[0].id,enr,"the team lead is the proposed replacement");
// Yann declares across Jérémie's days, with the relay
eq(S.declareAway(D(5),D(30),{calendar:false,relay:{userId:enr,rights:["hours.payment.manage","timeclock.correction.approve","timesheet.week.lock","permissions.manage"]}}),true,"Yann declares with a relay");
const g=grantsOf(enr);
eq([g.length,g.map(x=>x.permission).sort(),g.every(x=>x.start===D(10)&&x.end===D(20)&&x.kind==="temporary"&&x.relayOf===yann)],[3,["hours.payment.manage","timeclock.correction.approve","timesheet.week.lock"],true],"3 temporary grants on the crossing only; a right outside the list is dropped");
eq([P.has(enr,"hours.payment.manage",D(9)),P.has(enr,"hours.payment.manage",D(15)),P.has(enr,"hours.payment.manage",D(21)),P.has(enr,"permissions.manage",D(15))],[false,true,false,false],"rights hold only during the crossing, never the right to manage rights");
eq([notifs(enr,"relay.assigned"),notifs(jer,"relay.info")],[1,1],"one notification to the replacement, one to the other manager");
eq(S.relaysFor(enr).map(r=>[r.from,r.to,r.rights.length]),[[D(10),D(20),3]],"the replacement sees his relay");
// 4.7.54: Yann leaves again WITHOUT a relay: Jérémie is told; with a relay he is not
S.setCurrentUser(yann);S.clearAway();S.declareAway(D(5),D(30),{calendar:false});
eq([notifs(jer,"relay.none"),notifs(enr,"relay.none")],[1,0],"no relay handed over: the other manager is reminded, nobody else");
S.setCurrentUser(yann);S.declareAway(D(5),D(30),{calendar:false,relay:{userId:enr,rights:["hours.payment.manage"]}});
eq(notifs(jer,"relay.none"),1,"with a relay: no new reminder");
S.setCurrentUser(yann);S.declareAway(D(40),D(45),{calendar:false});
eq(notifs(jer,"relay.none"),1,"no crossing: no reminder");
S.setCurrentUser(yann);S.declareAway(D(5),D(30),{calendar:false,relay:{userId:enr,rights:["hours.payment.manage","timeclock.correction.approve","timesheet.week.lock"]}});   /* back to the relay state */
// Jérémie shortens his leave: the relay follows
S.setCurrentUser(jer);S.declareAway(D(10),D(15),{calendar:false});
eq(grantsOf(enr).map(x=>x.end),[D(15),D(15),D(15)],"shorter crossing: relay shortened");
// Jérémie cancels: relay withdrawn
const ended0=notifs(enr,"relay.ended");S.setCurrentUser(jer);S.clearAway();eq([grantsOf(enr).length,notifs(enr,"relay.ended")-ended0],[0,1],"no more crossing: relay withdrawn, replacement told");
// a team lead cannot hand over rights
S.setCurrentUser(jer);S.declareAway(D(10),D(20),{calendar:false});
S.setCurrentUser(enr);S.declareAway(D(11),D(12),{calendar:false,relay:{userId:ale,rights:["hours.payment.manage"]}});
eq(S.grants().filter(x=>x.userId===ale&&x.relayOf).length,0,"a team lead cannot give a relay");
// editing the absence re-decides the relay
S.setCurrentUser(yann);S.declareAway(D(5),D(30),{calendar:false,relay:{userId:enr,rights:["hours.payment.manage"]}});
eq(grantsOf(enr).length,1,"relay with one right");
S.declareAway(D(5),D(30),{calendar:false});
eq(grantsOf(enr).length,0,"re-declared without relay: the previous one is withdrawn");
S.setCurrentUser(enr);S.clearAway();
// the screen: crossing detected while typing the dates, proposal pre-filled, save hands the relay over
S.setCurrentUser(yann);L.init();doc.querySelector("#lvAway").click();
const set=(sel,v)=>{const e=doc.querySelector(sel);e.value=v;e.dispatchEvent(new w.Event("change",{bubbles:true}))};
set("#awFrom",D(5));set("#awTo",D(8));eq(!!doc.querySelector("#awWho"),false,"dialog: no crossing, no proposal");
set("#awTo",D(30));
eq([!!doc.querySelector("#awWho"),doc.querySelector("#awWho")&&doc.querySelector("#awWho").value,doc.querySelectorAll("[data-awr]").length,[...doc.querySelectorAll("[data-awr]")].filter(x=>x.checked).length],[true,enr,4,3],"dialog: crossing detected, team lead proposed, 3 of 4 actions ticked");
eq([doc.querySelector("#awSkip").hidden,doc.querySelector("#awSaveLbl").textContent],[false,"Enregistrer et confier le relais"],"dialog: relay buttons");
doc.querySelector("#awSave").click();
eq(grantsOf(enr).length,3,"dialog: save hands the relay over");
}catch(x){ko++;console.log("EXCEPTION",x.stack)}
console.log("OK",ok,"KO",ko);process.exit(ko?1:0);})();
