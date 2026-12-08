/* 4.7.32: campaign hours paid late (FIFO: payments cover the oldest validated weeks first), rule off by default. */
const load=require("./load");let ok=0,ko=0;
function eq(a,b,m){JSON.stringify(a)===JSON.stringify(b)?ok++:(ko++,console.log("FAIL",m,"got",JSON.stringify(a),"expected",JSON.stringify(b)));}
let NOW=new Date("2026-11-23T09:00:00").getTime();Date.now=()=>NOW;
try{
const {M}=load();const {Store:S,Utils:U,Hours:H}=M;
const id=n=>S.users().find(u=>u.name===n).id;
const dam=id("Damien Morvan"),enr=id("Enrique Soler"),yann=id("Yann Lefloc'h");
S.setCurrentUser(enr);
/* two imported (validated) campaign weeks: S24 (8-12 June) and S35 (24-28 Aug), 9 h a day */
[["2026-06-08","2026-06-09","2026-06-10","2026-06-11","2026-06-12"],["2026-08-24","2026-08-25","2026-08-26","2026-08-27","2026-08-28"]].forEach(w=>w.forEach(iso=>
  S.withUser(dam,()=>S.addEntry({imported:true,category:"work",start:U.timestamp(iso,"07:00"),end:U.timestamp(iso,"18:00")}))));
const rb=()=>S.withUser(dam,()=>H.recoveryBalance());
const ready=rb().payReady;
eq(ready>0,true,"validated campaign hours exist");
eq(rb().payLate,0,"rule off (0 days): never late");
S.setCurrentUser(yann);eq(S.updateOrg({payLateDays:7}),true,"the delay is set");
eq(Math.abs(rb().payLate-ready)<1e-6,true,"nothing paid: everything older than 7 days is late");
const week1=ready/2;
S.addPayment(dam,"campaign",week1,"t");
eq(Math.abs(rb().payLate-(ready-week1))<1e-6,true,"payment covers the oldest week first, the other stays late");
S.addPayment(dam,"campaign",ready-week1,"t");
eq(rb().payLate,0,"everything paid: nothing late");
}catch(x){ko++;console.log("EXCEPTION",x.stack)}
console.log("OK",ok,"KO",ko);process.exit(ko?1:0);
