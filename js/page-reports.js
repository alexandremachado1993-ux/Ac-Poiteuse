/* =============================================================
   page-reports.js — Reports
   Filters: people (technicians: themselves; team lead and managers —
   "reports.team.view" — choose SEVERAL technicians of their perimeter,
   2.9, or everybody) and period (year, from month, to month; 4.4:
   shortcuts "This month" / "This year").
   Figures — ONLY existing engine functions, no new formula:
   - per week (weeks attached to the month by their Thursday, as in the
     timesheet), summed into the month: hours worked, normal hours
     (= worked − overtime counters), overtime +25 % / +50 % (Hours.overtime),
     result of the completed weeks, hours to be paid, night and Sunday;
   - per month (calendar days): time off taken (Hours.timeOffTaken), paid
     leave days taken (approved, days of the rule, not holiday, not worked —
     same rule as leave.js); a week shows the days of the week inside the month;
   - 4.4: other absences (days) and time split per activity (Segments.day);
   - whole team: one line per technician for the period.
   Export (4.4): one "Export" button → choices (format, parts, several
   technicians, language of the document) → report-doc.js.
   ============================================================= */

const ReportsPage = (() => {
    "use strict";

    const E = Utils.escape;
    const t = I18n.t;
    let root = null;
    const st = { people: null, year: 0, from: 0, to: 11, tab: "year", mode: "months", wFrom: 1, wTo: 1, campaign: null, asked: "" };   /* tab: year / month / week / camp / off (4.7.34); mode "weeks": wFrom..wTo = ISO weeks, mode "off": the weeks outside the campaign; campaign: answer of the "campaign?" window (null = not asked) */   /* people: null = every technician shown, else the chosen ids */

    /* short column titles for the on-screen table (full titles in the tiles and exports) */
    const SHORT_KEYS = ["rep.col.worked", "rep.col.normal", "rep.col.ot25", "rep.col.ot50", "rep.col.result", "rep.col.toPay", "rep.col.timeOff", "rep.col.leaveDays", "rep.col.night", "rep.col.sunday"];
    const FIELDS = Hours.FIGURES.filter(k => k !== "v25" && k !== "v50");
    const ACTIVITIES = ["work", "travel", "meeting", "training", "home"];

    /* 4.5: weeks, months and day counts come from the engine (Hours) — one calculation for every screen */
    const { absenceDaysBetween, monthBounds } = Hours;
    const month = (year, m) => Hours.monthFigures(year, m);
    const sum = Hours.sumFigures;
    /* 25 % / 50 % columns: valued hours (register Resumen), hours worked in brackets */
    const cellOf = (k, r) => k === "ot25" ? Hours.otText(r.ot25, r.v25) : k === "ot50" ? Hours.otText(r.ot50, r.v50) : fmt(k, r[k]);
    const fmt = (k, v) => (k === "leaveDays" ? Utils.days(v) : Utils.hours(v));

    /* Technicians of the viewer's perimeter (sections), active accounts */
    function technicians() {
        return Permissions.visibleUsers().filter(x => x.accountStatus !== "disabled" && (x.role === "technician" || Permissions.has(x.id, "timeclock.self")) &&
            x.id !== Store.currentUserId());
    }
    const teamView = () => Permissions.can("reports.team.view") && technicians().length > 0;

    /* ids shown: the person themselves, or the technicians chosen (all by default) */
    function selected() {
        if (!teamView()) return [Store.currentUserId()];
        const all = technicians().map(x => x.id);
        const chosen = (st.people || all).filter(id => all.indexOf(id) >= 0);
        return chosen.length ? chosen : all;
    }

    /* months of the period when it is made of whole months (weeks and off-campaign periods list the months of their rows) */
    function months() {
        const list = [];
        for (let m = st.from; m <= st.to; m++) list.push(m);
        return list;
    }
    /* campaign weeks of the organisation (register method only), or null */
    function campaignWeeks() {
        const o = Store.org(), a = Number(o.paidOvertimeFromWeek) || 0, b = Number(o.paidOvertimeToWeek) || 0;
        return o.hoursMethod !== "countdown" && a > 0 && b >= a ? { from: a, to: b } : null;
    }

    /* Everything about one person for the period (exports and screen) */
    /* 4.7.34: the ISO weeks of the period ([from, to] ranges), or null when the period is made of whole months */
    function weekRanges() {
        if (st.mode === "weeks") return [[st.wFrom, st.wTo]];
        const c = campaignWeeks();
        if (st.mode !== "off" || !c) return null;
        const last = Hours.isoWeeksIn(st.year), r = [];
        if (c.from > 1) r.push([1, c.from - 1]);
        if (c.to < last) r.push([c.to + 1, last]);
        return r;
    }

    /* Everything about one person for the period (exports and screen) */
    function personData(id) {
        return Store.withUser(id, () => {
            const ranges = weekRanges();
            const rows = ranges ? Hours.weekSetRows(st.year, ranges).map(r => Object.assign({ label: Utils.monthName(r.month) }, r))
                : months().map(m => Object.assign({ label: Utils.monthName(m), month: m }, month(st.year, m)));
            const spans = ranges ? ranges.map(r => [Hours.isoDayOf(st.year, r[0], 0), Hours.isoDayOf(st.year, r[1], 6)]) : [[monthBounds(st.year, st.from)[0], monthBounds(st.year, st.to)[1]]];
            const last = spans[spans.length - 1][1];
            const split = spans.map(x => activitySplit(x[0], x[1])).reduce((o, x) => { ACTIVITIES.forEach(k => { o[k] += x[k]; }); return o; }, ACTIVITIES.reduce((o, k) => { o[k] = 0; return o; }, {}));
            /* 4.5: annual target as at the end of the report, recovery balance (same functions as the dashboard) */
            return { user: Store.user(id), rows, total: sum(rows), absences: spans.reduce((n, x) => n + absenceDaysBetween(x[0], x[1]), 0), split,
                year: Hours.yearProgress(st.year, last), balance: Hours.recoveryBalance(), years: Hours.yearBalances() };
        });
    }

    function data() {
        const ids = selected();
        if (ids.length > 1) {
            const rows = ids.map(id => { const p = personData(id); return Object.assign({ label: p.user.name || "", id }, p.total); });
            return { team: true, rows, total: sum(rows) };
        }
        const p = personData(ids[0]);
        return { team: false, rows: p.rows, total: p.total };
    }

    /* 4.4 (E): hours per activity over the period (current account), counted activities only */
    function activitySplit(fromIso, toIso) {
        const entries = Store.entries(), settings = Store.settings(), now = Date.now();
        const out = ACTIVITIES.reduce((o, k) => { o[k] = 0; return o; }, {});
        for (let iso = fromIso; iso <= toIso; iso = Utils.addDays(iso, 1)) {
            const d = Segments.day(iso, entries, settings, now);
            ACTIVITIES.forEach(k => { out[k] += (k === "home" ? d.homeMs : d.byCategory[k] || 0) / 3600000; });
        }
        return out;
    }

    /* Month by month for the chart (2.9): the person shown, or the whole team summed */
    function monthly(people) {
        return people[0].rows.map((row, i) => {
            const m = row.month;
            const r = { label: new Date(2000, m, 1).toLocaleDateString(I18n.locale(), { month: "short" }), normal: 0, ot25: 0, ot50: 0 };
            people.forEach(p => { const x = p.rows[i]; r.normal += x.normal; r.ot25 += x.ot25; r.ot50 += x.ot50; });
            return r;
        });
    }

    function chartHtml(people) {
        const list = monthly(people);
        const max = Math.max.apply(null, list.map(r => r.normal + r.ot25 + r.ot50).concat([1]));
        const parts = [["normal", "var(--chart-normal)"], ["ot25", "var(--chart-ot25)"], ["ot50", "var(--chart-ot50)"]];   /* 4.0: navy, warning, burgundy (style.css) */
        return '<div class="card"><div class="title-row"><h2>' + E(t("rep.chartTitle")) + '</h2><div class="legend" style="margin:0">' +
            parts.map(([k, c]) => '<span><i style="background:' + c + '"></i>' + E(t("rep." + k)) + "</span>").join("") + "</div></div>" +
            '<div class="wk-bars' + (list.length > 8 ? " many" : "") + '" style="grid-template-columns:repeat(' + list.length + ',minmax(0,1fr))">' + list.map(r => {
                const total = r.normal + r.ot25 + r.ot50;
                return '<div class="wk-bar"><span class="wk-val">' + (total ? Utils.hours(total) : "—") + '</span><div class="wk-col" style="height:180px">' +
                    parts.map(([k, c]) => r[k] > 0 ? '<span style="height:' + (r[k] / max * 100).toFixed(1) + "%;background:" + c + '"></span>' : "").join("") +
                    '</div><span class="wk-day">' + E(r.label) + "</span></div>";
            }).join("") + "</div></div>";
    }

    /* 4.4 (E): time split per activity (bars with %) */
    function splitHtml(people) {
        const tot = ACTIVITIES.reduce((o, k) => { o[k] = people.reduce((s, p) => s + p.split[k], 0); return o; }, {});
        const all = ACTIVITIES.reduce((s, k) => s + tot[k], 0);
        return '<div class="card"><h2>' + E(t("rep.splitTitle")) + "</h2>" + (all > 0 ? '<ul class="split">' + ACTIVITIES.map(k => {
            const c = Segments.category(k), pct = tot[k] / all * 100;
            return '<li><span class="split-name">' + UI.activityIcon(k) + E(Segments.label(k)) + '</span><span class="split-bar"><i style="width:' + pct.toFixed(1) + "%;background:" + c.color + '"></i></span>' +
                '<span class="split-val"><strong>' + Math.round(pct) + " %</strong> " + E(Utils.hours(tot[k])) + "</span></li>";
        }).join("") + "</ul>" : '<p class="empty">' + E(t("rep.splitNone")) + "</p>") + "</div>";
    }

    function periodLabel() {
        if (st.mode === "off") return t("rep.periodOff", { ranges: (weekRanges() || []).map(r => wRange(r[0], r[1])).join(" · "), year: String(st.year) });
        return st.mode === "weeks" ? t("rep.periodWeeks", { from: String(st.wFrom), to: String(st.wTo), year: String(st.year) }) : Utils.monthName(st.from) + " → " + Utils.monthName(st.to) + " " + st.year;
    }

    function tableHtml(d) {
        return '<div class="scroll rp-scroll"><table class="table"><thead><tr><th>' + E(t(d.team ? "admin.col.person" : "rep.month")) + "</th>" +
            SHORT_KEYS.map(k => '<th class="num">' + E(t(k)) + "</th>").join("") + "</tr></thead><tbody>" +
            d.rows.map(r => "<tr><td>" + (d.team ? '<span class="person">' + UI.avatar(r.label, "small") + E(r.label) + "</span>" : E(r.label) + (r.imported ? " " + UI.badge(t(r.imported === "all" ? "week.imported" : "week.importedPart"), "info") : "")) + "</td>" +
                FIELDS.map(k => '<td class="num' + (k === "result" && r[k] < 0 ? " negative" : "") + '">' + E(cellOf(k, r)) + "</td>").join("") + "</tr>").join("") +
            "</tbody><tfoot><tr><td>" + E(t("rep.total")) + "</td>" + FIELDS.map(k => '<td class="num">' + E(cellOf(k, d.total)) + "</td>").join("") +
            '</tr></tfoot></table></div><button type="button" class="button mini rp-cols" id="rpCols" aria-expanded="false">' + E(t("rep.allCols")) + "</button>";
    }

    function who() {
        const ids = selected();
        if (teamView() && ids.length === technicians().length && ids.length > 1) return t("rep.wholeTeam");
        return ids.map(id => (Store.user(id) || {}).name || "").join(", ");
    }

    function fileBase() {
        const slug = Utils.simplify(who()).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        return t("rep.fileName") + "_" + st.year + "-" + (st.mode === "off" ? "hors-campagne" : st.mode === "weeks" ? "S" + Utils.pad(st.wFrom) + "_S" + Utils.pad(st.wTo) : Utils.pad(st.from + 1) + "_" + Utils.pad(st.to + 1)) + (slug ? "_" + slug : "");
    }

    /* ---------------- 4.4: export window ---------------- */
    const PARTS = [["summary", "rx.p.summary"], ["pay", "rx.p.pay"], ["recovery", "rx.p.recovery"], ["chart", "rx.p.chart"], ["table", "rx.p.table"]];
    const DEFAULTS = { format: "pdf", parts: { summary: true, pay: true, recovery: true, chart: true, table: true, weeks: false }, team: "each", lang: "" };
    const paySheetOk = () => st.tab === "camp" && PaySheet.can();
    function exportPrefs() {
        const p = Store.settings().reportExport || {};
        const parts = Object.assign({}, DEFAULTS.parts, p.parts || {});
        if (st.tab === "camp") Object.assign(parts, { pay: true, recovery: false });   /* 4.7.34: the export follows the tab shown */
        if (st.tab === "off") Object.assign(parts, { pay: false, recovery: true });
        parts.paysheet = paySheetOk();   /* 4.7.37: the payment sheet of the hours due, for those who pay */
        return { format: p.format === "xlsx" ? "xlsx" : "pdf", parts, team: p.team === "table" ? "table" : "each",
            lang: I18n.LANGUAGES.indexOf(p.lang) >= 0 ? p.lang : I18n.language() };
    }

    function openExport() {
        const p = exportPrefs();
        const several = selected().length > 1;
        const check = (key, label, sub) => '<label class="check' + (sub ? " rx-sub" : "") + '"><input type="checkbox" data-part="' + key + '"' + (p.parts[key] ? " checked" : "") + "> " + E(t(label)) + "</label>";
        UI.openSheet("<h2>" + E(t("rx.title")) + '</h2><p class="muted" style="margin:0 0 1rem">' + E(who() + " · " + periodLabel()) + "</p>" +
            '<div class="segmented" role="radiogroup" aria-label="' + E(t("rx.format")) + '">' +
            [["pdf", "PDF"], ["xlsx", "Excel"]].map(([k, l]) => '<button type="button" role="radio" data-format="' + k + '" aria-checked="' + (p.format === k) + '"' + (p.format === k ? ' class="active"' : "") + ">" + l + "</button>").join("") + "</div>" +
            '<fieldset class="choices rx-parts"><legend>' + E(t("rx.content")) + "</legend>" +
            PARTS.map(([k, l]) => check(k, l)).join("") + check("weeks", "rx.p.weeks", true) + (paySheetOk() ? check("paysheet", "pay.sheetTitle") : "") + "</fieldset>" +
            (several ? '<fieldset class="choices"><legend>' + E(t("rx.several")) + "</legend>" +
                [["each", "rx.each"], ["table", "rx.teamOnly"]].map(([k, l]) => '<label class="check"><input type="radio" name="rxTeam" value="' + k + '"' + (p.team === k ? " checked" : "") + "> " + E(t(l)) + "</label>").join("") + "</fieldset>" : "") +
            "<label>" + E(t("rx.lang")) + '<select id="rxLang">' + I18n.optionsHtml(p.lang) + "</select></label>" +
            '<p class="info" id="rxInfo"></p><p class="error" id="rxError"></p>' +
            '<div class="actions"><span class="spacer"></span><button type="button" class="button" data-close>' + E(t("common.cancel")) + "</button>" +
            '<button type="button" class="button primary" id="rxGo">' + UI.icon("download") + E(t("rx.go")) + "</button></div>",
        dlg => {
            let format = p.format;
            const sync = () => {
                dlg.querySelectorAll("[data-format]").forEach(b => { const on = b.dataset.format === format; b.classList.toggle("active", on); b.setAttribute("aria-checked", String(on)); });
                const table = dlg.querySelector('[data-part="table"]').checked, weeks = dlg.querySelector('[data-part="weeks"]');
                weeks.disabled = !table;
                dlg.querySelector('[data-part="chart"]').disabled = format === "xlsx";
                const ps = dlg.querySelector('[data-part="paysheet"]');
                if (ps) ps.disabled = format === "xlsx";   /* the sheet is a PDF page */
                dlg.querySelector("#rxInfo").textContent = format === "xlsx" ? t("rx.excelInfo") : t("rx.pdfInfo");
            };
            dlg.querySelectorAll("[data-format]").forEach(b => b.addEventListener("click", () => { format = b.dataset.format; sync(); }));
            dlg.querySelector('[data-part="table"]').addEventListener("change", sync);
            sync();
            dlg.querySelector("#rxGo").addEventListener("click", () => {
                const parts = {};
                dlg.querySelectorAll("[data-part]").forEach(c => { parts[c.dataset.part] = c.checked; });
                const team = (dlg.querySelector('input[name="rxTeam"]:checked') || { value: p.team }).value;
                const lang = dlg.querySelector("#rxLang").value;
                const usable = ["summary", "pay", "recovery", "table"].concat(format === "pdf" ? ["chart", "paysheet"] : []).some(k => parts[k]);
                if (!usable && !(several && team === "table")) { dlg.querySelector("#rxError").textContent = t("rx.none"); return; }
                if (st.tab !== "camp" && st.tab !== "off") Store.updateSettings({ reportExport: { format, parts, team, lang } });   /* the tab's own choice is not kept as a preference */
                UI.closeSheet();
                runExport({ format, parts, team: several ? team : "each", lang });
            });
        });
    }

    /* Builds the document in the chosen language (the app keeps its own) */
    function runExport(opts) {
        return I18n.withLanguage(opts.lang, () => {
            const ids = selected();
            const people = ids.map(personData);
            const period = periodLabel().charAt(0).toUpperCase() + periodLabel().slice(1);
            const model = { people, team: opts.team === "table", period, year: st.year, from: st.from, to: st.to,
                who: who(), fileBase: fileBase(), printedAt: Date.now(), parts: opts.parts,
                campaignView: st.mode === "weeks" ? st.campaign === true : st.mode !== "off" };
            if (opts.format === "xlsx") {
                Utils.download(ReportDoc.workbook(model), model.fileBase + ".xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
                return model;
            }
            if (opts.parts.paysheet && paySheetOk()) model.paySheet = { at: Utils.isoLocal(Date.now()), people: PaySheet.build().filter(x => ids.indexOf(x.user.id) >= 0) };
            const html = ReportDoc.html(model);
            Utils.printHtml(html);
            return html;
        });
    }

    /* 4.7.1: "this year" of someone who only sees his own hours starts at his hiring month (no empty months) */
    function yearStart(year) {
        const hire = teamView() ? "" : String(Store.profile().hireDate || "");
        return hire && +hire.slice(0, 4) === year ? +hire.slice(5, 7) - 1 : 0;
    }

    /* 4.7.34: the period as shown, at both levels (months and weeks): the two pairs of menus are two views of the same period */
    function shown() {
        if (st.mode === "off") return { mFrom: null, mTo: null, wFrom: null, wTo: null };
        if (st.mode === "weeks") return { mFrom: Hours.monthOfWeek(st.year, st.wFrom).month, mTo: Hours.monthOfWeek(st.year, st.wTo).month, wFrom: st.wFrom, wTo: st.wTo };
        const lw = Hours.weeksOfMonth(st.year, st.to);
        return { mFrom: st.from, mTo: st.to, wFrom: Hours.weeksOfMonth(st.year, st.from)[0].week, wTo: lw[lw.length - 1].week };
    }
    /* 4.7.34: main tabs: Year, Month, Weeks | Campaign, Off campaign (the last two are automatic) */
    function setTab(tab) {
        const c = campaignWeeks(), now = new Date(), sh = shown();
        if ((tab === "camp" || tab === "off") && !c) return;
        st.tab = tab; st.campaign = null;
        if (tab === "year") { st.mode = "months"; st.to = st.year === now.getFullYear() ? now.getMonth() : 11; st.from = Math.min(yearStart(st.year), st.to); }
        else if (tab === "month") { st.mode = "months"; st.from = sh.mFrom === null ? Math.min(yearStart(st.year), 11) : sh.mFrom; st.to = sh.mTo === null ? 11 : sh.mTo; }
        else if (tab === "week") { st.mode = "weeks"; st.wFrom = sh.wFrom === null ? 1 : sh.wFrom; st.wTo = sh.wTo === null ? Hours.isoWeeksIn(st.year) : sh.wTo; }
        else if (tab === "camp") { st.mode = "weeks"; st.wFrom = c.from; st.wTo = c.to; st.campaign = true; }
        else st.mode = "off";
        render();
        if (tab === "week") askCampaign();
    }

    /* 4.7.33: campaign precision (small line under the filters) and the "campaign?" window */
    const wRange = (a, b) => "S" + a + (b > a ? " → S" + b : "");
    const dm = iso => Utils.dateDmy(iso).slice(0, 5);
    function campAmounts(p) {
        const b = p.balance, total = p.total.toPay, paid = b ? b.payPaid : 0;
        return { total, paid, left: Math.max(0, total - paid), status: Hours.payStatus(total, paid, b ? b.payLate : 0) };
    }
    function amountsText(p) {
        const a = campAmounts(p);
        return t("rep.camp.sum", { total: Utils.hours(a.total), paid: Utils.hours(a.paid), left: Utils.hours(a.left), status: a.status ? t("rx.hp.st." + a.status) : "—" });
    }
    /* what the period holds of the campaign: "full" (cards + bar), "cut" (orange alert) or "" */
    function campCover(people) {
        const c = campaignWeeks();
        if (!c || !people.length || st.mode === "off") return { kind: "" };
        const sel = new Set();
        people[0].rows.forEach(r => (r.weeks || []).forEach(w => sel.add(w.week)));
        const all = []; for (let w = c.from; w <= c.to; w++) all.push(w);
        const inter = all.filter(w => sel.has(w));
        if (!inter.length) return { kind: "" };
        if (inter.length === all.length) return { kind: st.mode === "weeks" && st.campaign !== true ? "" : "full", c };   /* free search by weeks: no precision unless confirmed */
        if (st.mode === "weeks") return { kind: "" };
        return { kind: "cut", c, all, sel, inter };
    }
    function cutBanner(people, cov) {
        const one = people.length === 1 ? people[0] : null, miss = cov.all.filter(w => !cov.sel.has(w));
        const a = miss[0], b = miss[miss.length - 1], month = Hours.monthOfWeek(st.year, a).month;
        let hours = "";
        if (one) {
            const left = Store.withUser(one.user.id, () => Hours.weekRangeRows(st.year, a, b));
            hours = Utils.hours(left.reduce((s, r) => s + r.weeks.filter(w => miss.indexOf(w.week) >= 0).reduce((x, w) => x + w.toPay, 0), 0));
        }
        return '<p class="banner warn rp-camp">' + UI.icon("alert") + "<span>" + E(t(one ? "rep.camp.cutH" : "rep.camp.cut", { inc: wRange(cov.inter[0], cov.inter[cov.inter.length - 1]), miss: wRange(a, b),
            dates: dm(Hours.isoDayOf(st.year, a, 0)) + " → " + dm(Hours.isoDayOf(st.year, b, 6)), month: Utils.monthName(month), h: hours })) + "</span></p>" +
            '<p class="rp-camp-add"><button type="button" class="button" id="rpAddMonth" data-month="' + Hours.monthOfWeek(st.year, b).month + '">' + E(t("rep.camp.add", { month: Utils.monthName(Hours.monthOfWeek(st.year, b).month) })) + "</button></p>";
    }
    /* 4.7.36: one summary card under the tabs (campaign: to be paid; off campaign: to recover); several people: one information line */
    function periodCards(people, cov) {
        const one = people.length === 1 ? people[0] : null, num = v => Utils.hours(v), sp = x => "<span>" + x + "</span>", em = (k, v) => E(t(k)) + " : " + E(v);
        const card = (label, big, bar, note, side) => '<div class="pd-sum"><div><small>' + E(label) + '</small><div class="pd-v">' + E(big) + "</div>" + bar + "<em>" + note + "</em></div>" + (side ? '<div class="pd-side">' + side + "</div>" : "") + "</div>";
        if (st.tab === "off" && st.mode === "off") {
            if (!one) return { sum: "", bar: sp(UI.icon("info") + " " + E(t("rep.pd.offBar", { range: (weekRanges() || []).map(r => wRange(r[0], r[1])).join(" · ") }))) };
            const rs = Hours.recoverySummary(one.years, one.balance, st.year, one.total.result), sg = v => (v > 0 ? "+" : "") + num(v);
            return { sum: card(t("rx.hp.recBal"), sg(rs.toRec), "", em("rx.hp.takenRec", "− " + num(rs.taken)) + " · " + em("rx.hp.recLeft", sg(rs.left)), '<span class="pd-bd rec">' + E(sg(rs.left)) + "</span>"), bar: "" };
        }
        if (cov.kind !== "full") return { sum: "", bar: "" };
        const c = cov.c;
        if (!one) return { sum: "", bar: sp(UI.icon("info") + " " + E(t("rep.camp.full", { range: wRange(c.from, c.to) }))) };
        const a = campAmounts(one), pct = a.total > 0 ? Math.min(100, a.paid / a.total * 100) : 0;
        const pay = Permissions.can("hours.payment.manage") && a.left > 0.004 ? '<a class="button primary" href="#leave/balances">' + UI.icon("check") + E(t("rx.hp.st.todo")) + "</a>" : "";
        return { sum: card(t("rep.pd.sumCamp", { range: wRange(c.from, c.to) }), num(a.total), '<div class="pd-bar"><span style="width:' + pct.toFixed(0) + '%"></span></div>',
            em("rx.hp.settled", num(a.paid)) + " · " + em("rx.hp.dueLeft", num(a.left)), (a.status ? '<span class="pd-bd ' + a.status + '">' + E(t("rx.hp.st." + a.status)) + "</span>" : "") + pay), bar: "" };
    }
    function askCampaign() {
        const c = campaignWeeks();
        if (st.mode !== "weeks" || st.campaign !== null || !c || st.wFrom !== c.from || st.wTo !== c.to) return;
        const key = st.year + "-" + c.from + "-" + c.to;
        if (st.asked === key) return;
        st.asked = key;
        const ids = selected(), one = ids.length === 1 ? personData(ids[0]) : null;
        UI.openSheet("<h2>" + E(t("rep.camp.ask.title")) + "</h2><p>" + E(t("rep.camp.ask.text", { range: wRange(c.from, c.to) })) + "</p>" + (one ? '<p class="info">' + E(amountsText(one)) + "</p>" : "") +
            '<div class="actions"><span class="spacer"></span><button type="button" class="button" id="rcNo">' + E(t("rep.camp.no")) + '</button><button type="button" class="button primary" id="rcYes">' + E(t("rep.camp.yes")) + "</button></div>",
        dlg => {
            const answer = v => { st.campaign = v; UI.closeSheet(); render(); };
            dlg.querySelector("#rcYes").addEventListener("click", () => answer(true));
            dlg.querySelector("#rcNo").addEventListener("click", () => answer(false));
        });
    }

    function render() {
        if (!root) return;
        const team = teamView();
        if (!st.year) { const d = new Date(); st.year = d.getFullYear(); st.to = d.getMonth(); st.from = Math.min(yearStart(st.year), st.to); st.tab = "year"; }
        if (!campaignWeeks() && (st.tab === "camp" || st.tab === "off")) { st.tab = "year"; st.mode = "months"; }
        const ids = selected();
        const people = ids.map(personData);
        const d = ids.length > 1
            ? { team: true, rows: people.map(p => Object.assign({ label: p.user.name || "", id: p.user.id }, p.total)), total: sum(people.map(p => p.total)) }
            : { team: false, rows: people[0].rows, total: people[0].total };
        const absences = people.reduce((s, p) => s + p.absences, 0);
        const chosen = selected();
        /* 4.8: "whole team" lit only when nobody is picked; a picked technician always shows lit (even when every one is picked) */
        const allOn = team && !st.people;
        const camp = campaignWeeks(), sh = shown(), auto = st.tab === "camp" || st.tab === "off";
        const monthOptions = sel => Array.from({ length: 12 }, (_, m) => '<option value="' + m + '"' + (m === sel ? " selected" : "") + ">" + E(Utils.monthName(m)) + "</option>").join("");
        const weekOptions = sel => Array.from({ length: Hours.isoWeeksIn(st.year) }, (_, i) => i + 1).map(w => '<option value="' + w + '"' + (w === sel ? " selected" : "") + ">" +
            E(t("rep.weekOpt", { w: String(w), a: dm(Hours.isoDayOf(st.year, w, 0)), b: dm(Hours.isoDayOf(st.year, w, 6)) })) + "</option>").join("");
        const years = []; for (let y = new Date().getFullYear() + 1; y >= 2024; y--) years.push(y);
        const cov = campCover(people), pc = periodCards(people, cov);
        const tabBtn = (k, label, icon, cls) => '<button type="button" class="pd-pill ' + (cls || "") + (st.tab === k ? " on" : "") + '" data-tab="' + k + '" aria-pressed="' + (st.tab === k) + '">' + UI.icon(icon) + E(t(label)) + "</button>";
        const lockTxt = st.tab === "camp" && camp ? wRange(camp.from, camp.to) + " · " + dm(Hours.isoDayOf(st.year, camp.from, 0)) + " → " + dm(Hours.isoDayOf(st.year, camp.to, 6)) : st.tab === "off" ? (weekRanges() || []).map(r => wRange(r[0], r[1])).join(" · ") : "";
        const sel = (id, html) => '<select id="' + id + '">' + html + "</select>";
        const pair = (a, b, A, B) => "<label>" + E(t("rep.pd.from")) + sel(a, A) + "</label><label>" + E(t("rep.pd.to")) + sel(b, B) + "</label>";
        /* only the menus that belong to the tab: year; + months (Month); + weeks (Weeks); Campaign / Off campaign are automatic */
        const ctl = "<label>" + E(t("rep.year")) + sel("rpYear", years.map(y => '<option value="' + y + '"' + (y === st.year ? " selected" : "") + ">" + y + "</option>").join("")) + "</label>" +
            (st.tab === "month" ? pair("rpFrom", "rpTo", monthOptions(sh.mFrom), monthOptions(sh.mTo)) : st.tab === "week" ? pair("rpWFrom", "rpWTo", weekOptions(sh.wFrom), weekOptions(sh.wTo))
                : auto ? '<span class="pd-auto">' + UI.icon("lock") + E(t("rep.pd.auto", { range: lockTxt })) + "</span>" : "");
        root.innerHTML = UI.pageHeader(App.labelOf("reports"), t("rep.subtitle")) +
            '<div class="card pd">' +
            /* 4.7.37: Export sits in the period card; the small "i" keeps the line that points to the reading guide of the report (4.5) */
            '<div class="pd-head"><span class="pd-ico">' + UI.icon("calendar") + '</span><div class="pd-ttl"><h2>' + E(t("rep.pd.title")) + "</h2><p>" + E(t("rep.pd.sub")) + "</p></div>" +
            '<div class="pd-act"><button type="button" class="pd-i" id="rpHelpBtn" aria-expanded="false" aria-controls="rpHelp" aria-label="' + E(t("rep.help")) + '" title="' + E(t("rep.help")) + '">' + UI.icon("info") + "</button>" +
            '<button type="button" class="button primary" id="rpExport">' + UI.icon("download") + E(t("rx.export")) + "</button></div></div>" +
            '<p class="rp-help" id="rpHelp" hidden>' + UI.icon("info") + "<span>" + E(t("rep.help")) + ' <a href="#settings/library">' + E(t("rep.helpLink")) + "</a></span></p>" +
            '<div class="pd-tabs" role="group" aria-label="' + E(t("rep.pd.title")) + '">' + tabBtn("year", "rep.tab.year", "calendar") + tabBtn("month", "rep.tab.month", "calendar") + tabBtn("week", "rep.tab.weeks", "clock") +
            (camp ? '<i class="pd-sep"></i>' + tabBtn("camp", "rep.tab.camp", "flag", "camp") + tabBtn("off", "rep.tab.off", "sun", "off") : "") + "</div>" +
            '<div class="pd-ctl">' + ctl + "</div>" + pc.sum + (pc.bar ? '<div class="pd-bar2">' + pc.bar + "</div>" : "") +
            (cov.kind === "cut" ? cutBanner(people, cov) : "") +
            /* 2.9: several technicians at once (team lead and managers) */
            (team ? '<div style="margin-top:1rem"><span class="muted" style="font-size:.85rem;font-weight:600">' + E(t("rep.chooseTechs")) + "</span>" +
                '<div class="chips" id="rpWho" role="group" aria-label="' + E(t("rep.chooseTechs")) + '" style="margin:.5rem 0 0">' +
                '<button type="button" class="chip' + (allOn ? " active" : "") + '" data-who="all" aria-pressed="' + allOn + '">' + E(t("rep.wholeTeam")) + "</button>" +
                technicians().map(x => { const on = !allOn && chosen.indexOf(x.id) >= 0;   /* picked individually */
                    return '<button type="button" class="chip' + (on ? " active" : "") + '" data-who="' + E(x.id) + '" aria-pressed="' + on + '">' + UI.avatar(x.name, "tiny") + E(x.name) + "</button>"; }).join("") +
                "</div></div>" : "") + "</div>" +
            '<div class="grid cols-5">' +
            UI.kpi(t("rep.normal"), Utils.hours(d.total.normal), "clock", "") +
            UI.kpi(t("rep.ot25"), Hours.otHtml(d.total.ot25, d.total.v25), "reports", "warning", "", "", { html: true, cap: t("ot.legend") }) +
            UI.kpi(t("rep.ot50"), Hours.otHtml(d.total.ot50, d.total.v50), "reports", "danger", "", "", { html: true, cap: t("ot.legend") }) +
            UI.kpi(t("rep.leaveDays"), fmt("leaveDays", d.total.leaveDays), "sun", "success", t("rep.timeOffSub", { value: Utils.hours(d.total.timeOff) })) +
            UI.kpi(t("rep.absences"), Utils.days(absences), "calendar", "", t("rep.absencesSub")) +
            "</div>" +
            '<div class="grid rp-charts" style="margin-top:1.1rem">' + chartHtml(people) + splitHtml(people) + "</div>" +
            '<div class="card"><h2>' + E(t(d.team ? "rep.teamTitle" : "rep.historyTitle", { period: periodLabel() })) + "</h2>" + tableHtml(d) +
            '<p class="info">' + E(t("rep.info")) + "</p>" +
            /* 4.7.6: months / weeks whose hours come from an Excel import */
            (people.some(p => p.rows.some(r => r.imported)) ? '<p class="info">' + E(t("rep.importNote")) + "</p>" : "") +
            /* 4.1.7: nothing is counted before the hire date of each person (engine: Hours.weekSummary) */
            (people.filter(p => p.user && p.user.hireDate).length ? '<p class="info">' + E(t("rep.fromHire", { list: people.map(p => p.user)
                .filter(u => u && u.hireDate).map(u => (people.length > 1 ? u.name + " " : "") + Utils.dateDmy(u.hireDate)).join(", ") })) + "</p>" : "") + "</div>";
        const q = s => root.querySelector(s);
        const onChange = (sel, f) => { const el = q(sel); if (el) el.addEventListener("change", f); };
        root.querySelectorAll("[data-who]").forEach(b => b.addEventListener("click", () => {
            const id = b.dataset.who;
            if (id === "all") st.people = null;
            else {
                const cur = st.people ? st.people.slice() : [];
                const i = cur.indexOf(id);
                if (i >= 0) cur.splice(i, 1); else cur.push(id);
                st.people = cur.length ? cur : null;
            }
            render();
        }));
        root.querySelectorAll("[data-tab]").forEach(b => b.addEventListener("click", () => setTab(b.dataset.tab)));
        const again = () => { st.campaign = null; render(); askCampaign(); };
        /* the two pairs of menus are two views of one period: editing one takes over (Month or Weeks tab) */
        const fromMonths = () => { const sh = shown(); st.tab = "month"; st.mode = "months"; st.from = sh.mFrom === null ? 0 : sh.mFrom; st.to = sh.mTo === null ? 11 : sh.mTo; };
        const fromWeeks = () => { const sh = shown(); st.tab = "week"; st.mode = "weeks"; st.wFrom = sh.wFrom === null ? 1 : sh.wFrom; st.wTo = sh.wTo === null ? Hours.isoWeeksIn(st.year) : sh.wTo; };
        q("#rpYear").addEventListener("change", e => {
            st.year = +e.target.value; st.wFrom = Math.min(st.wFrom, Hours.isoWeeksIn(st.year)); st.wTo = Math.min(st.wTo, Hours.isoWeeksIn(st.year));
            if (st.tab === "year") setTab("year"); else again();
        });
        onChange("#rpFrom", e => { fromMonths(); st.from = +e.target.value; if (st.to < st.from) st.to = st.from; render(); });
        onChange("#rpTo", e => { fromMonths(); st.to = +e.target.value; if (st.from > st.to) st.from = st.to; render(); });
        onChange("#rpWFrom", e => { fromWeeks(); st.wFrom = +e.target.value; if (st.wTo < st.wFrom) st.wTo = st.wFrom; again(); });
        onChange("#rpWTo", e => { fromWeeks(); st.wTo = +e.target.value; if (st.wFrom > st.wTo) st.wFrom = st.wTo; again(); });
        const add = q("#rpAddMonth");
        if (add) add.addEventListener("click", () => { st.to = Math.max(st.to, +add.dataset.month); st.tab = "month"; render(); });
        q("#rpExport").addEventListener("click", openExport);
        q("#rpHelpBtn").addEventListener("click", e => { const box = q("#rpHelp"); box.hidden = !box.hidden; e.currentTarget.setAttribute("aria-expanded", String(!box.hidden)); });
        const cols = q("#rpCols");
        if (cols) cols.addEventListener("click", () => {
            const on = q(".rp-scroll").classList.toggle("all");
            cols.setAttribute("aria-expanded", String(on));
            cols.textContent = t(on ? "rep.fewCols" : "rep.allCols");
        });
    }

    function init() {
        root = document.getElementById("page-reports");
        render();
    }

    return { init, render, data, runExport, FIELDS, fmt };
})();
