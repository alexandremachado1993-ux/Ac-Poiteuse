/* =============================================================
   report-doc.js — exported report (4.4, mock-up validated on 17/11/2026)
   DISPLAY ONLY: every figure comes from page-reports.js (personData),
   which uses the engine functions; nothing is computed again here.
   - html(model): A4 landscape document printed by Utils.printHtml
     (browser "Save as PDF"): header with the company logo, technician
     band, summary cards, hours to be paid, time off follow-up, chart,
     then the monthly table (optionally with every week under its month,
     its validation state included). Pages are cut here (fixed row
     heights) so that a month is never split and every page keeps the
     header, the column titles and the footer.
   - workbook(model): the same parts in an Excel file (.xlsx).
   The text follows I18n.t: page-reports.js builds the model inside
   I18n.withLanguage(language chosen in the export window).
   ============================================================= */

const ReportDoc = (() => {
    "use strict";

    const E = Utils.escape;
    const t = I18n.t;
    const h = Utils.hours;
    const COLS = ["worked", "normal", "ot25", "ot50", "result", "toPay", "timeOff", "leaveDays", "night", "sunday"];
    /* 4.7.14: Excel keeps two numeric columns per overtime rate (hours worked / hours with the premium) */
    const XCOLS = ["worked", "normal", "ot25", "v25", "ot50", "v50", "result", "toPay", "timeOff", "leaveDays", "night", "sunday"];
    const XTITLES = { ot25: "rep.ot25raw", ot50: "rep.ot50raw" };
    const TITLES = { v25: "rep.v25", v50: "rep.v50", worked: "rep.worked", normal: "rep.normal", ot25: "rep.ot25", ot50: "rep.ot50", result: "rep.result", toPay: "rep.toPay",
        timeOff: "rep.timeOff", leaveDays: "rep.leaveDays", night: "rep.night", sunday: "rep.sunday" };
    const cellRow = (k, r) => (k === "ot25" ? (r.ot25 ? Hours.otText(r.ot25, r.v25) : "—") : k === "ot50" ? (r.ot50 ? Hours.otText(r.ot50, r.v50) : "—") : cell(k, r[k]));
    const cell = (k, v) => (v ? (k === "leaveDays" ? Utils.days(v) : (k === "result" && v > 0 ? "+" : "") + h(v)) : "—");
    /* mm — fixed heights (CSS below) used to cut the table into pages */
    const ROOM = 150, HEAD = 12, MONTH = 7.6, MONTH_WEEKS = 7.2, WEEK = 5.8, TOTAL = 8.6;

    const CSS = "@font-face{font-family:Inter;src:url(fonts/inter.woff2) format('woff2');font-weight:100 900}" +
        "@font-face{font-family:'Inter Tight';src:url(fonts/inter-tight.woff2) format('woff2');font-weight:100 900}" +
        "@page{size:A4 landscape;margin:0}*{box-sizing:border-box}" +
        "body{margin:0;font:9pt/1.4 Inter,system-ui,sans-serif;color:#172033;-webkit-print-color-adjust:exact;print-color-adjust:exact}" +
        ".page{width:297mm;height:210mm;padding:10mm 12mm 8mm;display:flex;flex-direction:column;gap:5mm;page-break-after:always;break-after:page;overflow:hidden}" +
        ".page:last-child{page-break-after:auto;break-after:auto}" +
        ".kicker{display:block;font-size:7pt;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#801F35}" +
        ".top{display:flex;justify-content:space-between;align-items:center;padding-bottom:4mm;border-bottom:2px solid #111D2D}" +
        ".brand{display:flex;align-items:center;gap:3.5mm}.brand img{width:13mm;height:13mm;object-fit:contain}" +
        ".brand b{display:block;font:700 12pt 'Inter Tight',Inter,sans-serif;color:#111D2D}.brand span{color:#737B89;font-size:8pt}" +
        ".doc{text-align:right}.doc b{display:block;font:700 11pt 'Inter Tight',Inter,sans-serif;color:#111D2D;margin:.5mm 0}.doc .when{color:#737B89;font-size:8pt}" +
        ".ident{display:flex;justify-content:space-between;align-items:center;gap:6mm;background:#111D2D;color:#fff;border-radius:3mm;padding:4.5mm 6mm;position:relative;overflow:hidden}" +
        ".ident:after{content:'';position:absolute;right:-30mm;top:-25mm;width:70mm;height:70mm;border-radius:50%;border:9mm solid rgba(128,31,53,.55)}" +
        ".who{display:flex;align-items:center;gap:4mm;position:relative;z-index:1}" +
        ".av{flex:none;width:13mm;height:13mm;border-radius:50%;background:#801F35;display:flex;align-items:center;justify-content:center;font:700 11pt 'Inter Tight',Inter,sans-serif}" +
        ".ident .kicker{color:#E7A9B6}.ident h1{margin:.5mm 0 1mm;font:800 20pt/1.05 'Inter Tight',Inter,sans-serif;letter-spacing:-.02em}.ident p{margin:0;color:#C9CFDA;font-size:8.5pt}" +
        ".tags{display:flex;flex-direction:column;gap:1.5mm;align-items:flex-end;position:relative;z-index:1}" +
        ".tags span{background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.18);border-radius:99px;padding:1mm 3mm;font-size:7.5pt;white-space:nowrap}" +
        ".kpis{display:grid;grid-template-columns:1.35fr repeat(6,1fr);gap:3mm}" +
        ".kpi{border:1px solid #E6E7EB;border-radius:2.5mm;padding:3mm 3.5mm;background:#fff}" +
        ".kpi span{display:block;color:#737B89;font-size:7.5pt;font-weight:600}.kpi b{display:block;font:800 15pt/1.15 'Inter Tight',Inter,sans-serif;color:#111D2D;margin-top:1mm;white-space:nowrap}" +
        ".kpi small{color:#9AA1AD;font-size:6.8pt}.kpi.main{background:#111D2D;border-color:#111D2D}.kpi.main span,.kpi.main small{color:#C9CFDA}.kpi.main b{color:#fff;font-size:18pt}" +
        ".kpi.warn{border-top:1mm solid #D97706}.kpi.accent{border-top:1mm solid #801F35}.kpi.accent b{color:#801F35}" +
        ".row3{display:grid;gap:4mm;flex:1;min-height:0}" +
        ".panel{border:1px solid #E6E7EB;border-radius:2.5mm;padding:4mm;display:flex;flex-direction:column;min-height:0;overflow:hidden}" +
        "h2{margin:0 0 3mm;font:700 8.5pt Inter,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#111D2D}h2 small{text-transform:none;letter-spacing:0;color:#737B89;font-weight:500}" +
        ".big{display:flex;flex-direction:column;background:#F7EEF1;border-radius:2mm;padding:3mm 3.5mm;margin-bottom:3mm}" +
        ".big span{color:#801F35;font-size:7.5pt;font-weight:600}.big b{font:800 20pt/1.1 'Inter Tight',Inter,sans-serif;color:#801F35}" +
        ".bars{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:1.4mm}" +
        ".bars li{display:grid;grid-template-columns:22mm 1fr 15mm;align-items:center;gap:2mm;font-size:8pt}" +
        ".bars i{height:2.6mm;background:#F0F1F4;border-radius:2mm;overflow:hidden}.bars em{display:block;height:100%;background:#801F35;border-radius:2mm}.bars b{text-align:right}" +
        ".duo{display:grid;grid-template-columns:1fr 1fr;gap:2.5mm;margin-bottom:3mm}.duo.trio{grid-template-columns:1fr 1fr 1fr;gap:2mm}.duo.trio div{padding:2.2mm}.duo.trio b{font-size:12pt}.duo .bal{background:#F7EEF1}.duo .bal b{color:#801F35}.duo div{background:#F3F2EF;border-radius:2mm;padding:3mm}" +
        ".duo span{display:block;font-size:7.5pt;font-weight:600;color:#4B5466}.duo b{display:block;font:800 15pt/1.15 'Inter Tight',Inter,sans-serif;color:#111D2D}.duo small{color:#9AA1AD;font-size:6.8pt}" +
        "table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}" +
        ".mini th,.mini td{padding:.9mm 1.5mm;font-size:7.8pt;border-bottom:1px solid #EEF0F3;text-align:left}.mini th{color:#737B89;font-size:7pt;font-weight:600}" +
        ".n{text-align:right!important;white-space:nowrap}.note{margin:auto 0 0;padding-top:2mm;color:#8A92A0;font-size:7pt}" +
        ".cols{flex:1;display:grid;gap:2mm;align-items:end;min-height:0}.cols div{display:flex;flex-direction:column;align-items:center;height:100%;gap:1mm;min-width:0}" +
        ".cols b{font-size:6.8pt;font-weight:600;color:#4B5466;white-space:nowrap;writing-mode:vertical-rl;transform:rotate(180deg);height:14mm;text-align:left}.cols span{font-size:7pt;color:#737B89}" +
        ".cols i{flex:1;width:100%;display:flex;flex-direction:column-reverse;background:#F7F7F9;border-radius:1.5mm;overflow:hidden}" +
        ".cn{background:#111D2D}.ca{background:#D97706}.cc{background:#801F35}" +
        ".legend{display:flex;gap:4mm;margin-top:2mm;font-size:7.5pt;color:#4B5466}.legend i{display:inline-block;width:2.5mm;height:2.5mm;border-radius:.6mm;margin-right:1.2mm}" +
        ".tablesec{flex:1;display:flex;flex-direction:column;min-height:0}" +
        ".tbl{table-layout:fixed}.tbl col.c1{width:62mm}.tbl th.n{white-space:normal!important}" +
        ".tbl th{background:#111D2D;color:#fff;font-size:6.8pt;line-height:1.15;font-weight:600;padding:1.2mm 1.4mm;height:9mm;text-align:left;vertical-align:middle;overflow-wrap:anywhere}" +
        ".tbl th:first-child{border-radius:2mm 0 0 0}.tbl th:last-child{border-radius:0 2mm 0 0}" +
        ".tbl td{padding:0 1.4mm;font-size:8pt;border-bottom:1px solid #EEF0F3;height:" + MONTH + "mm;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
        ".tbl tr.alt td{background:#F7F7F9}.tbl td:first-child{font-weight:600;color:#111D2D}.neg{color:#B91C1C}" +
        ".tbl.wk tr.mrow td{height:" + MONTH_WEEKS + "mm;background:#E9ECF2;font-weight:700;color:#111D2D;border-top:1.5px solid #111D2D}" +
        ".tbl tr.wrow td{height:" + WEEK + "mm;font-size:7.6pt;color:#4B5466}.tbl tr.wrow:nth-child(odd) td{background:#FAFAFB}" +
        ".tbl tr.wrow td:first-child{font-weight:500;color:#4B5466;padding-left:4mm}.arrow{color:#B8BEC8;margin-right:1.2mm}.wd{color:#8A92A0;font-size:6.8pt;margin:0 1mm}" +
        ".wn{font-weight:500;color:#737B89;font-size:6.8pt;margin-left:1.5mm}" +
        ".tbl tr.tot td{height:" + TOTAL + "mm;background:#801F35;color:#fff;font-weight:800;font-family:'Inter Tight',Inter,sans-serif;font-size:8pt}" +
        ".tbl tr.tot td:first-child{border-radius:0 0 0 2mm;color:#fff}.tbl tr.tot td:last-child{border-radius:0 0 2mm 0}" +
        ".st{display:inline-block;padding:.2mm 1.6mm;border-radius:99px;font-size:6.2pt;font-weight:600;background:#EEF0F3;color:#4B5466}" +
        ".st.imp{background:#EEF2FF;color:#4338CA;margin-left:1mm}.st.success{background:#E6F4EC;color:#15803D}.st.info{background:#EAF0FB;color:#1D4ED8}.st.warning{background:#FDF3E3;color:#B45309}.st.danger{background:#FDECEC;color:#B91C1C}" +
        ".bars.two{display:grid;grid-template-columns:1fr 1fr;grid-auto-flow:column;grid-template-rows:repeat(6,auto);column-gap:4mm}.bars.two li{grid-template-columns:11mm 1fr 12mm;font-size:7.4pt}" +
        ".minis{display:flex;gap:3mm;align-items:flex-start}.minis .mini{flex:1}.minis .mini td{height:4.6mm}" +
        ".ident p.l2{margin-top:1mm;color:#9AA4B4;font-size:7.5pt}" +
        ".paysec{flex:1;min-height:0}.paysec h3{font-size:11pt;margin:2mm 0 2mm}.paysec .info{margin:0;color:#737B89;font-size:7.5pt}.paysec .pay-gross{margin:.6mm 0 1mm;color:#801F35;font-weight:700;font-size:7.5pt}" +
        ".paysec table{width:100%;border-collapse:collapse;margin:0 0 2mm}.paysec th{background:#111D2D;color:#fff;font-size:6.8pt;font-weight:600;text-align:left;padding:1.2mm 1.4mm}.paysec td{padding:.8mm 1.4mm;font-size:7.6pt;border-bottom:1px solid #EEF0F3}" +
        ".paysec .num{text-align:right;white-space:nowrap}.paysec tfoot th{background:#F7EEF1;color:#111D2D;font-size:7.6pt}.paysec tr.strong td{font-weight:700;background:#F7F7F9}.paysec tr.pay-pending td{color:#777;background:#FFF7ED}.paysec .pay-wait,.paysec .pay-missing{color:#B45309}.paysec .pay-grand{font-size:10pt;margin:2mm 0 0}" +
        ".st.camp{background:#F6E9EC;color:#801F35}.st.off{background:#E3EEFB;color:#1D4ED8}.st.soon{background:#FDF0DA;color:#9A5B00}.hp td.z{color:#B8BEC8}.hp td:nth-child(2),.hp td:nth-child(3){white-space:normal}" +
        ".hp-k{display:grid;grid-template-columns:1fr 1fr;gap:3mm;margin:0 0 3mm}.hp-k>div{--c:#8A1F3D;--s:#F7E7EB;background:var(--s);border-radius:2.5mm;padding:2.6mm 3.8mm;border-left:1.2mm solid var(--c)}.hp-k>div.rec{--c:#0F6E8C;--s:#E3F1F6}" +
        ".hp-k .kt{display:block;font-size:6.8pt;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:var(--c)}.hp-k .kw{display:block;font-size:6.6pt;color:#5B677A;margin-top:.3mm}.hp-k b.fig{display:block;font:800 16pt/1.15 'Inter Tight',Inter,sans-serif;margin-top:1mm;color:#111D2D}.hp-k small{font-size:6.6pt;color:#737B89}" +
        ".hp-k .ln{display:flex;justify-content:space-between;gap:2mm;font-size:7.4pt;color:#344054;padding:.5mm 0;border-top:.2mm dashed rgba(0,0,0,.14)}.hp-k .ln:first-of-type{margin-top:1.6mm}.hp-k .ln em{font-style:normal;font-weight:700;white-space:nowrap}.hp-k .ln.sub{color:#737B89;font-size:6.8pt;border-top:0;padding-top:0}.hp-k .hd{display:flex;justify-content:space-between;align-items:flex-start;gap:2mm}.hp-k .stp{font-size:6.6pt;font-weight:800;padding:.7mm 2.2mm;border-radius:99px;white-space:nowrap;background:#fff;border:.25mm solid currentColor}.hp-k .stp.todo{color:#B45309}.hp-k .stp.part{color:#1D4ED8}.hp-k .stp.done{color:#15803D}.hp-k .stp.late{color:#B91C1C;background:#FEE2E2}.hp-k .ln.res{border-top:.3mm solid var(--c);font-weight:800;color:var(--c);margin-top:.6mm;padding-top:.8mm}" +
        ".goal{position:relative;z-index:2;width:112mm;background:#1A2638;border:1px solid rgba(255,255,255,.14);border-radius:2.5mm;padding:2.5mm 3.5mm}" +
        ".g-fig{display:flex;align-items:baseline;gap:2mm;margin:.6mm 0 1.6mm}.g-fig b{font:800 15pt/1 'Inter Tight',Inter,sans-serif}.g-fig span{color:#C9CFDA;font-size:8pt}" +
        ".g-bar{position:relative;height:2.6mm;background:rgba(255,255,255,.14);border-radius:2mm}.g-bar em{position:absolute;top:-.8mm;width:.5mm;height:4.2mm;background:#fff;border-radius:.3mm}.g-bar i{display:block;height:100%;background:#C9566F;border-radius:2mm}" +
        ".g-sub{display:flex;justify-content:space-between;gap:2mm;margin-top:1.2mm;font-size:6.8pt;color:#C9CFDA}.g-sub strong{color:#fff}.g-sub.l3{margin-top:.6mm;color:#9AA4B4;font-size:6.4pt}" +
        "footer{margin-top:auto;display:flex;justify-content:space-between;align-items:center;padding-top:2.5mm;border-top:1px solid #E6E7EB;color:#8A92A0;font-size:7pt}" +
        "footer img{width:3.5mm;height:3.5mm;border-radius:.8mm;vertical-align:-.8mm;margin-right:1.5mm}";

    const cap = s => String(s).charAt(0).toUpperCase() + String(s).slice(1);
    const short = m => cap(new Date(2000, m, 1).toLocaleDateString(I18n.locale(), { month: "short" }));
    const initials = name => String(name || "").split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join("");
    const printed = m => Utils.dateDmy(Utils.isoLocal(m.printedAt)) + " " + Utils.clock(m.printedAt);

    function header(m, sub) {
        return '<header class="top"><div class="brand"><img src="' + Brand.LOGO + '" alt=""><div><b>Auxiliar Conservera</b><span>My Time Keeper — ' + E(t("app.tagline")) + "</span></div></div>" +
            '<div class="doc"><span class="kicker">' + E(t("rx.d.kicker") + (sub ? " — " + sub : "")) + "</span><b>" + E(m.period) + '</b><span class="when">' +
            E(t("export.printedOn") + " " + printed(m)) + "</span></div></header>";
    }
    const footer = (m, name) => '<footer><span><img src="images/app-icon.svg" alt="">My Time Keeper</span><span>' + E([name, m.period, t("export.printedOn") + " " + printed(m)].filter(Boolean).join(" · ")) +
        "</span><span>" + E(t("rx.d.page")) + " %PAGE%</span></footer>";
    const page = (m, sub, name, body) => '<div class="page">' + header(m, sub) + body + footer(m, name) + "</div>";

    /* Technician band */
    /* 4.5: annual target (calendar-day prorata, Hours.yearProgress) — valued = worked + assimilated */
    function goalHtml(g) {
        const pct = Math.min(100, g.pct * 100), mark = g.target > 0 ? Math.min(100, g.targetToDate / g.target * 100) : 0;
        const gap = Math.abs(g.gap) < 0.5 ? t("rx.g.even") : t(g.gap > 0 ? "rx.g.ahead" : "rx.g.behind", { value: h(Math.abs(g.gap)) });
        return '<div class="goal"><span class="kicker">' + E(t("rx.g.title", { year: String(g.year) })) + '</span><div class="g-fig"><b>' + E(h(g.valued)) + "</b><span>" +
            E(t("rx.g.of", { target: h(g.target) })) + '</span></div><div class="g-bar"><i style="width:' + pct.toFixed(1) + '%"></i><em style="left:' + mark.toFixed(1) + '%"></em></div>' +
            '<div class="g-sub"><span><strong>' + Math.round(pct) + " %</strong> " + E(t("rx.g.done")) + "</span><span>" + E(t("rx.g.toDate", { date: Utils.dateDmy(g.end).slice(0, 5), value: h(g.targetToDate) })) +
            "</span><span><strong>" + E(gap) + "</strong></span></div>" +
            '<div class="g-sub l3"><span>' + E(t("rx.g.split", { worked: h(g.worked), validated: h(g.validated), assimilated: h(g.assimilated) })) + "</span><span>" +
            E(t("rx.g.remaining", { value: h(g.remaining) })) + "</span></div></div>";
    }

    function ident(p, m) {
        const u = p.user;
        const secs = u.allSections ? t("team.allSections") : Store.sections().filter(s => (u.sectionIds || []).indexOf(s.id) >= 0).map(s => s.name).join(", ");
        const leads = Store.weekLeadsOf(u.id).map(id => (Store.user(id) || {}).name).filter(Boolean);
        const line = [u.jobTitle || t("role." + u.role), secs, u.hireDate ? t("rx.d.hired", { date: Utils.dateDmy(u.hireDate) }) : "", t("expl.v.contract", { goal: h(Number(Store.org().weeklyHours) || 39) })].filter(Boolean).join(" · ");
        const line2 = [u.hireDate ? t("rx.d.fromHire", { date: Utils.dateDmy(u.hireDate) }) : "", leads.length ? t("role.team_lead") + " : " + leads.join(", ") : ""].filter(Boolean).join(" · ");
        const year = m && p.year ? goalHtml(p.year) : "";
        return '<section class="ident"><div class="who"><span class="av">' + E(initials(u.name)) + '</span><div><span class="kicker">' + E(t("role." + u.role)) + "</span><h1>" + E(u.name) + "</h1><p>" + E(line) + "</p>" +
            (line2 ? '<p class="l2">' + E(line2) + "</p>" : "") + "</div></div>" + year + "</section>";
    }

    /* sum of every person's figures (team table: PDF and Excel) */
    function teamTotal(m) {
        const total = {};
        COLS.concat(["v25", "v50"]).forEach(k => { total[k] = m.people.reduce((s, p) => s + p.total[k], 0); });
        return total;
    }

    function kpis(total) {
        const o = Store.org();
        const k = (label, value, cls, sub) => '<div class="kpi ' + (cls || "") + '"><span>' + E(label) + "</span><b>" + E(value) + "</b>" + (sub ? "<small>" + E(sub) + "</small>" : "") + "</div>";
        return '<section class="kpis">' + k(t("rep.worked"), h(total.worked), "main", t("rx.k.all")) + k(t("rep.normal"), h(total.normal)) +
            k(t("rep.ot25"), Hours.otText(total.ot25, total.v25), "warn", t("rx.k.ot25", { from: String(Math.round(o.overtime25From) + 1), to: String(o.overtime50From) })) +
            k(t("rep.ot50"), Hours.otText(total.ot50, total.v50), "accent", t("rx.k.ot50", { from: String(Math.round(o.overtime50From) + 1) })) +
            k(t("rep.night"), h(total.night), "", Utils.pad(o.nightStart) + ":00 → " + Utils.pad(o.nightEnd) + ":00") +
            k(t("rep.sunday"), h(total.sunday)) + k(t("rep.leaveDays"), Utils.days(total.leaveDays), "", t("rx.k.days")) + "</section>";
    }

    /* 4.9: balance year by year (carried over), with the "remaining 20xx" counters */
    function yearsPanel(p) {
        const y = p.years;
        if (!y || !y.rows.some(r => r.year < y.current)) return "";
        return '<section class="panel yrs-panel"><h2>' + E(t("yr.title")) + '</h2><table class="mini yrs"><thead><tr><th>' + E(t("yr.year")) + "</th>" + ["yr.c.opening", "yr.c.gained", "yr.c.taken", "yr.c.closing"].map(k => '<th class="n">' + E(t(k)) + "</th>").join("") + "</tr></thead><tbody>" +
            y.rows.slice().reverse().map(r => "<tr><td>" + r.year + '</td><td class="n">' + E(h(r.opening)) + '</td><td class="n">' + E(h(r.gained)) + '</td><td class="n">' + E(h(r.taken)) + '</td><td class="n"><b>' + E(h(r.closing)) + "</b></td></tr>").join("") +
            "</tbody></table>" + y.rows.filter(r => r.year < y.current && r.remaining > 1 / 120).map(r => '<p class="note"><b>' + E(t("yr.remaining", { year: r.year, h: h(r.remaining) })) + "</b></p>").join("") + "</section>";
    }

    function chartPanel(p) {
        const max = Math.max.apply(null, p.rows.map(r => r.normal + r.ot25 + r.ot50).concat([1]));
        const pc = v => (v / max * 100).toFixed(1) + "%";
        return '<section class="panel"><h2>' + E(t("rx.chart.title")) + '</h2><div class="cols" style="grid-template-columns:repeat(' + p.rows.length + ',minmax(0,1fr))">' +
            p.rows.map(r => "<div><b>" + E(r.worked ? h(r.worked) : "") + '</b><i><em class="cn" style="height:' + pc(r.normal) + '"></em><em class="ca" style="height:' + pc(r.ot25) + '"></em>' +
                '<em class="cc" style="height:' + pc(r.ot50) + '"></em></i><span>' + E(short(r.month)) + "</span></div>").join("") + "</div>" +
            '<div class="legend"><span><i class="cn"></i>' + E(t("rep.col.normal")) + '</span><span><i class="ca"></i>25 %</span><span><i class="cc"></i>50 %</span></div></section>';
    }

    /* 4.7.29: hours to PAY (campaign weeks) and hours to RECOVER (outside the campaign) in ONE table: month, week numbers, period.
       A "—" means "not concerned by this period" (said in the note), not "missing data". With the weekly detail chosen, one line per week. */
    function hoursPages(m, p) {
        const o = Store.org(), from = Number(o.paidOvertimeFromWeek) || 0, to = Number(o.paidOvertimeToWeek) || 0;
        const camp = o.hoursMethod !== "countdown" && from > 0, S = t("sum.weekShort");
        const today = Utils.isoLocal(Date.now());
        /* "soon" = the week is not over yet (it counts once finished); else campaign or off campaign */
        const kind = w => (w.to >= today ? "soon" : camp && w.week >= from && w.week <= to ? "camp" : "off");
        const sum = (ws, k) => ws.reduce((s, w) => s + (w[k] || 0), 0);
        const range = ws => (ws.length === 1 ? S + ws[0].week : S + ws[0].week + " → " + S + ws[ws.length - 1].week);
        const tag = c => '<span class="st ' + c + '">' + E(t("rx.hp." + c)) + "</span>";
        const figs = ws => '<td class="n">' + E(cell("toPay", sum(ws, "toPay"))) + '</td><td class="n' + (sum(ws, "result") < 0 ? " neg" : "") + '">' + E(cell("result", sum(ws, "result"))) + '</td><td class="n">' + E(cell("timeOff", sum(ws, "timeOff"))) + "</td>";
        const detail = !!m.parts.weeks;
        const groups = p.rows.map((r, i) => {
            const ws = r.weeks || [], runs = [];
            ws.forEach(w => { const c = kind(w), last = runs[runs.length - 1]; if (last && last.c === c) last.ws.push(w); else runs.push({ c, ws: [w] }); });
            if (!ws.length) return { height: MONTH, html: "<tr><td>" + E(cap(r.label)) + '</td><td colspan="2" class="z">—</td><td class="n z">—</td><td class="n z">—</td><td class="n z">—</td></tr>' };
            if (!detail) return { height: MONTH * runs.length, html: runs.map((u, k) => '<tr class="' + (i % 2 ? "alt" : "") + '"><td>' + (k ? "" : E(cap(r.label))) + "</td><td>" + E(range(u.ws)) + "</td><td>" + tag(u.c) + "</td>" + figs(u.ws) + "</tr>").join("") };
            return { height: MONTH_WEEKS + ws.length * WEEK, html: '<tr class="mrow"><td>' + E(cap(r.label)) + ' <span class="wn">' + E(t("rx.table.weeks", { n: String(ws.length) })) + "</span></td><td>" + E(range(ws)) + "</td><td></td>" + figs(ws) + "</tr>" +
                ws.map(w => '<tr class="wrow"><td><span class="arrow">↳</span>' + E(S + w.week) + ' <span class="wd">' + E(Utils.dateDmy(w.from).slice(0, 5) + " → " + Utils.dateDmy(w.to).slice(0, 5)) + "</span></td><td></td><td>" + tag(kind(w)) + "</td>" + figs([w]) + "</tr>").join("") };
        });
        const b = p.balance, EPS = 1 / 120;
        /* 4.7.34: each block follows its own choice (export dialog / tab of the screen) */
        const showPay = m.campaignView !== false && !!m.parts.pay, showRec = !!m.parts.recovery, KPI = showPay || showRec ? 58 : 0;
        const rs = Hours.recoverySummary(p.years, b, m.year, p.total.result), yr = rs.yr, isNow = rs.isNow;
        const ln = (k, v, c) => '<div class="ln ' + (c || "") + '"><span>' + E(k) + "</span><em>" + E(v) + "</em></div>";
        /* category 1 (4.7.32): total / already paid / still due, with one status: to pay, partly paid, paid, late */
        const totalH = p.total.toPay, paidH = b ? b.payPaid : 0, dueH = Math.max(0, totalH - paidH);
        const status = Hours.payStatus(totalH, paidH, b ? b.payLate : 0);
        const toRec = rs.toRec, recLeft = rs.left;
        const payBlk = '<div class="pay"><div class="hd"><div><span class="kt">1 · ' + E(t("rx.hp.blkPay")) + '</span><span class="kw">' + E(camp ? S + from + " → " + S + to : "") + "</span></div>" +
            (status ? '<span class="stp ' + status + '">' + E(t("rx.hp.st." + status)) + "</span>" : "") + "</div><b class=\"fig\">" + E(h(totalH)) + "</b><small>" + E(t("rx.hp.total")) + "</small>" +
            ln(t("rx.hp.settled"), h(paidH)) + ln(t("rx.hp.dueLeft"), h(dueH), "res") + (b && b.payPending > EPS ? ln(t("rx.hp.pendV"), h(b.payPending), "sub") : "") + ln(t("rx.hp.grossSub"), "", "sub") + "</div>";
        const recBlk = '<div class="rec"><div class="hd"><div><span class="kt">2 · ' + E(t("rx.hp.blkRec")) + '</span><span class="kw">' + E(t("rx.hp.recWhen")) + "</span></div></div><b class=\"fig\">" + E(cell("result", toRec)) + "</b><small>" + E(t("rx.hp.recBal")) + "</small>" +
            (yr ? ln(t("rx.hp.takenRec"), "− " + h(yr.taken)) + (isNow && b && b.requested > EPS ? ln(t("lb.r.requested"), "− " + h(b.requested)) : "") +
                ln(t("rx.hp.recLeft") + (isNow && b ? " " + t("rx.rec.balanceSub", { date: Utils.dateDmy(b.upTo) }) : " " + yr.year), cell("result", recLeft), "res") +
                (yr.opening > EPS ? ln(t("rx.hp.opening"), cell("result", yr.opening), "sub") : "") + (isNow && b && b.bankPending > EPS ? ln(t("lb.r.toValidateOut"), h(b.bankPending), "sub") : "") : "") + "</div>";
        const kpi = !KPI ? "" : '<div class="hp-k"' + (showPay && showRec ? "" : ' style="grid-template-columns:1fr"') + ">" + (showPay ? payBlk : "") + (showRec ? recBlk : "") + "</div>";
        const total = '<tr class="tot"><td>' + E(t("rep.total")) + "</td><td></td><td></td><td class=\"n\">" + E(cell("toPay", p.total.toPay)) + '</td><td class="n">' + E(cell("result", p.total.result)) + '</td><td class="n">' + E(cell("timeOff", p.total.timeOff)) + "</td></tr>";
        const parts = paginate([{ height: KPI, html: "" }].concat(groups, [{ height: TOTAL, html: total }]));
        return parts.map((rows, i) => page(m, t("rx.hp.kicker"), p.user.name, '<section class="tablesec"><h2>' + E(t("rx.hp.title", { period: m.period })) + " <small>" + E(p.user.name + (i ? " · " + t("rx.table.cont") : "")) + "</small></h2>" + (i ? "" : kpi) +
            '<table class="tbl hp' + (detail ? " wk" : "") + '"><colgroup><col class="c1"><col style="width:40mm"><col style="width:34mm"><col><col><col></colgroup><thead><tr><th>' + E(t("rep.month")) + "</th><th>" + E(t("rx.hp.weeks")) + "</th><th>" + E(t("rx.hp.period")) + '</th><th class="n">' +
            E(t("rep.toPay")) + '</th><th class="n">' + E(t("rx.hp.acq")) + '</th><th class="n">' + E(t("rx.hp.taken")) + "</th></tr></thead><tbody>" + rows.join("") + "</tbody></table>" +
            (i === parts.length - 1 ? '<p class="note" style="margin-top:3mm">' + E(t("rx.hp.note", { from: String(from), to: String(to), hours: String(o.weeklyHours || 39) })) + "</p>" : "") + "</section>"));
    }

    /* Summary page of one technician (only the parts chosen) */
    function summaryPage(m, p) {
        const panels = [m.parts.chart ? chartPanel(p) : ""].filter(Boolean);
        const hp = m.parts.pay || m.parts.recovery ? hoursPages(m, p) : [];
        if (!m.parts.summary && !panels.length) return hp.concat(m.parts.recovery && yearsPanel(p) ? [page(m, "", p.user.name, yearsPanel(p))] : []);
        return [page(m, "", p.user.name, ident(p, m) + (m.parts.summary ? kpis(p.total) : "") +
            (panels.length ? '<div class="row3" style="grid-template-columns:repeat(' + panels.length + ',1fr)">' + panels.join("") + "</div>" : ""))].concat(hp, m.parts.recovery && yearsPanel(p) ? [page(m, "", p.user.name, yearsPanel(p))] : []);
    }

    /* 4.7.37: the two overtime columns hold "hours worked -> hours valued" (up to 20 characters): wider; the first column is a little wider too ("Noch nicht gesendet" in German) */
    const headRow = first => '<colgroup><col style="width:64mm">' + COLS.map(k => k === "ot25" || k === "ot50" ? '<col style="width:34mm">' : "<col>").join("") + "</colgroup><thead><tr><th>" + E(first) + "</th>" + COLS.map(k => '<th class="n">' + E(t(TITLES[k])) + "</th>").join("") + "</tr></thead>";
    const figures = r => COLS.map(k => '<td class="n' + (k === "result" && r[k] < 0 ? " neg" : "") + '">' + E(cellRow(k, r)) + "</td>").join("");
    const totalRow = total => '<tr class="tot"><td>' + E(t("rep.total")) + "</td>" + COLS.map(k => '<td class="n">' + E(cellRow(k, total)) + "</td>").join("") + "</tr>";

    /* Groups of rows ({ height, html }) cut into pages, never inside a group */
    function paginate(groups) {
        const pages = [[]];
        let used = HEAD;
        groups.forEach(g => {
            if (used + g.height > ROOM && pages[pages.length - 1].length) { pages.push([]); used = HEAD; }
            pages[pages.length - 1].push(g.html);
            used += g.height;
        });
        return pages;
    }

    /* 4.7.6: "Excel import" tag of a month ("all" / "some" of its weeks come from an imported file) */
    const importLabel = r => (r.imported === "all" ? t("week.imported") : r.imported === "some" ? t("week.importedPart") : "");
    const importTag = r => (r.imported ? ' <span class="st imp">' + E(importLabel(r)) + "</span>" : "");

    /* Monthly table of one technician, with or without the weeks */
    function tablePages(m, p) {
        const weeks = !!m.parts.weeks;
        const groups = p.rows.map((r, i) => {
            if (!weeks) return { height: MONTH, html: '<tr class="' + (i % 2 ? "alt" : "") + '"><td>' + E(cap(r.label)) + importTag(r) + "</td>" + figures(r) + "</tr>" };
            const rows = '<tr class="mrow"><td>' + E(cap(r.label)) + ' <span class="wn">' + E(t("rx.table.weeks", { n: String(r.weeks.length) })) + "</span>" + importTag(r) + "</td>" + figures(r) + "</tr>" +
                r.weeks.map(w => {
                    const s = ValidationPage.statusOf(w.record);
                    /* 4.7.6: an imported week has no validation of the app: no "not sent yet", only the Excel tag */
                    return '<tr class="wrow"><td><span class="arrow">↳</span>' + E(t("sum.weekShort") + w.week) + ' <span class="wd">' + E(Utils.dateDmy(w.from).slice(0, 5) + " → " + Utils.dateDmy(w.to).slice(0, 5)) +
                        "</span>" + (w.imported && !w.record ? "" : '<span class="st ' + s[1] + '">' + E(s[0]) + "</span>") + (w.imported ? '<span class="st imp">' + E(t("week.imported")) + "</span>" : "") + "</td>" + figures(w) + "</tr>";
                }).join("");
            return { height: MONTH_WEEKS + r.weeks.length * WEEK, html: rows };
        }).concat([{ height: TOTAL, html: totalRow(p.total) }]);
        const parts = paginate(groups);
        const title = t(weeks ? "rx.table.titleWeeks" : "rep.historyTitle", { period: m.period });
        return parts.map((rows, i) => page(m, t(weeks ? "rx.table.kickerWeeks" : "rx.table.kicker"), p.user.name,
            '<section class="tablesec"><h2>' + E(title) + " <small>" + E(p.user.name + (i ? " · " + t("rx.table.cont") : "")) + "</small></h2>" +
            '<table class="tbl' + (weeks ? " wk" : "") + '">' + headRow(t(weeks ? "rx.table.monthWeek" : "rep.month")) + "<tbody>" + rows.join("") + "</tbody></table>" +
            (i === parts.length - 1 ? '<p class="note" style="margin-top:3mm">' + E(t("rep.info") + (weeks ? " " + t("rx.table.weeksNote") : "") + (p.rows.some(r => r.imported) ? " " + t("rep.importNote") : "")) + "</p>" : "") + "</section>"));
    }

    /* Team table only: one line per technician */
    function teamPages(m) {
        const total = teamTotal(m);
        const groups = m.people.map((p, i) => ({ height: MONTH, html: '<tr class="' + (i % 2 ? "alt" : "") + '"><td>' + E(p.user.name) + "</td>" + figures(p.total) + "</tr>" }))
            .concat([{ height: TOTAL, html: totalRow(total) }]);
        const band = '<section class="ident"><div class="who"><span class="av">' + m.people.length + '</span><div><span class="kicker">' + E(t("rx.d.team")) + "</span><h1>" + E(m.who) + "</h1><p>" +
            E(m.people.map(p => p.user.name).join(", ")) + "</p></div></div></section>";
        return paginate(groups).map((rows, i) => page(m, t("rx.d.team"), m.who, (i ? "" : band + (m.parts.summary ? kpis(total) : "")) +
            '<section class="tablesec"><h2>' + E(t("rep.teamTitle", { period: m.period })) + "</h2>" +
            '<table class="tbl">' + headRow(t("admin.col.person")) + "<tbody>" + rows.join("") + "</tbody></table></section>"));
    }

    /* 4.7.37: payment sheet of the hours due (campaign tab, people allowed to pay): one page per technician, last page also holds the grand total */
    function payPages(m) {
        const ps = m.paySheet;
        if (!ps || !ps.people.length) return [];
        const total = ps.people.reduce((n, p) => n + (p.amount || 0), 0), last = ps.people.length - 1;
        return ps.people.map((p, i) => page(m, t("pay.sheetTitle"), p.user.name, '<div class="paysec"><p class="info">' + E(t("pay.sheetInfo", { date: Utils.dateDmy(ps.at), upTo: Utils.dateDmy(p.upTo || ps.at) })) +
            '</p><p class="pay-gross">' + E(t("pay.grossNote")) + "</p>" + PaySheet.personHtml(p) +
            (i === last && ps.people.length > 1 ? '<p class="pay-grand">' + E(t("pay.grandTotal")) + " : <strong>" + E(Utils.eur(total)) + "</strong></p>" : "") + "</div>"));
    }

    function html(m) {
        let pages = m.team ? teamPages(m) : [].concat.apply([], m.people.map(p => summaryPage(m, p).concat(m.parts.table ? tablePages(m, p) : [])));
        if (!pages.length) pages = teamPages(m);
        pages = pages.concat(payPages(m));
        pages = pages.map((x, i) => x.replace("%PAGE%", (i + 1) + " / " + pages.length));
        const base = typeof location !== "undefined" ? location.href.replace(/[#?].*$/, "").replace(/[^/]*$/, "") : "";
        return '<!DOCTYPE html><html lang="' + I18n.language() + '"><head><meta charset="UTF-8"><base href="' + E(base) + '"><title>' + E(m.fileBase) + "</title><style>" + CSS + "</style></head><body>" +
            pages.join("") + "</body></html>";
    }

    /* ---------------- Excel ---------------- */
    const num = v => Math.round(v * 100) / 100;
    const bold = v => ({ v, bold: true });
    function headSheet(m, p) {
        return [[bold(t("rx.d.kicker") + " — " + (p ? p.user.name : m.who) + " — " + m.period)], [t("export.printedOn"), printed(m)], []];
    }
    function summaryRows(p) {
        const g = p.year;
        return [[bold(t("rx.p.summary"))]].concat(XCOLS.map(k => [t(XTITLES[k] || TITLES[k]), num(p.total[k])])).concat([[]])
            .concat(g ? [[bold(t("rx.g.title", { year: String(g.year) }))], [t("rx.x.target"), num(g.target)], [t("rx.x.toDate", { date: Utils.dateDmy(g.end) }), num(g.targetToDate)],
                [t("rx.x.valued"), num(g.valued)], [t("rx.x.worked"), num(g.worked)], [t("rx.x.validated"), num(g.validated)], [t("rx.x.assimilated"), num(g.assimilated)],
                [t("rx.x.gap"), num(g.gap)], [t("rx.x.remaining"), num(g.remaining)], [t("rx.x.pct"), Math.round(g.pct * 1000) / 10], []] : [])
            .concat(p.balance ? [[t("rx.rec.balance") + " (" + Utils.dateDmy(p.balance.upTo) + ")", num(p.balance.available)], [t("leave.l.taken"), num(p.balance.taken)], [t("lb.r.requested"), num(p.balance.requested)], [t("lb.r.toValidateOut"), num(p.balance.bankPending)], []] : []);
    }
    function payRows(p) {
        return [[bold(t("rx.pay.title"))], [bold(t("rep.month")), bold(t("rep.toPay"))]].concat(p.rows.map(r => [cap(r.label), num(r.toPay)]))
            .concat([[bold(t("rep.total")), bold(num(p.total.toPay))], []]);
    }
    function recoveryRows(p) {
        return [[bold(t("rx.rec.title"))], [bold(t("rep.month")), bold(t("rep.result")), bold(t("rep.timeOff"))]].concat(p.rows.map(r => [cap(r.label), num(r.result), num(r.timeOff)]))
            .concat([[bold(t("rep.total")), bold(num(p.total.result)), bold(num(p.total.timeOff))], []]);
    }
    /* table rows + outline levels (weeks foldable under their month) */
    function tableRows(m, p) {
        const rows = [[bold(t(m.parts.weeks ? "rx.table.monthWeek" : "rep.month"))].concat(XCOLS.map(k => ({ v: t(XTITLES[k] || TITLES[k]), bold: true, wrap: true })))], levels = [0];
        p.rows.forEach(r => {
            const imp = importLabel(r) ? " · " + importLabel(r) : "";
            rows.push([m.parts.weeks ? bold(cap(r.label) + imp) : cap(r.label) + imp].concat(XCOLS.map(k => num(r[k])))); levels.push(0);
            if (m.parts.weeks) r.weeks.forEach(w => {
                rows.push(["   " + t("sum.weekShort") + w.week + " · " + Utils.dateDmy(w.from).slice(0, 5) + " → " + Utils.dateDmy(w.to).slice(0, 5) + (w.imported && !w.record ? "" : " · " + ValidationPage.statusOf(w.record)[0]) + (w.imported ? " · " + t("week.imported") : "")]
                    .concat(XCOLS.map(k => num(w[k])))); levels.push(1);
            });
        });
        rows.push([bold(t("rep.total"))].concat(XCOLS.map(k => bold(num(p.total[k]))))); levels.push(0);
        return { rows, levels };
    }
    const WIDTHS = [34].concat(XCOLS.map(() => 14));
    const offset = (levels, n) => new Array(n).fill(0).concat(levels);

    function workbook(m) {
        const sheets = [];
        const several = m.people.length > 1;
        if (m.team || several) {
            const total = teamTotal(m);
            sheets.push({ name: t("nav.team"), widths: WIDTHS, rows: headSheet(m).concat([[bold(t("admin.col.person"))].concat(XCOLS.map(k => ({ v: t(XTITLES[k] || TITLES[k]), bold: true, wrap: true })))])
                .concat(m.people.map(p => [p.user.name].concat(XCOLS.map(k => num(p.total[k])))))
                .concat([[bold(t("rep.total"))].concat(XCOLS.map(k => bold(num(total[k]))))]) });
        }
        if (!m.team) m.people.forEach(p => {
            const head = headSheet(m, p);
            if (several) {   /* one sheet per technician, the chosen parts one below the other */
                let rows = head.slice(), levels = [];
                if (m.parts.summary) rows = rows.concat(summaryRows(p));
                if (m.parts.pay) rows = rows.concat(payRows(p));
                if (m.parts.recovery) rows = rows.concat(recoveryRows(p));
                if (m.parts.table) { const tb = tableRows(m, p); levels = offset(tb.levels, rows.length); rows = rows.concat(tb.rows); }
                sheets.push({ name: p.user.name, widths: WIDTHS, rows, levels });
                return;
            }
            /* one technician: one sheet per part */
            if (m.parts.summary) sheets.push({ name: t("rx.p.summary"), widths: [34, 14], rows: head.concat(summaryRows(p)) });
            if (m.parts.pay) sheets.push({ name: t("rx.p.pay"), widths: [24, 18], rows: head.concat(payRows(p)) });
            if (m.parts.recovery) sheets.push({ name: t("rx.p.recovery"), widths: [24, 18, 18], rows: head.concat(recoveryRows(p)) });
            if (m.parts.table) { const tb = tableRows(m, p); sheets.push({ name: t("rx.p.table"), widths: WIDTHS, rows: head.concat(tb.rows), levels: offset(tb.levels, head.length) }); }
        });
        if (!sheets.length) sheets.push({ name: t("nav.reports"), widths: WIDTHS, rows: headSheet(m) });
        return Xlsx.create(sheets);
    }

    return { html, workbook };
})();
