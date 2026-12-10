/* 4.7.8: review of the phone screens — manifest / icons, avatar palette, invisible account-name field, language selector */
const fs=require("fs"),path=require("path"),load=require("./load");let ok=0,ko=0;
function eq(a,b,m){JSON.stringify(a)===JSON.stringify(b)?ok++:(ko++,console.log("FAIL",m,"got",JSON.stringify(a),"expected",JSON.stringify(b)));}
const root=path.join(__dirname,"..");
try{
const man=JSON.parse(fs.readFileSync(path.join(root,"manifest.json"),"utf8"));
eq([man.name,man.short_name,!!man.id],["My Time Keeper","My Time Keeper",true],"manifest: name, short name, id");
eq(man.icons.map(i=>i.purpose).sort(),["any","any","maskable","maskable"],"manifest: icons any + maskable");
man.icons.forEach(i=>eq(fs.existsSync(path.join(root,i.src)),true,"icon file exists "+i.src));
const html=fs.readFileSync(path.join(root,"index.html"),"utf8"),sw=fs.readFileSync(path.join(root,"sw.js"),"utf8");
eq(/apple-touch-icon" href="images\/icon-180.png/.test(html)&&fs.existsSync(path.join(root,"images/icon-180.png")),true,"apple-touch-icon 180");
eq(sw.includes("images/icon-180.png"),true,"icon 180 is cached by the service worker");
const ui=fs.readFileSync(path.join(root,"js/ui.js"),"utf8");
eq(/#6B6B6B/i.test(ui),false,"no grey in the avatar palette");
eq([/function usernameField/.test(ui),/autocomplete="username"/.test(ui),/readonly/.test(ui),/tabindex="-1"/.test(ui),/E\(name \|\| ""\)/.test(ui)],[true,true,true,true,true],"account-name field: username, read-only, out of Tab order, escaped");
const src=f=>fs.readFileSync(path.join(root,f),"utf8");
eq([/UI\.usernameField\(x\.name\) \+\s*\n?\s*passwordField\("lgPassword", "login\.password", "current-password"/.test(src("js/page-login.js")),/UI\.usernameField\(Store\.profile\(\)\.name\) \+\s*\n?\s*passwordField\("pfCurrent"/.test(src("js/page-profile.js"))],[true,true],"account-name field on sign-in and on the change-password form");
eq(/\.segmented \{ display: flex; flex-wrap: nowrap; overflow-x: auto; width: 100%/.test(src("css/style.css")),true,"4.7.46: tabs stay on one line on a phone (no wrapping onto several rows)");
const {M}=load();
const o=M.I18n.optionsHtml("fr",true);eq([o.includes("FR — Français"),o.includes("EN — English")],[true,true],"compact option list keeps full names when the screen is not a phone");
}catch(e){ko++;console.log("ERROR",e.stack)}
console.log("OK "+ok+" KO "+ko);
