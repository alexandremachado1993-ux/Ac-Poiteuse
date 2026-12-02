# Usage: python3 tests/audit-phone.py 390 780 tag   (needs playwright; screenshots in /tmp/aud). OVERFLOW/BTNWRAP/NUMWRAP/CLIPPED must be explained (hero ring and tile buttons are by design).
import sys,subprocess,time
from playwright.sync_api import sync_playwright
W=int(sys.argv[1]);H=int(sys.argv[2]);tag=sys.argv[3]
accts=["Alexandre Machado","Damien","Enrique","Jérémie","Yann"]
srv=subprocess.Popen(["python3","-m","http.server","8768"],cwd=str(__import__("pathlib").Path(__file__).resolve().parents[1]),stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
JS=r"""()=>{const w=innerWidth,out=[];const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0};
document.querySelectorAll('body *').forEach(e=>{if(!vis(e)||e.closest('dialog,[hidden]'))return;const r=e.getBoundingClientRect(),cs=getComputedStyle(e);
const id=e.tagName+'.'+String(e.className).slice(0,28)+'['+(e.innerText||e.value||'').trim().slice(0,28).replace(/\n/g,' ')+']';
if(cs.position!=='fixed'&&(r.right>w+2||r.left<-2)&&!e.closest('.scroll,.segmented,.chips,.table-wrap,.rp-scroll,.tab-row'))out.push(['OVERFLOW',id,Math.round(r.left),Math.round(r.right)]);
if((cs.overflow==='hidden'||cs.overflowX==='hidden')&&cs.textOverflow!=='ellipsis'&&e.scrollWidth>e.clientWidth+2&&e.clientWidth>0&&!e.closest('.scroll,.segmented,.table-wrap,.rp-scroll'))out.push(['CLIPPED',id,e.scrollWidth,e.clientWidth]);
if(['BUTTON','A','SELECT','INPUT'].includes(e.tagName)&&!['hidden','checkbox','radio','file'].includes(e.type)&&r.height<32&&!e.closest('table,.cal'))out.push(['SMALLTAP',id,Math.round(r.width),Math.round(r.height)]);
if(e.tagName==='BUTTON'){const lh=parseFloat(cs.lineHeight)||16;if(r.height>lh*2.9+16)out.push(['BTNWRAP',id,Math.round(r.height)])}
if(e.children.length===0&&!e.closest('svg')){const t=(e.innerText||'').trim();const lh=parseFloat(cs.lineHeight)||16;if(/^[-−+]?\d[\d  ,.:]*\s?(h|%|€)?$/.test(t)&&r.height>lh*1.6)out.push(['NUMWRAP',id,Math.round(r.height)])}
});return [document.documentElement.scrollWidth,out.slice(0,12)]}"""
res={}
with sync_playwright() as p:
    br=p.chromium.launch()
    for a in accts:
        c=br.new_context(viewport={"width":W,"height":H},service_workers="block",device_scale_factor=1,color_scheme="dark",locale="fr-FR",has_touch=True,is_mobile=True);pg=c.new_page()
        errs=[];pg.on("pageerror",lambda e:errs.append(str(e)))
        pg.goto("http://localhost:8768/");pg.wait_for_timeout(500)
        if not pg.get_by_text(a).count(): print("no account",a);continue
        pg.get_by_text(a).first.click();pg.wait_for_timeout(300)
        pw=pg.locator('input[type=password]')
        for i in range(pw.count()): pw.nth(i).fill("Azerty12")
        pg.keyboard.press("Enter");pg.wait_for_timeout(600)
        for t in ["Passer la visite","Skip","Passer","Ignorer"]:
            if pg.get_by_text(t).count(): pg.get_by_text(t).first.click();break
        pages=pg.evaluate("App.pagesOfUser()");n=0
        for page in pages:
            pg.goto(f"http://localhost:8768/#{page}");pg.wait_for_timeout(700)
            tabs=list(dict.fromkeys(pg.evaluate("[...document.querySelectorAll('[data-tab]')].map(b=>b.getAttribute('data-tab'))")))
            for tb in [None]+tabs:
                if tb:
                    try: pg.locator(f"[data-tab='{tb}']").first.click(timeout=1500);pg.wait_for_timeout(450)
                    except Exception: continue
                r=pg.evaluate(JS);name=f"{a.split()[0]}_{page}_{tb or 'main'}";n+=1
                pg.screenshot(path=f"/tmp/aud/{tag}_{name}.png",full_page=True)
                if r[0]>W+1 or r[1]: res[name]=r
        print(a,pages,n,"errs",errs[:2]);c.close()
    br.close()
srv.terminate()
for k,v in res.items():
    print(k,v[0]);[print("   ",x) for x in v[1]]
