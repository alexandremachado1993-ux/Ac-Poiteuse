/* 4.7.34: off-campaign weeks (weekSetRows) complete the campaign; recovery summary shared by screen and export. */
const load=require("./load");let ok=0,ko=0;
function eq(a,b,m){JSON.stringify(a)===JSON.stringify(b)?ok++:(ko++,console.log("FAIL",m,"got",JSON.stringify(a),"expected",JSON.stringify(b)));}
let NOW=new Date("2026-11-23T09:00:00").getTime();Date.now=()=>NOW;
try{
const {M}=load();const {Store:S,Utils:U,Hours:H}=M;
const dam=S.users().find(u=>u.name==="Damien Morvan").id,enr=S.users().find(u=>u.name==="Enrique Soler").id;
S.setCurrentUser(enr);
for(let w=0;w<30;w++)for(let k=0;k<5;k++){const iso=U.isoLocal(new Date(2026,4,4+w*7+k).getTime());S.withUser(dam,()=>S.addEntry({imported:true,category:"work",start:U.timestamp(iso,"07:00"),end:U.timestamp(iso,"18:00")}));}
const sum=(rows,k)=>rows.reduce((s,r)=>s+r[k],0), last=H.isoWeeksIn(2026);
S.withUser(dam,()=>{
 const camp=H.weekRangeRows(2026,23,40), off=H.weekSetRows(2026,[[1,22],[41,last]]), all=H.weekRangeRows(2026,1,last);
 for(const k of ["worked","toPay","normal"]) eq(Math.abs(sum(camp,k)+sum(off,k)-sum(all,k))<1e-9,true,"campaign + off campaign = whole year ("+k+")");
 eq(off.map(r=>r.month).includes(5),false,"no June row off campaign (S23 starts on 01/06)");
 eq(off.filter(r=>r.month===9).every(r=>r.weeks.every(w=>w.week>=41)),true,"October off campaign holds S41+ only (S40 stays in the campaign)");
 eq(H.weekSetRows(2026,[[23,40]]).map(r=>r.month),H.weekRangeRows(2026,23,40).map(r=>r.month),"one range = weekRangeRows");
 const rs=H.recoverySummary(H.yearBalances(),H.recoveryBalance(),2026,123);
 eq(typeof rs.toRec==="number"&&typeof rs.left==="number"&&typeof rs.taken==="number",true,"recovery summary figures");
 eq(H.recoverySummary(null,null,2026,7),{yr:null,isNow:false,toRec:7,taken:0,left:0},"no year balance: falls back on the period result");
});
}catch(x){ko++;console.log("EXCEPTION",x.stack)}
console.log("OK",ok,"KO",ko);process.exit(ko?1:0);
