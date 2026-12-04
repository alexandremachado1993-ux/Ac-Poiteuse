/* 4.8: matching the managers' Excel register — new defaults + migration, hidden sheets, holidays/leave column,
   typed total, lunch of a travel day, day attributed to its start, night formula of the register, rest alerts. */
const vm=require("vm"),fs=require("fs"),path=require("path"),load=require("./load");let ok=0,ko=0;
function eq(a,b,m){JSON.stringify(a)===JSON.stringify(b)?ok++:(ko++,console.log("FAIL",m,"got",JSON.stringify(a),"expected",JSON.stringify(b)));}
const near=(a,b,m)=>eq(Math.round(a*1000)/1000,Math.round(b*1000)/1000,m);
const root=path.join(__dirname,"..");
Date.now=()=>new Date("2026-11-27T12:00:00").getTime();
try{
/* ---- defaults and migration (rulesVersion 32) ---- */
{const {M}=load();const o=M.Store.org();
 eq([o.overtime50InRecovery,o.leaveReducesGoal,o.paidOvertimeFromWeek,o.paidOvertimeToWeek,o.dayAttribution,o.nightMethod,o.rulesVersion],[true,true,23,40,"start","register",33],"4.8 defaults");}
{const {M:M0,mem}=load();M0.Store.org();const raw=JSON.parse(mem.acp_data_v5);
 raw.org=Object.assign({},raw.org,{rulesVersion:31,overtime50InRecovery:false,leaveReducesGoal:false,paidOvertimeFromWeek:22,paidOvertimeToWeek:39});
 const {M}=load({acp_data_v5:JSON.stringify(raw)});const o=M.Store.org();
 eq([o.overtime50InRecovery,o.leaveReducesGoal,o.paidOvertimeFromWeek,o.paidOvertimeToWeek,o.rulesVersion],[true,true,23,40,33],"old defaults move to the register's");
 raw.org=Object.assign({},raw.org,{rulesVersion:31,overtime50InRecovery:false,paidOvertimeFromWeek:20,paidOvertimeToWeek:30});
 const {M:M2}=load({acp_data_v5:JSON.stringify(raw)});const p=M2.Store.org();
 eq([p.paidOvertimeFromWeek,p.paidOvertimeToWeek],[20,30],"a value changed by a manager is kept");}
/* ---- import ---- */
const {M}=load();const {Store:S,Segments:G,Hours:H,Utils:U,RegisterImport:R,XlsxReader:X}=M;
const id=n=>S.users().find(u=>u.name===n).id;
const alex=id("Alexandre Machado"),dam=id("Damien Morvan"),enr=id("Enrique Soler"),yann=id("Yann Lefloc'h"),jer=id("Jérémie Augé");
const ser=iso=>Math.round((Date.UTC(+iso.slice(0,4),+iso.slice(5,7)-1,+iso.slice(8,10))-Date.UTC(1899,11,30))/86400000);
const hm=(h,m)=>(h*60+(m||0))/1440;
const head=["Semaine","jour","DATE","Heure de début","Heures d'Aller","Heures de Travail","Heures de Retour","Heure de fin","Heures de Repas","Total des Heures","Heures Jours Fériés et Congés","Heures Jours Récupération"];
const row=(iso,o)=>[19,1,ser(iso),o.start,o.out,o.work,o.back,o.end,o.lunch,o.total==null?null:o.total,o.o==null?null:o.o,null];
const rows=[head,
 row("2026-05-04",{start:hm(7,15),out:.25,work:6,back:9.75,end:1+hm(0,15),lunch:1}),            /* 24:15 typed */
 row("2026-05-06",{start:hm(8),out:.5,work:6.5,back:8.5,end:hm(0,30),lunch:1}),                  /* 0:30 typed */
 row("2026-05-07",{o:7.8}),                                                                      /* leave day (not a holiday) */
 row("2026-05-08",{o:7.8}),                                                                      /* public holiday: credited by the app */
 row("2025-07-01",{start:hm(8),out:.5,work:5,back:4,end:hm(19),lunch:1.5,total:11}),             /* total typed by hand (lunch inside) */
 row("2026-05-11",{start:hm(7,15),out:.25,work:0,back:15.75,end:1+hm(0,15),lunch:1})];            /* travel day, no work */
const sheet={name:"2026 - Alexandre OK",rows};
eq(R.registerSheets([sheet,{name:"old",rows,hidden:true}]).map(s=>s.name),["2026 - Alexandre OK"],"a hidden sheet is not imported");
const col=R.columns(head);eq([col.total,col.holidayLeave],[9,10],"columns 'Total des heures' and 'Heures jours fériés et congés' found by title");
S.setCurrentUser(yann);
const r=S.withUser(alex,()=>R.importSheet(sheet));
eq(r.leave,1,"one leave day created (the holiday is credited by the app itself)");
const reqs=S.withUser(alex,()=>S.requests().filter(x=>x.type==="paid_leave").map(x=>[x.startDate,x.status]));
eq(reqs,[["2026-05-07","approved"]],"leave: approved paid_leave on 07/05 only");
const ent=S.withUser(alex,()=>S.entries());const day=iso=>ent.filter(e=>U.isoLocal(e.start)===iso).sort((a,b)=>a.start-b.start);
const mins=l=>l.map(e=>[e.category,Math.round((e.end-e.start)/60000)]);
eq(mins(day("2025-07-01")),[["travel",30],["work",390],["travel",240]],"typed total 11 h: work = 11 − travel, the lunch is not deducted twice");
eq(mins(day("2026-05-11")).map(x=>x[0]),["travel","lunch","travel"],"travel day: the lunch is in the middle of the travel");
eq([day("2026-05-06")[0].registerEnd,day("2026-05-04")[0].registerEnd],[true,false],"end typed 0:30 flagged, 24:15 not");
/* ---- day attributed to its start + night formula of the register ---- */
const sheetOf=iso=>{const w=H.isoWeek(U.utcDate(iso));return S.withUser(alex,()=>G.weekSheet(w.year,w.week,S.entries(),S.settings(),Date.now()));};
S.updateOrg({dayAttribution:"split",nightMethod:"app"});
let w=sheetOf("2026-05-04");
eq(w.days.tuesday.hours>0,true,"option off: the 15 min after midnight go to Tuesday");
S.updateOrg({dayAttribution:"start",nightMethod:"register"});
w=sheetOf("2026-05-04");
near(w.days.tuesday.hours,0,"start day: nothing on Tuesday");
near(w.days.monday.night,3.25,"register night: 24:15 − 21:00 = 3 h 15");
near(w.days.wednesday.night,0,"register night: end typed 0:30 counts no night, like the register");
/* ---- who may import: team lead, quality, director (not a technician); a technician is never reached from outside his perimeter ---- */
{const P=M.Permissions;eq([enr,yann,jer,alex,dam].map(x=>P.has(x,"timeclock.import")),[true,true,true,false,false],"timeclock.import: team lead, quality, director only");
 S.setCurrentUser(enr);const e1=S.withUser(dam,()=>S.addEntry({category:"work",start:U.timestamp("2026-01-05","08:00"),end:U.timestamp("2026-01-05","12:00"),imported:true}));
 eq(!!e1,true,"team lead: an import is accepted for his technician");
 S.setCurrentUser(alex);eq(S.withUser(alex,()=>S.addEntry({category:"work",start:U.timestamp("2026-01-06","08:00"),end:U.timestamp("2026-01-06","12:00"),imported:true})),null,"technician: an import is refused");
 eq(RegisterPanel_personOf(enr,"2026 - Damien OK"),dam,"tab → the technician named in it (team lead's view)");S.setCurrentUser(yann);}
/* ---- rest alerts ---- */
function RegisterPanel_personOf(who,tab){S.setCurrentUser(who);const w=tab.toLowerCase().split(/[^a-z0-9]+/);const f=S.users().filter(u=>u.role==='technician'&&M.Permissions.canSeeUser(who,u.id)&&w.indexOf(u.name.split(' ')[0].toLowerCase())>=0);return f.length===1?f[0].id:null;}
const notif=(who,type)=>{const k=S.currentUserId();S.setCurrentUser(who);const n=S.notifications().filter(x=>x.type===type);S.setCurrentUser(k);return n;};
{const {M:N}=load();const T=N.Store,V=N.Utils,Hh=N.Hours;
 const i=n=>T.users().find(u=>u.name===n).id;const a=i("Alexandre Machado"),d=i("Damien Morvan"),e=i("Enrique Soler"),y=i("Yann Lefloc'h"),j=i("Jérémie Augé");
 const add=(iso,f,t)=>{T.setCurrentUser("");T.withUser(a,()=>T.addEntry({category:"work",start:V.timestamp(iso,f),end:V.timestamp(iso,t)}));};
 const wk=Hh.isoWeek(V.utcDate("2026-11-27"));
 for(let k=0;k<7;k++)add(Hh.isoDayOf(wk.year,wk.week-1,k),"07:00","19:00");                       /* last week: 7 days, 12 h of rest at most */
 for(let k=0;k<4;k++)add(Hh.isoDayOf(wk.year,wk.week,k),"07:00","17:00");
 add("2026-11-27","03:00","13:00");                                                              /* 10 h after Thursday 17:00 */
 T.setCurrentUser(a);T.checkRest();
 const inbox=(who,type)=>{const k=T.currentUserId();T.setCurrentUser(who);const n=T.notifications().filter(x=>x.type===type);T.setCurrentUser(k);return n;};
 ["clock.rest11","clock.rest35","clock.rest48"].forEach(t=>{
   eq([a,e,y,j].map(w=>inbox(w,t).length),[1,1,1,1],t+": the technician, the team lead, quality and director are told");
   eq(inbox(d,t).length,0,t+": not the other technician");});
 T.checkRest();T.checkRest();eq(inbox(e,"clock.rest11").length,1,"each alert once");
 for(const lang of ["fr","en","es","de"]){const n=inbox(e,"clock.rest48")[0];const txt=N.I18n.tIn(lang,"notif.clock.rest48",n.params);eq(txt.indexOf("{")<0&&txt.indexOf("Alexandre Machado")>=0,true,"text rest48 in "+lang);}}
/* ---- re-import: same file = nothing changes; an older import of a day is replaced, never overlapped ---- */
{const {M:N}=load();const T=N.Store,Ri=N.RegisterImport,V=N.Utils;
 const a=T.users().find(u=>u.name==="Alexandre Machado").id,y=T.users().find(u=>u.name==="Yann Lefloc'h").id;
 T.setCurrentUser(y);
 const sh={name:"2026 - Alexandre OK",rows:[head,row("2026-05-04",{start:hm(7,15),out:.25,work:6,back:.5,end:hm(15),lunch:1})]};
 const r1=T.withUser(a,()=>Ri.importSheet(sh));eq([r1.days,r1.replaced,r1.present,r1.fileFrom],[1,0,0,"2026-05-04"],"first import: 1 day, period starts 04/05");
 const r2=T.withUser(a,()=>Ri.importSheet(sh));eq([r2.days,r2.replaced,r2.present],[0,0,1],"same file again: day already there, nothing written");
 const sh2={name:sh.name,rows:[head,row("2026-05-04",{start:hm(7,15),out:.25,work:5,back:.5,end:hm(15),lunch:1})]};
 const r3=T.withUser(a,()=>Ri.importSheet(sh2));eq([r3.days,r3.replaced,r3.overlaps],[1,1,0],"changed day: replaced, no overlap");
 eq(T.withUser(a,()=>T.entries().filter(e=>V.isoLocal(e.start)==="2026-05-04").length),5,"no duplicate entries after replacing");
 eq(T.withUser(a,()=>Ri.analyse(sh2)).fileFrom,"2026-05-04","analysis shows the whole period of the file");}
/* ---- re-import cleans what an older import left behind (other days, other leave) ---- */
{const {M:N}=load();const T=N.Store,Ri=N.RegisterImport,V=N.Utils;
 const a=T.users().find(u=>u.name==="Alexandre Machado").id,y=T.users().find(u=>u.name==="Yann Lefloc'h").id;T.setCurrentUser(y);
 const sh={name:"2026 - Alexandre OK",rows:[head,row("2026-05-04",{start:hm(8),out:0,work:8,back:0,end:hm(17),lunch:1}),row("2026-05-05",{start:hm(8),out:0,work:8,back:0,end:hm(17),lunch:1})]};
 T.withUser(a,()=>Ri.importSheet(sh));
 T.withUser(a,()=>{T.addEntry({category:"work",start:V.timestamp("2026-05-04","09:00"),end:V.timestamp("2026-05-04","11:00"),imported:true});   /* overlaps a kept day: replaced */
   T.addApprovedRequest({type:"time_off",startDate:"2026-05-05",endDate:"2026-05-05"});                                                         /* old leave the file does not hold */
   T.addEntry({category:"work",start:V.timestamp("2026-05-05","18:00"),end:V.timestamp("2026-05-05","19:00"),imported:true});});
 const an=T.withUser(a,()=>Ri.analyse(sh));eq([an.stale>0,an.replaced>0],[true,true],"analysis announces what will be cleaned");
 T.withUser(a,()=>Ri.importSheet(sh));
 eq(T.withUser(a,()=>[T.entries().length,T.requests().filter(x=>x.type==="time_off").length]),[6,0],"after re-import: only the file's entries, old leave removed");}
/* ---- payment of due hours: the director records, the others only read the totals ---- */
{const {M:N}=load();const T=N.Store,P=N.Permissions;
 const i=n=>T.users().find(u=>u.name===n).id;const a=i("Alexandre Machado"),e=i("Enrique Soler"),y=i("Yann Lefloc'h"),j=i("Jérémie Augé");
 eq([j,y,e,a].map(w=>P.has(w,"hours.payment.manage")),[true,true,false,false],"hours.payment.manage: director and quality manager (4.7.26), not the team lead nor the technician");
 T.setCurrentUser(e);eq(T.addPayment(a,"sunday",10,""),"forbidden","team lead: a payment is refused");
 T.setCurrentUser(j);eq([T.addPayment(a,"sunday",10,""),T.addPayment(a,"sunday",14,"nov"),T.addPayment(a,"nope",1,""),T.addPayment(a,"campaign",0,"")],[true,true,"badHours","badHours"],"director: payments recorded, invalid ones refused");
 eq([T.paidTotals(a).sunday,T.paidTotals(a).campaign],[24,0],"totals add up");
 T.setCurrentUser(e);eq([T.paidTotals(a).sunday,T.payments(a).length],[24,0],"team lead: totals yes, detail no");
 T.setCurrentUser(y);eq([T.paidTotals(a).sunday,T.payments(a).length],[24,2],"quality manager: totals and detail like the director");
 T.setCurrentUser(a);eq([T.paidTotals().sunday,T.payments().length,T.notifications().filter(x=>x.type==="pay.recorded.sunday").length],[24,0,2],"technician: sees the totals and is notified, no detail");
 T.setCurrentUser(j);const id=T.payments(a)[0].id;eq([T.removePayment(id),T.paidTotals(a).sunday>=10],[true,true],"director cancels a payment");
 T.setCurrentUser(y);eq(T.addPayment(a,"campaign",3.5,"yann"),true,"quality manager records a payment like the director");
 {const U=N.Utils;eq(["163 h 53","163h53","163:53","163,88","163.53","-4h30","4h75","abc"].map(x=>U.parseHours(x)===null?null:Math.round(U.parseHours(x)*1000)/1000),[163.883,163.883,163.883,163.88,163.53,-4.5,null,null],"parseHours: h:mm, hMM, decimal; a dot is a decimal (163.53 = 163 h 32)");}}
/* ---- payment sheet: only the hourly rate is typed ---- */
{const {M:N}=load();const T=N.Store,V=N.Utils,Hh=N.Hours,PS=N.PaySheet;
 const i=n=>T.users().find(u=>u.name===n).id;const a=i("Alexandre Machado"),e=i("Enrique Soler"),y=i("Yann Lefloc'h"),j=i("Jérémie Augé");
 T.setCurrentUser("");const add=(iso,f,t2)=>T.withUser(a,()=>T.addEntry({category:"work",start:V.timestamp(iso,f),end:V.timestamp(iso,t2)}));
 ["2026-07-20","2026-07-21","2026-07-22","2026-07-23","2026-07-24"].forEach(d=>add(d,"07:00","19:00"));add("2026-07-26","08:00","13:00");   /* week 30 (campaign) + a Sunday */
 T.setCurrentUser(e);eq([T.setHourlyRate(a,"20"),Object.keys(T.hourlyRates()).length],["forbidden",0],"team lead: no rate");
 T.setCurrentUser(j);eq([T.setHourlyRate(a,"21,5"),T.setHourlyRate(a,"abc"),T.rateOn(a,"2026-11-26")],[true,"badRate",21.5],"director: rate saved, invalid refused");
 T.setCurrentUser(a);eq(Object.keys(T.hourlyRates()).length,0,"the technician cannot read any rate");T.setCurrentUser(j);
 /* 4.9: a paid week counts once LOCKED (technician sent → team lead validated → quality / director locked) */
 {const d0=T.withUser(a,()=>Hh.payDetail());const w30=d0.rows.find(r=>r.week===30);
  eq([w30.ready,w30.status,d0.pending.weeks>0,d0.totals.campaign],[false,"",true,0],"week not sent: listed 'to validate', not counted");
  T.setCurrentUser(a);T.sendWeek(2026,30);let rec=T.weekValidation(a,2026,30);
  eq(T.withUser(a,()=>Hh.payDetail()).rows.find(r=>r.week===30).status,rec.status,"sent: still not payable");
  eq(T.withUser(a,()=>Hh.payDetail()).totals.campaign,0,"sent: nothing counted");
  if(rec.status==="sent"){T.setCurrentUser(i("Enrique Soler"));T.reviewWeek(rec.id,"validate");}
  T.setCurrentUser(j);rec=T.weekValidation(a,2026,30);eq(rec.status,"pending_lock","team lead validated: waiting for the lock");
  eq(T.withUser(a,()=>Hh.payDetail()).totals.campaign,0,"validated by the team lead only: nothing counted");
  T.lockWeek(rec.id,"lock");const d1=T.withUser(a,()=>Hh.payDetail());
  eq([d1.rows.find(r=>r.week===30).ready,d1.totals.campaign>0],[true,true],"locked: counted");}
 /* 4.9: the board — validated / in payment / to validate, time off asked is deducted from what is available */
 {const r0=T.withUser(a,()=>Hh.recoveryBalance());near(r0.payReady+r0.payPending,r0.toPay,"campaign = validated + to validate");near(r0.payInProgress+r0.payPaid,Math.max(0,r0.payReady),"validated = in payment + paid");
  near(r0.available,r0.bank-r0.bankPending-r0.taken-r0.requested,"available = validated weeks − taken − asked");
  T.setCurrentUser(a);const asked=T.addRequest({type:"time_off",startDate:"2026-12-14",endDate:"2026-12-14",comment:"",draft:false});T.setCurrentUser(j);
  const r1=T.withUser(a,()=>Hh.recoveryBalance());eq([!!asked,r1.requested>0],[true,true],"a time-off request not decided yet is counted as asked");near(r0.available-r1.available,r1.requested-r0.requested,"…and deducted from what is available");}
 const rb=T.withUser(a,()=>Hh.recoveryBalance()),d=T.withUser(a,()=>Hh.payDetail());
 eq([rb.paidOvertime.h25+rb.paidOvertime.h50>0,rb.paidOvertime.h25+rb.paidOvertime.h50<=rb.counters.h25+rb.counters.h50+1e-9],[true,true],"overtime counters: the campaign part is included in the year");
 near(d.totals.campaign,rb.toPay,"sheet total = what the leave page shows to pay");near(d.totals.sunday,rb.sundayPremium,"sheet Sundays = Sundays to pay");
 near(d.totals.gross+d.totals.p25+d.totals.p50+d.totals.prem,d.totals.campaign,"columns add up to the total");
 const m={at:"2026-11-26",people:PS.build()};const p=m.people.find(x=>x.user.id===a);
 near(p.amount,(d.totals.campaign+d.totals.sunday)*21.5,"amount = hours × hourly rate");
 eq(PS.csvRows(m).length>2&&PS.sheetHtml(m).indexOf("21")>0,true,"sheet and CSV are produced");
 eq(T.paidTotals(a).campaign,0,"nothing recorded by generating the sheet");
 PS.markPaid(m);const m2={at:"x",people:PS.build()};near(m2.people.find(x=>x.user.id===a).hours,0,"after \"mark as paid\": nothing left");}
/* ---- dated rates (contract lines) and contract documents ---- */
{const {M:N}=load();const T=N.Store;
 const i=n=>T.users().find(u=>u.name===n).id;const a=i("Alexandre Machado"),e=i("Enrique Soler"),y=i("Yann Lefloc'h"),j=i("Jérémie Augé");
 T.setCurrentUser(j);eq([T.setRates(a,[{from:"2026-05-04",rate:"20"},{from:"2026-09-01",rate:"21,5"}]),T.rateOn(a,"2026-08-31"),T.rateOn(a,"2026-09-01"),T.rateOn(a,"2026-01-01")],[true,20,21.5,20],"rate follows the contract line date (before the first line: the first rate)");
 eq(T.setRates(a,[{from:"2026-05-04",rate:"-3"}]),"badRate","invalid rate refused");
 T.setCurrentUser(e);eq([T.rateOn(a,"2026-09-01"),Object.keys(T.hourlyRates()).length,T.setRates(a,[])],[null,0,"forbidden"],"team lead: rates unreadable and not writable");
 T.setCurrentUser(y);eq([T.rateOn(a,"2026-09-01"),Object.keys(T.hourlyRates()).length>0],[21.5,true],"quality manager reads the rates like the director (4.7.26)");T.setCurrentUser(j);
 const png="data:image/png;base64,iVBORw0KGgo=";
 T.setCurrentUser(y);eq([T.addDocument(a,{name:"contrat.png",type:"image/png",size:900,dataUrl:png}),T.addDocument(a,{name:"x.exe",type:"application/x-msdownload",size:10,dataUrl:"x"}),T.addDocument(a,{name:"big.pdf",type:"application/pdf",size:2000000,dataUrl:"x"})],[true,"badType","tooBig"],"documents: a manager adds, bad type / too big refused");
 const id=T.documents(a)[0].id;eq(T.documentData(id),png,"content readable by the manager");
 T.setCurrentUser(e);eq([T.documents(a).length,T.documentData(id),T.addDocument(a,{name:"c.png",type:"image/png",size:10,dataUrl:png})],[0,null,"forbidden"],"team lead: no access to the documents");
 T.setCurrentUser(a);eq([T.documents(a).length,T.documentData(id),T.removeDocument(id)],[1,png,false],"the person reads his own document, cannot delete it");
 T.setCurrentUser(y);eq([T.removeDocument(id),T.documents(a).length,T.documentData(id)],[true,0,null],"removal clears metadata and content");}
/* ---- 4.9: own clockings duplicating register days: asked, removed on confirmation, summarised ---- */
{const {M:N}=load();const T=N.Store,R2=N.RegisterImport,Ut=N.Utils;
 const i=n=>T.users().find(u=>u.name===n).id;const a=i("Alexandre Machado"),y=i("Yann Lefloc'h");
 const ser2=iso=>Math.round((Date.UTC(+iso.slice(0,4),+iso.slice(5,7)-1,+iso.slice(8,10))-Date.UTC(1899,11,30))/86400000);
 const h2=(h,m)=>(h*60+(m||0))/1440;
 const sh={name:"2026 - Alexandre OK",rows:[head,
  [45,2,ser2("2026-11-03"),h2(8),0,8,0,h2(17),1,null,null,null],
  [45,3,ser2("2026-11-04"),h2(8),0,8,0,h2(17),1,null,null,null]]};
 T.setCurrentUser(y);
 const day=iso=>new Date(iso+"T").getTime();
 const at=(iso,hh,mm)=>new Date(+iso.slice(0,4),+iso.slice(5,7)-1,+iso.slice(8,10),hh,mm||0).getTime();
 T.withUser(a,()=>{T.addEntry({category:"work",start:at("2026-11-03",7,55),end:at("2026-11-03",16,47)});T.addEntry({category:"work",start:at("2026-11-10",8),end:at("2026-11-10",12)});});
 const an=T.withUser(a,()=>R2.analyse(sh));
 eq([an.live.entries,an.live.days,an.live.weeks],[1,1,[45]],"analysis: the own clocking of a register day is announced (the one of 10/11 is not on a register day)");
 const keep=T.withUser(a,()=>{R2.importSheet(sh);return T.entries().filter(e=>e.imported!==true).length;});
 eq(keep,2,"without confirmation: nothing is deleted");
 const res=T.withUser(a,()=>R2.importSheet(sh,{replaceLive:true}));
 eq([res.liveRemoved,T.withUser(a,()=>T.entries().filter(e=>e.imported!==true).map(e=>Ut.isoLocal(e.start)))],[1,["2026-11-10"]],"confirmed: duplicate removed, other own clockings kept");
 eq(/en double|duplicate/i.test(R2.message(res)),true,"the summary mentions the duplicates deleted");}
/* ---- 4.9: a LOCKED week imported with older rules is recomputed from the register once confirmed ---- */
{const {M:N}=load();const T=N.Store,R2=N.RegisterImport,Ut=N.Utils;
 const i=n=>T.users().find(u=>u.name===n).id;const a=i("Alexandre Machado"),y=i("Yann Lefloc'h"),en=i("Enrique Soler");
 const ser2=iso=>Math.round((Date.UTC(+iso.slice(0,4),+iso.slice(5,7)-1,+iso.slice(8,10))-Date.UTC(1899,11,30))/86400000);
 const h2=(h,m)=>(h*60+(m||0))/1440;
 const mk=end=>({name:"2026 - Alexandre OK",rows:[head,[45,2,ser2("2026-11-03"),h2(8),0,end-9,0,h2(end),1,null,null,null]]});
 T.setCurrentUser(y);T.withUser(a,()=>R2.importSheet(mk(16)));
 T.setCurrentUser(a);T.sendWeek(2026,45);let rec=T.weekValidation(a,2026,45);
 T.setCurrentUser(en);T.reviewWeek(rec.id,"validate");T.setCurrentUser(y);T.lockWeek(rec.id,"lock");
 const total=()=>T.withUser(a,()=>T.entries().reduce((s,e)=>s+(e.end-e.start),0)/3600000);
 const before=total();
 const an=T.withUser(a,()=>R2.analyse(mk(18)));
 eq(an.live.changed,[45],"analysis: a locked week whose earlier import differs is announced");
 T.withUser(a,()=>R2.importSheet(mk(18)));eq(total(),before,"without confirmation: the locked week is untouched");
 T.withUser(a,()=>R2.importSheet(mk(18),{replaceLive:true}));eq(total()>before,true,"confirmed: the locked week is recomputed from the register");}
/* ---- 4.9.1: the register's "recovery" column is in HOURS (0.1 h stays 0.1 h, 7.8 h = a day) ---- */
{const {M:Mr}=load();const {Store:T,Hours:Hr,RegisterImport:Rr}=Mr;
 const a=T.users().find(u=>u.name==="Alexandre Machado").id,y=T.users().find(u=>u.name==="Yann Lefloc'h").id;
 const serr=iso=>Math.round((Date.UTC(+iso.slice(0,4),+iso.slice(5,7)-1,+iso.slice(8,10))-Date.UTC(1899,11,30))/86400000);
 const hd=["Semaine","jour","DATE","Heure de début","Heures d'Aller","Heures de Travail","Heures de Retour","Heure de fin","Heures de Repas","Total des Heures","Heures Jours Fériés et Congés","Heures Jours Récupération"];
 const rw=(iso,v)=>[19,1,serr(iso),null,null,null,null,null,null,null,null,v];
 const sh={name:"2026 - Alexandre OK",rows:[hd,rw("2026-10-22",7.8),rw("2026-11-26",0.1)]};
 {const an=T.withUser(a,()=>Rr.analyse(sh));eq(an.partialRecoveries.map(x=>x.iso+"|"+x.hours),["2026-11-26|0.1"],"4.9.1: pre-import alert lists only the recovery under one day (0.1 h)");}
 T.setCurrentUser(y);T.withUser(a,()=>Rr.importSheet(sh));
 T.setCurrentUser(a);
 near(Hr.timeOffTaken({upTo:"2026-11-29"}),7.9,"4.9.1: recovery typed 7.8 + 0.1 → 7.9 h taken (not two full days)");
 T.setCurrentUser(y);T.withUser(a,()=>Rr.importSheet(sh));T.setCurrentUser(a);
 near(Hr.timeOffTaken({upTo:"2026-11-29"}),7.9,"4.9.1: re-import does not add up twice");
 const lv=Mr.Leave.workingDaysOf(T.requests().find(x=>x.startDate==="2026-11-26"),T.profile());
 near(lv,0.1/T.org().dayHours,"4.9.1: the request shows its fraction of day");}
/* ---- 4.9.2: a day imported by an older version as a whole day is detected and corrected by a re-import ---- */
{const {M:Mq}=load();const {Store:T,Hours:Hq,RegisterImport:Rq}=Mq;
 const a=T.users().find(u=>u.name==="Alexandre Machado").id,y=T.users().find(u=>u.name==="Yann Lefloc'h").id;
 const serq=iso=>Math.round((Date.UTC(+iso.slice(0,4),+iso.slice(5,7)-1,+iso.slice(8,10))-Date.UTC(1899,11,30))/86400000);
 const hd=["Semaine","jour","DATE","Heure de début","Heures d'Aller","Heures de Travail","Heures de Retour","Heure de fin","Heures de Repas","Total des Heures","Heures Jours Fériés et Congés","Heures Jours Récupération"];
 const rw=(iso,v)=>[19,1,serq(iso),null,null,null,null,null,null,null,null,v];
 const sh={name:"2026 - Alexandre OK",rows:[hd,rw("2026-10-22",7.8),rw("2026-11-26",0.1)]};
 T.setCurrentUser(y);
 T.withUser(a,()=>{["2026-10-22","2026-11-26"].forEach(d=>T.addApprovedRequest({type:"time_off",startDate:d,endDate:d,comment:"old",imported:true}));});
 T.setCurrentUser(a);
 near(Hq.timeOffTaken({upTo:"2026-11-29"}),15.6,"4.9.2: old import = two whole days");
 const an=T.withUser(a,()=>Rq.analyse(sh));
 eq([an.recoveryFixed.map(x=>x.iso+"|"+x.from+"|"+x.to),an.stale>0],[["2026-11-26|7.8|0.1"],true],"4.9.2: the preview detects the wrong day (the import can be validated)");
 T.setCurrentUser(y);T.withUser(a,()=>Rq.importSheet(sh));T.setCurrentUser(a);
 near(Hq.timeOffTaken({upTo:"2026-11-29"}),7.9,"4.9.2: the re-import corrects it (7.8 + 0.1)");
 const an2=T.withUser(a,()=>Rq.analyse(sh));
 eq([an2.recoveryFixed.length,an2.stale],[0,0],"4.9.2: then nothing left to import");}

/* ---- 4.9.3: travel typed in the managers' notation (0.2 = 20 min), work = total − travel, old import detected ---- */
{const {M:Mt}=load();const {Store:T,RegisterImport:Rt,Utils:Ut}=Mt;
 const a=T.users().find(u=>u.name==="Alexandre Machado").id,y=T.users().find(u=>u.name==="Yann Lefloc'h").id;
 eq([0.1,0.15,0.2,0.25,0.5,0.6,0.65,0.75,1.15,1.75,2,8.5].map(Rt.travelToMin),[10,15,20,15,30,60,39,45,75,105,120,510],"4.9.3: travel table");
 const serq=iso=>Math.round((Date.UTC(+iso.slice(0,4),+iso.slice(5,7)-1,+iso.slice(8,10))-Date.UTC(1899,11,30))/86400000);
 const hd=["Semaine","jour","DATE","Heure de début","Heures d'Aller","Heures de Travail","Heures de Retour","Heure de fin","Heures de Repas","Total des Heures","Heures Jours Fériés et Congés","Heures Jours Récupération"];
 const hm2=(h,m)=>(h*60+m)/1440;
 const rw=[hd,[49,1,serq("2026-11-24"),hm2(7,58),0.2,7.6,0.2,hm2(17,4),1,8,null,null]];   /* the 30/11 row (here dated 24/11, the mocked "today" is 27/11): total 8 h, travel 2 × 20 min */
 const sh={name:"2026 - Alexandre OK",rows:rw};
 const an=T.withUser(a,()=>Rt.analyse(sh));
 eq([an.travel,an.work],[40,440],"4.9.3: day = 40 min of travel + 7 h 20 of work (8 h 00 total)");
 /* a day imported the old way (12 + 12 min travel, 7 h 36 work) is detected as to be replaced */
 T.setCurrentUser(y);
 T.withUser(a,()=>{const at=m=>new Date(2026,10,24,0,m).getTime();
   [["travel",478,490],["work",490,946],["lunch",946,1006],["travel",1006,1018]].forEach(x=>T.addEntry({category:x[0],start:at(x[1]),end:at(x[2]),imported:true}));});
 T.setCurrentUser(a);
 const an2=T.withUser(a,()=>Rt.analyse(sh));
 eq([an2.replaced,an2.days>0],[1,true],"4.9.3: the old split (12 + 12 / 7 h 36) is detected by the preview (1 day to replace)");
 T.setCurrentUser(y);T.withUser(a,()=>Rt.importSheet(sh));T.setCurrentUser(a);
 const an3=T.withUser(a,()=>Rt.analyse(sh));
 eq([an3.stale,T.withUser(a,()=>T.entries().filter(e=>e.imported&&e.category==="travel").map(e=>Math.round((e.end-e.start)/60000)))],[0,[20,20]],"4.9.3: re-import corrects it, then nothing left");
}
}catch(e){ko++;console.log("ERROR",e.stack)}
console.log("OK "+ok+" KO "+ko);
