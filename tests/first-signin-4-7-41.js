/* 4.7.41: first sign-in screen — two columns on a computer (fields left, digit pad right) so nothing scrolls */
const {JSDOM}=require("jsdom");const fs=require("fs");const path=require("path").join(__dirname,"..")+"/";
let ok=0,ko=0;const eq=(a,b,m)=>{if(JSON.stringify(a)===JSON.stringify(b))ok++;else{ko++;console.log("FAIL",m,"got",JSON.stringify(a).slice(0,200),"expected",JSON.stringify(b))}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{try{
 const html=fs.readFileSync(path+"index.html","utf8").replace(/<script src="([^"]+)"( defer)?><\/script>/g,(m,s)=>"<script>"+fs.readFileSync(path+s,"utf8")+"\n//# sourceURL="+s+"</script>");
 const dom=new JSDOM(html,{runScripts:"dangerously",url:"https://example.app/index.html",pretendToBeVisual:true,beforeParse(w){w.TextEncoder=require("util").TextEncoder;Object.defineProperty(w,"crypto",{value:require("crypto").webcrypto});Object.defineProperty(w.navigator,"language",{value:"fr-FR"});
  w.confirm=()=>true;w.alert=()=>{};w.print=()=>{};w.scrollTo=()=>{};w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute("open","")};w.HTMLDialogElement.prototype.close=function(){this.removeAttribute("open")};w.URL.createObjectURL=()=>"blob:x";w.URL.revokeObjectURL=()=>{};}});
 const doc=dom.window.document;await sleep(50);
 [...doc.querySelectorAll("[data-user]")].find(x=>x.textContent.includes("Alexandre")).click();await sleep(400);
 const f=doc.querySelector("#lgForm"),card=doc.querySelector(".login-card");
 eq(!!f&&f.classList.contains("np-form"),true,"first sign-in form carries np-form");
 eq(card.classList.contains("narrow"),false,"the card is wide (not narrowed to the pad)");
 eq(f.querySelector(":scope > .keypad")!==null&&f.querySelectorAll("input[type=password]").length>=2,true,"pad and both password fields are direct parts of the form");
 const css=fs.readFileSync(path+"css/style.css","utf8");
 eq(/\.np-form\s*\{\s*display:\s*grid/.test(css)&&/\.np-form > \.keypad\s*\{\s*grid-column:\s*2/.test(css),true,"CSS puts the pad in the right column");
 console.log("OK",ok,"KO",ko);process.exit(ko?1:0);
}catch(e){console.log("ERR",e.stack);process.exit(1)}})();
