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
 // January 2026 (past): week 2 imported, week 3 typed by the technician himself (not imported), week 4 empty
 const day=(iso,imp)=>S.withUser(alex,()=>S.addEntry({category:"work",start:U.timestamp(iso,"08:00"),end:U.timestamp(iso,"16:00"),imported:imp,manual:imp}));
 ["2026-01-05","2026-01-06","2026-01-07"].forEach(d=>day(d,true));   /* ISO week 2 (Mon 5 Jan) */
 eq(S.withUser(alex,()=>S.entries().filter(e=>e.imported).length),3,"3 imported entries stored");
 const m1=S.withUser(alex,()=>w.Hours.monthFigures(2026,0));
 eq(m1.imported,"all","every week with hours is imported → month tagged 'all'");
 ["2026-01-12","2026-01-13"].forEach(d=>day(d,false));   /* week 3, clocked normally */
 const m2=S.withUser(alex,()=>w.Hours.monthFigures(2026,0));
 eq(m2.imported,"some","one imported + one normal week → 'some'");
 eq(S.withUser(alex,()=>w.Hours.monthFigures(2026,1)).imported,"","month with no import → no tag");
 // export (weeks detail), PDF html and workbook rows
 const st=w.eval("ReportsPage");
 w.location.hash="#reports";w.dispatchEvent(new w.HashChangeEvent("hashchange"));await sleep(30);
 // screen: choose Alexandre only, January 2026
 const chip=$$("#rpWho [data-who]").find(b=>b.dataset.who===alex);if(chip)chip.click();
 doc.querySelector("#rpYear").value="2026";doc.querySelector("#rpYear").dispatchEvent(new w.Event("change"));
 doc.querySelector('.pd-pill[data-tab="month"]').click();doc.querySelector("#rpFrom").value="0";doc.querySelector("#rpFrom").dispatchEvent(new w.Event("change"));
 doc.querySelector("#rpTo").value="1";doc.querySelector("#rpTo").dispatchEvent(new w.Event("change"));
 const row=$$("#page-reports tbody tr").find(r=>/Janvier/i.test(r.textContent));
 eq(!!row&&/Import Excel partiel/.test(row.textContent),true,"screen: January row tagged 'Import Excel partiel'");
 eq(/Import Excel : heures reprises/.test(doc.querySelector("#page-reports").textContent),true,"screen: explanation of the tag shown");
 const pdf=st.runExport({format:"pdf",parts:{table:true,weeks:true},team:"each",lang:"fr"});
 eq(/Import Excel partiel/.test(pdf),true,"PDF: month tag");
 eq((pdf.match(/class="st imp">Import Excel</g)||[]).length,1,"PDF: exactly one imported week tagged");
 eq(/Import Excel : heures reprises/.test(pdf),true,"PDF: explanation under the table");
 const wkRows=(pdf.match(/<tr class="wrow">.*?<\/tr>/g)||[]);
 const imported=wkRows.find(r=>/Import Excel</.test(r));
 eq(!!imported&&!/Pas encore envoyée/.test(imported),true,"PDF: imported week shows no 'Not sent yet'");
 const normal=wkRows.find(r=>/S3/.test(r)&&!/Import Excel</.test(r));
 eq(!!normal&&/Pas encore envoyée/.test(normal),true,"PDF: a week clocked in the app still shows its validation state");
 const model={people:[{user:S.user(alex),rows:S.withUser(alex,()=>[0,1].map(m=>Object.assign({label:U.monthName(m),month:m},w.Hours.monthFigures(2026,m)))),total:{}}],team:false,period:"x",year:2026,who:"x",fileBase:"x",printedAt:Date.now(),parts:{table:true,weeks:true}};
 const cols=["worked"];model.people[0].total=model.people[0].rows.reduce((o,r)=>{Object.keys(r).forEach(k=>{if(typeof r[k]==="number")o[k]=(o[k]||0)+r[k]});return o},{});
 const raw=w.ReportDoc.workbook(model);const wb=Buffer.from(raw instanceof w.Uint8Array||raw.buffer?raw:String(raw)).toString("utf8");
 eq(/Import Excel partiel|Partly Excel import/.test(wb),true,"Excel workbook: month tagged");
}catch(e){ko++;console.log("EXCEPTION",e.stack)}
console.log("OK "+ok+" KO "+ko);process.exit(0);})();
