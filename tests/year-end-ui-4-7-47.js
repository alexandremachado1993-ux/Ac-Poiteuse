/* 4.7.47 (interface): the board shows the year in progress, the "still owed from earlier years" line and the new-year note (week 53). */
const {JSDOM}=require("jsdom");const fs=require("fs");const path=require("path").join(__dirname,"..")+"/";
let ok=0,ko=0;const eq=(a,b,m)=>{JSON.stringify(a)===JSON.stringify(b)?ok++:(ko++,console.log("FAIL",m,"got",JSON.stringify(a).slice(0,200),"expected",JSON.stringify(b)))};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{try{
let NOW=new Date("2027-01-01T09:00:00").getTime();
const html=fs.readFileSync(path+"index.html","utf8").replace(/<script src="([^"]+)"( defer)?><\/script>/g,(m,s)=>"<script>"+fs.readFileSync(path+s,"utf8")+"\n//# sourceURL="+s+"</script>");
const dom=new JSDOM(html,{runScripts:"dangerously",url:"https://example.netlify.app/index.html",pretendToBeVisual:true,
 beforeParse(w){w.TextEncoder=require("util").TextEncoder;Object.defineProperty(w,"crypto",{value:require("crypto").webcrypto});
  Object.defineProperty(w.navigator,"language",{value:"fr-FR"});w.Date.now=()=>NOW;w.confirm=()=>true;w.alert=()=>{};w.print=()=>{};w.scrollTo=()=>{};}});
const w=dom.window;await sleep(50);
w.eval('for (const n of ["Store","Utils","Hours","LeavePage"]) window[n]=eval(n);');
const {Store:S,Utils:U,Hours:H,LeavePage:L}=w;
const dam=S.users().find(u=>u.name==="Damien Morvan").id,enr=S.users().find(u=>u.name==="Enrique Soler").id;
S.setCurrentUser(enr);
["2026-06-08","2026-06-09","2026-06-10","2026-06-11","2026-06-12"].forEach(iso=>S.withUser(dam,()=>S.addEntry({imported:true,category:"work",start:U.timestamp(iso,"07:00"),end:U.timestamp(iso,"18:00")})));
const box=()=>{const d=w.document.createElement("div");d.innerHTML=S.withUser(dam,()=>L.boardHtml(null,H.recoveryBalance(),{noLeave:true}));return d;};
let d=box();
eq(/1er janvier 2027/.test(d.textContent)&&/semaine 53 de 2026/.test(d.textContent),true,"new-year note on 1 January 2027");
eq(/Reste dû des années précédentes/.test(d.textContent),false,"year 2026 is still the year in progress on 01/01/2027 (S53)");
NOW=new Date("2027-06-14T09:00:00").getTime();
d=box();
eq(/Reste dû des années précédentes/.test(d.textContent),true,"earlier-year balance shown from the 2027 weeks");
eq(/1er janvier 2027/.test(d.textContent),false,"no new-year note in June");
/* manager's view: the button "Inform the technicians" appears when somebody is owed hours, and sends the notifications */
{const w2=w;
 const go=h=>{w2.location.hash=h;w2.dispatchEvent(new w2.HashChangeEvent("hashchange"));};
 const btn=[...w2.document.querySelectorAll("[data-user]")].find(x=>x.textContent.includes("Jérémie"));btn.click();await sleep(10);
 if(!w2.document.querySelector("#lgPassword")&&w2.document.querySelector("#lgUsePassword")) w2.document.querySelector("#lgUsePassword").click();
 w2.document.querySelector("#lgPassword").value="654321";w2.document.querySelector("#lgConfirm").value="654321";
 w2.document.querySelector("#lgForm").dispatchEvent(new w2.Event("submit",{cancelable:true}));await sleep(80);
 const dir=S.profile().id;
 const before=S.notifications(dam).filter(x=>x.type==="pay.due").length;
 go("#leave/balances");await sleep(30);
 const b=w2.document.querySelector("#payInform");eq(!!b,true,"the manager sees 'Inform the technicians' when hours are owed");
 if(b){b.click();await sleep(10);eq(S.notifications(dam).filter(x=>x.type==="pay.due").length,before+1,"the technician owed hours is told");
  eq(/informé/.test(w2.document.querySelector("#payInformMsg").textContent),true,"the manager sees how many were told");}
 eq(S.notifications(dir).some(x=>x.type==="pay.yearEnd"),true,"signing in as a manager tells him about the earlier-year hours still unpaid");
}
}catch(x){ko++;console.log("EXCEPTION",x.stack)}
console.log("OK",ok,"KO",ko);process.exit(ko?1:0);})();
