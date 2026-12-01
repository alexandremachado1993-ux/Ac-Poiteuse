/* 4.9.1: forgotten clocking — hours proposed by the technician (reason), accepted by the team lead / a manager; locked week:
   the technician asks for the unlock (reason), quality / director decide, after 5 days the team lead is told and may take over. */
let ok=0,ko=0;
function eq(a,b,m){JSON.stringify(a)===JSON.stringify(b)?ok++:(ko++,console.log("FAIL",m,"got",JSON.stringify(a),"expected",JSON.stringify(b)));}
const RealDate=Date,realNow=Date.now;let T=new Date("2026-11-30T10:00:00").getTime();
/* 4.7.11: the app also reads the clock with new Date() (audit, request dates): the whole Date follows T, otherwise the test only passed on 30/11/2026 */
global.Date=class extends RealDate{constructor(...a){a.length?super(...a):super(T)}static now(){return T}};
const load=require("./load");
try{
 const {M}=load();const {Store:S,Utils:U,Hours:H,I18n}=M;
 const id=n=>S.users().find(u=>u.name===n).id;
 const alex=id("Alexandre Machado"),enr=id("Enrique Soler"),yann=id("Yann Lefloc'h"),jer=id("Jérémie Augé");
 const inbox=(who,type)=>{const k=S.currentUserId();S.setCurrentUser(who);const n=S.notifications().filter(x=>x.type===type);S.setCurrentUser(k);return n;};
 const as=(who,fn)=>{S.setCurrentUser(who);return fn();};
 const dayHours=iso=>as(alex,()=>S.entries().filter(e=>U.isoLocal(e.start)===iso&&e.category==="work").reduce((s,e)=>s+(e.end-e.start),0)/3600000);
 const P=(o)=>as(alex,()=>S.proposeHours(Object.assign({date:"2026-11-26",start:"08:00",end:"17:00",lunchStart:"12:00",lunchEnd:"13:00",text:"oubli de pointage"},o)));

 /* ---- validations of the form ---- */
 eq(P({text:" "}),"textRequired","a reason is required");
 eq(P({start:"17:00",end:"08:00"}),"badTimes","arrival before departure");
 eq(P({date:"2026-12-05"}),"future","a day not yet passed");
 eq(P({lunchStart:"07:00",lunchEnd:"07:30"}),"badLunch","meal inside the day");
 /* ---- proposal: nothing counts before the decision ---- */
 const r=P({});
 eq([typeof r,r.status,!!r.proposal],["object","open",true],"proposal recorded, open");
 eq(dayHours("2026-11-26"),0,"before the decision the hours do not count");
 eq(P({}),"alreadyOpen","one open proposal per day");
 eq([inbox(enr,"timesheet.proposal").length,inbox(yann,"timesheet.proposal").length,inbox(jer,"timesheet.proposal").length,inbox(alex,"timesheet.proposal").length],[1,1,1,0],"team lead and managers are told, not the technician himself");
 eq(as(alex,()=>S.decideProposal(r.id,"accept","")),"forbidden","the technician cannot accept his own proposal");
 /* ---- accepted by the team lead (no correction right of his own) ---- */
 eq(as(enr,()=>S.decideProposal(r.id,"accept","")),true,"the team lead accepts");
 near=(a,b,m)=>eq(Math.round(a*1000)/1000,Math.round(b*1000)/1000,m);
 near(dayHours("2026-11-26"),8,"accepted: 08:00-17:00 minus the 1 h meal = 8 h");
 const done=as(alex,()=>S.correctionRequests(alex).find(x=>x.id===r.id));
 eq([done.status,done.closedBy===enr,done.comment.indexOf("oubli de pointage")>=0],["done",true,true],"request closed, reason and author kept");
 eq(as(alex,()=>S.entries().filter(e=>U.isoLocal(e.start)==="2026-11-26"&&e.category==="work").every(e=>e.manual)),true,"entries are marked manual");
 eq(inbox(alex,"timesheet.corrected").length>=1,true,"the technician is told");
 /* ---- refused: comment required ---- */
 const r2=P({date:"2026-11-25"});
 eq(as(yann,()=>S.decideProposal(r2.id,"reject","")),"commentRequired","a refusal needs a comment");
 eq(as(yann,()=>S.decideProposal(r2.id,"reject","pas d'accord")),true,"refused with a comment");
 eq([dayHours("2026-11-25"),inbox(alex,"timesheet.correction.rejected").length],[0,1],"refused: nothing counted, technician told");
 /* ---- locked week: unlock requested by the technician, decided by quality / director ---- */
 as("",()=>S.withUser(alex,()=>S.addEntry({category:"work",start:U.timestamp("2026-11-18","08:00"),end:U.timestamp("2026-11-18","16:00")})));
 eq(typeof as(alex,()=>S.sendWeek(2026,47)),"object","week 47 sent");
 let rec=S.weekValidation(alex,2026,47);
 eq(as(enr,()=>S.reviewWeek(rec.id,"validate","")),true,"validated by the team lead");
 eq(as(yann,()=>S.lockWeek(rec.id,"lock","")),true,"locked by quality");
 eq(P({date:"2026-11-18"}),"weekLocked","locked week: no proposal, unlock first");
 eq(as(alex,()=>S.requestUnlock(rec.id,"")),"commentRequired","unlock needs a reason");
 eq(as(alex,()=>S.requestUnlock(rec.id,"oubli du 18/11")),true,"the technician asks for the unlock");
 eq([inbox(yann,"week.unlockAsked").length,inbox(jer,"week.unlockAsked").length],[1,1],"quality and director are told");
 eq(as(enr,()=>S.lockWeek(rec.id,"return","trop tôt")),"forbidden","before 5 days the team lead cannot take over");
 T+=6*86400000;
 eq([as(enr,()=>S.checkUnlockOverdue()),as(enr,()=>S.checkUnlockOverdue())],[true,false],"after 5 days: checked once");
 eq(inbox(enr,"week.unlockOverdue").length,1,"the team lead is told once");
 eq(as(enr,()=>S.lockWeek(rec.id,"return","")),"commentRequired","taking over needs a comment");
 eq(as(enr,()=>S.lockWeek(rec.id,"return","je prends la main")),true,"the team lead takes over and reopens the week");
 eq(S.weekValidation(alex,2026,47).status,"returned","week reopened");
 /* ---- rectification with a reason, then resend ---- */
 eq(P({date:"2026-11-18",start:"07:00",end:"17:00",lunchStart:"",lunchEnd:"",text:"x"}),"dayHasEntries","a day already clocked is never doubled: error report instead");
 const r3=P({date:"2026-11-19",start:"07:00",end:"17:00",lunchStart:"",lunchEnd:"",text:"oubli : j'avais travaillé 10 h"});
 eq(typeof r3,"object","after the unlock the technician proposes his hours with a reason");
 eq(as(yann,()=>S.decideProposal(r3.id,"accept","")),true,"accepted by quality");
 near(dayHours("2026-11-19"),10,"the accepted hours count (10 h)");
 /* a clocking appearing before the decision: refused, nothing doubled */
 const r4=P({date:"2026-11-20"});
 as("",()=>S.withUser(alex,()=>S.addEntry({category:"work",start:U.timestamp("2026-11-20","09:00"),end:U.timestamp("2026-11-20","10:00")})));
 eq(as(enr,()=>S.decideProposal(r4.id,"accept","")),"dayHasEntries","clocked meanwhile: acceptance refused");
 for(const lang of ["fr","en","es","de"]){const a=I18n.tIn(lang,"notif.week.unlockOverdue",{owner:"Alexandre",week:"47",days:"5"}),b=I18n.tIn(lang,"notif.timesheet.proposal",{name:"Alexandre",date:"26/11/2026"});
   eq([a.indexOf("{")<0&&a.indexOf("47")>=0,b.indexOf("{")<0&&b.indexOf("26/11")>=0],[true,true],"notifications in "+lang);}
}catch(e){ko++;console.log("EXCEPTION",e&&e.stack||e);}
global.Date=RealDate;Date.now=realNow;
console.log("OK",ok,"KO",ko);
