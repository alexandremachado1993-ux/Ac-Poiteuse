/* =============================================================
   family-events.js — paid leave for family events (4.7.11)
   Source: the national collective agreement of the metalworking industry
   (convention collective de la metallurgie, IDCC 3248), art. 90 (family events,
   no. 1 to 13) and art. 92.3 (sick child). FIXED table: it is not edited
   from the screens, a change of the convention = a change of this file.
   - days: the convention's number of days, counted Monday → Friday (public
     holidays excluded), "une semaine" = 5 days; taken in one block or split
     over several requests of the same event ("occurrence", eventGroup);
   - credited: no loss of pay → each day is worth dayHours like paid leave, WITHOUT
     touching the paid-leave balance (hours.js, weekCredits);
   - the managers choose which events can be requested (org keys fam_<code>);
   - 4.7.12: death of a child and announcement of a child's illness follow the Labour Code
     (L3142-4, public order, counted in working days Monday-Friday: 12 -> 10, 14 -> 12, 10 -> 9);
   - "sick child" (art. 92.3): a yearly allowance, only half-paid by the company
     and after one year of service → NOT credited by the app (payroll decides).
   ============================================================= */

const FamilyEvents = (() => {
    "use strict";

    /* name keys are written out in full (checked by the translation test) */
    const LIST = [
        { code: "childMarriage", name: "fe.childMarriage", ref: "art. 90, 1°", law: "L3142-4, 2°", days: 1, credited: true },
        { code: "birth", name: "fe.birth", ref: "art. 90, 2°", law: "L3142-4, 3°", days: 3, credited: true },
        { code: "adoption", name: "fe.adoption", ref: "art. 90, 3°", law: "L3142-4, 3°", days: 3, credited: true },
        { code: "childDeath25", name: "fe.childDeath25", ref: "art. 90, 4°", law: "L3142-4, 4°", days: 10, credited: true },
        { code: "mourningChild", name: "fe.mourningChild", ref: "art. 90, 5°", law: "L3142-1-1", days: 8, credited: true },
        { code: "spouseDeath", name: "fe.spouseDeath", ref: "art. 90, 6°", law: "L3142-4, 5°", days: 3, credited: true },
        { code: "parentDeath", name: "fe.parentDeath", ref: "art. 90, 7°", law: "L3142-4, 5°", days: 3, credited: true },
        { code: "childIllness", name: "fe.childIllness", ref: "art. 90, 8°", law: "L3142-4, 6°", days: 9, credited: true },
        { code: "childDeathU25", name: "fe.childDeathU25", ref: "art. 90, 9°", law: "L3142-4, 4°", days: 12, credited: true },
        { code: "ownMarriage", name: "fe.ownMarriage", ref: "art. 90, 10°", law: "L3142-4, 1°", days: 5, credited: true },
        { code: "spouseDeathKids", name: "fe.spouseDeathKids", ref: "art. 90, 11°", law: "", days: 5, credited: true },
        { code: "grandparentDeath", name: "fe.grandparentDeath", ref: "art. 90, 12°", law: "", days: 1, credited: true },
        { code: "grandchildDeath", name: "fe.grandchildDeath", ref: "art. 90, 13°", law: "", days: 1, credited: true },
        { code: "sickChild", name: "fe.sickChild", ref: "art. 92.3", law: "L1225-61", days: 3, credited: false, pool: "sickChild" },
        { code: "sickChildMore", name: "fe.sickChildMore", ref: "art. 92.3", law: "L1225-61", days: 5, credited: false, pool: "sickChild" }
    ];

    const find = code => LIST.find(e => e.code === code) || null;
    const orgKey = code => "fam_" + code;
    const isEnabled = code => !!find(code) && Store.org()[orgKey(code)] !== false;
    const enabledList = () => LIST.filter(e => isEnabled(e.code));

    /* Monday → Friday, public holidays excluded, whatever the paid-leave day rule is (decision of 02/12/2026) */
    const counts = iso => {
        const date = Utils.utcDate(iso), wd = date.getUTCDay();
        return wd >= 1 && wd <= 5 && !Holidays.isHoliday(date);
    };
    function daysOf(startIso, endIso) {
        let n = 0;
        for (let iso = startIso; iso <= endIso; iso = Utils.addDays(iso, 1)) if (counts(iso)) n += 1;
        return n;
    }
    /* last day of `n` counted days starting at `startIso` (the start itself counts if it is a working day) */
    function endFor(startIso, n) {
        let iso = startIso, left = Math.max(1, n), last = startIso;
        for (let guard = 0; guard < 400 && left > 0; guard++) {
            if (counts(iso)) { left -= 1; last = iso; }
            iso = Utils.addDays(iso, 1);
        }
        return last;
    }

    /* a request that carries a listed event and that credits hours */
    const isCredited = r => !!r && r.type === "family_event" && !!find(r.event) && find(r.event).credited;

    const live = r => ["rejected", "cancelled"].indexOf(r.status) < 0;
    /* days already used by the occurrence (or by the year for the yearly allowance) of this event */
    function usedBy(ev, requests, group, year, exceptId) {
        let used = 0;
        requests.forEach(r => {
            if (r.id === exceptId || r.type !== "family_event" || !r.event || !live(r)) return;
            const re = find(r.event);
            const same = ev.pool ? !!re && re.pool === ev.pool && r.startDate.slice(0, 4) === year : !!group && r.eventGroup === group;
            if (same) used += daysOf(r.startDate, r.endDate);
        });
        return used;
    }

    /* "" = accepted, else the error code (leave.js messages "lv.err.<code>"). `requests` = the owner's requests. */
    function check(f, requests, exceptId) {
        if (!f.event) return "";                       /* older request without a listed event: no rule */
        const ev = find(f.event);
        if (!ev) return "familyUnknown";
        if (!isEnabled(ev.code)) return "familyDisabled";
        const n = daysOf(f.startDate, f.endDate);
        if (n < 1) return "familyNoDay";
        const group = f.eventGroup || "";
        if (group && !requests.some(r => r.id === group && r.event === ev.code && r.eventGroup === group)) return "familyGroup";
        return usedBy(ev, requests, group, String(f.startDate).slice(0, 4), exceptId) + n > ev.days ? "familyQuota" : "";
    }

    /* occurrences of this event that still have days to take: [{ group, start, used, left }] */
    function openOccurrences(code, requests) {
        const ev = find(code);
        if (!ev || ev.pool) return [];
        return requests.filter(r => r.type === "family_event" && r.event === code && r.eventGroup === r.id && live(r)).map(r => {
            const used = usedBy(ev, requests, r.id, "", "");
            return { group: r.id, start: r.startDate, used, left: ev.days - used };
        }).filter(o => o.left > 0);
    }
    /* days left for the yearly allowance, or for the occurrence `group` ("" = a new event) */
    function daysLeft(code, requests, group, year, exceptId) {
        const ev = find(code);
        return ev ? ev.days - usedBy(ev, requests, group || "", year, exceptId || "") : 0;
    }

    /* ---- 4.7.12: reference document "Special leave" (Documents library), same for every profile ---- */
    const t = (k, v) => I18n.t(k, v);
    const E = s => Utils.escape(s);
    const P_KEYS = ["fe.doc.p1", "fe.doc.p2", "fe.doc.p3", "fe.doc.p4", "fe.doc.p5", "fe.doc.p6"];
    const A_KEYS = ["fe.doc.a1", "fe.doc.a2", "fe.doc.a3", "fe.doc.a4", "fe.doc.a5"];

    /* one row per event; the two sick-child entries share a row. The days come from LIST, so table and rules never differ. */
    function docRows() {
        return LIST.filter(e => e.code !== "sickChildMore").map(e => {
            const more = find("sickChildMore");
            const days = e.pool ? t("fe.doc.year", { n: e.days, more: more.days }) : t("fe.days", { n: e.days });
            const ref = t("fe.doc.refConv", { ref: e.ref }) + (e.law ? " ; " + t("fe.doc.refLaw", { law: e.law.replace(/-/g, "\u2011") }) : "");
            return [t("fe." + e.code), days, t("fe.doc.x." + e.code), ref];
        });
    }
    function tableHtml() {
        return '<div class="scroll"><table class="table"><thead><tr><th>' + E(t("fe.doc.c.motif")) + '</th><th>' + E(t("fe.doc.c.days")) + "</th><th>" +
            E(t("fe.doc.c.exc")) + "</th><th>" + E(t("fe.doc.c.ref")) + "</th></tr></thead><tbody>" +
            docRows().map(r => "<tr>" + r.map(c => "<td>" + E(c) + "</td>").join("") + "</tr>").join("") + "</tbody></table></div>";
    }
    function bodyHtml() {
        const hours = Utils.hours(Store.org().dayHours);
        return "<h3>" + E(t("fe.doc.h.principles")) + "</h3><ul>" + P_KEYS.map(k => "<li>" + E(t(k)) + "</li>").join("") + "</ul>" +
            "<h3>" + E(t("fe.doc.h.app")) + "</h3><ul>" + A_KEYS.map(k => "<li>" + E(t(k, { hours })) + "</li>").join("") + "</ul>" +
            "<h3>" + E(t("fe.doc.h.table")) + "</h3>" + tableHtml() + '<p class="info">' + E(t("fe.doc.note")) + "</p>";
    }
    function documentHtml(landscape) {
        const css = "body{font:13px/1.45 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#111;margin:24px}" +
            "h1{font-size:19px;margin:0 0 4px}h3{font-size:14px;margin:16px 0 6px}table{width:100%;border-collapse:collapse;margin:6px 0 12px}" +
            "th,td{border:1px solid #ccc;padding:4px 6px;text-align:left;vertical-align:top}th{background:#f2f2f2}tr{break-inside:avoid}" +
            ".info{color:#555}@page{size:A4 " + (landscape ? "landscape" : "portrait") + ";margin:12mm}@media print{body{margin:0}}";
        return '<!DOCTYPE html><html lang="' + I18n.language() + '"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
            "<title>" + E(t("fe.doc.title")) + "</title><style>" + css + Brand.CSS + "</style></head><body>" + Brand.headerHtml() + "<h1>" + E(t("fe.doc.title")) + "</h1>" + bodyHtml() + "</body></html>";
    }
    const download = landscape => Utils.download(documentHtml(landscape), t("fe.doc.fileName") + ".html", "text/html;charset=utf-8");
    const print = landscape => Utils.printHtml(documentHtml(landscape));

    return { LIST, find, orgKey, isEnabled, enabledList, daysOf, endFor, isCredited, check, openOccurrences, daysLeft, bodyHtml, documentHtml, download, print };
})();
