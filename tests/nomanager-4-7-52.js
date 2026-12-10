/* 4.7.52: nobody in charge (managers and team leads all away): banner for everybody, window for the last one leaving, technicians warned. */
const {JSDOM}=require("jsdom");const fs=require("fs");const path=require("path").join(__dirname,"..")+"/";
let ok=0,ko=0;const eq=(a,b,m)=>{JSON.stringify(a)===JSON.stringify(b)?ok++:(ko++,console.log("FAIL",m,"got",JSON.stringify(a).slice(0,260),"expected",JSON.stringify(b)))};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{try{
const html=fs.readFileSync(path+"index.html","utf8").replace(/<script src="([^"]+)"( defer)?><\/script>/g,(m,s)=>"<script>"+fs.readFileSync(path+s,"utf8")+"\n//# sourceURL="+s+"</script>");
const dom=new JSDOM(html,{runScripts:"dangerously",url:"https://example.netlify.app/index.html",pretendToBeVisual:true,
 beforeParse(w){w.TextEncoder=require("util").TextEncoder;Object.defineProperty(w,"crypto",{value:require("crypto").webcrypto});Object.defineProperty(w.navigator,"language",{value:"fr-FR"});w.confirm=()=>true;w.alert=()=>{};w.print=()=>{};w.scrollTo=()=>{};}});
const w=dom.window,doc=w.document;await sleep(50);
w.eval('for (const n of ["Store","Utils","LeavePage"]) window[n]=eval(n);');
const S=w.Store,U=w.Utils,L=w.LeavePage;
const id=n=>S.users().find(u=>u.name.includes(n)).id;
const yann=id("Yann"),jer=id("Jérémie"),enr=id("Enrique"),ale=id("Alexandre");
const today=U.isoLocal(Date.now()),D=n=>U.addDays(today,n);
const notifs=(u,t)=>{S.setCurrentUser(u);return S.notifications().filter(n=>n.type===t).length};
S.setCurrentUser(jer);S.declareAway(D(10),D(20),{calendar:false});
S.setCurrentUser(yann);S.declareAway(D(10),D(20),{calendar:false});
eq(S.noOneInCharge(D(0),D(40)),null,"team lead present: somebody is in charge");
S.setCurrentUser(enr);
eq(S.staffAway().map(x=>x.name.split(" ")[0]).sort(),["Jérémie","Yann"],"managers away listed");
// banner seen by a technician
S.setCurrentUser(ale);L.init();
eq(doc.querySelectorAll(".staff-bar").length,2,"technician sees the 2 absences, no alert yet");
// Enrique leaves in the middle: nobody in charge D(12)-D(15)
S.setCurrentUser(enr);L.init();doc.querySelector("#lvAway").click();
const set=(sel,v)=>{const e=doc.querySelector(sel);e.value=v;e.dispatchEvent(new w.Event("change",{bubbles:true}))};
set("#awFrom",D(12));set("#awTo",D(15));doc.querySelector("#awSave").click();
eq(S.noOneInCharge(D(0),D(40)),{from:D(12),to:D(15)},"nobody in charge on the days all three are away");
eq(!!doc.querySelector("#nmSend"),true,"window opens for the last one leaving");
doc.querySelector("#nmContact").value="Marc 06 00 00 00 00";doc.querySelector("#nmSend").click();
eq(notifs(ale,"relay.nomanagerContact"),1,"technician told, with the contact");
eq(notifs(enr,"relay.nomanagerContact"),0,"the sender is not notified");
S.setCurrentUser(ale);L.init();
eq(doc.querySelectorAll(".staff-bar.warn").length,1,"technician sees the alert banner");
// a leave that leaves somebody in charge opens nothing
S.setCurrentUser(enr);S.clearAway();L.init();doc.querySelector("#lvAway").click();
set("#awFrom",D(30));set("#awTo",D(31));doc.querySelector("#awSave").click();
eq(!!doc.querySelector("#nmSend"),false,"somebody else is present: no window");
eq(S.announceNoManager({from:D(1),to:D(2)}).length>0,true,"announce returns the technicians");
S.setCurrentUser(ale);eq(S.announceNoManager({from:D(1),to:D(2)}),"forbidden","a technician cannot announce");
}catch(x){ko++;console.log("EXCEPTION",x.stack)}
console.log("OK",ok,"KO",ko);process.exit(ko?1:0);})();
