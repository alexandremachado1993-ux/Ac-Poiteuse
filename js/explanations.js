/* =============================================================
   explanations.js — "How my hours are counted"
   The REFERENCE DOCUMENT (2.4): shown in Settings (technicians) and
   Configuration (admins), downloadable (HTML) and printable (PDF).
   No longer included in the timesheet exports (request of 03/11).
   Every figure of the examples is computed with Hours and Countdown
   (the real constants and functions): the sheet cannot contradict
   the calculation.
   Plain texts (no HTML): the HTML renderer escapes them.
   ============================================================= */

const Explanations = (() => {
    "use strict";

    const h = Utils.hours;
    const t = I18n.t;
    /* 4.1.8: the collective agreement the company applies (metal industry, IDCC 3248), official page */
    const CCN_URL = "https://code.travail.gouv.fr/convention-collective/3248-metallurgie";

    function content() {
        const C = Hours;
        const o = Store.org();
        const B = o.weeklyBase, D = o.dayHours;
        const reg = t("expl.src.register");
        const pct = r => "+" + Math.round(r * 100) + " %";
        const rank = n => String(Math.round(n) + 1);
        const ot45 = C.overtime(45, B), extra = 45 - B;
        /* same valuation as Hours.payDetail(): every extra hour × (1 + recovery rate), hours from the 44th × 1.5 */
        const valued45 = extra + ot45.h25 * o.overtimeRecoveryRate + ot45.h50 * 0.5;
        /* 4.2: the texts follow the real rules (39 h ÷ 5, Monday → Friday with the register "OK") */
        const credit = t("expl.v.credit", { day: h(D), base: h(B), n: String(Math.round(B / D)) });
        return {
            title: t("expl.title"),
            intro: t("expl.intro"),
            rules: [
                [t("expl.r.week"), t("expl.v.goal", { goal: h(B) }), t("expl.v.contract", { goal: h(B) })],
                [t("expl.r.countdown"), t("expl.v.countdown", { goal: h(-B) }), reg],
                [t(o.creditWeekdaysOnly ? "expl.r.creditWeekdays" : "expl.r.credit"), credit, reg],
                [t(o.weekendHolidays && !o.creditWeekdaysOnly ? "expl.r.holiday" : "expl.r.holidayWeekdays"), credit, reg],
                [t("expl.r.lunch"), t("expl.v.deducted"), reg],
                [t("expl.r.ot25", { from: rank(o.overtime25From), to: String(o.overtime50From) }), t("expl.v.val25", { rate: pct(o.overtimeRecoveryRate) }), reg],
                [t("expl.r.ot50", { from: rank(o.overtime50From) }), t("expl.v.val50"), reg],
                [t("expl.r.night", { from: Utils.pad(o.nightStart) + ":00", to: Utils.pad(o.nightEnd) + ":00" }), t("expl.v.inTotal", { rate: pct(o.nightRate) }), t("expl.src.agreement", { art: "146" })],
                [t("expl.r.holidayWorked"), t("expl.v.inTotal", { rate: pct(o.holidayRate) }), t("expl.src.agreement", { art: "146" })],
                [t("expl.r.sunday"), t("expl.v.sunday", { rate: pct(o.sundayRate) }), t("expl.src.agreement", { art: "146" })],
                [t("expl.r.campaign", { from: o.paidOvertimeFromWeek, to: o.paidOvertimeToWeek }), t("expl.v.paid"), reg],
                [t("expl.r.outside", { from: o.paidOvertimeFromWeek, to: o.paidOvertimeToWeek }), t("expl.v.recover"), reg],
                [t("expl.r.validation"), t("expl.v.locked"), t("expl.src.app")],
                [t("expl.r.absWork"), t("expl.v.notCounted"), reg],
                [t("expl.r.nightWorker"), t("expl.v.nightWorker", { hours: C.NIGHT_HABITUAL_H, times: C.NIGHT_HABITUAL_TIMES, yearly: C.NIGHT_YEARLY_H }),
                    t("expl.src.agreement", { art: "108" })]
            ],
            points: [t("expl.p.total"), t("expl.p.noCumul"), t("expl.p.completed"), t("expl.p.approved"), t("expl.p.timeOff", { day: h(D) }), t("expl.p.nightRule")],
            examples: [
                [t("expl.ex1.title", { week: o.paidOvertimeFromWeek - 11 }), t("expl.ex1.detail", { goal: h(B), extra: h(extra), h25: h(ot45.h25), h50: h(ot45.h50), r25: (1 + o.overtimeRecoveryRate).toLocaleString(I18n.language()) }), t("expl.ex1.result", { value: h(valued45) })],
                [t("expl.ex2.title", { week: o.paidOvertimeFromWeek + 7 }), t("expl.ex2.detail", { extra: h(extra), p25: h(ot45.h25 * o.overtimeRecoveryRate), p50: h(ot45.h50 * 0.5) }), t("expl.ex2.result", { value: h(valued45) })],
                [t("expl.ex3.title"), t("expl.ex3.detail", { rate: pct(o.sundayRate) }), t("expl.ex3.result", { value: "+" + h(3 * o.sundayRate) })],
                [t("expl.ex4.title"), t("expl.ex4.detail", { rate: pct(o.nightRate) }), t("expl.result.total", { value: "+" + h(4 * o.nightRate) })],
                [t("expl.ex5.title"), t("expl.ex5.detail"), t("expl.ex5.result")]
            ],
            sources: t("expl.sources")
        };
    }

    /* Standalone reference document (Documents library): show, download or print */
    function documentHtml() {
        const E = Utils.escape;
        const css = "body{font:clamp(13px,.45vw + 9px,17px)/1.5 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#111;margin:0;padding:24px clamp(14px,3vw,56px)}" +
            "h1{font-size:20px;margin:0 0 4px}h3{font-size:14px;margin:16px 0 6px}table{width:100%;border-collapse:collapse;margin:6px 0 12px}" +
            "th,td{border:1px solid #ccc;padding:4px 6px;text-align:left;vertical-align:top}th{background:#f2f2f2}.num{text-align:right}" +
            ".info{color:#555}.example{border-left:4px solid #C8102E;padding:4px 10px;margin:8px 0;break-inside:avoid}.example p{margin:2px 0}" +
            ".example-result{font-weight:700}@page{margin:14mm}@media print{body{padding:0}}";
        return '<!DOCTYPE html><html lang="' + I18n.language() + '"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
            "<title>" + E(t("ref.title")) + "</title><style>" + css + Brand.CSS + "</style></head><body>" + Brand.headerHtml() +
            "<h1>" + E(t("ref.title")) + "</h1>" +
            bodyHtml() + "</body></html>";
    }

    function download() {
        Utils.download(documentHtml(), t("ref.fileName") + ".html", "text/html;charset=utf-8");
    }

    /* Prints (or saves as PDF) the reference document in an invisible frame */
    function print() {
        Utils.printHtml(documentHtml());
    }

    /* 4.5: how to read the time report (Reports → Export) — part of the reference document */
    const GUIDE = ["band", "counters", "target", "kpis", "pay", "recovery", "rates", "validate", "chart", "table", "weeks", "excel"];
    function guideHtml(id) {
        const E = Utils.escape;
        return "<h3" + (id ? ' id="' + id + '"' : "") + ">" + E(t("guide.title")) + "</h3>" + '<p class="info">' + E(t("guide.intro")) + "</p>" +
            '<dl class="guide">' + GUIDE.map(k => "<dt>" + E(t("guide." + k + ".t")) + "</dt><dd>" + E(t("guide." + k + ".d")) + "</dd>").join("") + "</dl>";
    }
    /* HTML body (no title, no container) */
    function bodyHtml() {
        const E = Utils.escape;
        const c = content();
                return '<p class="info">' + E(c.intro) + "</p>" +
            /* 4.1.8: link kept in the downloaded / printed document (the address is written in full for paper) */
            "<p>" + E(t("ref.ccn")) + ' : <a href="' + CCN_URL + '" target="_blank" rel="noopener noreferrer">' + CCN_URL + "</a></p>" +
            "<h3>" + E(t("expl.section.rules")) + "</h3>" +
            '<div class="scroll"><table class="table"><thead><tr><th>' + E(t("expl.col.reason")) + '</th><th class="num">' +
            E(t("expl.col.rate")) + "</th><th>" + E(t("expl.col.text")) + "</th></tr></thead><tbody>" +
            c.rules.map(r => "<tr><td>" + E(r[0]) + '</td><td class="num">' + E(r[1]) + "</td><td>" + E(r[2]) + "</td></tr>").join("") +
            "</tbody></table></div>" +
            "<ul>" + c.points.map(p => "<li>" + E(p) + "</li>").join("") + "</ul>" +
            "<h3>" + E(t("expl.section.examples")) + "</h3>" +
            c.examples.map(x => '<div class="example"><p><strong>' + E(x[0]) + "</strong></p><p>" + E(x[1]) + "</p>" +
                '<p class="example-result">' + E(x[2]) + "</p></div>").join("") +
            '<p class="info">' + E(c.sources) + "</p>" + guideHtml();
    }

    return { content, bodyHtml, documentHtml, download, print, guideHtml };
})();
