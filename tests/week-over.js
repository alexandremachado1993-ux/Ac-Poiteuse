/* 4.7.5: notification to the team lead and the managers when a technician goes over the weekly base (39 h).
   Date.now is frozen so that the test gives the same result every day of the week. */
let ok=0,ko=0;
function eq(a,b,m){JSON.stringify(a)===JSON.stringify(b)?ok++:(ko++,console.log("FAIL",m,"got",JSON.stringify(a),"expected",JSON.stringify(b)));}
const realNow=Date.now;
const load=require("./load");
function scenario(label,nowIso,workedDays,lastHours,expectType){
 const T=new Date(nowIso).getTime();Date.now=()=>T;
 const {M}=load();const {Store:S,Utils:U,Hours:C,I18n}=M;
 const id=n=>S.users().find(u=>u.name===n).id;
 const alex=id("Alexandre Machado"),dam=id("Damien Morvan"),enr=id("Enrique Soler"),yann=id("Yann Lefloc'h"),jer=id("Jérémie Augé");
 const inbox=(who,type)=>{const k=S.currentUserId();S.setCurrentUser(who);const n=S.notifications().filter(x=>x.type.indexOf(type)===0);S.setCurrentUser(k);return n;};
 const addEntry=(iso,from,to)=>{S.setCurrentUser("");S.withUser(alex,()=>S.addEntry({category:"work",start:U.timestamp(iso,from),end:U.timestamp(iso,to)}));S.setCurrentUser(alex);};
 const wk=C.isoWeek(U.utcDate(U.isoLocal(T)));
 S.setCurrentUser(alex);
 workedDays.forEach((h,i)=>addEntry(C.isoDayOf(wk.year,wk.week,i),"06:00",String(6+h).padStart(2,"0")+":00"));
 S.checkWeekOver();
 const count=w=>inbox(w,"clock.weekOver").length;
 eq([count(enr),count(yann),count(jer)],[0,0,0],label+": at or under the base → nothing sent");
 if(lastHours){const iso=U.isoLocal(T);addEntry(iso,"06:00",String(6+lastHours).padStart(2,"0")+":00");}
 S.checkWeekOver();
 eq([count(enr),count(yann),count(jer)],[1,1,1],label+": over the base → team lead, quality and director get ONE notification each");
 eq(count(dam)+count(alex),0,label+": not the other technician, not the person himself");
 S.checkWeekOver();S.checkWeekOver();eq(count(enr),1,label+": once per week");
 const n=inbox(enr,"clock.weekOver")[0];
 eq(n.type,"clock.weekOver."+expectType,label+": variant");
 eq([n.params.name,n.params.limit],["Alexandre Machado","39"],label+": params");
 const word={fr:"technicien",en:"technician",es:"técnico",de:"Techniker"};
 for(const lang of Object.keys(word)){const txt=I18n.tIn(lang,"notif."+n.type,n.params);
   eq(txt.indexOf(word[lang])>=0&&txt.indexOf("Alexandre Machado")>=0&&txt.indexOf("39")>=0&&txt.indexOf("{")<0,true,label+": text in "+lang+": "+txt);}
 // a manager clocking never sends this
 S.setCurrentUser(enr);S.checkWeekOver();eq(count(yann),1,label+": a team lead does not trigger it");
}
try{
 // Thursday 14:00: Mon–Wed 12 h = 36 h, then Thursday 6 h → 42 h; Friday left → "one"
 scenario("Thu","2026-11-19T14:00:00",[12,12,12],6,"one");
 // Wednesday 21:00: Mon 14 h + Tue 14 h = 28 h, Wednesday 12 h → 40 h; Thursday + Friday left → "many"
 scenario("Wed","2026-11-18T21:00:00",[14,14],12,"many");
 // Friday 20:00: Mon–Thu 10 h = 40 h … nothing left → "none" (over from the start: sent at the next action)
 scenario("Fri","2026-11-20T20:00:00",[9,9,9,9],5,"none");
}catch(e){ko++;console.log("EXCEPTION",e.stack)}
Date.now=realNow;
console.log("OK "+ok+" KO "+ko);
