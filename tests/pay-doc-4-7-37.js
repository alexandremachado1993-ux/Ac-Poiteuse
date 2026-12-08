/* 4.7.6: weeks and months coming from an Excel import are tagged in "Mes heures" and in the export (PDF html + Excel) */
const {JSDOM}=require("jsdom");const fs=require("fs");const path=require("path").join(__dirname,"..")+"/";
let ok=0,ko=0;const eq=(a,b,m)=>{if(JSON.stringify(a)===JSON.stringify(b))ok++;else{ko++;console.log("FAIL",m,"got",JSON.stringify(a).slice(0,200),"expected",JSON.stringify(b))}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{try{
 const html=fs.readFileSync(path+"index.html","utf8").replace(/<script src="([^"]+)"( defer)?><\/script>/g,(m,s)=>"<script>"+fs.readFileSync(path+s,"utf8")+"\n//# sourceURL="+s+"</script>");
 const dom=new JSDOM(html,{runScripts:"dangerously",url:"https://example.app/index.html",pretendToBeVisual:true,beforeParse(w){w.TextEncoder=require("util").TextEncoder;Object.defineProperty(w,"crypto",{value:require("crypto").webcrypto});Object.defineProperty(w.navigator,"language",{value:"fr-FR"});
  w.confirm=()=>true;w.alert=()=>{};w.print=()=>{};w.scrollTo=()=>{};w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute("open","")};w.HTMLDialogElement.prototype.close=function(){this.removeAttribute("open")};w.URL.createObjectURL=()=>"blob:x";w.URL.revokeObjectURL=()=>{};}});
 const w=dom.window,doc=w.document;await sleep(50);
 w.eval('for (const n of ["Store","Utils","Hours","ReportsPage","ReportDoc","ValidationPage"]) window[n]=eval(n);');
 const $$=s=>[...doc.querySelectorAll(s)];
 $$("[data-user]").find(x=>x.textContent.includes("Yann")).click();await sleep(10);
 if(!doc.querySelector("#lgPassword")&&doc.querySelector("#lgUsePassword"))doc.querySelector("#lgUsePassword").click();
 doc.querySelector("#lgPassword").value="123456";if(doc.querySelector("#lgConfirm"))doc.querySelector("#lgConfirm").value="123456";
 doc.querySelector("#lgForm").dispatchEvent(new w.Event("submit",{cancelable:true}));await sleep(60);
 if(doc.querySelector("#introSkip")&&doc.querySelector("#sheet").hasAttribute("open"))doc.querySelector("#introSkip").click();
 const S=w.Store,U=w.Utils;const alex=S.users().find(u=>u.name==="Alexandre Machado").id;
 ["2026-06-01","2026-06-02","2026-06-03","2026-06-04","2026-06-05"].forEach(d=>S.withUser(alex,()=>S.addEntry({category:"work",start:U.timestamp(d,"07:00"),end:U.timestamp(d,"18:00"),imported:true,manual:true})));
 const st=w.eval("ReportsPage");
 w.location.hash="#reports";w.dispatchEvent(new w.HashChangeEvent("hashchange"));await sleep(30);
 const chip=$$("#rpWho [data-who]").find(b=>b.dataset.who===alex);if(chip)chip.click();
 // Export button lives in the period card, the "i" opens the reading-guide line (hidden by default)
 eq(!!doc.querySelector(".card.pd #rpExport"),true,"Export button is in the period card");
 eq(doc.querySelector("#rpHelp").hidden,true,"help line hidden by default");
 doc.querySelector("#rpHelpBtn").click();
 eq([doc.querySelector("#rpHelp").hidden,doc.querySelector("#rpHelpBtn").getAttribute("aria-expanded"),doc.querySelector("#rpHelp a").getAttribute("href")],[false,"true","#settings/library"],"the i shows the line with the link to the documents");
 // Year tab: no payment sheet choice; Campaign tab: choice shown and checked
 doc.querySelector("#rpExport").click();await sleep(10);
 eq(!!doc.querySelector('[data-part="paysheet"]'),false,"year tab: no payment sheet in the export window");
 doc.querySelector("#sheet [data-close]").click();await sleep(10);
 doc.querySelector('.pd-pill[data-tab="camp"]').click();await sleep(10);
 doc.querySelector("#rpExport").click();await sleep(10);
 const cb=doc.querySelector('[data-part="paysheet"]');
 eq([!!cb,cb&&cb.checked],[true,true],"campaign tab: payment sheet offered and checked");
 doc.querySelector("#sheet [data-close]").click();await sleep(10);
 const parts={summary:true,pay:true,table:true,paysheet:true};
 const pdf=st.runExport({format:"pdf",parts,team:"each",lang:"fr"});
 eq((pdf.match(/class="paysec"/g)||[]).length>=1,true,"campaign PDF holds the payment sheet pages");
 eq(/Feuille de paiement des heures dues/.test(pdf),true,"payment sheet title in the PDF");
 eq((pdf.match(/<col style="width:34mm">/g)||[]).length>=2&&/<col style="width:64mm">/.test(pdf),true,"overtime columns 34 mm, first column 64 mm");
 const off=st.runExport({format:"pdf",parts:{summary:true,paysheet:false,table:true},team:"each",lang:"fr"});
 eq(/class="paysec"/.test(off),false,"payment sheet not added when unchecked");
 doc.querySelector('.pd-pill[data-tab="year"]').click();await sleep(10);
 eq(/class="paysec"/.test(st.runExport({format:"pdf",parts:{summary:true,paysheet:true,table:true},team:"each",lang:"fr"})),false,"year tab: never added, even if asked");
}catch(x){ko++;console.log("EXCEPTION",x.stack)}
console.log("OK",ok,"KO",ko);process.exit(ko?1:0)})();
