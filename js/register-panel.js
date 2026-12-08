/* =============================================================
   register-panel.js — 4.8: import of the managers' Excel register for the WHOLE team.
   Every register tab goes to the account of the person named in the tab
   ("2026 - Alexandre OK" → Alexandre). Nothing is written before "Validate".
   Used by the Team page (button in the header) and by the individual hours sheet.
   Right: "timeclock.import" (team lead, quality manager, director) — and only for the
   technicians the importer can see.
   ============================================================= */

const RegisterPanel = (() => {
    "use strict";
    const E = Utils.escape;
    const t = I18n.t;
    let multi = null;                 /* { items: [{ sheet, userId, name, analysis }], skipped: [tab names] } */
    let message = { cls: "", text: "" };
    let result = null;                /* results of the last import, shown until the next one */
    let onChange = null;              /* called after a change of state (the page redraws its box) */
    let mirror = null;                /* 4.9: faithful copy being imported: { raw, name, size, analysis, current } */
    let mirrorOut = null;             /* 4.9: outcome of the last copy: conformity report */
    let viewer = null;                /* 4.9: the stored register being browsed: { snap, sheet, page } */
    const PAGE = 40;

    const can = () => Permissions.can("timeclock.import");

    /* The ONLY technician (visible to the importer) whose first name is a word of the tab name; none or two → null */
    function personOf(sheetName) {
        const me = Store.currentUserId();
        const tab = Utils.simplify(sheetName);
        const words = tab.split(/[^a-z0-9]+/);
        const found = Store.users().filter(u => u.role === "technician" && u.accountStatus !== "disabled" && Permissions.canSeeUser(me, u.id) &&
            words.indexOf(Utils.simplify(String(u.name).split(/\s+/)[0])) >= 0);
        return found.length === 1 ? found[0] : null;
    }

    /* Reads nothing, writes nothing: who gets what */
    function plan(sheets) {
        const items = [], skipped = [];
        sheets.forEach(sheet => {
            const who = personOf(sheet.name);
            if (who) items.push({ sheet, userId: who.id, name: who.name, analysis: Store.withUser(who.id, () => RegisterImport.analyse(sheet)) });
            else skipped.push(sheet.name);
        });
        return { items, skipped };
    }

    /* 4.9: own clockings on days the register covers — asks whether the register is the reference for them (validated weeks included) */
    function liveHtml(l) {
        const wk = a => a.map(n => t("tc.weekShort", { n })).join(", ");
        return '<div class="reg-warn block"><p>' + (l.entries ? "<b>" + E(t("reg.pv.live", { n: l.entries, days: l.days })) + "</b> " + E(t("reg.pv.liveWeeks", { weeks: wk(l.weeks) })) : "") +
            (l.changed.length ? " " + E(t("reg.pv.liveChanged", { weeks: wk(l.changed.sort((a, b) => a - b)) })) : "") +
            (l.validated.length ? " " + E(t("reg.pv.liveValidated", { weeks: wk(l.validated) })) : "") + '</p><label class="check"><input type="checkbox" data-live checked> ' +
            E(t("reg.pv.liveCheck")) + "</label></div>";
    }

    function tableHtml(m) {
        const D = Utils.dateDmy, H = min => Utils.hm(min * 60000);
        const worth = m.items.some(x => x.analysis.days || x.analysis.timeOff || x.analysis.leave || x.analysis.stale || x.analysis.replaced);
        const rows = m.items.map(x => { const a = x.analysis;
            return "<tr><td>" + E(x.sheet.name) + "</td><td><b>" + E(x.name) + '</b></td><td class="n">' + a.days + '</td><td class="n">' + H(a.work + a.travel) +
                '</td><td class="n">' + (a.timeOff + (a.leave || 0)) + '</td><td class="n">' + a.toCheck.length + '</td><td class="n">' + a.duplicates + "</td><td>" +
                E(a.fileFrom ? D(a.fileFrom) + " → " + D(a.fileTo) : "—") + "</td></tr>"; }).join("");
        return '<div class="reg-preview"><h3>' + E(t("reg.multi.title")) + '</h3><p class="info">' + E(t("reg.pv.nothingSaved")) + "</p>" +
            '<div class="scroll"><table class="table reg-months"><thead><tr><th>' + E(t("reg.multi.col.sheet")) + "</th><th>" + E(t("reg.multi.col.person")) + '</th><th class="n">' +
            E(t("reg.pv.colDays")) + '</th><th class="n">' + E(t("reg.pv.hours")) + '</th><th class="n">' + E(t("reg.multi.col.absences")) + '</th><th class="n">' + E(t("sheet.toCheck")) +
            '</th><th class="n">' + E(t("reg.pv.duplicates")) + "</th><th>" + E(t("reg.multi.col.period")) + "</th></tr></thead><tbody>" + rows + "</tbody></table></div>" +
            (m.items.some(x => x.analysis.live && (x.analysis.live.entries || x.analysis.live.changed.length)) ? m.items.filter(x => x.analysis.live.entries || x.analysis.live.changed.length).map(x => "<p><b>" + E(x.name) + "</b></p>" + liveHtml(x.analysis.live)).join("") : "") +
            mirrorPreviewHtml() +
            (m.skipped.length ? '<p class="reg-warn">' + E(t("reg.multi.skipped", { names: m.skipped.join(", ") })) + "</p>" : "") +
            '<div class="actions"><button type="button" class="button primary" data-regpanel="confirm"' + (worth ? "" : " disabled") + ">" +
            UI.icon("check") + E(t("reg.multi.confirm")) + '</button><button type="button" class="button secondary" data-regpanel="cancel">' + E(t("common.cancel")) + "</button></div></div>";
    }

    /* ---------- 4.9: faithful copy of the 4 sheets (RegisterMirror) ---------- */
    async function loadMirror(buffer, name) {
        mirror = null; mirrorOut = null;
        let raw;
        try { raw = await XlsxReader.readRaw(buffer); } catch (e) { mirror = { failed: true }; return mirror; }   /* the whole-workbook import is then refused (mirrorProblem) */
        const analysis = RegisterMirror.analyse(raw, name);
        let current = null;
        try { current = RegisterMirror.available() ? await RegisterMirror.current() : null; } catch (e) { current = null; }
        mirror = { raw, name, size: buffer.byteLength, analysis, current, stored: RegisterMirror.available() };
        return mirror;
    }
    const mirrorProblem = () => !mirror ? "" : mirror.failed ? t("reg.errRead") : !mirror.stored ? t("reg.mir.nostore") : mirror.analysis.blocked ? t("reg.mir.blocked", { names: mirror.analysis.missing.join(", ") }) : "";
    const clearMirror = () => { mirror = null; };

    function mirrorPreviewHtml() {
        if (!mirror || mirror.failed) return "";
        const a = mirror.analysis, n = x => String(x);
        const rows = a.sheets.map(s => "<tr><td>" + E(s.name) + "</td>" + (s.missing ? '<td colspan="4" class="negative">—</td>' : '<td class="n">' + n(s.cells) + '</td><td class="n">' + n(s.formulas) + '</td><td class="n">' + s.rows + " × " + s.cols +
            '</td><td class="n">' + s.anomalies.length + "</td>") + "</tr>").join("");
        return '<div class="reg-mirror"><h4>' + E(t("reg.mir.title")) + '</h4><p class="info">' + E(t("reg.mir.intro")) + "</p>" +
            '<div class="scroll"><table class="table reg-months"><thead><tr><th>' + E(t("reg.mir.col.sheet")) + '</th><th class="n">' + E(t("reg.mir.col.cells")) + '</th><th class="n">' + E(t("reg.mir.col.formulas")) +
            '</th><th class="n">' + E(t("reg.mir.col.size")) + '</th><th class="n">' + E(t("reg.mir.col.ref")) + "</th></tr></thead><tbody>" + rows + "</tbody></table></div>" +
            (a.ignored.length ? '<p class="info">' + E(t("reg.mir.ignored", { names: a.ignored.map(x => x.name).join(", ") })) + "</p>" : "") +
            (a.anomalies.length ? '<p class="reg-warn">' + E(t("reg.mir.anom", { n: a.anomalies.length })) + ' <button type="button" class="button mini" data-mirror="csv">' + E(t("reg.mir.csv")) + "</button></p>" : "") +
            (mirror.current ? '<p class="reg-warn">' + E(t("reg.mir.replace", { file: mirror.current.file, date: Utils.dateDmy(Utils.isoLocal(new Date(mirror.current.at).getTime())) })) + "</p>" : "") + "</div>";
    }

    function mirrorReportHtml() {
        const o = mirrorOut;
        if (!o) return "";
        if (o.status === "identical") return '<div class="reg-result"><h3>' + UI.icon("check") + " " + E(t("reg.mir.rep.title")) + '</h3><p class="success">' + E(t("reg.mir.rep.same")) + "</p></div>";
        if (o.status === "blocked") return '<p class="error">' + E(t("reg.mir.blocked", { names: o.analysis.missing.join(", ") })) + "</p>";
        if (o.status === "error") return '<p class="error">' + E(t("reg.mir.rep.err", { msg: o.error })) + "</p>";
        const r = o.report, n = x => String(x);
        const line = (k, v, bad) => "<tr><td>" + E(t(k)) + '</td><td class="n' + (bad ? " negative" : "") + '">' + E(n(v)) + "</td></tr>";
        const diffs = r.differences.length ? '<div class="scroll"><table class="table reg-months"><thead><tr><th>' + E(t("reg.mir.col.sheet")) + "</th><th>" + E(t("reg.mir.diff.cell")) + "</th><th>" + E(t("reg.mir.diff.kind")) + "</th><th>" +
            E(t("reg.mir.diff.source")) + "</th><th>" + E(t("reg.mir.diff.stored")) + "</th></tr></thead><tbody>" + r.differences.map(d => "<tr><td>" + E(d.sheet) + "</td><td>" + E(d.cell + (d.header ? " (" + d.header + ")" : "")) + "</td><td>" + E(d.kind) +
            "</td><td>" + E(d.source === null || d.source === undefined ? "∅" : d.source) + "</td><td>" + E(d.stored === null || d.stored === undefined ? "∅" : d.stored) + "</td></tr>").join("") + "</tbody></table></div>" : "";
        return '<div class="reg-result"><h3>' + UI.icon(r.conform ? "check" : "alert") + " " + E(t("reg.mir.rep.title")) + '</h3><div class="scroll"><table class="table reg-months"><tbody>' +
            line("reg.mir.rep.sheets", r.sheetsExpected + " / " + r.sheetsStored) + line("reg.mir.rep.compared", r.compared) + line("reg.mir.rep.identical", r.identical) + line("reg.mir.rep.different", r.different, r.different) +
            line("reg.mir.rep.missing", r.missing, r.missing) + line("reg.mir.rep.extra", r.extra, r.extra) + line("reg.mir.rep.formulas", r.formulasAltered, r.formulasAltered) + line("reg.mir.rep.values", r.valuesAltered, r.valuesAltered) +
            "<tr><td>" + E(t("reg.mir.rep.xmlCheck")) + '</td><td class="n">' + E(r.xml.every(x => x.ok) ? t("reg.mir.rep.xmlOk") : t("reg.mir.rep.xmlKo")) + "</td></tr></tbody></table></div>" +
            '<p class="' + (r.conform ? "success" : "error") + '"><b>' + E(t(r.conform ? "reg.mir.rep.ok" : "reg.mir.rep.ko")) + "</b></p>" + diffs +
            (o.analysis.anomalies.length ? '<p class="reg-warn">' + E(t("reg.mir.anom", { n: o.analysis.anomalies.length })) + ' <button type="button" class="button mini" data-mirror="csv">' + E(t("reg.mir.csv")) + "</button></p>" : "") + "</div>";
    }

    function loadViewer() {
        if (!RegisterMirror.available()) return Promise.resolve();
        return RegisterMirror.current().then(snap => { viewer = snap ? { snap, sheet: 0, page: 0, q: "", ref: false } : { snap: null }; if (onChange) onChange(); }).catch(() => { viewer = { snap: null }; });
    }

    /* display of a numeric cell the way its Excel format shows it (dates, times, decimals, %); the exact value stays in the tooltip */
    function shownValue(c, styles) {
        const code = c.s !== undefined && styles[c.s] ? styles[c.s].code : "";
        if (c.t !== "n" || c.v === undefined || !code || code === "General") return c.v === undefined ? "" : c.v;
        const x = Number(c.v), plain = code.split(";")[0].replace(/"[^"]*"|\[[^\]]*\]|\\./g, "");
        if (!isFinite(x)) return c.v;
        if (/[dy]/i.test(plain) || /h|s/i.test(plain.replace(/[^hmsdyHMSDY]/g, "")) && /[hs]/i.test(plain)) {
            const total = Math.round(x * 86400), days = Math.floor(total / 86400), sec = total - days * 86400, H = Math.floor(sec / 3600), M = Math.floor(sec % 3600 / 60), S = sec % 60;
            const d = new Date(Date.UTC(1899, 11, 30) + days * 86400000), p2 = n => String(n).padStart(2, "0");
            const bracketH = /\[h+\]/i.test(code);
            const hours = bracketH ? Math.floor(x * 24 + 1e-9) : H, mins = bracketH ? Math.round((x * 24 - Math.floor(x * 24 + 1e-9)) * 60) : M;
            return plain.replace(/yyyy/gi, d.getUTCFullYear()).replace(/yy/gi, p2(d.getUTCFullYear() % 100)).replace(/dd/gi, p2(d.getUTCDate())).replace(/d/gi, d.getUTCDate())
                .replace(/hh/gi, p2(hours)).replace(/h/gi, hours).replace(/(?<=[:])mm|mm(?=[:])/gi, p2(mins)).replace(/ss/gi, p2(S)).replace(/mm/gi, p2(d.getUTCMonth() + 1)).replace(/m/gi, d.getUTCMonth() + 1);
        }
        if (/%/.test(plain)) { const dec = (plain.split(".")[1] || "").replace(/[^0]/g, "").length; return (x * 100).toFixed(dec) + " %"; }
        const m = plain.match(/^[#,0\s]*0(?:\.(0+))?[#,0\s]*$/);
        if (m) return x.toFixed(m[1] ? m[1].length : 0);
        return c.v;
    }

    /* 4.7.38: French decimals ("7,8"), right-aligned numbers, negatives in red; the exact value stays in the tooltip */
    function cellView(c, styles) {
        let out = String(shownValue(c, styles));
        const plain = c.t === "n" && c.v !== undefined && /^-?\d+(\.\d+)?( %)?$/.test(out);   /* dates and times stay on the left */
        if (plain) out = out.replace(".", ",");
        return { text: out, num: plain, neg: plain && Number(c.v) < 0 };
    }

    /* The table itself (header row = first row of the sheet, kept in view with the first column) and its paging; redrawn alone by the search field */
    function viewerBodyHtml() {
        const sh = viewer.snap.sheets[viewer.sheet], by = {}, rows = [];
        let maxCol = 0;
        Object.keys(sh.cells).forEach(ref => { const r = RegisterMirror.rowOf(ref); (by[r] = by[r] || {})[RegisterMirror.colNumber(ref)] = sh.cells[ref]; maxCol = Math.max(maxCol, RegisterMirror.colNumber(ref)); });
        const all = Object.keys(by).map(Number).sort((a, b) => a - b), headRow = all.shift(), q = (viewer.q || "").trim().toLowerCase();
        const view = (r, i) => { const c = by[r][i + 1]; return c ? cellView(c, viewer.snap.styles) : null; };
        all.forEach(r => { if (!q || Array.from({ length: maxCol }, (x, i) => (view(r, i) || { text: "" }).text).join(" ").toLowerCase().indexOf(q) >= 0) rows.push(r); });
        const pages = Math.max(1, Math.ceil(rows.length / PAGE)), page = Math.min(viewer.page, pages - 1), shown = rows.slice(page * PAGE, page * PAGE + PAGE);
        viewer.page = page;
        const letter = n => { let s2 = ""; while (n > 0) { s2 = String.fromCharCode(65 + (n - 1) % 26) + s2; n = Math.floor((n - 1) / 26); } return s2; };
        const cols = Array.from({ length: maxCol }, (x, i) => i);
        const head = '<tr class="cl"><th class="rc"></th>' + cols.map(i => '<th class="fc-l' + (i === 0 ? " fc" : "") + '">' + letter(i + 1) + "</th>").join("") + "</tr>" +
            (headRow ? '<tr><th class="rc">' + headRow + "</th>" + cols.map(i => { const v = view(headRow, i); return '<th class="' + (i === 0 ? "fc" : v && v.num ? "n" : "") + '">' + E(v ? v.text : "") + "</th>"; }).join("") + "</tr>" : "");
        const body = shown.map(r => '<tr><td class="rc">' + r + "</td>" + cols.map(i => { const c = by[r][i + 1], v = c ? view(r, i) : null;
            return "<td" + (i === 0 ? ' class="fc"' : v && v.num ? ' class="n' + (v.neg ? " neg" : "") + '"' : "") + (c ? ' title="' + E((c.f !== undefined ? "=" + (c.f || "(shared " + c.fsi + ")") + " → " : "") + (c.v === undefined ? "" : c.v)) + '"' : "") + ">" + E(v ? v.text : "") + "</td>"; }).join("") + "</tr>").join("");
        return '<div class="reg-frame' + (viewer.ref ? "" : " hide-ref") + '"><table class="reg-grid"><thead>' + head + "</thead><tbody>" + body + "</tbody></table></div>" +
            '<div class="reg-foot"><span class="info">' + E(rows.length ? t("reg.mir.view.page", { from: page * PAGE + 1, to: Math.min(rows.length, page * PAGE + PAGE), n: rows.length }) + (q ? t("reg.mir.view.filtered") : "") : t("reg.mir.view.noRows")) + "</span>" +
            '<span><button type="button" class="button mini" data-mirror="prev"' + (page ? "" : " disabled") + ">" + E(t("reg.mir.view.prev")) + '</button> <button type="button" class="button mini" data-mirror="next"' + (page < pages - 1 ? "" : " disabled") + ">" + E(t("reg.mir.view.next")) + "</button></span></div>";
    }

    function viewerHtml() {
        if (!viewer || !viewer.snap) return "";
        return '<div class="card reg-view"><h3>' + E(t("reg.mir.view.title")) + '</h3><p class="info">' + E(t("reg.mir.view.meta", { file: viewer.snap.file, date: Utils.dateDmy(Utils.isoLocal(new Date(viewer.snap.at).getTime())) })) + "</p><p class=\"info\">" + E(t("reg.mir.view.note")) + "</p>" +
            '<div class="reg-tools"><div class="toggle" role="tablist" aria-label="' + E(t("reg.mir.col.sheet")) + '">' + viewer.snap.sheets.map((s2, i) => '<button type="button" role="tab" data-mirror="sheet" data-i="' + i + '" class="' + (i === viewer.sheet ? "active" : "") + '" aria-selected="' + (i === viewer.sheet) + '">' + E(s2.name) + "</button>").join("") + "</div>" +
            '<input type="search" data-mirror="q" value="' + E(viewer.q || "") + '" placeholder="' + E(t("reg.mir.view.search")) + '" aria-label="' + E(t("reg.mir.view.search")) + '">' +
            '<label class="check reg-ref"><input type="checkbox" data-mirror="ref"' + (viewer.ref ? " checked" : "") + "> " + E(t("reg.mir.view.refs")) + '</label></div><div id="regBody">' + viewerBodyHtml() + "</div></div>";
    }

    /* the buttons of the copy: CSV of the anomalies, sheet tabs, search, Excel marks and paging of the viewer */
    function wireMirror(root, redraw) {
        const wireBody = () => root.querySelectorAll('#regBody [data-mirror]').forEach(el => {
            const k = el.getAttribute("data-mirror");
            if (k === "prev") el.addEventListener("click", () => { viewer.page = Math.max(0, viewer.page - 1); redrawBody(); });
            else if (k === "next") el.addEventListener("click", () => { viewer.page += 1; redrawBody(); });
        });
        const redrawBody = () => { const b = root.querySelector("#regBody"); if (b) { b.innerHTML = viewerBodyHtml(); wireBody(); } };
        wireBody();
        root.querySelectorAll("[data-mirror]").forEach(el => {
            const k = el.getAttribute("data-mirror");
            if (k === "sheet") el.addEventListener("click", () => { viewer.sheet = +el.dataset.i; viewer.page = 0; redraw(); });
            else if (k === "q") el.addEventListener("input", () => { viewer.q = el.value; viewer.page = 0; redrawBody(); });
            else if (k === "ref") el.addEventListener("change", () => { viewer.ref = el.checked; redrawBody(); });
            else if (k === "csv") el.addEventListener("click", () => {
                const list = (mirrorOut && mirrorOut.analysis ? mirrorOut.analysis : mirror && mirror.analysis).anomalies;
                const url = URL.createObjectURL(new Blob([RegisterMirror.anomaliesCsv(list)], { type: "text/csv;charset=utf-8" }));
                const a = document.createElement("a"); a.href = url; a.download = "registre-anomalies-REF.csv"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
            });
        });
    }

    /* Imports: first the faithful copy (written, read back, compared); only a 100 % conform copy lets the clockings be imported */
    async function confirm(m, opts) {
        mirrorOut = null;
        if (mirror && !mirror.failed && !mirrorProblem()) {
            const out = await RegisterMirror.importMirror(mirror.raw, mirror.name, mirror.size, { replace: true });
            mirrorOut = out; mirror = null;
            if (["blocked", "nonConform", "error"].indexOf(out.status) >= 0) return null;
            loadViewer();
        }
        return importAll(m, opts);
    }

    /* Imports every tab into the account of the person it names. Returns one result per tab. */
    function importAll(m, opts) {
        return m.items.map(x => ({ name: x.name, sheet: x.sheet.name, r: Store.withUser(x.userId, () => {
            const res = RegisterImport.importSheet(x.sheet, opts);
            Store.recordImport("register", res.days || 0, x.name);
            if (res.days || res.timeOff || res.leave) Store.setLastImport({ sheet: x.sheet.name, days: res.days, from: res.fileFrom || res.from, to: res.fileTo || res.to,
                minutes: res.minutes, timeOff: (res.timeOff || 0) + (res.leave || 0), toCheck: res.toCheck, duplicates: res.duplicates, replaced: res.replaced, present: res.present });
            return res;
        }) }));
    }

    /* Clear summary of an import: one line per person and tab */
    function resultHtml(results) {
        const D = Utils.dateDmy, H = min => Utils.hm(min * 60000);
        const sum = k => results.reduce((n, x) => n + (x.r[k] || 0), 0);
        const rows = results.map(x => { const r = x.r;
            return "<tr><td><b>" + E(x.name) + "</b><br><small>" + E(x.sheet) + "</small></td><td>" + E(r.fileFrom ? D(r.fileFrom) + " → " + D(r.fileTo) : "—") + '</td><td class="n">' + r.days +
                '</td><td class="n">' + (r.replaced || 0) + '</td><td class="n">' + (r.present || 0) + '</td><td class="n">' + (r.liveRemoved || 0) + '</td><td class="n">' + H(r.minutes || 0) + '</td><td class="n">' +
                ((r.timeOff || 0) + (r.leave || 0)) + '</td><td class="n">' + (r.toCheck || 0) + "</td></tr>"; }).join("");
        return '<div class="reg-result"><h3>' + UI.icon("check") + " " + E(t("reg.res.title", { n: sum("days") })) + "</h3>" +
            '<div class="scroll"><table class="table reg-months"><thead><tr><th>' + E(t("reg.multi.col.person")) + "</th><th>" + E(t("reg.res.period")) + '</th><th class="n">' + E(t("reg.res.added")) +
            '</th><th class="n">' + E(t("reg.res.replaced")) + '</th><th class="n">' + E(t("reg.res.present")) + '</th><th class="n">' + E(t("reg.res.live")) + '</th><th class="n">' + E(t("reg.pv.hours")) + '</th><th class="n">' +
            E(t("reg.multi.col.absences")) + '</th><th class="n">' + E(t("sheet.toCheck")) + "</th></tr></thead><tbody>" + rows + "</tbody></table></div>" +
            '<p class="info">' + E(t("reg.res.help")) + "</p></div>";
    }

    /* ---------- the Team page: button + preview box ---------- */
    const buttonHtml = () => !can() ? "" : '<button type="button" class="button secondary" data-regpanel="open">' + UI.icon("upload") + E(t("reg.multi.button")) +
        '</button><input type="file" data-regpanel="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden>';

    function boxHtml() {
        return (message.text ? '<p class="' + message.cls + '">' + E(message.text) + "</p>" : "") + (mirrorOut ? '<div class="card">' + mirrorReportHtml() + "</div>" : "") + (result ? '<div class="card">' + resultHtml(result) + "</div>" : "") +
            (multi ? '<div class="card">' + tableHtml(multi) + "</div>" : "");
    }

    function read(file) {
        file.arrayBuffer().then(buf => Promise.all([XlsxReader.read(buf), loadMirror(buf, file.name)])).then(([sheets]) => {
            const found = RegisterImport.registerSheets(sheets);
            const p = plan(found), problem = mirrorProblem();
            mirrorOut = null;
            if (problem) { multi = null; clearMirror(); message = { cls: "error", text: problem }; }
            else if (!p.items.length) { multi = null; message = { cls: "error", text: t(found.length ? "reg.multi.noName" : "reg.noRegister") }; }
            else { multi = p; result = null; message = { cls: "", text: "" }; }
            if (onChange) onChange();
        }).catch(err => {
            multi = null; message = { cls: "error", text: t(err && err.message === "unsupportedBrowser" ? "reg.errBrowser" : "reg.errRead") };
            if (onChange) onChange();
        });
    }

    /* Wires the button and fills the box inside `root` (elements [data-regpanel], #tmImportBox and #tmRegView) */
    function attach(root, redraw) {
        onChange = redraw;
        const box = root.querySelector("#tmImportBox");
        const view = root.querySelector("#tmRegView");   /* the stored register sits below the page content */
        if (box) box.innerHTML = boxHtml();
        if (view) view.innerHTML = viewerHtml();
        const q = k => root.querySelector(k === "live" ? "[data-live]" : '[data-regpanel="' + k + '"]');
        const open = q("open"), file = q("file");
        if (open && file) {
            open.addEventListener("click", () => { file.value = ""; file.click(); });
            file.addEventListener("change", () => { if (file.files[0]) read(file.files[0]); });
        }
        const ok = q("confirm"), no = q("cancel");
        if (ok) ok.addEventListener("click", () => { const m = multi, live = q("live"), opts = { replaceLive: !!(live && live.checked) }; multi = null; message = { cls: "", text: "" }; ok.disabled = true;
            confirm(m, opts).then(r => { result = r; if (onChange) onChange(); }); });
        if (no) no.addEventListener("click", () => { multi = null; result = null; mirrorOut = null; clearMirror(); message = { cls: "", text: "" }; if (onChange) onChange(); });
        wireMirror(root, () => { if (box) { attach(root, onChange); } });
        if (viewer === null && can()) loadViewer();
    }

    return { can, personOf, plan, liveHtml, tableHtml, importAll, loadMirror, mirrorProblem, clearMirror, confirm, mirrorReportHtml, wireMirror, viewerHtml, resultHtml, buttonHtml, boxHtml, attach };
})();
