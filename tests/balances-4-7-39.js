/* 4.7.39: balances of each employee — one theme at a time, no sideways scroll */
const {JSDOM}=require("jsdom");const fs=require("fs");const path=require("path").join(__dirname,"..")+"/";
let ok=0,ko=0;const eq=(a,b,m)=>{if(JSON.stringify(a)===JSON.stringify(b))ok++;else{ko++;console.log("FAIL",m,"got",JSON.stringify(a).slice(0,200),"expected",JSON.stringify(b))}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{try{
 const html=fs.readFileSync(path+"index.html","utf8").replace(/<script src="([^"]+)"( defer)?><\/script>/g,(m,s)=>"<script>"+fs.readFileSync(path+s,"utf8")+"\n//# sourceURL="+s+"</script>");
 const dom=new JSDOM(html,{runScripts:"dangerously",url:"https://example.app/index.html",pretendToBeVisual:true,beforeParse(w){w.TextEncoder=require("util").TextEncoder;Object.defineProperty(w,"crypto",{value:require("crypto").webcrypto});Object.defineProperty(w.navigator,"language",{value:"fr-FR"});
  w.confirm=()=>true;w.alert=()=>{};w.print=()=>{};w.scrollTo=()=>{};w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute("open","")};w.HTMLDialogElement.prototype.close=function(){this.removeAttribute("open")};w.URL.createObjectURL=()=>"blob:x";w.URL.revokeObjectURL=()=>{};}});
 const w=dom.window,doc=w.document;await sleep(50);
 w.eval('for (const n of ["Store","Utils","Hours","LeavePage"]) window[n]=eval(n);');
 const $$=s=>[...doc.querySelectorAll(s)];
 $$("[data-user]").find(x=>x.textContent.includes("Yann")).click();await sleep(10);
 if(!doc.querySelector("#lgPassword")&&doc.querySelector("#lgUsePassword"))doc.querySelector("#lgUsePassword").click();
 doc.querySelector("#lgPassword").value="123456";if(doc.querySelector("#lgConfirm"))doc.querySelector("#lgConfirm").value="123456";
 doc.querySelector("#lgForm").dispatchEvent(new w.Event("submit",{cancelable:true}));await sleep(60);
 if(doc.querySelector("#introSkip")&&doc.querySelector("#sheet").hasAttribute("open"))doc.querySelector("#introSkip").click();
 const S=w.Store,U=w.Utils;const alex=S.users().find(u=>u.name==="Alexandre Machado").id;
 ["2026-06-01","2026-06-02","2026-06-03","2026-06-04","2026-06-05"].forEach(d=>S.withUser(alex,()=>S.addEntry({category:"work",start:U.timestamp(d,"07:00"),end:U.timestamp(d,"18:00"),imported:true,manual:true})));


 w.location.hash="#leave";w.dispatchEvent(new w.HashChangeEvent("hashchange"));await sleep(30);
 doc.querySelector('[data-tabs="leave"] [data-tab="balances"]').click();await sleep(30);
 const heads=()=>[...doc.querySelectorAll(".bal-cmp thead th")].map(x=>x.textContent);
 eq(!!doc.querySelector('[data-tabs="balTheme"]'),true,"theme tabs shown");
 eq(heads().length,7,"paid leave: person + 5 columns + action");
 eq(doc.querySelectorAll(".bal-cmp tbody tr").length>=2,true,"one row per employee");
 eq(!!doc.querySelector(".bal-cmp").closest(".scroll"),false,"no sideways-scroll wrapper");
 eq(/Acquis/.test(heads().join()),true,"paid leave columns");
 doc.querySelector('[data-tabs="balTheme"] [data-tab="out"]').click();await sleep(30);
 eq([heads().length,/Disponibles/.test(heads().join()),/Récupérations prises/.test(heads().join())],[6,true,true],"outside-campaign columns");
 doc.querySelector('[data-tabs="balTheme"] [data-tab="camp"]').click();await sleep(30);
 eq([heads().length,/Déjà payées/.test(heads().join()),/Total campagne/.test(heads().join())],[6,true,true],"campaign columns");
 doc.querySelector('[data-tabs="balTheme"] [data-tab="cp"]').click();await sleep(30);
 eq(doc.querySelectorAll("[data-carry]").length>=1,true,"carry-over button on paid-leave theme");
 console.log("OK",ok,"KO",ko);process.exit(ko?1:0);
}catch(e){console.log("ERR",e.stack);process.exit(1)}})();
