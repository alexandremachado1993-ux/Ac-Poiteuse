/* =============================================================
   profile-doc.js — 4.7.48 — Library document "How the application works, by profile".
   One body, filtered by the profile of the person who reads it (technician, team lead,
   quality manager / director, IT administrator). Figures (delays, campaign weeks, idle
   time…) come from the time rules (Store.org()): the document follows the configuration.
   ============================================================= */
const ProfileDoc = (() => {
    "use strict";
    const t = I18n.t, E = Utils.escape;
    const GROUP = { technician: "T", team_lead: "L", quality: "M", director: "M", it_admin: "A" };
    const MENU = { T: ["dashboard", "clock", "leave", "reports", "settings"], L: ["dashboard", "validation", "leave", "team", "reports", "settings"],
        M: ["dashboard", "validation", "leave", "team", "reports", "settings"], A: ["dashboard", "team", "settings"] };
    const groupOf = () => { const u = Store.user(Store.currentUserId()); return (u && GROUP[u.role]) || "T"; };
    const li = s => "<li>" + E(s) + "</li>";
    const ul = a => "<ul>" + a.filter(Boolean).map(li).join("") + "</ul>";
    const sync = k => '<p class="info">' + E(t(k)) + "</p>";
    const menuOf = g => MENU[g].map(p => t(p === "reports" && g === "T" ? "nav.myHours" : "nav." + p)).join(" · ");

    function sections(g) {
        const o = Store.org(), a = o.paidOvertimeFromWeek, b = o.paidOvertimeToWeek;
        const S = [
            ["intro", "TLMA", () => "<p>" + E(t("pd.intro.p1")) + "</p><p>" + E(t("pd.intro.p2")) + "</p>" + sync("pd.sync.intro")],
            ["prof", "TLMA", () => {
                const rows = g === "M" ? ["T", "L", "M", "A"] : [g];
                const body = g === "M"
                    ? '<div class="scroll"><table class="table"><thead><tr><th>' + E(t("pd.prof.col.profile")) + "</th><th>" + E(t("pd.prof.col.what")) + "</th><th>" + E(t("pd.prof.col.menu")) + "</th></tr></thead><tbody>" +
                        rows.map(r => "<tr><td><strong>" + E(t("pd.role." + r + ".n")) + "</strong></td><td>" + E(t("pd.role." + r + ".d")) + "</td><td>" + E(menuOf(r)) + "</td></tr>").join("") + "</tbody></table></div>"
                    : '<div class="example"><p><strong>' + E(t("pd.prof.you")) + " : " + E(t("pd.role." + g + ".n")) + "</strong></p><p>" + E(t("pd.role." + g + ".d")) + '</p><p class="info">' + E(t("pd.prof.menu")) + " : " + E(menuOf(g)) + "</p></div>";
                return "<p>" + E(t("pd.prof.p1")) + "</p>" + body + (g === "M" ? "" : '<p class="info">' + E(t("pd.prof.others", { p: ["T", "L", "M", "A"].filter(x => x !== g).map(x => t("pd.role." + x + ".n")).join(", ") })) + "</p>");
            }],
            ["login", "TLMA", () => ul([t("pd.login.b1"), Number(o.idleLogoutMinutes) > 0 ? t("pd.login.b2", { n: o.idleLogoutMinutes }) : "", t("pd.login.b3"), t("pd.login.b4")]) + sync("pd.sync.intro")],
            ["clock", "T", () => ul([t("pd.clock.b1", { h: t("nav.dashboard"), p: t("nav.clock") }), Number(o.undoSeconds) > 0 ? t("pd.clock.undo", { n: o.undoSeconds }) : "", o.weekClosureRequired ? t("pd.clock.close") : "",
                o.nightCountdown ? t("pd.clock.night", { a: o.nightStart }) : "", t("pd.clock.alerts", { r: o.restDailyHours, w: o.restWeeklyHours, m: o.maxWeekHours })])],
            ["weeks", "TLM", () => "<p>" + E(t("pd.weeks.p1", { a, b })) + "</p><ol>" + ["s1", "s2", "s3"].map(k => li(t("pd.weeks." + k))).join("") + "</ol>" +
                ul([t("pd.weeks.b1"), t("pd.weeks.b2", { n: o.unlockEscalationDays }), t("pd.weeks.b3")]) + sync("pd.sync.flow")],
            ["hours", "TLM", () => ul([t("pd.hours.b1"), t("pd.hours.b2", { a: o.overtime25From + 1, b: o.overtime50From, c: o.overtime50From + 1, n1: o.nightStart, n2: o.nightEnd }), t("pd.hours.b3", { a, b }), t("pd.hours.b4")])],
            ["leave", "TLM", () => ul([t("pd.leave.b1"), t("pd.leave.b2", { a: o.leaveNoticeShort, b: o.leaveNoticeMid, c: o.leaveNoticeLong }),
                t("pd.leave.b3", { a: o.leaveRemind1, b: o.leaveRemind2, c: o.leaveRemind3 }), t("pd.leave.b4"), g === "T" ? "" : t("pd.leave.b5")]) + sync("pd.sync.flow")],
            ["away", "LM", () => "<p>" + E(t("pd.away.p1")) + "</p><p>" + E(t("pd.away.p2")) + "</p>" + ul([t("pd.away.b1"), t("pd.away.b2"), t("pd.away.b3"), t("pd.away.b4")])],
            ["nobody", "TLM", () => "<p>" + E(t("pd.nobody.p1")) + "</p>" + ul([g === "T" ? t("pd.nobody.T") : "", g === "L" ? t("pd.nobody.L") : "", g === "M" ? t("pd.nobody.M") : "", g === "T" ? "" : t("pd.nobody.b3"), g === "T" ? "" : t("pd.nobody.b4")])],
            ["pay", "TM", () => (g === "T" ? "<p>" + E(t("pd.pay.T")) + "</p>" : ul([t("pd.pay.b1"), t("pd.pay.b2"), t("pd.pay.b3")])) + sync("pd.sync.flow")],
            ["year", "TM", () => ul([t("pd.year.b1"), t("pd.year.b2"), t("pd.year.b3"), g === "M" ? t("pd.year.b4") : ""])],
            ["notif", "TLMA", () => "<p>" + E(t("pd.notif.p1")) + "</p>" + sync("pd.sync.flow")],
            ["team", "LMA", () => ul(g === "A" ? [t("pd.team.A1"), t("pd.team.A2")]
                : [t("pd.team.b1", { m: g === "M" ? ", " + t("pd.team.m") : "" }), t("pd.team.b2"), g === "M" ? t("pd.team.b3") : "", t("pd.team.b4")]) + sync("pd.sync.data")],
            ["ex", "TLM", () => '<div class="example"><ol>' + [1, 2, 3, 4, 5, 6].map(i => li(t("pd.ex." + i))).join("") + "</ol></div>"],
            ["faq", "TLM", () => [1, 2, 3, 4, 5, 6, 7].map(i => "<details><summary>" + E(t("pd.faq." + "q" + i)) + "</summary><p>" + E(t("pd.faq." + "a" + i)) + "</p></details>").join("")]
        ];
        return S.filter(s => s[1].indexOf(g) >= 0).map(s => ({ id: s[0], html: s[2] }));
    }
    const TITLE = { intro: "pd.intro.t", prof: "pd.prof.t", login: "pd.login.t", clock: "pd.clock.t", weeks: "pd.weeks.t", hours: "pd.hours.t", leave: "pd.leave.t", away: "pd.away.t", nobody: "pd.nobody.t",
        pay: "pd.pay.t", year: "pd.year.t", notif: "pd.notif.t", team: "pd.team.t", ex: "pd.ex.t", faq: "pd.faq.t" };

    function bodyHtml() {
        return sections(groupOf()).map(s => "<h3>" + E(t(TITLE[s.id])) + "</h3>" + s.html()).join("");
    }
    function documentHtml() {
        const css = "body{font:clamp(13px,.45vw + 9px,17px)/1.5 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#111;margin:0;padding:24px clamp(14px,3vw,56px)}.cols{column-width:30em;column-gap:2.4em}h1{font-size:20px;margin:0 0 4px}h3{font-size:1.08em;margin:1.1em 0 .4em;break-after:avoid}table{break-inside:avoid}" +
            "table{width:100%;border-collapse:collapse;margin:6px 0 12px}th,td{border:1px solid #ccc;padding:4px 6px;text-align:left;vertical-align:top}th{background:#f2f2f2}" +
            ".info{color:#555}.example{border-left:4px solid #C8102E;padding:4px 10px;margin:8px 0;break-inside:avoid}details{margin:4px 0}summary{font-weight:700}@page{margin:14mm}@media print{body{padding:0}details{display:block}}";
        return '<!DOCTYPE html><html lang="' + I18n.language() + '"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + E(t("pd.title")) +
            "</title><style>" + css + Brand.CSS + "</style></head><body>" + Brand.headerHtml() + "<h1>" + E(t("pd.title")) + '</h1><div class="cols">' + bodyHtml().replace(/<details>/g, "<details open>") + "</div></body></html>";
    }
    const download = () => Utils.download(documentHtml(), t("pd.fileName") + ".html", "text/html;charset=utf-8");
    const print = () => Utils.printHtml(documentHtml());

    return { bodyHtml, documentHtml, download, print, groupOf };
})();
