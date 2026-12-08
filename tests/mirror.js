/* 4.9: faithful mirror of the Excel register — real file, 4 allowed sheets, cell-by-cell comparator, transaction, tamper detection.
   Needs the real register: ACP_REGISTER=<2026_Registres_Heures_4.xlsx> (skipped otherwise). Run: node tests/mirror.js */
const fs=require("fs"),path=require("path");let ok=0,ko=0;
const eq=(a,b,m)=>JSON.stringify(a)===JSON.stringify(b)?ok++:(ko++,console.log("FAIL",m,"got",JSON.stringify(a),"expected",JSON.stringify(b)));
const REG=process.env.ACP_REGISTER;
if(!REG||!fs.existsSync(REG)){console.log("   (skipped: ACP_REGISTER missing)");console.log("OK 0 KO 0");process.exit(0);}
const {JSDOM}=require(path.join(__dirname,"node_modules/jsdom"));const root=path.join(__dirname,"..");
const html=fs.readFileSync(path.join(root,"index.html"),"utf8").replace(/<script src="([^"]+)"( defer)?><\/script>/g,(m,s)=>"<script>"+fs.readFileSync(path.join(root,s),"utf8")+"\n//# sourceURL="+s+"</script>");
const dom=new JSDOM(html,{runScripts:"dangerously",url:"https://example.netlify.app/index.html",pretendToBeVisual:true,beforeParse(w){w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;
 Object.defineProperty(w,"crypto",{value:require("crypto").webcrypto});w.DecompressionStream=DecompressionStream;w.Blob=Blob;w.Response=Response;}});
const w=dom.window;
(async()=>{try{
await new Promise(r=>setTimeout(r,60));
w.eval('window.RM=RegisterMirror;window.XR=XlsxReader;');
const RM=w.RM,XR=w.XR,buf=fs.readFileSync(REG);const ab=buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength);
const raw=await XR.readRaw(ab);
/* A. the 7 sheets of the workbook, the 4 allowed ones found with their exact names, the 3 others ignored */
const a=RM.analyse(raw,"reg.xlsx");
eq([a.expected,a.found,a.missing,a.blocked],[4,4,[],false],"4 allowed sheets found");
eq(a.ignored.map(x=>x.name).sort(),["2025 - damien","2026 - Alexandre (2)","2026 DAMIEN"],"excluded sheets are ignored");
eq(a.sheets.map(s=>s.name),["2025 - Damien OK","2026 - Damien OK","2026 - Alexandre OK","Resumen"],"order and exact names");
/* B. counts independent of the reader: made with python/regex on the raw XML (see audit) */
const by=n=>a.sheets.find(s=>s.name===n);
eq([by("2026 - Alexandre OK").cells,by("2026 - Alexandre OK").formulas],[7682,6326],"Alexandre: 7682 cells with a value, 6326 formulas (python count)");
eq([by("2025 - Damien OK").cells,by("2025 - Damien OK").formulas],[7614,6314],"Damien 2025 counts");
eq([by("2026 - Damien OK").cells,by("2026 - Damien OK").formulas],[8110,6327],"Damien 2026 counts");
eq([by("Resumen").cells,by("Resumen").formulas,by("Resumen").rows],[118,28,14],"Resumen: 118 cells, 28 formulas, 14 rows");
eq(a.anomalies.length,20,"20 #REF! formulas listed");
eq(a.anomalies.filter(x=>x.sheet==="2025 - Damien OK").map(x=>x.cell),["T3","T4","T5","T6","R366","R367","R368","R369","R370","R371","R372","R373"],"2025 Damien: T3:T6 and R366:R373");
eq(a.comments,0,"no cell comment in the file");
eq(a.anomalies.filter(x=>x.sheet!=="2025 - Damien OK").map(x=>x.sheet+"!"+x.cell),["2026 - Damien OK!T3","2026 - Damien OK!T4","2026 - Damien OK!T5","2026 - Damien OK!T6","2026 - Alexandre OK!T3","2026 - Alexandre OK!T4","2026 - Alexandre OK!T5","2026 - Alexandre OK!T6"],"2026 sheets: T3:T6");
/* C. import in an empty mirror: write → read back → compare → promote */
const mem=RM.memoryAdapter();RM.setStore(mem);
const r1=await RM.importMirror(raw,"reg.xlsx",buf.length);
eq([r1.status,r1.report.conform,r1.report.different,r1.report.missing,r1.report.extra,r1.report.formulasAltered,r1.report.valuesAltered],["ok",true,0,0,0,0,0],"first import: 100 % identical");
const total=a.sheets.reduce((n,s)=>n+s.cells,0);
eq(r1.report.compared,total,"every cell of the 4 sheets compared ("+total+")");
eq(r1.report.xml.every(x=>x.ok),true,"independent XML counts equal the stored copy");
const cur=await RM.current();eq([cur.sheets.length,cur.hash===r1.hash,mem.map.has("pending")],[4,true,false],"promoted to current, no pending copy left");
/* D. exact values: a number stays the text of the file, 0 ≠ empty ≠ "0" */
const al=cur.sheets[2].cells;const rawAl=raw.sheets.find(s=>s.name==="2026 - Alexandre OK").cells;
eq(al.C2.v,rawAl.C2.v,"date cell kept as written");
const decimals=Object.keys(al).filter(k=>/\d{10,}/.test(String(al[k].v)));
eq(decimals.length>0&&decimals.every(k=>al[k].v===rawAl[k].v&&typeof al[k].v==="string"),true,"long decimals kept as text, no float conversion ("+decimals.length+" cells)");
eq(Object.keys(al).filter(k=>al[k].f!==undefined&&al[k].v===undefined).length,Object.keys(rawAl).filter(k=>rawAl[k].f!==undefined&&rawAl[k].v===undefined).length,"formula cells without a cached value stay without value");
eq(Object.keys(al).some(k=>al[k].t==="n"&&al[k].v==="0"),true,"numeric 0 is kept (not an empty cell)");
/* E. second identical import → detected, nothing written */
const r2=await RM.importMirror(raw,"reg.xlsx",buf.length);eq(r2.status,"identical","same file twice: identical, no duplicate");
/* F. a different file → asks before replacing; confirmed → previous kept */
const raw2=JSON.parse(JSON.stringify(raw));raw2.sheets.find(s=>s.name==="Resumen").cells.C2.v="CHANGED";
const r3=await RM.importMirror(raw2,"v2.xlsx",1);eq(r3.status,"needsReplace","different file: asks for confirmation, nothing replaced");
eq((await RM.current()).hash,cur.hash,"current untouched while not confirmed");
const r4=await RM.importMirror(raw2,"v2.xlsx",1,{replace:true});eq(r4.status,"ok","confirmed replacement imported");
eq([(await mem.get("previous")).hash===cur.hash,(await RM.current()).file],[true,"v2.xlsx"],"previous mirror kept, new one current");
/* G. tampering after the write is detected and leaves the current mirror untouched */
const mem2=RM.memoryAdapter();RM.setStore(mem2);await RM.importMirror(raw,"reg.xlsx",1);const good=(await RM.current()).hash;
const rawT=JSON.parse(JSON.stringify(raw));const kk=Object.keys(rawT.sheets[2].cells).filter(k=>rawT.sheets[2].cells[k].t==="n"&&/^H/.test(k));rawT.sheets[2].cells[kk[20]].v="9.9";globalThis.TK=kk;
const realGet=mem2.get;const k0=Object.keys(raw.sheets.find(x=>x.name==="2026 - Alexandre OK").cells).find(k=>/^H\d+$/.test(k)&&raw.sheets.find(x=>x.name==="2026 - Alexandre OK").cells[k].v!==undefined);
globalThis.HK=k0;mem2.get=async k=>{const v=await realGet(k);if(k==="pending"&&v){v.sheets[2].cells[k0].v="TAMPER";v.sheets[0].cells[Object.keys(v.sheets[0].cells)[5]].f="SUM(1)";delete v.sheets[1].cells[Object.keys(v.sheets[1].cells)[7]];v.sheets[3].cells.Z99={t:"n",v:"1"};}return v;};
const r5=await RM.importMirror(rawT,"t.xlsx",1,{replace:true});
eq([r5.status,r5.report.conform,r5.report.different>=2,r5.report.missing,r5.report.extra],["nonConform",false,true,1,1],"tampered read-back: not conform, differences counted");
const d=r5.report.differences.find(x=>x.cell===globalThis.HK&&x.sheet==="2026 - Alexandre OK");eq([d.sheet,d.row,d.column,d.stored,typeof d.source],["2026 - Alexandre OK",+globalThis.HK.slice(1),"H","TAMPER","string"],"difference located: sheet, cell, row, column, source and stored values");
mem2.get=realGet;eq([(await RM.current()).hash===good,mem2.map.has("pending")],[true,false],"non-conform import: current mirror untouched, pending removed (rollback)");
/* H. a missing sheet blocks the import */
const rawM=JSON.parse(JSON.stringify(raw));rawM.sheets=rawM.sheets.filter(s=>s.name!=="Resumen");
const r6=await RM.importMirror(rawM,"m.xlsx",1);eq([r6.status,r6.analysis.missing],["blocked",["Resumen"]],"missing Resumen sheet: import blocked");
const rawN=JSON.parse(JSON.stringify(raw));rawN.sheets.find(s=>s.name==="2026 - Damien OK").name="2026 - Damien ok";
eq(RM.analyse(rawN).missing,["2026 - Damien OK"],"a name that differs by one letter is not accepted");
/* I. CSV of the anomalies */
const csv=RM.anomaliesCsv(a.anomalies);eq([csv.split("\r\n").length,csv.indexOf("SI")<0,csv.indexOf("#REF!")>0],[21,true,true],"anomalies CSV: header + 20 lines");
}catch(e){ko++;console.log("ERROR",e.stack)}
console.log("OK "+ok+" KO "+ko);process.exit(0);})();
