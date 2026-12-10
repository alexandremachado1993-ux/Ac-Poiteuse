/* 4.7.47: new year = counters restart (ISO year), unpaid hours of earlier years stay due, payment managers told from 1 December, "Inform the technicians". */
const load=require("./load");let ok=0,ko=0;
function eq(a,b,m){JSON.stringify(a)===JSON.stringify(b)?ok++:(ko++,console.log("FAIL",m,"got",JSON.stringify(a),"expected",JSON.stringify(b)));}
let NOW=new Date("2027-06-14T09:00:00").getTime();Date.now=()=>NOW;
try{
const {M}=load();const {Store:S,Utils:U,Hours:H}=M;
const id=n=>S.users().find(u=>u.name===n).id;
const dam=id("Damien Morvan"),enr=id("Enrique Soler"),yann=id("Yann Lefloc'h");
const week=(uid,days)=>days.forEach(iso=>S.withUser(uid,()=>S.addEntry({imported:true,category:"work",start:U.timestamp(iso,"07:00"),end:U.timestamp(iso,"18:00")})));
const rb=()=>S.withUser(dam,()=>H.recoveryBalance());
S.setCurrentUser(enr);
week(dam,["2026-06-08","2026-06-09","2026-06-10","2026-06-11","2026-06-12"]);   /* S24 2026, campaign */
let r=rb();
eq(r.year,2027,"current year");
eq(r.counters.h25+r.counters.h50+r.counters.v25+r.counters.v50,0,"2027 counters start from zero (the 2026 week is not counted)");
eq(r.yr.camp,0,"nothing of 2027 yet");
eq(Math.abs(r.leftPrev.campaign-r.payReady)<1e-6&&r.leftPrev.campaign>0,true,"2026 hours still unpaid stay due");
week(dam,["2027-06-07","2027-06-08","2027-06-09","2027-06-10","2027-06-11"]);   /* S23 2027 */
r=rb();
eq(r.counters.h25+r.counters.h50>0,true,"2027 counters count 2027 only");
eq(r.yr.camp>0,true,"2027 campaign hours");
const prev=r.leftPrev.campaign;
S.setCurrentUser(yann);
S.addPayment(dam,"campaign",prev/2,"t");
r=rb();eq(Math.abs(r.leftPrev.campaign-prev/2)<1e-6&&r.yr.paid===0,true,"a payment covers the oldest year first");
S.addPayment(dam,"campaign",prev/2+1,"t");
r=rb();eq(r.leftPrev.campaign<1e-6&&Math.abs(r.yr.paid-1)<1e-6,true,"what exceeds the earlier year goes to the year in progress");
/* week 53 straddles two years */
NOW=new Date("2027-01-01T09:00:00").getTime();
let n=H.newYearNote();eq([n.year,n.prev,n.week,n.from,n.to,n.start],[2027,2026,53,"2026-12-28","2027-01-03","2027-01-04"],"note on 1 January 2027");
eq(rb().year,2026,"1 January 2027 is still S53 of 2026: the 2027 counters start with S1");
NOW=new Date("2026-12-10T09:00:00").getTime();eq(H.newYearNote(),null,"no note in mid December");
/* alert from 1 December: one notice per amount, to the people who record payments */
const dir=S.users().filter(u=>M.Permissions.has(u.id,"hours.payment.manage")&&u.id!==yann)[0].id;
const cnt=u=>S.notifications(u).filter(x=>x.type==="pay.yearEnd").length;
S.setCurrentUser(enr);week(enr,["2026-06-08","2026-06-09","2026-06-10","2026-06-11","2026-06-12"]);H.notifyPayYearEnd();eq(cnt(yann),0,"a technician does not trigger the alert");
S.setCurrentUser(yann);
H.notifyPayYearEnd();const a=cnt(yann);eq(a>=1&&cnt(dir)===a,true,"both managers are told");
const link=S.notifications(yann).find(x=>x.type==="pay.yearEnd").link;eq(/^#team\//.test(link),true,"link to the employee file");
H.notifyPayYearEnd();eq(cnt(yann),a,"told once per amount");
/* inform the technicians */
eq(S.noticePayDue([{userId:dam,hours:5},{userId:enr,hours:0}]),1,"only people owed something are told");
eq(S.notifications(dam).some(x=>x.type==="pay.due"),true,"the technician receives his balance");
S.setCurrentUser(enr);eq(S.noticePayDue([{userId:dam,hours:5}]),0,"a technician cannot inform others");
}catch(x){ko++;console.log("EXCEPTION",x.stack)}
console.log("OK",ok,"KO",ko);process.exit(ko?1:0);
