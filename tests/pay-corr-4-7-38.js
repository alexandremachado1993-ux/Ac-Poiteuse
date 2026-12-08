/* 4.7.38: payment tab (key figures, history, correction with notification to the technician) and the stored-register viewer */
const {JSDOM}=require("jsdom");const fs=require("fs");const path=require("path").join(__dirname,"..")+"/";
let ok=0,ko=0;const eq=(a,b,m)=>{if(JSON.stringify(a)===JSON.stringify(b))ok++;else{ko++;console.log("FAIL",m,"got",JSON.stringify(a).slice(0,200),"expected",JSON.stringify(b))}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{try{
 const html=fs.readFileSync(path+"index.html","utf8").replace(/<script src="([^"]+)"( defer)?><\/script>/g,(m,s)=>"<script>"+fs.readFileSync(path+s,"utf8")+"\n//# sourceURL="+s+"</script>");
 const dom=new JSDOM(html,{runScripts:"dangerously",url:"https://example.app/index.html",pretendToBeVisual:true,beforeParse(w){w.TextEncoder=require("util").TextEncoder;Object.defineProperty(w,"crypto",{value:require("crypto").webcrypto});Object.defineProperty(w.navigator,"language",{value:"fr-FR"});
  w.confirm=()=>true;w.alert=()=>{};w.print=()=>{};w.scrollTo=()=>{};w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute("open","")};w.HTMLDialogElement.prototype.close=function(){this.removeAttribute("open")};w.URL.createObjectURL=()=>"blob:x";w.URL.revokeObjectURL=()=>{};}});
 const w=dom.window,doc=w.document;await sleep(50);
 w.eval('for (const n of ["Store","Utils","Hours","LeavePage","RegisterMirror","PaySheet"]) window[n]=eval(n);');
 const $$=s=>[...doc.querySelectorAll(s)];
 $$("[data-user]").find(x=>x.textContent.includes("Yann")).click();await sleep(10);
 if(!doc.querySelector("#lgPassword")&&doc.querySelector("#lgUsePassword"))doc.querySelector("#lgUsePassword").click();
 doc.querySelector("#lgPassword").value="123456";if(doc.querySelector("#lgConfirm"))doc.querySelector("#lgConfirm").value="123456";
 doc.querySelector("#lgForm").dispatchEvent(new w.Event("submit",{cancelable:true}));await sleep(60);
 if(doc.querySelector("#introSkip")&&doc.querySelector("#sheet").hasAttribute("open"))doc.querySelector("#introSkip").click();
 const S=w.Store,U=w.Utils;const alex=S.users().find(u=>u.name==="Alexandre Machado").id;
 ["2026-06-01","2026-06-02","2026-06-03","2026-06-04","2026-06-05"].forEach(d=>S.withUser(alex,()=>S.addEntry({category:"work",start:U.timestamp(d,"07:00"),end:U.timestamp(d,"18:00"),imported:true,manual:true})));

 const yann=S.currentUserId(),L=w.LeavePage,tab=()=>L.payTabHtml(S.withUser(alex,()=>w.Hours.recoveryBalance()),alex);
 const rb=S.withUser(alex,()=>w.Hours.recoveryBalance());
 eq(Array.isArray(rb.payWeeks)&&rb.payWeeks.length>0,true,"recoveryBalance exposes the campaign weeks");
 eq(S.addPayment(alex,"campaign",3,"acompte"),true,"payment recorded by the manager");
 let h=tab();
 eq([/pt-kpis/.test(h),/pt-weeks/.test(h),/data-paycorr=/.test(h),/data-pay="/.test(h)],[true,true,true,true],"tab: key figures, weeks, correction and pay buttons");
 const id=S.payments(alex)[0].id;
 // correction dialog: warns that the technician is told, then corrects
 L.openPayCorrectDialog(id,()=>{});await sleep(10);
 eq([/Alexandre Machado/.test(doc.querySelector("#pcWarn").textContent),/averti/.test(doc.querySelector("#pcWarn").textContent)],[true,true],"dialog warns the technician will be told");
 doc.querySelector("#pcHours").value="1h30";doc.querySelector("#pcHours").dispatchEvent(new w.Event("input"));doc.querySelector("#pcWhy").value="erreur de saisie";doc.querySelector("#pcSave").click();await sleep(10);
 const p=S.payments(alex)[0];
 eq([p.hours,p.corrected&&p.corrected.from,p.corrected&&p.corrected.reason],[1.5,3,"erreur de saisie"],"payment corrected and traced");
 eq(/corrigé le/.test(tab()),true,"history shows the correction");
 eq(S.correctPayment(id,1.5,""),"same","same hours refused");
 eq(S.correctPayment(id,0,""),"badHours","zero hours refused");
 // the technician receives the notification (and cannot correct)
 S.setCurrentUser(alex);
 const nt=S.notifications().filter(n=>/^pay\.(corrected|cancelled)\./.test(n.type));
 eq(nt.map(n=>n.type),["pay.corrected.campaign"],"technician notified of the correction");
 eq(S.correctPayment(id,1,""),"forbidden","technician cannot correct a payment");
 S.setCurrentUser(yann);
 eq(S.removePayment(id,"doublon"),true,"payment cancelled");
 S.setCurrentUser(alex);eq(S.notifications().filter(n=>n.type==="pay.cancelled.campaign").length,1,"technician notified of the cancellation");S.setCurrentUser(yann);
 // payment sheet of one person from the Payment tab
 eq(/data-paysheet=/.test(tab()),true,"tab: payment sheet button");
 let printed="";w.Utils.printHtml=x=>{printed=x};
 S.addPayment(alex,"campaign",1,"x");
 eq([w.PaySheet.printOne(alex),/Feuille de paiement/.test(printed),/Alexandre Machado/.test(printed),/Damien Morvan/.test(printed)],[true,true,true,false],"sheet of one person only");
 S.setCurrentUser(alex);eq(w.PaySheet.printOne(alex),false,"technician cannot print the sheet");S.setCurrentUser(yann);
 // stored-register viewer: tabs, search, French numbers, Excel marks
 const cells={};["DATE","Début","Résultat"].forEach((x,i)=>cells["ABC"[i]+"1"]={t:"s",v:x});
 for(let r=2;r<=6;r++){cells["A"+r]={t:"s",v:"2026-0"+r};cells["B"+r]={t:"n",v:7.8};cells["C"+r]={t:"n",v:r===3?-0.5:1.25}}
 w.RegisterMirror.available=()=>true;w.RegisterMirror.current=()=>Promise.resolve({file:"t.xlsx",at:Date.now(),styles:[{code:"General"}],sheets:[{name:"Alexandre OK",cells},{name:"Damien OK",cells}]});
 w.location.hash="#team";w.dispatchEvent(new w.HashChangeEvent("hashchange"));await sleep(80);
 const clk=doc.querySelector("#tmClockings"),vw=doc.querySelector("#tmRegView");
 eq([!!clk,!!vw&&!!vw.querySelector(".reg-view"),!!clk&&!!vw&&(clk.compareDocumentPosition(vw)&4)>0],[true,true,true],"register sits below the clockings");
 eq(vw.querySelectorAll('[data-mirror="sheet"]').length,2,"one tab per sheet");
 eq([/7,8/.test(vw.textContent),/1,25/.test(vw.textContent),!!vw.querySelector("td.neg")],[true,true,true],"French decimals and negative in red");
 eq(vw.querySelector(".reg-frame").classList.contains("hide-ref"),true,"Excel marks hidden by default");
 vw.querySelector('[data-mirror="ref"]').click();await sleep(5);
 eq(doc.querySelector("#tmRegView .reg-frame").classList.contains("hide-ref"),false,"Excel marks shown on request");
 const q=doc.querySelector('#tmRegView [data-mirror="q"]');q.value="2026-04";q.dispatchEvent(new w.Event("input"));await sleep(5);
 eq(doc.querySelectorAll("#tmRegView tbody tr").length,1,"search filters the rows");
 console.log("OK",ok,"KO",ko);process.exit(ko?1:0);
}catch(e){console.log("ERR",e.stack);process.exit(1)}})();
