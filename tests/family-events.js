/* 4.7.11: family-event leave of the metallurgy convention (art. 90 / 92.3): fixed table, Monday -> Friday, quota by occurrence,
   managers choose the events, credited like paid leave WITHOUT touching the leave balance, sick child not credited. */
const load=require("./load");let ok=0,ko=0;
function eq(a,b,m){const s=JSON.stringify(a)===JSON.stringify(b);s?ok++:(ko++,console.log("FAIL",m,"got",JSON.stringify(a),"expected",JSON.stringify(b)));}
Date.now=()=>new Date("2026-12-02T12:00:00").getTime();
const {M}=load();const {Store:S,Leave:L,Hours:H,FamilyEvents:F,Segments:G}=M;
const id=n=>S.users().find(u=>u.name===n).id;const alex=id("Alexandre Machado"),yann=id("Yann Lefloc'h");
S.setCurrentUser(yann);S.updateUser(alex,{hireDate:"2026-05-04"});S.updateOrg({leaveSingleDecision:true});
/* ---- the fixed table (art. 90) ---- */
eq(F.LIST.slice(0,13).map(e=>e.days),[1,3,3,10,8,3,3,9,12,5,5,1,1],"art. 90 + Labour Code L3142-4: days of the 13 events (one week = 5 Monday-Friday days; 12/14/10 working days -> 10/12/9)");
eq(F.LIST.filter(e=>!e.credited).map(e=>e.code),["sickChild","sickChildMore"],"only the sick-child leave is not credited");
eq([F.daysOf("2027-01-04","2027-01-08"),F.daysOf("2027-01-08","2027-01-11"),F.daysOf("2026-12-24","2026-12-28")],[5,2,2],"Monday-Friday count (weekend and 25/12 skipped)");
eq([F.endFor("2027-01-04",3),F.endFor("2027-01-07",3),F.endFor("2026-12-30",3)],["2027-01-06","2027-01-11","2027-01-04"],"end of 3 counted days (weekend and 1 January skipped)");
/* ---- request: listed event, enabled, within the days ---- */
S.setCurrentUser(alex);
const mk=f=>S.addRequest(Object.assign({type:"family_event",draft:true},f));
eq(!!mk({event:"birth",startDate:"2027-01-11",endDate:"2027-01-14"}),false,"4 days for a birth (3 allowed): refused");
eq(!!mk({event:"nothing",startDate:"2027-01-11",endDate:"2027-01-12"}),false,"unknown event refused");
eq(!!mk({event:"birth",startDate:"2027-01-09",endDate:"2027-01-10"}),false,"a weekend only: no counted day, refused");
const a=mk({event:"birth",startDate:"2027-01-11",endDate:"2027-01-12"});
eq([a.event,a.eventGroup===a.id,a.status],["birth",true,"draft"],"first request starts the occurrence (2 of 3 days)");
const b=mk({event:"birth",eventGroup:a.id,startDate:"2027-01-20",endDate:"2027-01-20"});
eq(!!b,true,"the 3rd day later on, same occurrence: accepted");
eq(!!mk({event:"birth",eventGroup:a.id,startDate:"2027-01-21",endDate:"2027-01-21"}),false,"a 4th day of the same occurrence: refused");
eq(!!mk({event:"birth",startDate:"2027-02-01",endDate:"2027-02-03"}),true,"a NEW birth is a new occurrence (3 days)");
eq(!!mk({event:"birth",eventGroup:"rq-unknown",startDate:"2027-03-01",endDate:"2027-03-01"}),false,"an occurrence that does not exist: refused");
const w=mk({event:"ownMarriage",startDate:"2027-03-01",endDate:"2027-03-02"});
eq(F.openOccurrences("ownMarriage",S.withUser(alex,()=>S.requests())).map(o=>[o.group===w.id,o.used,o.left]),[[true,2,3]],"open occurrence: 2 used, 3 left (one week = 5 days)");
eq(F.openOccurrences("birth",S.withUser(alex,()=>S.requests())).length,0,"a complete occurrence is no longer offered");
/* a draft's dates cannot go beyond the days */
eq(S.updateDraft(a.id,{endDate:"2027-01-14"}),false,"draft: dates beyond the event's days refused");
eq(S.updateDraft(a.id,{endDate:"2027-01-11"}),true,"draft: fewer days accepted");
S.deleteRequest(a.id);S.deleteRequest(b.id);
/* ---- managers choose the events ---- */
S.setCurrentUser(alex);eq(S.updateOrg({fam_adoption:false}),false,"a technician cannot change the events");
S.setCurrentUser(yann);eq(S.updateOrg({fam_adoption:false}),true,"a manager closes an event");
S.setCurrentUser(alex);
eq([!!mk({event:"adoption",startDate:"2027-04-05",endDate:"2027-04-06"}),F.enabledList().some(e=>e.code==="adoption")],[false,false],"a closed event can no longer be requested");
S.setCurrentUser(yann);S.updateOrg({fam_adoption:true});S.setCurrentUser(alex);
/* ---- approved: credited like paid leave, the leave balance is untouched ---- */
const taken=()=>S.withUser(alex,()=>L.balance("2027-02-01").taken);
const before=taken();
const c=mk({event:"parentDeath",startDate:"2026-12-07",endDate:"2026-12-09"});   /* Mon -> Wed, week 50 */
S.submitRequest(c.id);
eq(S.requests().find(r=>r.id===c.id).lateNotice,false,"no notice period for a family event");
S.setCurrentUser(yann);eq(S.decideRequest(alex,c.id,"approved",yann),true,"the manager approves");
const sum=(y,wk)=>S.withUser(alex,()=>H.weekSummary(G.weekSheet(y,wk,S.entries(),S.settings(),Date.now())));
const D=S.org().dayHours;
eq([sum(2026,50).credits.leave,sum(2026,50).credits.total],[3*D,3*D],"3 approved days credited like paid leave (dayHours each)");
eq(taken(),before,"the paid-leave balance is not touched");
/* ---- sick child: accepted, never credited, yearly allowance shared by the two variants ---- */
S.setCurrentUser(alex);
const s1=mk({event:"sickChild",startDate:"2026-12-14",endDate:"2026-12-15"});
eq(!!mk({event:"sickChild",startDate:"2026-12-17",endDate:"2026-12-18"}),false,"sick child: 2 + 2 days exceed 3 a year");
eq(!!mk({event:"sickChildMore",startDate:"2026-12-17",endDate:"2026-12-22"}),false,"the 5-day variant shares the same year (2 used): 2 + 4 > 5");
eq(!!mk({event:"sickChildMore",startDate:"2026-12-16",endDate:"2026-12-18"}),true,"2 + 3 = 5 days: accepted");
eq(!!mk({event:"sickChild",startDate:"2027-01-04",endDate:"2027-01-06"}),true,"the allowance restarts the next year");
S.submitRequest(s1.id);S.setCurrentUser(yann);S.decideRequest(alex,s1.id,"approved",yann);
eq(sum(2026,51).credits.leave,0,"sick child: no hours credited by the app (payroll handles the half pay)");
/* ---- older request without a listed event: still accepted, never credited ---- */
S.setCurrentUser(alex);
const old=S.addRequest({type:"family_event",startDate:"2027-02-08",endDate:"2027-02-08",draft:true});
eq([!!old,old&&old.event],[true,""],"legacy family event without listed event stays possible");
eq(F.isCredited(old),false,"and is not credited");
console.log("OK "+ok+" KO "+ko);
