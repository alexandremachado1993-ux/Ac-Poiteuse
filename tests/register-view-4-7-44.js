/* 4.7.44: stored-register viewer — compact reading: one block per week, French dates, days without hours and empty columns folded away */
const {JSDOM}=require("jsdom");const fs=require("fs");const path=require("path").join(__dirname,"..")+"/";
let ok=0,ko=0;const eq=(a,b,m)=>{if(JSON.stringify(a)===JSON.stringify(b))ok++;else{ko++;console.log("FAIL",m,"got",JSON.stringify(a).slice(0,300),"expected",JSON.stringify(b))}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{try{
 const html=fs.readFileSync(path+"index.html","utf8").replace(/<script src="([^"]+)"( defer)?><\/script>/g,(m,s)=>"<script>"+fs.readFileSync(path+s,"utf8")+"\n//# sourceURL="+s+"</script>");
 const dom=new JSDOM(html,{runScripts:"dangerously",url:"https://example.app/index.html",pretendToBeVisual:true,beforeParse(w){w.TextEncoder=require("util").TextEncoder;Object.defineProperty(w,"crypto",{value:require("crypto").webcrypto});w.scrollTo=()=>{};}});
 const w=dom.window,doc=w.document;await sleep(60);
 w.eval('for (const n of ["Store","RegisterPanel","RegisterMirror","Permissions","I18n"]) window[n]=eval(n);');
 const serial=iso=>Math.round((Date.UTC(+iso.slice(0,4),+iso.slice(5,7)-1,+iso.slice(8,10))-Date.UTC(1899,11,30))/86400000);
 const heads=["Semaine","jour","DATE","Heure de début","Heures de Travail","Total des heures","Heures jours récupération","CLIENT"];
 const cells={};heads.forEach((x,i)=>cells["ABCDEFGH"[i]+"1"]={t:"s",v:x});
 let r=2;const add=(iso,work,client)=>{cells["A"+r]={t:"n",v:47};cells["B"+r]={t:"s",v:"x"};cells["C"+r]={t:"n",v:serial(iso)};cells["D"+r]={t:"n",v:work?0.3333:0};cells["E"+r]={t:"n",v:work};cells["F"+r]={t:"n",v:work};cells["G"+r]={t:"n",v:0};if(client)cells["H"+r]={t:"s",v:client};r++;};
 ["2026-11-16","2026-11-17","2026-11-18","2026-11-19","2026-11-20","2026-11-21","2026-11-22"].forEach((d,i)=>add(d,i<3?7.8:0,i===0?"Client A":""));
 for(let k=0;k<9;k++)add("2026-"+(k<4?"11":"12")+"-"+String(23+(k%4===0?0:0)+ (k<4?k*0:0)).padStart(2,"0"),0,"");   /* filler rows without hours (all empty days) */
 cells["A"+r]={t:"s",v:"TOTAL"};cells["F"+r]={t:"n",v:23.4};
 const snap={file:"t.xlsx",at:new Date().toISOString(),sheets:[{name:"2026 - Damien OK",cells},{name:"Resumen",cells:{A1:{t:"s",v:"Note"}}}],styles:[{code:"General"}]};
 w.RegisterMirror.current=()=>Promise.resolve(snap);w.RegisterMirror.available=()=>true;
 const box=doc.createElement("div");box.innerHTML='<div id="tmImportBox"></div><div id="tmRegView"></div>';doc.body.appendChild(box);
 w.eval("Permissions.can=()=>true");w.I18n.setLanguage("fr");
 w.RegisterPanel.attach(box,()=>w.RegisterPanel.attach(box,null));await sleep(150);
 const heads2=()=>[...box.querySelectorAll(".reg-days thead th")].map(x=>x.textContent);
 const rows=()=>[...box.querySelectorAll(".reg-days tbody tr")].map(tr=>({wk:tr.classList.contains("wk"),t:tr.firstElementChild.textContent}));
 eq(heads2(),["Date","Heure de début","Heures de Travail","Total des heures","CLIENT"],"empty and redundant columns folded away (Semaine, jour, recovery)");
 const R=rows();if(process.env.DBG)console.log(JSON.stringify(R));
 eq([R.filter(x=>x.wk).length>=1,R.filter(x=>!x.wk&&/^lun\.|^mar\.|^mer\./.test(x.t)).length],[true,3],"one block per week, only the three days with hours");
 eq(/lun\. 16\/11\/2026/.test(R[1].t),true,"French date: weekday + dd/mm/yyyy");
 eq(/Semaine 47 · 16\/11\/2026 → 22\/11\/2026 · 3 j · 23,40 h/.test(R[0].t),true,"week header: days and total");
 eq(R.some(x=>/TOTAL/.test(x.t)),true,"row without a date (TOTAL) kept, after the weeks");
 box.querySelector('[data-mirror="empty"]').click();await sleep(20);
 eq(rows().filter(x=>!x.wk).length>R.filter(x=>!x.wk).length,true,"box: days without hours come back");
 box.querySelector('[data-mirror="allcols"]').click();await sleep(20);
 eq(heads2().length,8,"box: every column of the file");
 const q=box.querySelector('[data-mirror="q"]');q.value="client a";q.dispatchEvent(new w.Event("input"));await sleep(20);
 eq(rows().filter(x=>!x.wk&&/^lun\./.test(x.t)).length,1,"search keeps the matching day");
 box.querySelector('[data-mirror="sheet"][data-i="1"]').click();await sleep(30);
 eq([!!box.querySelector(".reg-days"),!!box.querySelector('[data-mirror="ref"]')],[false,true],"sheet without a date: plain Excel-like grid with its marks box");
 console.log("OK",ok,"KO",ko);process.exit(ko?1:0);
}catch(e){console.log("ERR",e.stack);process.exit(1)}})();
