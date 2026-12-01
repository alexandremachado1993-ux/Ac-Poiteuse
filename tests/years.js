/* 4.9: balance year by year with carry-over (option D), "remaining 20xx" counter, notifications (once per amount, 4 languages) */
let ok=0,ko=0;
function eq(a,b,m){JSON.stringify(a)===JSON.stringify(b)?ok++:(ko++,console.log("FAIL",m,"got",JSON.stringify(a),"expected",JSON.stringify(b)));}
const realNow=Date.now,T=new Date("2026-11-23T10:00:00").getTime();Date.now=()=>T;
const load=require("./load");
try{
 const {M}=load();const {Store:S,Utils:U,Hours:H,I18n}=M;
 const id=n=>S.users().find(u=>u.name===n).id;
 const alex=id("Alexandre Machado"),enr=id("Enrique Soler"),yann=id("Yann Lefloc'h"),jer=id("Jérémie Augé");
 const inbox=who=>{const k=S.currentUserId();S.setCurrentUser(who);const n=S.notifications().filter(x=>x.type==="carry.remaining");S.setCurrentUser(k);return n;};
 /* imported hours (count as validated): 2025 weeks 3 and 4 (outside the campaign), 2026 week 3, 9 h a day Mon–Fri = 45 h (6 h over 39 h) */
 const work=(y,w)=>{for(let d=0;d<5;d++){const iso=H.isoDayOf(y,w,d);S.setCurrentUser("");S.withUser(alex,()=>S.addEntry({category:"work",start:U.timestamp(iso,"06:00"),end:U.timestamp(iso,"15:00"),imported:true}));}};
 work(2025,3);work(2025,4);work(2026,3);
 S.setCurrentUser(alex);
 const y=H.yearBalances(),rb=H.recoveryBalance();
 if(process.env.DBG)console.log(JSON.stringify(y.rows));
 eq(y.rows.map(r=>r.year),[2025,2026],"two years found");
 eq(y.rows[0].opening,0,"first year: nothing carried in");
 eq(Math.abs(y.rows[1].opening-y.rows[0].closing)<1e-9,true,"the balance at the end of 2025 is carried to 2026");
 eq(Math.abs(y.rows[1].closing-rb.available)<1e-9,true,"last closing = available hours of the Leave page (same figures)");
 eq(y.rows[0].gained>0&&y.rows[0].worked>y.rows[0].gained*0,true,"2025 gave hours to recover");
 eq(Math.abs(y.rows[0].remaining-y.rows[0].closing)<1e-9&&y.rows[1].remaining===0,true,"remaining 2025 = its closing balance while nothing was taken; no counter for the current year");
 /* a day taken in 2026 consumes the oldest balance first */
 S.setCurrentUser(enr);S.withUser(alex,()=>S.addApprovedRequest({type:"time_off",startDate:"2026-03-03",endDate:"2026-03-03"}));S.setCurrentUser(alex);
 const z=H.yearBalances(),day=S.org().dayHours;
 eq(Math.abs(z.rows[1].taken-day)<1e-9,true,"taken in 2026 counted in 2026");
 eq(Math.abs(z.rows[0].remaining-Math.max(0,z.rows[0].closing-day))<1e-9,true,"remaining 2025 goes down by the day taken (oldest first)");
 eq(Math.abs(z.rows[1].closing-H.recoveryBalance().available)<1e-9,true,"still equal to the available hours after the leave");
 /* notifications: the person and the managers, once per amount */
 S.setCurrentUser(alex);H.notifyCarryOver();H.notifyCarryOver();
 const mine=inbox(alex);
 eq([mine.length,inbox(enr).length>=1,inbox(yann).length>=1,inbox(jer).length>=1],[1,true,true,true],"person and deciders notified, once");
 eq([mine[0].params.year,mine[0].link],[2025,"#leave"],"year and link");
 for(const lang of ["fr","en","es","de"]){const txt=I18n.tIn(lang,"notif.carry.remaining",mine[0].params);eq(txt.indexOf("2025")>=0&&txt.indexOf("Alexandre")>=0&&txt.indexOf("{")<0,true,"text in "+lang+": "+txt);}
 /* an import made by a manager on the technician's file: the notice is about the technician, not the manager */
 const dam=id("Damien Morvan");
 for(let d=0;d<5;d++){const iso=H.isoDayOf(2025,5,d);S.setCurrentUser("");S.withUser(dam,()=>S.addEntry({category:"work",start:U.timestamp(iso,"06:00"),end:U.timestamp(iso,"15:00"),imported:true}));}
 S.setCurrentUser(jer);S.withUser(dam,()=>H.notifyCarryOver());
 eq([inbox(dam).length,inbox(dam)[0]&&inbox(dam)[0].params.name,inbox(jer).filter(n=>n.params.userId===dam).length],[1,"Damien Morvan",1],"import by a manager: the notice is about the technician (Damien), told to him and to the manager");
 S.setCurrentUser(alex);
 /* another leave day → amount changed → told again */
 S.setCurrentUser(enr);S.withUser(alex,()=>S.addApprovedRequest({type:"time_off",startDate:"2026-03-04",endDate:"2026-03-04"}));S.setCurrentUser(alex);
 H.notifyCarryOver();
 eq(inbox(alex).length,2,"a new amount is notified again");
}catch(e){ko++;console.log("EXCEPTION",e&&e.stack||e);}
Date.now=realNow;
console.log("OK",ok,"KO",ko);
