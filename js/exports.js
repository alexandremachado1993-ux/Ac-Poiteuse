/* =============================================================
   exports.js — "Save as" and "Print" of the timesheet, for the
   displayed period (ISO week, or month).

   - Excel (.xlsx): 3 sheets → Summary (one column per week, one line per
     figure), Days (clocked − lunch = day total), Hours (entries);
   - HTML: standalone page (summary per week as a 2-column table, recap
     per day, then detail of the entries). The rules are in
     the separate REFERENCE DOCUMENT (explanations.js), not here;
   - PDF: prints that same document → choose "Save as PDF" in the
     browser's print window (a web app cannot produce a PDF on its
     own without a heavy library);
   - Print: same document;
   - CSV: re-importable format (hours-csv.js).
   Everything is written in the current language.

   "Month" period: entries from the 1st to the last day; summaries
   = weeks attached to the month by their Thursday (CONGER PAYER
   rule) — a week across two months may hold days of the other one.
   ============================================================= */

const Exports = (() => {
    "use strict";

    const E = Utils.escape;
    const t = I18n.t;
    const round = n => Math.round(n * 100) / 100;

    /* Name of the account in file names: "Damien Morvan" → "damien-morvan" */
    const nameSlug = () => Utils.simplify(Store.profile().name).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

    /* state = { mode, year, week, monthYear, month } (timesheet) — called in
       the context of the account shown (admin view: Store.withUser) */
    function period(state) {
        const p = periodOf(state);
        const slug = nameSlug();
        if (slug) p.fileName = p.fileName + "_" + slug;
        return p;
    }

    function periodOf(state) {
        if (state.mode === "week") {
            const mondayIso = Hours.mondayOf(state.year, state.week).toISOString().slice(0, 10);
            return {
                start: Utils.localDate(mondayIso).getTime(),
                end: Utils.localDate(Utils.addDays(mondayIso, 7)).getTime(),
                title: t("sheet.weekTitle", { n: state.week, from: Utils.dateDmy(mondayIso), to: Utils.dateDmy(Utils.addDays(mondayIso, 6)) }),
                fileName: t("export.filePrefix") + "_" + state.year + "_W" + Utils.pad(state.week),
                weeks: [{ year: state.year, week: state.week }]
            };
        }
        return {
            start: new Date(state.monthYear, state.month, 1).getTime(),
            end: new Date(state.monthYear, state.month + 1, 1).getTime(),
            title: Utils.monthName(state.month) + " " + state.monthYear,
            fileName: t("export.filePrefix") + "_" + state.monthYear + "-" + Utils.pad(state.month + 1),
            weeks: Hours.weeksOfMonth(state.monthYear, state.month)
        };
    }

    function entriesOf(p) {
        return Store.entries().filter(e => e.end != null && e.start >= p.start && e.start < p.end).sort((a, b) => a.start - b.start);
    }

    function summaries(p) {
        const entries = Store.entries();
        const settings = Store.settings();
        const now = Date.now();
        return p.weeks.map(w => {
            const sheet = Segments.weekSheet(w.year, w.week, entries, settings, now);
            return { w, sheet, s: Hours.weekSummary(sheet) };
        });
    }

    /* Summary of a week (2.5): one [label key, value in hours] per line, in the
       order of reading — clocked → lunch → worked → credited → done → goal → result */
    function summaryLines(x) {
        const s = x.s, c = s.counters, cr = s.credits;
        return [
            ["sum.clocked", c.clocked], ["sum.lunch", -c.lunch], ["sum.breaks", -c.breaks], ["sum.worked", s.worked],
            ["sum.leave", cr.leave], ["sum.timeOff", cr.timeOff], ["sum.holiday", cr.holiday],
            ["sum.done", s.done], ["sum.goal", s.goal], ["sum.toRecover", s.toRecover],
            ["sum.ot25raw", s.overtime.h25], ["sum.ot25", s.overtime.v25], ["sum.ot50raw", s.overtime.h50], ["sum.ot50", s.overtime.v50],
            ["sum.night", c.night], ["sum.premiumNight", s.premiumNight],
            ["sum.holidayWorked", c.holidayWorked], ["sum.premiumHoliday", s.premiumHoliday], ["sum.sunday", c.sunday]
        ];
    }

    const weekLabel = x => t("sum.weekShort") + x.w.week + " " + x.w.year + " (" + Utils.dateDmy(x.sheet.days.monday.iso) +
        " → " + Utils.dateDmy(x.sheet.days.sunday.iso) + ")";

    /* Per-day recap: date, clocked, lunch, day total, night (request 2.5) */
    function dayRows(p) {
        const out = [];
        summaries(p).forEach(x => Hours.DAYS.forEach(k => {
            const j = x.sheet.days[k];
            const b = j.summary;
            const clocked = Object.keys(b.byCategory).reduce((sum, c) => sum + b.byCategory[c], 0) / 3600000;
            if (clocked <= 0 || j.iso < Utils.isoLocal(p.start) || j.iso >= Utils.isoLocal(p.end)) return;
            out.push([Utils.dayName(j.iso) + " " + Utils.dateDmy(j.iso), round(clocked), round((b.byCategory.lunch || 0) / 3600000), round(j.hours), round(j.night)]);
        }));
        return out;
    }
    const DAY_KEYS = ["export.col.date", "sheet.col.clocked", "sheet.col.lunch", "sheet.col.dayTotal", "sheet.col.night"];

    /* ---------------- Excel ---------------- */

    function xlsx(p) {
        const settings = Store.settings();
        const entries = entriesOf(p);
        const weeks = summaries(p);
        const header = [[{ v: t("export.docTitle", { period: p.title }), bold: true }],
            [t("export.employee"), Store.profile().name || ""], [t("export.printedOn"), Utils.dateTime(Date.now())], []];
        /* Summary: one column per week, one line per figure */
        const lineKeys = weeks.length ? summaryLines(weeks[0]).map(l => l[0]) : [];
        const summaryRows = [[{ v: "" }].concat(weeks.map(x => ({ v: weekLabel(x), bold: true, wrap: true })))]
            .concat(lineKeys.map((key, i) => [t(key)].concat(weeks.map(x => round(summaryLines(x)[i][1])))));
        const bytes = Xlsx.create([
            { name: t("export.sheetSummary"), widths: [42].concat(weeks.map(() => 24)), rows: header.concat(summaryRows) },
            { name: t("export.sheetDays"), widths: [26, 12, 12, 12, 12],
              rows: header.concat([DAY_KEYS.map(k => ({ v: t(k), bold: true }))], dayRows(p)) },
            { name: t("export.sheetHours"), widths: [12, 8, 8, 12, 28, 12, 30, 10, 16, 10],
              rows: header.concat([HoursCsv.columns().map(v => ({ v, bold: true }))], entries.map(e => HoursCsv.rowOf(e, settings))) }
        ]);
        Utils.download(bytes, p.fileName + ".xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        return entries.length;
    }

    /* ---------------- HTML document (HTML, PDF, print) ---------------- */

    /* 4.7.55: layout "A + D" validated on mock-up (14/12/2026): identity block + state of the week, synthesis in cards,
       recap per day (with Pauses and a Total), detail grouped by day, empty columns hidden. One block per week;
       the month adds a month summary table on top. HTML, PDF and print share it. */
    const DOCUMENT_CSS =
        "body{font:clamp(13px,.45vw + 9px,16px)/1.45 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#111;margin:0 auto;max-width:1100px;padding:24px clamp(14px,3vw,48px)}" +
        "h1{font-size:20px;margin:0;color:#111D2D}h2{font-size:11.5px;text-transform:uppercase;letter-spacing:.06em;color:#6b7280;margin:18px 0 6px}" +
        ".title{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 10px}" +
        ".empl{display:grid;grid-template-columns:1.2fr 1fr 1.2fr;border:1px solid #d1d5db;border-radius:8px;overflow:hidden;margin-bottom:6px}" +
        ".empl div{padding:6px 10px;border-right:1px solid #d1d5db}.empl div:last-child{border-right:0}.empl small{display:block;color:#6b7280;font-size:.82em}" +
        ".scroll{overflow-x:auto}table{width:100%;border-collapse:collapse}thead{display:table-header-group}" +
        "th{background:#f3f4f6;color:#374151;font-size:.85em;text-align:left;padding:5px 7px;border-bottom:1px solid #d1d5db}" +
        "td{padding:5px 7px;border-bottom:1px solid #eceae6;vertical-align:top;white-space:nowrap}td.wrap{white-space:normal}.num{text-align:right;font-variant-numeric:tabular-nums}" +
        "tbody.day{break-inside:avoid}tr.dayrow td{background:#f8f7f5;font-weight:700;color:#111D2D;border-top:1px solid #d9d6d0}" +
        "tr.off td{background:#faf7ef;color:#6b5a2a}tr.tot td{font-weight:800;border-top:2px solid #111D2D;background:#fafafa}" +
        ".badge{display:inline-block;padding:1px 8px;border-radius:999px;font-size:.85em;font-weight:700;white-space:nowrap}" +
        ".b-ok{background:#dcfce7;color:#166534}.b-no{background:#e5e7eb;color:#4b5563}.b-warn{background:#fef3c7;color:#92400e}.b-info{background:#e0e7ff;color:#3730a3}.b-bad{background:#fee2e2;color:#991b1b}" +
        ".dot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px;background:var(--c,#999)}" +
        ".k-work{--c:#111D2D}.k-travel{--c:#5b7ca8}.k-meeting{--c:#801f35}.k-break{--c:#b8b3ab}.k-lunch{--c:#9ca3af}.k-training{--c:#6b8e5a}.k-home{--c:#8a6bb0}.k-other{--c:#c2a15a}" +
        ".sumgrid{display:grid;grid-template-columns:1fr 1fr;gap:12px}.card{border:1px solid #e5e7eb;border-radius:10px;padding:10px 12px}" +
        ".card h3{margin:0 0 6px;font-size:.82em;text-transform:uppercase;letter-spacing:.05em;color:#6b7280}" +
        ".line{display:flex;justify-content:space-between;gap:10px;padding:3px 0;border-bottom:1px dashed #eceae6}.line:last-child{border-bottom:0}.line.strong{font-weight:800;color:#111D2D}" +
        ".line .v{font-variant-numeric:tabular-nums;white-space:nowrap}.neg{color:#991b1b}.pos{color:#166534}" +
        ".extras{margin-top:12px}.extras .in{display:grid;grid-template-columns:1fr 1fr;column-gap:24px}" +
        ".wk{margin-top:22px;padding-top:6px;border-top:2px solid #111D2D}.wk h1{font-size:16px}.info{color:#555}.foot{margin-top:12px;color:#6b7280;font-size:.85em}" +
        "@media (max-width:600px){.sumgrid,.extras .in{grid-template-columns:1fr}.empl{grid-template-columns:1fr}.empl div{border-right:0;border-bottom:1px solid #d1d5db}.empl div:last-child{border-bottom:0}.hide-s{display:none}th,td{padding:5px 4px}table{font-size:.92em}.badge{padding:0 6px}.dot{margin-right:4px}td.d1{white-space:normal}}" +
        "@page{margin:14mm}@media print{body{padding:0;max-width:none}h2{break-after:avoid}.scroll{overflow:visible}}";

    const minOf = ts => Math.floor(ts / 60000);   /* the clock shows HH:MM without the seconds: durations are taken between the SHOWN times */
    const hmMin = m => Utils.hm(m * 60000);
    const STATUS_BADGE = { neutral: "no", warning: "warn", info: "info", success: "ok", danger: "bad" };
    const lineHtml = (label, value, cls) => '<div class="line' + (cls === "s" ? " strong" : "") + '"><span>' + E(label) + '</span><span class="v' +
        (cls === "n" ? " neg" : cls === "p" ? " pos" : "") + '">' + E(value) + "</span></div>";

    /* One day: lines = pieces of the day (same split as the totals), durations between the displayed times,
       so that the lines add up exactly; Clocked - Lunch - Breaks = Day (the home cap is subtracted as in Segments.day) */
    function dayModel(j, settings) {
        const s = j.summary;
        const running = s.pieces.some(pc => pc.entry.end == null);
        const lines = s.pieces.filter(pc => pc.entry.end != null).map(pc => {
            const e = pc.entry, row = HoursCsv.rowOf(e, settings);
            return { from: Utils.clock(pc.start), to: Utils.clock(pc.end), key: e.category, cat: Segments.label(e.category), client: row[4], line: row[5], note: row[6], origin: row[9],
                min: minOf(pc.end) - minOf(pc.start), counted: Segments.isCounted(e.category, settings) };
        });
        const sum = f => lines.filter(f).reduce((n, l) => n + l.min, 0);
        const clocked = sum(() => true), lunch = sum(l => l.key === "lunch"), breaks = sum(l => !l.counted && l.key !== "lunch");
        const cap = (Number(Store.org().homeWorkHours) || 0) * 3600000, home = s.byCategory.home || 0;
        const excess = home > cap ? Math.round((home - cap) / 60000) : 0;
        return { iso: j.iso, lines, running, clocked, lunch, breaks, day: Math.max(0, clocked - lunch - breaks - excess), night: j.night };
    }

    /* Day without clocking: holiday or approved absence (Monday → Friday) */
    function offLabel(iso) {
        const d = Utils.utcDate(iso), wd = d.getUTCDay();
        if (wd === 0 || wd === 6) return "";
        if (Holidays.isHoliday(d)) return t("dash.cal.holiday") + " · " + Holidays.name(d);
        const a = Store.absencesOn(iso)[0];
        return a ? t(UI.LEAVE_TYPE_KEYS[a.type] || "leave.type.other") : "";
    }

    function weekBlock(x, p, compact, cols) {
        const settings = Store.settings();
        const L = {};
        summaryLines(x).forEach(l => { L[l[0]] = l[1]; });
        const has = k => Math.abs(L[k]) > 1e-9;
        const s = x.s, credits = has("sum.leave") || has("sum.timeOff") || has("sum.holiday");
        const days = [];
        let rounding = false, running = false;
        Hours.DAYS.forEach(k => {
            const j = x.sheet.days[k];
            if (j.iso < Utils.isoLocal(p.start) || j.iso >= Utils.isoLocal(p.end)) return;
            const m = dayModel(j, settings);
            if (m.running) running = true;
            if (m.lines.length) days.push(m);
            else { const off = offLabel(j.iso); if (off) days.push({ iso: j.iso, off }); }
        });
        const dayName = iso => Utils.dayName(iso) + " " + Utils.dateDmy(iso);
        const mine = days.filter(d => !d.off);
        const tot = mine.reduce((a, d) => ({ clocked: a.clocked + d.clocked, lunch: a.lunch + d.lunch, breaks: a.breaks + d.breaks, day: a.day + d.day, night: a.night + d.night }), { clocked: 0, lunch: 0, breaks: 0, day: 0, night: 0 });
        if (Math.abs(tot.day - Math.round(s.worked * 60)) > 0 && p.weeks.length === 1) rounding = true;
        if (Math.abs(tot.day - Math.round(s.worked * 60)) > 0) rounding = true;
        const nightCol = mine.some(d => d.night > 1e-9);
        const st = Store.weekValidation(null, x.w.year, x.w.week), sv = ValidationPage.statusOf(st);
        const money = v => (v < 0 ? "−" : "") + hmMin(Math.abs(v)).replace("−", "");
        const gapV = L["sum.toRecover"], gapLine = s.complete
            ? lineHtml(t("export.gap"), (gapV > 1e-9 ? "+" : "") + Utils.hours(gapV), gapV < -1e-9 ? "n" : gapV > 1e-9 ? "p" : "s")
            : lineHtml(t("sum.toRecover"), Countdown.text(gapV), "s");
        const left = lineHtml(t("sum.clocked"), Utils.hours(L["sum.clocked"])) + (has("sum.lunch") ? lineHtml(t("sum.lunch"), Utils.hours(L["sum.lunch"])) : "") +
            (has("sum.breaks") ? lineHtml(t("sum.breaks"), Utils.hours(L["sum.breaks"])) : "") + lineHtml(t("sum.worked"), Utils.hours(L["sum.worked"]), "s") +
            ["sum.leave", "sum.timeOff", "sum.holiday"].filter(has).map(k => lineHtml(t(k), "+" + Utils.hours(L[k]))).join("") + (credits ? lineHtml(t("sum.done"), Utils.hours(L["sum.done"]), "s") : "");
        const right = lineHtml(t("sum.goal"), Utils.hours(L["sum.goal"])) + gapLine;
        const EXTRA = ["sum.ot25raw", "sum.ot25", "sum.ot50raw", "sum.ot50", "sum.night", "sum.premiumNight", "sum.holidayWorked", "sum.premiumHoliday", "sum.sunday"].filter(has);
        const extras = EXTRA.length ? '<div class="card extras"><h3>' + E(t("export.card.premiums")) + '</h3><div class="in">' + EXTRA.map(k => lineHtml(t(k), Utils.hours(L[k]))).join("") + "</div></div>" : "";
        const recap = days.length
            ? '<div class="scroll"><table><thead><tr><th>' + E(t("export.col.date")) + '</th><th class="num">' + E(t("sheet.col.clocked")) + '</th><th class="num">' + E(t("sheet.col.lunch")) + '</th><th class="num">' +
              E(t("export.col.breaks")) + '</th><th class="num">' + E(t("sheet.col.dayTotal")) + "</th>" + (nightCol ? '<th class="num hide-s">' + E(t("sheet.col.night")) + "</th>" : "") + "</tr></thead><tbody>" +
              days.map(d => d.off ? '<tr class="off"><td class="d1">' + E(dayName(d.iso)) + '</td><td colspan="' + (nightCol ? 5 : 4) + '">' + E(d.off) + "</td></tr>"
                  : '<tr><td class="d1">' + E(dayName(d.iso)) + '</td><td class="num">' + hmMin(d.clocked) + '</td><td class="num">' + (d.lunch ? "−" + hmMin(d.lunch) : "—") + '</td><td class="num">' + (d.breaks ? "−" + hmMin(d.breaks) : "—") +
                    '</td><td class="num"><strong>' + hmMin(d.day) + "</strong></td>" + (nightCol ? '<td class="num hide-s">' + (d.night > 1e-9 ? Utils.hours(d.night) : "—") + "</td>" : "") + "</tr>").join("") +
              '<tr class="tot"><td>' + E(t("export.total")) + '</td><td class="num">' + hmMin(tot.clocked) + '</td><td class="num">' + (tot.lunch ? "−" + hmMin(tot.lunch) : "—") + '</td><td class="num">' + (tot.breaks ? "−" + hmMin(tot.breaks) : "—") +
              '</td><td class="num">' + hmMin(tot.day) + "</td>" + (nightCol ? '<td class="num hide-s">' + (tot.night > 1e-9 ? Utils.hours(tot.night) : "—") + "</td>" : "") + "</tr></tbody></table></div>"
            : '<p class="info">' + E(t("export.noEntries")) + "</p>";
        if (compact && !days.length) return { html: '<section class="wk"><div class="title"><h1>' + E(t("sum.week") + " " + x.w.week + " · " + Utils.dateDmy(x.sheet.days.monday.iso).slice(0, 5) + " → " + Utils.dateDmy(x.sheet.days.sunday.iso).slice(0, 5)) +
            '</h1><span class="badge b-' + (STATUS_BADGE[sv[1]] || "no") + '">' + E(sv[0]) + '</span></div><p class="info">' + E(t("export.noEntries")) + "</p></section>", rounding: false, running: false, partial: false };
        const colspan = 3 + cols.length;
        const detail = mine.length
            ? '<div class="scroll"><table><thead><tr><th>' + E(t("export.col.time")) + "</th><th>" + E(HoursCsv.columns()[3]) + "</th>" + cols.map(c => "<th>" + E(HoursCsv.columns()[c]) + "</th>").join("") +
              '<th class="num">' + E(t("export.col.duration")) + "</th><th>" + E(HoursCsv.columns()[8]) + "</th></tr></thead>" +
              mine.map(d => '<tbody class="day"><tr class="dayrow"><td colspan="' + (colspan - 1) + '">' + E(dayName(d.iso)) + '</td><td class="num">' + E(t("export.dayOf", { v: hmMin(d.day) })) + "</td></tr>" +
                  d.lines.map(l => "<tr><td>" + l.from + " – " + l.to + '</td><td><span class="dot k-' + E(l.key) + '"></span>' + E(l.cat) + "</td>" +
                      cols.map(c => '<td class="wrap">' + E([null, null, null, null, l.client, l.line, l.note, null, null, l.origin][c]) + "</td>").join("") +
                      '<td class="num">' + hmMin(l.min) + '</td><td><span class="badge ' + (l.counted ? "b-ok" : "b-no") + '">' + E(t(l.counted ? "export.paid" : "export.unpaid")) + "</span></td></tr>").join("") + "</tbody>").join("") +
              '<tbody><tr class="tot"><td colspan="' + (colspan - 1) + '">' + E(t("export.totalWorked")) + '</td><td class="num">' + hmMin(tot.day) + "</td><td></td></tr></tbody></table></div>"
            : '<p class="info">' + E(t("export.noEntries")) + "</p>";
        const mon = x.sheet.days.monday.iso, sun = x.sheet.days.sunday.iso;
        const partial = mon < Utils.isoLocal(p.start) || sun >= Utils.isoLocal(p.end);
        const title = compact ? t("sum.week") + " " + x.w.week + " · " + Utils.dateDmy(mon).slice(0, 5) + " → " + Utils.dateDmy(sun).slice(0, 5) : t("export.h1.week", { n: x.w.week });
        return { html: (compact ? '<section class="wk">' : "") + '<div class="title"><h1>' + E(title) + '</h1><span class="badge b-' + (STATUS_BADGE[sv[1]] || "no") + '">' + E(sv[0]) + "</span></div>" +
            (compact ? "" : '<div class="empl"><div><small>' + E(t("export.employee")) + "</small><b>" + E(Store.profile().name || "—") + "</b></div><div><small>" + E(t("sum.week")) + "</small><b>" + x.w.week + " · " + x.w.year +
                "</b></div><div><small>" + E(t("export.id.period")) + "</small><b>" + E(Utils.dateDmy(mon) + " → " + Utils.dateDmy(sun)) + "</b></div></div>") +
            "<h2>" + E(t("export.sheetSummary")) + '</h2><div class="sumgrid"><div class="card"><h3>' + E(t("export.card.hours")) + "</h3>" + left + '</div><div class="card"><h3>' + E(t("export.card.goal")) + "</h3>" + right + "</div></div>" + extras +
            "<h2>" + E(t("export.days")) + "</h2>" + recap + "<h2>" + E(t("export.detail")) + "</h2>" + detail + (compact ? "</section>" : ""), rounding, running, partial };
    }

    function documentHtml(p) {
        const settings = Store.settings();
        const name = Store.profile().name;
        const entries = entriesOf(p);
        const title = t("export.docTitle", { period: p.title });
        const weeks = summaries(p);
        const month = p.weeks.length > 1 || !/^\d+$/.test(String(p.weeks.length)) || p.fileName.indexOf("_W") < 0;
        /* optional columns (Client, Line, Note, Origin): only those with a value in the period */
        const colHas = c => entries.some(e => HoursCsv.rowOf(e, settings)[c]);
        const cols = [4, 5, 6, 9].filter(colHas);
        const hidden = [4, 5, 6, 9].filter(c => cols.indexOf(c) < 0).map(c => HoursCsv.columns()[c]);
        const blocks = weeks.map(x => weekBlock(x, p, month, cols));
        const flag = k => blocks.some(b => b[k]);
        let top = "";
        if (month) {
            const sums = weeks.map(x => ({ x, c: x.s.counters }));
            const tot = sums.reduce((a, o) => ({ clocked: a.clocked + o.c.clocked, ded: a.ded + o.c.lunch + o.c.breaks, worked: a.worked + o.x.s.worked, gap: a.gap + (o.x.s.complete ? o.x.s.toRecover : 0) }), { clocked: 0, ded: 0, worked: 0, gap: 0 });
            /* the gap only counts for completed weeks: a week still running or not started has no result yet */
            const gap = (v, done) => done === false ? '<td class="num">—</td>' : '<td class="num ' + (v < -1e-9 ? "neg" : v > 1e-9 ? "pos" : "") + '">' + (v > 1e-9 ? "+" : "") + Utils.hours(v) + "</td>";
            top = '<div class="empl"><div><small>' + E(t("export.employee")) + "</small><b>" + E(name || "—") + "</b></div><div><small>" + E(t("export.id.month")) + "</small><b>" + E(p.title) + "</b></div><div><small>" + E(t("export.id.weeks")) + "</small><b>" +
                (weeks.length ? "S" + weeks[0].w.week + (weeks.length > 1 ? " → S" + weeks[weeks.length - 1].w.week : "") : "—") + "</b></div></div>" +
                "<h2>" + E(t("export.m.title")) + '</h2><div class="scroll"><table><thead><tr><th>' + E(t("sum.week")) + '</th><th class="hide-s">' + E(t("export.id.period")) + '</th><th class="num">' + E(t("export.m.clocked")) + '</th><th class="num">' + E(t("export.m.deducted")) +
                '</th><th class="num">' + E(t("export.m.worked")) + '</th><th class="num">' + E(t("export.gap")) + "</th></tr></thead><tbody>" +
                sums.map(o => "<tr><td><b>S" + o.x.w.week + '</b></td><td class="hide-s">' + E(Utils.dateDmy(o.x.sheet.days.monday.iso).slice(0, 5) + " → " + Utils.dateDmy(o.x.sheet.days.sunday.iso).slice(0, 5)) + '</td><td class="num">' + Utils.hours(o.c.clocked) + '</td><td class="num">' +
                    (o.c.lunch + o.c.breaks > 1e-9 ? "−" + Utils.hours(o.c.lunch + o.c.breaks) : "—") + '</td><td class="num">' + Utils.hours(o.x.s.worked) + "</td>" + gap(o.x.s.toRecover, !!o.x.s.complete) + "</tr>").join("") +
                '<tr class="tot"><td>' + E(t("export.m.total")) + '</td><td class="hide-s"></td><td class="num">' + Utils.hours(tot.clocked) + '</td><td class="num">' + (tot.ded > 1e-9 ? "−" + Utils.hours(tot.ded) : "—") + '</td><td class="num">' + Utils.hours(tot.worked) + "</td>" + gap(tot.gap) + "</tr></tbody></table></div>";
        }
        const notes = [hidden.length && entries.length ? t("export.note.hidden", { list: hidden.join(", ") }) : "", flag("rounding") ? t("export.note.round") : "", month && flag("partial") ? t("export.note.partWeek") : "",
            flag("running") ? t("export.note.running") : ""].filter(Boolean);
        return '<!DOCTYPE html><html lang="' + I18n.language() + '"><head><meta charset="UTF-8">' +
            '<meta name="viewport" content="width=device-width,initial-scale=1">' +
            "<title>" + E(title) + "</title><style>" + DOCUMENT_CSS + Brand.CSS + "</style></head><body>" + Brand.headerHtml() +
            (month ? '<div class="title"><h1>' + E(title) + "</h1></div>" : "") + top + blocks.map(b => b.html).join("") +
            (notes.length ? '<div class="foot">' + notes.map(E).join(" ") + "</div>" : "") + "</body></html>";
    }

    /* 4.7.14: a table (head + rows) out as PDF (print), Excel or CSV; every file carries the company header / logo */
    function tableOut(format, o) {
        const file = o.fileBase;
        const bold = v => ({ v, bold: true });
        if (format === "csv") { Utils.download(Utils.toCsv([o.head].concat(o.rows)), file + ".csv", "text/csv;charset=utf-8"); return; }
        if (format === "xlsx") {
            const num = v => (typeof v === "string" && /^-?\d+([.,]\d+)?$/.test(v) ? Number(v.replace(",", ".")) : v);
            const bytes = Xlsx.create([{ name: String(o.title).slice(0, 31), widths: o.head.map((h, i) => (i === 0 ? 30 : Math.max(12, Math.min(40, String(h).length + 4)))),
                rows: [[bold(o.title)], [t("export.printedOn"), Utils.dateTime(Date.now())], [], o.head.map(bold)].concat(o.rows.map(r => r.map(num))) }]);
            Utils.download(bytes, file + ".xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
            return;
        }
        const css = "body{font:12px/1.4 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#111;margin:20px}h1{font-size:18px;margin:0 0 8px}" +
            "table{width:100%;border-collapse:collapse}th,td{border:1px solid #ccc;padding:3px 5px;text-align:left;vertical-align:top}th{background:#f2f2f2}tr{break-inside:avoid}" +
            "@page{size:A4 landscape;margin:12mm}@media print{body{margin:0}}";
        Utils.printHtml('<!DOCTYPE html><html lang="' + I18n.language() + '"><head><meta charset="UTF-8"><title>' + E(o.title) + "</title><style>" + css + Brand.CSS + "</style></head><body>" +
            Brand.headerHtml() + "<h1>" + E(o.title) + "</h1><table><thead><tr>" + o.head.map(h => "<th>" + E(h) + "</th>").join("") + "</tr></thead><tbody>" +
            o.rows.map(r => "<tr>" + r.map(c => "<td>" + E(c) + "</td>").join("") + "</tr>").join("") + "</tbody></table></body></html>");
    }

    function html(p) {
        Utils.download(documentHtml(p), p.fileName + ".html", "text/html;charset=utf-8");
        return entriesOf(p).length;
    }

    /* Prints the document in an invisible frame (print or PDF). */
    function print(p) {
        Utils.printHtml(documentHtml(p));
        return entriesOf(p).length;
    }

    function csv(p) {
        return HoursCsv.exportCsv(entriesOf(p), p.fileName);
    }

    const FORMATS = {
        xlsx: { label: "export.fmt.xlsx", run: xlsx, message: "export.msg.xlsx" },
        pdf: { label: "export.fmt.pdf", run: print, message: "export.msg.pdf" },
        html: { label: "export.fmt.html", run: html, message: "export.msg.html" },
        csv: { label: "export.fmt.csv", run: csv, message: "export.msg.csv" }
    };

    return { period, entriesOf, summaries, documentHtml, xlsx, html, print, csv, tableOut, FORMATS };
})();
