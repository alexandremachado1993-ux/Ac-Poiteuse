/* 4.7.4: data guards — leave dates checked in the Store, forgotten departure flagged "to check" */
/* the test must not depend on the hour it runs at (a 12 h segment crossing midnight is split): afternoon frozen */
const _t0=new Date("2026-11-27T15:00:00").getTime();Date.now=()=>_t0;
const load=require("./load");let ok=0,ko=0;
function eq(a,b,m){JSON.stringify(a)===JSON.stringify(b)?ok++:(ko++,console.log("FAIL",m,"got",JSON.stringify(a),"expected",JSON.stringify(b)));}
try{
const {M}=load();const {Store:S}=M;
const alex=S.users().find(u=>u.name==="Alexandre Machado").id;
S.setCurrentUser(alex);
const req=f=>S.addRequest(Object.assign({type:"paid_leave"},f));
eq(req({startDate:"2026-12-10",endDate:"2026-12-05"}),null,"end before start refused");
eq(req({startDate:"2026-13-45",endDate:"2026-14-01"}),null,"impossible dates refused");
eq(req({}),null,"missing dates refused");
eq(req({startDate:"2026-02-30",endDate:"2026-02-30"}),null,"30 February refused");
eq(!!req({startDate:"2026-12-14",endDate:"2026-12-16"}),true,"valid request accepted");
eq(S.requests().length,1,"list readable, only the valid request stored");
// forgotten departure: a 12 h segment closed by the next action is flagged, a 6 h one is not
const now=Date.now();
const a=S.startClock({category:"work"});
S.setCurrentUser("");S.withUser(alex,()=>S.updateEntry(a.id,{start:now-12*3600000},false));S.setCurrentUser(alex);
S.stopClock();
eq(S.entries().find(e=>e.id===a.id).toCheck,true,"12 h segment → to check");
const b=S.startClock({category:"work"});
S.setCurrentUser("");S.withUser(alex,()=>S.updateEntry(b.id,{start:Date.now()-6*3600000},false));S.setCurrentUser(alex);
S.stopClock();
eq(S.entries().find(e=>e.id===b.id).toCheck,false,"6 h segment not flagged");
}catch(e){ko++;console.log("EXCEPTION",e.stack)}
console.log("OK "+ok+" KO "+ko);
