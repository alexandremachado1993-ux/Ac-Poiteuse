/* =============================================================
   pay-sheet.js — 4.8: payment sheet of the hours that are due.
   The director types the gross HOURLY RATE once, on the contract line of the person's profile; the sheet is then computed on every display:
   week by week, gross hours then each premium in its own column (+25 %, +50 %,
   night / public holiday, work during leave, Sundays), minus what is already paid,
   hours and amounts. Nothing is written until "Mark as paid".
   Right: "hours.payment.manage" (director). Rates are readable by nobody else.
   ============================================================= */

const PaySheet = (() => {
    "use strict";
    const E = Utils.escape;
    const t = I18n.t;
    let shown = null;                 /* the sheet on screen: { at, people } — frozen until regenerated */
    let msg = { cls: "", text: "" };

    const can = () => Permissions.can("hours.payment.manage");
    const eur = Utils.eur;
    const hh = n => Utils.hours(n);

    /* Technicians of the director's perimeter with what is due, paid and left (pure reading) */
    function build() {
        const me = Store.currentUserId(), today = Utils.isoLocal(Date.now());
        return Store.users().filter(x => x.role === "technician" && x.accountStatus !== "disabled" && Permissions.canSeeUser(me, x.id)).map(x =>
            Store.withUser(x.id, () => {
                const d = Hours.payDetail(), paid = Store.paidTotals(x.id);
                const left = { campaign: Math.max(0, d.totals.campaign - paid.campaign), sunday: Math.max(0, d.totals.sunday - paid.sunday) };
                const rate = Store.rateOn(x.id, today), hours = left.campaign + left.sunday;
                /* each week is valued at the rate in force at its end (the contract changes, the rate follows) */
                const rows = d.rows.map(r => Object.assign({}, r, { rate: Store.rateOn(x.id, r.to) }));
                const outRate = Store.rateOn(x.id, d.upTo), dueAmount = rate ? rows.filter(r => r.ready).reduce((n, r) => n + (r.campaign + r.sunday) * r.rate, 0) + d.sundayOut * outRate : null;
                const paidHours = paid.campaign + paid.sunday, paidAmount = rate ? (paid.amount > 0 ? paid.amount : paidHours * rate) : null;
                return { user: { id: x.id, name: x.name }, rate, rows, sundayOut: d.sundayOut, outRate, pending: d.pending, totals: d.totals, paid, left, hours, dueAmount, paidAmount,
                    amount: rate ? Math.max(0, dueAmount - paidAmount) : null, upTo: d.upTo };
            }));
    }

    /* 4.9: why a week is not payable yet = the step that is missing */
    const waitKey = r => r.status === "sent" ? "pay.wait.sent" : r.status === "pending_lock" ? "pay.wait.lock" : r.status === "returned" ? "pay.wait.returned" : "pay.wait.none";
    const cell = (v, rate) => '<td class="num">' + (Math.abs(v) < 1e-9 ? "—" : E(hh(v))) + "</td>";

    function personHtml(p) {
        const D = Utils.dateDmy, paidH = p.paid.campaign + p.paid.sunday, dueH = p.totals.campaign + p.totals.sunday;
        const money = (h, rate) => rate ? '<td class="num">' + E(eur(h * rate)) + "</td>" : '<td class="num">—</td>';
        return '<section class="pay-person"><h3>' + E(p.user.name) + " · " + (p.rate ? E(t("pay.rateOf", { rate: eur(p.rate) })) : '<span class="pay-missing">' + E(t("pay.noRate")) + "</span>") + "</h3>" +
            '<div class="scroll"><table class="table"><thead><tr><th>' + E(t("pay.col.week")) + "</th><th>" + E(t("pay.col.period")) + '</th><th class="num">' + E(t("pay.col.gross")) +
            '</th><th class="num">+25 %</th><th class="num">+50 %</th><th class="num">' + E(t("pay.col.night")) + '</th><th class="num">' + E(t("pay.col.sunday")) + '</th><th class="num">' + E(t("pay.col.total")) + '</th><th class="num">' + E(t("pay.col.amount")) + "</th></tr></thead><tbody>" +
            (p.rows.length || p.sundayOut > 1e-9 ? p.rows.map(r => { const tot = r.campaign + r.sunday;
                return "<tr" + (r.ready ? "" : ' class="pay-pending"') + "><td>" + E(t("pay.weekN", { n: r.week + "/" + String(r.year).slice(2) })) + (r.ready ? "" : '<br><small class="pay-wait">' + E(t(waitKey(r))) + "</small>") + "</td><td class=\"nowrap\">" + E(D(r.from).slice(0, 5) + " → " + D(r.to).slice(0, 5)) + "</td>" +
                    cell(r.gross) + cell(r.p25) + cell(r.p50) + cell(r.prem) + cell(r.sunday) + '<td class="num"><strong>' + E(hh(tot)) + "</strong></td>" + (r.ready ? money(tot, r.rate) : '<td class="num">—</td>') + "</tr>"; }).join("") +
                (p.sundayOut > 1e-9 ? "<tr><td colspan=\"2\">" + E(t("pay.outCampaign")) + "</td>" + cell(0) + cell(0) + cell(0) + cell(0) + cell(p.sundayOut) + '<td class="num"><strong>' + E(hh(p.sundayOut)) + "</strong></td>" + money(p.sundayOut, p.outRate) + "</tr>" : "")
                : '<tr><td colspan="9" class="empty">' + E(t("pay.nothingDue")) + "</td></tr>") +
            "</tbody><tfoot>" +
            '<tr><th colspan="2">' + E(t("pay.totalDue")) + "</th>" + ["gross", "p25", "p50", "prem", "sunday"].map(k => '<th class="num">' + E(hh(p.totals[k])) + "</th>").join("") +
            '<th class="num">' + E(hh(dueH)) + '</th><th class="num">' + (p.rate ? E(eur(p.dueAmount)) : "—") + "</th></tr>" +
            (p.pending.weeks ? '<tr class="pay-pending"><td colspan="7">' + E(t("pay.waiting", { n: p.pending.weeks })) + '</td><td class="num">' + E(hh(p.pending.campaign + p.pending.sunday)) + '</td><td class="num">—</td></tr>' : "") +
            '<tr><td colspan="7">' + E(t("pay.alreadyPaid")) + '</td><td class="num">' + (paidH > 0.004 ? "−" + E(hh(paidH)) : "—") + "</td>" + (p.rate && paidH > 0.004 ? '<td class="num">−' + E(eur(p.paidAmount)) + "</td>" : '<td class="num">—</td>') + "</tr>" +
            '<tr class="strong"><td colspan="7">' + E(t("pay.left.title")) + '</td><td class="num"><strong>' + E(hh(p.hours)) + '</strong></td><td class="num"><strong>' + (p.rate ? E(eur(p.amount)) : "—") + "</strong></td></tr>" +
            "</tfoot></table></div></section>";
    }

    function sheetHtml(m) {
        const total = m.people.reduce((n, p) => n + (p.amount || 0), 0), missing = m.people.filter(p => !p.rate && p.hours > 0.004);
        return '<div class="pay-sheet"><h2>' + E(t("pay.sheetTitle")) + '</h2><p class="info">' + E(t("pay.sheetInfo", { date: Utils.dateDmy(m.at), upTo: Utils.dateDmy(m.people.length ? m.people[0].upTo : m.at) })) + "</p>" +
            '<p class="pay-gross">' + E(t("pay.grossNote")) + "</p>" +
            m.people.map(personHtml).join("") +
            '<p class="pay-grand">' + E(t("pay.grandTotal")) + " : <strong>" + E(eur(total)) + "</strong></p>" +
            (m.people.some(p => p.pending.weeks) ? '<p class="warning">' + E(t("pay.waitingWarn", { names: m.people.filter(p => p.pending.weeks).map(p => p.user.name + " (" + p.pending.weeks + ")").join(", ") })) + "</p>" : "") +
            (missing.length ? '<p class="warning">' + E(t("pay.missingRates", { names: missing.map(p => p.user.name).join(", ") })) + "</p>" : "") + "</div>";
    }

    function csvRows(m) {
        const D = Utils.dateDmy, rows = [[t("admin.col.person"), t("pay.col.week"), t("pay.col.period"), t("pay.col.gross"), "+25 %", "+50 %", t("pay.col.night"), t("pay.col.sunday"), t("pay.col.total"), t("pay.rate"), t("pay.col.amount"), t("pay.col.status")]];
        const n = v => String(Math.round(v * 100) / 100).replace(".", ",");
        m.people.forEach(p => {
            p.rows.forEach(r => { const tot = r.campaign + r.sunday;
                rows.push([p.user.name, r.week, D(r.from) + " → " + D(r.to), n(r.gross), n(r.p25), n(r.p50), n(r.prem), n(r.sunday), n(tot), r.rate && r.ready ? n(r.rate) : "", r.rate && r.ready ? n(tot * r.rate) : "", r.ready ? t("pay.status.ok") : t(waitKey(r))]); });
            if (p.sundayOut > 1e-9) rows.push([p.user.name, t("pay.outCampaign"), "", "", "", "", "", n(p.sundayOut), n(p.sundayOut), p.outRate ? n(p.outRate) : "", p.outRate ? n(p.sundayOut * p.outRate) : ""]);
            const paidH = p.paid.campaign + p.paid.sunday;
            rows.push([p.user.name, t("pay.alreadyPaid"), "", "", "", "", "", "", n(-paidH), p.rate ? n(p.rate) : "", p.rate ? n(-p.paidAmount) : ""]);
            rows.push([p.user.name, t("pay.left.title"), "", "", "", "", "", "", n(p.hours), p.rate ? n(p.rate) : "", p.rate ? n(p.amount) : ""]);
        });
        return rows;
    }

    const CSS = "body{font:13px/1.45 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#111;margin:24px}h2{font-size:20px;margin:0 0 4px}h3{font-size:15px;margin:22px 0 6px}" +
        "table{width:100%;border-collapse:collapse;margin:6px 0 12px}th,td{border:1px solid #ccc;padding:4px 6px;text-align:left}th{background:#f2f2f2}.num{text-align:right;white-space:nowrap}" +
        ".info{color:#555}.pay-gross{font-weight:700;color:#7D1F35;margin:4px 0 10px}tr.strong td{font-weight:700;background:#fafafa}.pay-grand{font-size:16px}.pay-missing{color:#B45309}tr.pay-pending td{color:#777;background:#fff7ed}.pay-wait{color:#B45309}@page{margin:12mm;size:landscape}";

    /* 4.7.14: printed through the shared frame, with the company header and logo (it used to open a pop-up without them) */
    function print(m) {
        Utils.printHtml('<!DOCTYPE html><html lang="' + I18n.language() + '"><head><meta charset="UTF-8"><title>' + E(t("pay.sheetTitle")) + "</title><style>" + CSS + Brand.CSS + "</style></head><body>" +
            Brand.headerHtml() + sheetHtml(m) + "</body></html>");
        return true;
    }

    /* Records, for every person, what is left to pay (both categories) — one payment each, noted with the sheet's date */
    function markPaid(m) {
        let n = 0;
        m.people.forEach(p => ["sunday", "campaign"].forEach(k => {
            if (p.left[k] > 0.004 && Store.addPayment(p.user.id, k, p.left[k], t("pay.sheetNote", { date: Utils.dateDmy(m.at) }), p.rate ? p.amount * p.left[k] / p.hours : null) === true) n += 1;
        }));
        return n;
    }

    /* Computed on every display: the rates come from the contract lines of each person (profile), nothing to type here */
    function panelHtml() {
        if (!can()) return "";
        shown = { at: Utils.isoLocal(Date.now()), people: build() };
        return '<div class="card pay-panel"><p class="info">' + E(t("pay.panelInfo")) + "</p>" +
            (msg.text ? '<p class="' + msg.cls + '">' + E(msg.text) + "</p>" : "") + sheetHtml(shown) +
            '<div class="actions"><button type="button" class="button" id="payExport">' + E(t("common.export")) +
            '</button><button type="button" class="button primary" id="payMark">' + E(t("pay.markPaid")) + "</button></div></div>";
    }

    function attach(root, redraw) {
        if (!can()) return;
        const q = s => root.querySelector(s);
        /* 4.7.14: one Export button, the format is asked after the click */
        if (q("#payExport")) q("#payExport").addEventListener("click", () => UI.askFormat(["pdf", "xlsx", "csv"], f => {
            if (f === "pdf") { print(shown); return; }
            const rows = csvRows(shown);
            Exports.tableOut(f, { title: t("pay.sheetTitle"), head: rows[0], rows: rows.slice(1), fileBase: t("pay.fileName") + "_" + shown.at });
        }));
        if (q("#payMark")) q("#payMark").addEventListener("click", () => {
            if (!confirm(t("pay.confirmMark"))) return;
            const n = markPaid(shown); msg = { cls: "success", text: t("pay.marked", { n }) }; redraw();
        });
    }

    /* 4.7.38: the sheet of ONE person (employee file > Payment): same document, same figures; false when there is nothing to show */
    function printOne(userId) {
        if (!can()) return false;
        const people = build().filter(x => x.user.id === userId);
        return people.length ? print({ at: Utils.isoLocal(Date.now()), people }) : false;
    }

    return { can, build, printOne, personHtml, sheetHtml, csvRows, markPaid, panelHtml, attach };
})();
