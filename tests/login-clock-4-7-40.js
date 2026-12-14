/* 4.7.40: sign-in clock with seconds (small, bold) and the time zone; ticks only while the sign-in screen is shown */
const {JSDOM}=require("jsdom");const fs=require("fs");const path=require("path").join(__dirname,"..")+"/";
let ok=0,ko=0;const eq=(a,b,m)=>{if(JSON.stringify(a)===JSON.stringify(b))ok++;else{ko++;console.log("FAIL",m,"got",JSON.stringify(a).slice(0,200),"expected",JSON.stringify(b))}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{try{
 const html=fs.readFileSync(path+"index.html","utf8").replace(/<script src="([^"]+)"( defer)?><\/script>/g,(m,s)=>"<script>"+fs.readFileSync(path+s,"utf8")+"\n//# sourceURL="+s+"</script>");
 const dom=new JSDOM(html,{runScripts:"dangerously",url:"https://example.app/index.html",pretendToBeVisual:true,beforeParse(w){w.TextEncoder=require("util").TextEncoder;Object.defineProperty(w,"crypto",{value:require("crypto").webcrypto});Object.defineProperty(w.navigator,"language",{value:"fr-FR"});
  w.confirm=()=>true;w.alert=()=>{};w.print=()=>{};w.scrollTo=()=>{};w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute("open","")};w.HTMLDialogElement.prototype.close=function(){this.removeAttribute("open")};w.URL.createObjectURL=()=>"blob:x";w.URL.revokeObjectURL=()=>{};}});
 const w=dom.window,doc=w.document;await sleep(50);
 const clk=()=>doc.querySelector("#login .login-clock"),sec=()=>doc.querySelector("#login .login-clock .sec");
 eq([!!clk(),/^:\d\d$/.test(sec().textContent),/^\d\d:\d\d:\d\d$/.test(clk().textContent)],[true,true,true],"clock shows HH:MM then :ss");
 const tz=doc.querySelector("#login .login-tz");
 eq(/^(.+ · )?UTC[+−]\d{1,2}(:\d\d)?$/.test(tz.textContent),true,"time zone line: zone and UTC offset");
 eq(tz.previousElementSibling===clk()&&tz.nextElementSibling.classList.contains("login-date"),true,"time zone sits between the time and the date");
 eq(/\.login-side \.login-date \{[^}]*capitalize/.test(fs.readFileSync(path+"css/style.css","utf8")),false,"4.7.55: the sign-in date is not title-cased (month stays lowercase)");
 const s1=sec().textContent;await sleep(1250);
 eq(sec().textContent!==s1,true,"seconds tick on the sign-in screen");
 // signing in stops the ticking
 const $$=s=>[...doc.querySelectorAll(s)];
 $$("[data-user]").find(x=>x.textContent.includes("Yann")).click();await sleep(10);
 if(!doc.querySelector("#lgPassword")&&doc.querySelector("#lgUsePassword"))doc.querySelector("#lgUsePassword").click();
 doc.querySelector("#lgPassword").value="123456";if(doc.querySelector("#lgConfirm"))doc.querySelector("#lgConfirm").value="123456";
 doc.querySelector("#lgForm").dispatchEvent(new w.Event("submit",{cancelable:true}));await sleep(80);
 eq(doc.querySelector("#login").hidden,true,"signed in: the sign-in screen is hidden");
 const frozen=sec()?sec().textContent:"";await sleep(1250);
 eq(sec()?sec().textContent:"",frozen,"no more ticking once signed in");
 console.log("OK",ok,"KO",ko);process.exit(ko?1:0);
}catch(e){console.log("ERR",e.stack);process.exit(1)}})();
