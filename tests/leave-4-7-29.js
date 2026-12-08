/* 4.7.29: leave — reminders to deciders (7/3/1 days), legal warnings, managers' own absences, open calendar default. */
const load=require("./load");let ok=0,ko=0;
function eq(a,b,m){JSON.stringify(a)===JSON.stringify(b)?ok++:(ko++,console.log("FAIL",m,"got",JSON.stringify(a),"expected",JSON.stringify(b)));}
let NOW=new Date("2026-06-10T09:00:00").getTime();Date.now=()=>NOW;
try{
const {M}=load();const {Store:S,Utils:U}=M;
const id=n=>S.users().find(u=>u.name===n).id;
const dam=id("Damien Morvan"),enr=id("Enrique Soler"),yann=id("Yann Lefloc'h"),jer=id("Jérémie Augé");
eq(S.org().calendarForTechnicians,"noReason","calendar open by default for a new install");
{const {M:M0,mem}=load();M0.Store.org();const raw=JSON.parse(mem.acp_data_v5);raw.org.calendarForTechnicians="none";delete raw.org.calendarOpened;
 const {M:M1}=load({acp_data_v5:JSON.stringify(raw)});eq(M1.Store.org().calendarForTechnicians,"noReason","an old closed calendar opens once");
 const raw2=JSON.parse(JSON.stringify(raw));raw2.org.calendarOpened=true;const {M:M2}=load({acp_data_v5:JSON.stringify(raw2)});eq(M2.Store.org().calendarForTechnicians,"none","a choice made after is kept");}
const ask=(who,from,to,type)=>{S.setCurrentUser(who);const r=S.withUser(who,()=>S.addRequest({type:type||"paid_leave",startDate:from,endDate:to}));return r;};
const notifs=uid=>S.withUser(uid,()=>S.notifications()).filter(n=>/leave\.remind/.test(n.type));
/* waiting request starting in 2 days: ONE reminder (tightest reached), none twice */
const r1=ask(dam,"2026-06-12","2026-06-12");
S.setCurrentUser(jer);const before=notifs(jer).length;
S.checkLeaveReminders();const a1=notifs(jer).length-before;S.checkLeaveReminders();const a2=notifs(jer).length-before;
eq([a1,a2],[1,1],"late request: one reminder at the first check, no duplicate");
/* day goes by: 1 day left -> urgent, once */
NOW=new Date("2026-06-11T09:00:00").getTime();S.checkLeaveReminders();S.checkLeaveReminders();
eq(notifs(jer).length-before,2,"1 day left: urgent alert, once");
eq(notifs(jer).some(n=>n.type==="leave.remindUrgent"),true,"last threshold = urgent type");
/* decided -> nothing more; start passed -> nothing */
S.setCurrentUser(jer);S.decideRequest(dam,r1.id,"approved",jer,{});
NOW=new Date("2026-06-12T09:00:00").getTime();S.checkLeaveReminders();eq(notifs(jer).length-before,2,"decided request: no reminder");
NOW=new Date("2026-06-20T09:00:00").getTime();
const r2=ask(dam,"2026-06-22","2026-06-22");NOW=new Date("2026-06-23T09:00:00").getTime();S.setCurrentUser(jer);const b2=notifs(jer).length;S.checkLeaveReminders();eq(notifs(jer).length-b2,0,"never after the start date");
/* early request: 7 days then 3 then 1 */
NOW=new Date("2026-07-01T09:00:00").getTime();
const r3=ask(dam,"2026-07-20","2026-07-24");const b3=notifs(jer).length;S.setCurrentUser(jer);
const seq=[];[["2026-07-05",0],["2026-07-13",1],["2026-07-17",2],["2026-07-19",3]].forEach(([d])=>{NOW=new Date(d+"T09:00:00").getTime();const n0=notifs(jer).length;S.checkLeaveReminders();seq.push(notifs(jer).length-n0);});
eq(seq,[0,1,1,1],"7 days, 3 days, 1 day: one each, nothing before the first");
/* legal warnings */
NOW=new Date("2026-03-01T09:00:00").getTime();
const r4=ask(dam,"2026-03-10","2026-03-12");eq([r4.offPeriod,r4.tooLong],[true,false],"paid leave in March: outside 1 May - 31 Oct");
const r5=ask(dam,"2026-08-03","2026-09-12");eq([r5.offPeriod,r5.tooLong],[false,true],"more than 24 working days in a row");
const r6=ask(dam,"2026-07-27","2026-07-29","time_off");eq([r6.offPeriod,r6.tooLong],[false,false],"only paid leave is concerned");
/* managers' own absences: declared, approved at once, shown to a technician */
for(const who of [enr,yann,jer]){S.setCurrentUser(who);const r=S.withUser(who,()=>S.addRequest({type:"other",startDate:"2026-08-10",endDate:"2026-08-14",comment:"x"}));eq([r&&r.status,r&&r.declared],["approved",true],"a manager declares his own absence");}
S.setCurrentUser(dam);eq(!!S.withUser(dam,()=>S.addRequest({type:"other",startDate:"2026-09-01",endDate:"2026-09-01",comment:"x"})),true,"a technician still goes through the circuit");
S.setCurrentUser(dam);const seen=S.allRequests().filter(r=>r.userId===jer&&r.status==="approved").length;eq(seen>0,true,"a technician reads the approved absences of a manager");
}catch(x){ko++;console.log("EXCEPTION",x.stack)}
console.log("OK",ok,"KO",ko);process.exit(ko?1:0);
