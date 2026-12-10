/* 4.7.51: Leave page tabs by profile — "My requests and balances" is not offered to the quality manager and the director by default (granted right brings it back). */
const {JSDOM}=require("jsdom");const fs=require("fs");const path=require("path").join(__dirname,"..")+"/";
let ok=0,ko=0;const eq=(a,b,m)=>{JSON.stringify(a)===JSON.stringify(b)?ok++:(ko++,console.log("FAIL",m,"got",JSON.stringify(a).slice(0,220),"expected",JSON.stringify(b)))};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{try{
const html=fs.readFileSync(path+"index.html","utf8").replace(/<script src="([^"]+)"( defer)?><\/script>/g,(m,s)=>"<script>"+fs.readFileSync(path+s,"utf8")+"\n//# sourceURL="+s+"</script>");
const dom=new JSDOM(html,{runScripts:"dangerously",url:"https://example.netlify.app/index.html",pretendToBeVisual:true,
 beforeParse(w){w.TextEncoder=require("util").TextEncoder;Object.defineProperty(w,"crypto",{value:require("crypto").webcrypto});Object.defineProperty(w.navigator,"language",{value:"fr-FR"});w.confirm=()=>true;w.alert=()=>{};w.print=()=>{};w.scrollTo=()=>{};}});
const w=dom.window;await sleep(50);
w.eval('for (const n of ["Store","LeavePage"]) window[n]=eval(n);');
const S=w.Store,L=w.LeavePage,doc=w.document;
const id=n=>S.users().find(u=>u.name.includes(n)).id;
const tabs=n=>{S.setCurrentUser(id(n));L.init();return [...doc.querySelectorAll("#page-leave .tab-row [role=tab], #page-leave .tab-row .segmented button")].map(b=>b.textContent.trim())};
const has=a=>a.some(x=>/demandes et soldes/i.test(x));
eq([has(tabs("Alexandre")),has(tabs("Enrique")),has(tabs("Yann")),has(tabs("Jérémie"))],[true,false,false,false],"own requests tab: technician yes, team lead / quality / director no");
eq(tabs("Yann").length>=2,true,"the quality manager still has the calendar and the balances");
S.setCurrentUser(id("Jérémie"));eq(!!S.grant({userId:id("Yann"),permission:"leave.self.view",kind:"permanent",reason:"test"}),true,"grant made");
eq(has(tabs("Yann")),true,"after an explicit grant of leave.self.view the tab is back");
const plus=n=>{S.setCurrentUser(id(n));L.init();const b=doc.querySelector("#lvNew");if(!b)return null;b.click();const sel=doc.querySelector("#nrWho");const r=sel?[...sel.options].map(o=>o.textContent):"own";const c=doc.querySelector("#sheet [data-close]");if(c)c.click();return r};
eq([plus("Enrique"),plus("Alexandre")],[null,"own"],"4.7.51: no '+' for the team lead, the technician keeps his own request");
eq([plus("Yann").some(x=>x.includes("Yann")),plus("Jérémie").some(x=>x.includes("Jérémie")),plus("Yann").some(x=>x.includes("Alexandre"))],[false,false,true],"4.7.51: managers request on behalf of technicians only, never for themselves");
}catch(x){ko++;console.log("EXCEPTION",x.stack)}
console.log("OK",ok,"KO",ko);process.exit(ko?1:0);})();
