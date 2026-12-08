/* 4.7.33: period by WEEKS (weekRangeRows) and campaign payment status. */
const load=require("./load");let ok=0,ko=0;
function eq(a,b,m){JSON.stringify(a)===JSON.stringify(b)?ok++:(ko++,console.log("FAIL",m,"got",JSON.stringify(a),"expected",JSON.stringify(b)));}
let NOW=new Date("2026-11-23T09:00:00").getTime();Date.now=()=>NOW;
try{
const {M}=load();const {Store:S,Utils:U,Hours:H}=M;
const dam=S.users().find(u=>u.name==="Damien Morvan").id,enr=S.users().find(u=>u.name==="Enrique Soler").id;
S.setCurrentUser(enr);
for(let w=0;w<24;w++)for(let k=0;k<5;k++){const iso=U.isoLocal(new Date(2026,4,4+w*7+k).getTime());S.withUser(dam,()=>S.addEntry({imported:true,category:"work",start:U.timestamp(iso,"07:00"),end:U.timestamp(iso,"18:00")}));}
const sum=rows=>rows.reduce((s,r)=>s+r.toPay,0), tot=rows=>rows.reduce((s,r)=>s+r.worked,0);
S.withUser(dam,()=>{
 const monthsJunSep=[5,6,7,8].map(m=>H.monthFigures(2026,m)), w2339=H.weekRangeRows(2026,23,39), w2340=H.weekRangeRows(2026,23,40), monthsJunOct=[5,6,7,8,9].map(m=>H.monthFigures(2026,m));
 eq(Math.abs(sum(w2339)-sum(monthsJunSep))<1e-9 && Math.abs(tot(w2339)-tot(monthsJunSep))<1e-9,true,"weeks S23-S39 = months June-September");
 eq(Math.abs(sum(w2340)-sum(monthsJunOct))<1e-9,true,"weeks S23-S40 = months June-October (S40 belongs to October)");
 eq(sum(w2340)>sum(w2339),true,"S40 adds paid hours");
 eq(w2339.map(r=>r.month),[5,6,7,8],"one row per month touched");
 eq(H.weekRangeRows(2026,27,27).length,1,"a single week gives one row");
 eq(H.isoWeeksIn(2026),53,"2026 has 53 ISO weeks");
});
eq([H.payStatus(0,0,0),H.payStatus(10,0,0),H.payStatus(10,4,0),H.payStatus(10,10,0),H.payStatus(10,4,3)],["","todo","part","done","late"],"payment status");
}catch(x){ko++;console.log("EXCEPTION",x.stack)}
console.log("OK",ok,"KO",ko);process.exit(ko?1:0);
