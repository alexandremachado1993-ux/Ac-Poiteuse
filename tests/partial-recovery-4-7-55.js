/* 4.7.55: a recovery imported in hours credits those hours (0.1 h = 6 minutes), not a full day. */
const {JSDOM}=require("jsdom");const fs=require("fs");const path=require("path").join(__dirname,"..")+"/";
let ok=0,ko=0;const eq=(a,b,m)=>{JSON.stringify(a)===JSON.stringify(b)?ok++:(ko++,console.log("FAIL",m,"got",JSON.stringify(a).slice(0,260),"expected",JSON.stringify(b)))};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{try{
const html=fs.readFileSync(path+"index.html","utf8").replace(/<script src="([^"]+)"( defer)?><\/script>/g,(m,s)=>"<script>"+fs.readFileSync(path+s,"utf8")+"\n//# sourceURL="+s+"</script>");
const dom=new JSDOM(html,{runScripts:"dangerously",url:"https://example.netlify.app/index.html",pretendToBeVisual:true,
 beforeParse(w){w.TextEncoder=require("util").TextEncoder;Object.defineProperty(w,"crypto",{value:require("crypto").webcrypto});Object.defineProperty(w.navigator,"language",{value:"fr-FR"});w.confirm=()=>true;w.alert=()=>{};w.scrollTo=()=>{};
  w.HTMLDialogElement&&(w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute("open","")});}});
const w=dom.window,doc=w.document;await sleep(50);
w.eval('for (const n of ["Store","Utils","ValidationPage","Segments","Hours","UI"]) window[n]=eval(n);');
const S=w.Store,T=(d,h)=>new Date(d+"T"+h+":00").getTime();
const id=n=>S.users().find(u=>u.name.includes(n)).id;
S.setCurrentUser(id("Alexandre"));
const add=(d,a,b,c)=>S.addEntry({category:c,start:T(d,a),end:T(d,b)});
add("2026-11-23","08:00","17:00","work");add("2026-11-24","08:00","17:00","work");add("2026-11-25","08:00","17:00","work");add("2026-11-27","08:00","17:00","work");
const imp=f=>{const me=S.currentUserId();S.setCurrentUser(id("Yann"));const r=S.withUser(id("Alexandre"),()=>S.addApprovedRequest(f));S.setCurrentUser(me);return r};
const sheetOf=()=>w.Segments.weekSheet(2026,48,S.entries(),S.settings(),Date.now());
const before=w.Hours.weekSummary(sheetOf());
/* Thursday 26/11: a recovery of 0.1 h imported from the register column (six minutes) */
imp({type:"time_off",startDate:"2026-11-26",endDate:"2026-11-26",hours:0.1,comment:"reg"});
const a=w.Hours.weekSummary(sheetOf()), c=a.credits;
eq(Math.round(c.timeOff*100)/100,0.1,"a 0.1 h recovery credits 0.1 h, not a full day");
eq(Math.round((a.done-before.done)*100)/100,0.1,"hours done grow by 6 minutes only");
eq(c.partial&&c.partial[0].iso,"2026-11-26","the partial credit is listed with its day");
/* every other place that reads the credit follows the same rule */
eq([Math.round(c.perDay["2026-11-26"]*100)/100,Math.round(c.timeOffHours*100)/100],[0.1,0.1],"per-day credit and hours-only total are exposed");
const hb=w.Hours.hoursBetween("2026-11-23","2026-11-29");
eq(Math.round(hb.timeOff*100)/100,0.1,"annual target counts 0.1 h of recovery, not a day (hoursBetween)");
const bars=w.UI.weekBars(sheetOf());
eq([bars.includes("0 h 06"),bars.includes("7 h 48")],[true,false],"the week bars hatch 0 h 06 on that day, not a full day");
/* a recovery without hours keeps the whole day */
imp({type:"time_off",startDate:"2026-11-27",endDate:"2026-11-27",comment:"day"});
eq(Math.round(w.Hours.weekSummary(sheetOf()).credits.timeOff*100)/100,Math.round((0.1+S.org().dayHours)*100)/100,"a recovery in days still credits dayHours");
/* hours above a day are capped at dayHours */
imp({type:"time_off",startDate:"2026-11-30",endDate:"2026-11-30",hours:12,comment:"cap"});
const w49=w.Hours.weekSummary(w.Segments.weekSheet(2026,49,S.entries(),S.settings(),Date.now())).credits;
eq(Math.round(w49.timeOff*100)/100,Math.round(S.org().dayHours*100)/100,"credited hours never exceed one day");
/* the validation window says the total includes the credit */
S.sendWeek(2026,48);
const rec=S.weekValidations().find(x=>x.week===48);
S.setCurrentUser(id("Enrique"));w.ValidationPage.openDetail(rec.id);
const line=(doc.querySelector(".wkd-credit")||{}).textContent||"";
eq([line.includes("crédités sans pointage"),line.includes("récupération")],[true,true],"the window explains the credited hours");
/* a week sent BEFORE the fix keeps the old stored figure: the lists must show the current one */
const stored=S.weekValidations().find(x=>x.week===48);
stored.done=49.77;
eq(Math.round(w.ValidationPage.doneOf(stored)*100)/100,Math.round(S.withUser(id("Alexandre"),()=>w.Hours.weekSummary(sheetOf()).done)*100)/100,"the list figure is recomputed, not the stored 49 h 46");
eq(w.ValidationPage.doneOf(stored)!==49.77,true,"and it is not the stored value");
console.log("OK",ok,"KO",ko);process.exit(ko?1:0);
}catch(e){console.log("FAIL exception",e.message);process.exit(1)}})();
