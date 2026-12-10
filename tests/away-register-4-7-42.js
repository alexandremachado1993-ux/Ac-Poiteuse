/* 4.7.42: "I am going on leave" quick access (team lead / managers), "My requests and balances" only by grant for a team lead,
   manager absence card gone from Preferences, register viewer: summary + week-by-week reading */
const {JSDOM}=require("jsdom");const fs=require("fs");const path=require("path").join(__dirname,"..")+"/";
let ok=0,ko=0;const eq=(a,b,m)=>{if(JSON.stringify(a)===JSON.stringify(b))ok++;else{ko++;console.log("FAIL",m,"got",JSON.stringify(a).slice(0,300),"expected",JSON.stringify(b))}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{try{
 const html=fs.readFileSync(path+"index.html","utf8").replace(/<script src="([^"]+)"( defer)?><\/script>/g,(m,s)=>"<script>"+fs.readFileSync(path+s,"utf8")+"\n//# sourceURL="+s+"</script>");
 const mk=keep=>new JSDOM(html,{runScripts:"dangerously",url:"https://example.app/index.html",pretendToBeVisual:true,beforeParse(w){if(keep)Object.keys(keep).forEach(k=>w.localStorage.setItem(k,keep[k]));w.TextEncoder=require("util").TextEncoder;Object.defineProperty(w,"crypto",{value:require("crypto").webcrypto});Object.defineProperty(w.navigator,"language",{value:"fr-FR"});
  w.confirm=()=>true;w.alert=()=>{};w.print=()=>{};w.scrollTo=()=>{};w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute("open","")};w.HTMLDialogElement.prototype.close=function(){this.removeAttribute("open")};w.URL.createObjectURL=()=>"blob:x";w.URL.revokeObjectURL=()=>{};}});
 const dom=mk();const w=dom.window,doc=w.document;await sleep(60);
 w.eval('for (const n of ["Store","Permissions","LeavePage","RegisterPanel","RegisterMirror","Utils","Auth"]) window[n]=eval(n);');
 const S=w.Store,P=w.Permissions;
 const id=n=>S.users().find(u=>u.name.startsWith(n)).id;
 const enr=id("Enrique"),yann=id("Yann"),jer=id("J");
 // --- rights: a team lead has no "My requests and balances" unless granted
 eq([P.has(enr,"leave.self.view"),P.has(yann,"leave.self.view")],[false,false],"no own-balances right by default for the lead and the quality manager");
 [...doc.querySelectorAll("[data-user]")].find(x=>x.textContent.includes("Enrique")).click();await sleep(30);
 if(!doc.querySelector("#lgPassword")&&doc.querySelector("#lgUsePassword"))doc.querySelector("#lgUsePassword").click();
 doc.querySelector("#lgPassword").value="654321";if(doc.querySelector("#lgConfirm"))doc.querySelector("#lgConfirm").value="654321";
 doc.querySelector("#lgForm").dispatchEvent(new w.Event("submit",{cancelable:true}));await sleep(200);
 if(doc.querySelector("#introSkip")&&doc.querySelector("#sheet[open]"))doc.querySelector("#introSkip").click();
 const tabs=()=>[...doc.querySelectorAll("#page-leave .segmented button, #page-leave [role=tab]")].map(b=>b.textContent.trim());
 w.location.hash="#leave";await sleep(150);
 eq([tabs().length>1,tabs().some(x=>/demandes et soldes/i.test(x))],[true,false],"team lead: calendar tab present, no 'My requests and balances' tab");
 eq(!!doc.querySelector("#lvAway"),true,"team lead: quick access button present");
 eq(!!doc.querySelector("#page-leave [data-view=week].active")&&!doc.querySelector("#page-leave [data-view=month].active"),true,"4.7.43: the calendar opens on the week view");
 // --- declare a leave (calendar + replacement)
 const r=S.declareAway("2026-12-21","2027-01-04",{calendar:true,replace:true,comment:"En congé"});
 eq(r,true,"declareAway ok");
 const p=S.profile();eq([p.awayFrom,p.awayTo,!!p.awayRequestId],["2026-12-21","2027-01-04",true],"replacement dates and calendar absence stored");
 const mine=S.requests().filter(x=>x.type==="other");eq([mine.length,mine[0].status,mine[0].declared!==undefined||mine[0].status==="approved"],[1,"approved",true],"absence in the calendar, approved at once");
 eq(S.isAway(enr,"2026-12-25"),true,"replacement active during the dates");
 eq(S.declareAway("2027-02-01","2027-01-01",{}),"badDates","end before start refused");
 // re-declare replaces the previous absence
 S.declareAway("2026-12-22","2027-01-05",{calendar:true,replace:true,comment:"En congé"});
 eq(S.requests().filter(x=>x.type==="other").length,1,"re-declaring replaces the previous absence");
 // notice to the replacements
 const ntf=uid=>S.notifications(uid).filter(n=>n.type==="away.declared").length;
 eq([ntf(yann)>=1,ntf(jer)>=1],[true,true],"quality manager and director are told");
 // calendar only, no replacement
 S.declareAway("2027-03-01","2027-03-05",{calendar:true,replace:false,comment:"En congé"});
 eq([S.profile().awayFrom,S.requests().filter(x=>x.type==="other").length],["",1],"calendar only: no replacement dates, still one absence");
 // clear
 S.declareAway("2026-12-22","2027-01-05",{calendar:true,replace:true,comment:"En congé"});
 eq(S.clearAway(),true,"clearAway ok");
 eq([S.profile().awayFrom,S.requests().filter(x=>x.type==="other").length],["",0],"cancel removes the absence and the replacement");
 // a technician never gets the right to declare
 S.setCurrentUser(id("Damien"));
 eq(S.declareAway("2026-12-21","2027-01-04",{}),"forbidden","a technician cannot use the quick access");
 // --- grant by a manager: the tab shows up for the lead
 S.setCurrentUser(yann);
 const g=S.grant({userId:enr,permission:"leave.self.view",kind:"permanent",reason:"test"});eq(!!g,true,"quality manager grants 'leave.self.view'");
 // second session (same data): Enrique signs in again and now sees the tab
 const keep={};for(let i=0;i<w.localStorage.length;i++){const k=w.localStorage.key(i);keep[k]=w.localStorage.getItem(k);}
 const d2=mk(keep),w2=d2.window,doc2=w2.document;await sleep(80);
 [...doc2.querySelectorAll("[data-user]")].find(x=>x.textContent.includes("Enrique")).click();await sleep(30);
 if(!doc2.querySelector("#lgPassword")&&doc2.querySelector("#lgUsePassword"))doc2.querySelector("#lgUsePassword").click();
 doc2.querySelector("#lgPassword").value="654321";
 doc2.querySelector("#lgForm").dispatchEvent(new w2.Event("submit",{cancelable:true}));await sleep(200);
 if(doc2.querySelector("#introSkip")&&doc2.querySelector("#sheet[open]"))doc2.querySelector("#introSkip").click();
 w2.location.hash="#leave";await sleep(200);
 eq([...doc2.querySelectorAll("#page-leave .segmented button, #page-leave [role=tab]")].some(b=>/demandes et soldes/i.test(b.textContent)),true,"after the grant: 'My requests and balances' appears");
 // --- preferences: no manager absence card any more
 w2.location.hash="#settings";await sleep(150);
 [...doc2.querySelectorAll("#page-settings [data-tab], #page-settings .segmented button")].filter(b=>/Préférences/.test(b.textContent)).forEach(b=>b.click());await sleep(120);
 eq([!!doc2.querySelector("#page-settings .card"),!!doc2.querySelector("#stAwayFrom")],[true,false],"Preferences: the 'My absence' card is gone");
 // --- register viewer
 const serial=iso=>Math.round((Date.UTC(+iso.slice(0,4),+iso.slice(5,7)-1,+iso.slice(8,10))-Date.UTC(1899,11,30))/86400000);
 const cells={A1:{t:"s",v:"DATE"},B1:{t:"s",v:"Total des heures"},C1:{t:"s",v:"Récupération"}};
 const days=["2026-11-16","2026-11-17","2026-11-18","2026-11-23","2026-11-24"];
 days.forEach((d,i)=>{const r=i+2;cells["A"+r]={t:"n",v:serial(d)};cells["B"+r]={t:"n",v:7.8};cells["C"+r]={t:"n",v:i===4?7.8:0};});
 const snap={file:"2026 Registres Heures.xlsx",at:new Date().toISOString(),sheets:[{name:"2026 - Damien",cells},{name:"Vide",cells:{A1:{t:"s",v:"Note"}}}],styles:{}};
 w.RegisterMirror.current=()=>Promise.resolve(snap);w.RegisterMirror.available=()=>true;
 S.setCurrentUser(yann);
 const box=doc.createElement("div");box.innerHTML='<div id="tmImportBox"></div><div id="tmRegView"></div>';doc.body.appendChild(box);
 w.RegisterPanel.attach(box,()=>w.RegisterPanel.attach(box,null));await sleep(150);
 eq(!!box.querySelector(".reg-sum"),true,"register: summary strip");
 box.querySelector('[data-mirror="mode"][data-m="weeks"]').click();await sleep(30);
 const rows=[...box.querySelectorAll(".reg-weeks tbody tr")].map(tr=>[...tr.children].map(td=>td.textContent));
 eq(rows.length,2,"two weeks (47 and 48)");
 eq([rows[0][1],rows[0][2],rows[1][1],rows[1][2],rows[1][3]],["3","23,40","2","15,60","7,80"],"week sums: days, total hours, time off");
 eq(/S47/.test(rows[0][0])&&/S48/.test(rows[1][0]),true,"ISO week numbers 47 and 48");
 box.querySelector('[data-mirror="sheet"][data-i="1"]').click();await sleep(30);
 eq(/Aucune date/.test(box.querySelector("#regBody").textContent),true,"a sheet without DATE column: clear message");
 console.log("OK",ok,"KO",ko);process.exit(ko?1:0);
}catch(e){console.log("ERR",e.stack);process.exit(1)}})();
