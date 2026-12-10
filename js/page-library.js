/* =============================================================
   page-library.js — documents library (Settings > Documents library, 4.7.16; layout 4.7.17)
   One list of the documents that REALLY exist in the app, for the rights of
   the signed-in person: show / download / print for the reference documents,
   the export of the requests, a button to the screen for the others.
   Nothing is stored here: documents are generated on demand with the
   current data (no document storage exists in the app).
   Rights are the ones of the screens the rows lead to (Permissions, App).
   ============================================================= */

const LibraryPage = (() => {
    "use strict";

    const E = Utils.escape;
    const t = I18n.t;
    const FAMILIES = ["ref", "reports", "leave", "admin", "backup"];
    let st = { text: "", family: "", sel: "", reader: "", landscape: true, msg: "" };
    let watching = false;
    let zone = null;

    const page = name => App.allowedPages().indexOf(name) >= 0;

    /* kind "doc" = show / download / print here; "export" = asks the format here; "go" = opens the screen that holds it */
    function rows() {
        const R = [
            { key: "rules", fam: "ref", type: "html", kind: "doc", body: () => Explanations.bodyHtml(), download: () => Explanations.download(), print: () => Explanations.print() },
            { key: "family", fam: "ref", type: "html", kind: "doc", landscape: true, body: () => FamilyEvents.bodyHtml(), download: l => FamilyEvents.download(l), print: l => FamilyEvents.print(l) },
            { key: "profiles", fam: "ref", type: "html", kind: "doc", body: () => ProfileDoc.bodyHtml(), download: () => ProfileDoc.download(), print: () => ProfileDoc.print() },
            { key: "guide", fam: "ref", type: "html", kind: "doc", body: () => Explanations.guideHtml() }
        ];
        if (page("clock")) R.push({ key: "timesheet", fam: "reports", type: "xls", kind: "go", hash: "#clock/sheet" });
        if (page("reports")) R.push({ key: "report", fam: "reports", type: "pdf", kind: "go", hash: "#reports" });
        if (page("leave")) R.push({ key: "leave", fam: "leave", type: "xls", kind: "export", run: f => LeavePage.exportList(false, f) });
        if (Permissions.can("hours.payment.manage") && page("leave")) R.push({ key: "pay", fam: "admin", type: "pdf", kind: "go", hash: "#leave/balances" });
        if (Permissions.can("audit.view")) R.push({ key: "audit", fam: "admin", type: "csv", kind: "go", hash: "#settings/audit" });
        R.push({ key: "backup", fam: "backup", type: "json", kind: "go", hash: "#settings/backup" });
        return R;
    }

    /* explicit keys (checked by the translation test) */
    const TEXT = {
        rules: ["lib.d.rules.t", "lib.d.rules.d"], family: ["lib.d.family.t", "lib.d.family.d"], guide: ["lib.d.guide.t", "lib.d.guide.d"], profiles: ["lib.d.profiles.t", "lib.d.profiles.d"],
        timesheet: ["lib.d.timesheet.t", "lib.d.timesheet.d"], report: ["lib.d.report.t", "lib.d.report.d"], leave: ["lib.d.leave.t", "lib.d.leave.d"],
        pay: ["lib.d.pay.t", "lib.d.pay.d"], audit: ["lib.d.audit.t", "lib.d.audit.d"], backup: ["lib.d.backup.t", "lib.d.backup.d"]
    };
    const FAMILY_KEY = { ref: "lib.fam.ref", reports: "lib.fam.reports", leave: "lib.fam.leave", admin: "lib.fam.admin", backup: "lib.fam.backup" };
    const TYPE_LABEL = { html: "HTML", pdf: "PDF", xls: "XLS", csv: "CSV", json: "JSON" };

    /* 4.7.17: wide screens (>= 900 px) show the list and a preview panel side by side; phones/tablets show the list only:
       one tap on a row opens an action sheet, "Show" opens the document full screen with Download / Print fixed at the bottom */
    const wide = () => !window.matchMedia || matchMedia("(min-width: 900px)").matches;
    const E_FMT = r => TYPE_LABEL[r.type];

    const match = r => {
        const q = st.text.trim().toLowerCase();
        return !q || (t(TEXT[r.key][0]) + " " + t(TEXT[r.key][1])).toLowerCase().indexOf(q) >= 0;
    };
    const visible = all => all.filter(r => (!st.family || r.fam === st.family) && match(r));

    function rowHtml(r) {
        const on = wide() && st.sel === r.key;
        return '<li class="lib-row' + (on ? " sel" : "") + '" data-row="' + r.key + '" role="button" tabindex="0"' + (wide() ? ' aria-pressed="' + on + '"' : "") + ">" +
            '<span class="lib-type ' + r.type + '" aria-hidden="true">' + TYPE_LABEL[r.type] + "</span>" +
            '<div class="lib-text"><b>' + E(t(TEXT[r.key][0])) + "</b><span>" + E(t(TEXT[r.key][1])) + '</span></div><span class="lib-chev" aria-hidden="true">&rsaquo;</span></li>';
    }

    /* buttons of one document; inSheet adds "Show" for the documents that can be read here */
    function actionsHtml(r, inSheet) {
        const btn = (act, label, cls) => '<button type="button" class="button ' + (cls || "secondary") + '" data-act="' + act + '" data-key="' + r.key + '">' + E(label) + "</button>";
        if (r.kind === "export") return btn("export", t("common.export") + "…", "primary");
        if (r.kind === "go") return btn("go", t("lib.go"), "primary");
        const land = r.landscape ? '<label class="check lib-land"><input type="checkbox" data-land' + (st.landscape ? " checked" : "") + "> " + E(t("fe.doc.landscape")) + "</label>" : "";
        return land + (inSheet ? btn("show", t("lib.show"), "primary") : "") +
            (r.download ? '<div class="lib-pair">' + btn("download", t("ref.download"), inSheet ? "secondary" : "primary") + btn("print", t("ref.print")) + "</div>" : "");
    }

    function asideHtml(r) {
        if (!r) return '<p class="empty">' + E(t("lib.none")) + "</p>";
        return '<div class="lib-prev-label">' + E(t("lib.preview")) + '</div><div class="lib-prev-body">' +
            (r.kind === "doc" ? r.body() : '<p class="info">' + E(t(TEXT[r.key][1])) + "</p>") + "</div>" +
            "<b>" + E(t(TEXT[r.key][0])) + '</b><span class="info">' + E(t("lib.onDemand", { f: E_FMT(r) })) + '</span><div class="lib-actions">' + actionsHtml(r, false) + "</div>";
    }

    function renderList() {
        const all = rows(), shown = visible(all);
        if (!shown.some(r => r.key === st.sel)) st.sel = shown.length ? shown[0].key : "";
        zone.querySelector("#libChips").innerHTML = ['<button type="button" class="chip' + (st.family ? "" : " on") + '" data-fam="">' + E(t("lib.all")) + " · " + all.length + "</button>"]
            .concat(FAMILIES.filter(f => all.some(r => r.fam === f)).map(f => '<button type="button" class="chip' + (st.family === f ? " on" : "") + '" data-fam="' + f + '">' +
                E(t(FAMILY_KEY[f])) + " · " + all.filter(r => r.fam === f).length + "</button>")).join("");
        zone.querySelector("#libList").innerHTML = FAMILIES.map(f => {
            const inFam = shown.filter(r => r.fam === f);
            return inFam.length ? '<h3 class="lib-fam">' + E(t(FAMILY_KEY[f])) + '</h3><ul class="lib-list">' + inFam.map(rowHtml).join("") + "</ul>" : "";
        }).join("") || '<p class="empty">' + E(t("lib.none")) + "</p>";
        const aside = zone.querySelector("#libAside");
        aside.hidden = !wide();
        aside.innerHTML = wide() ? asideHtml(all.find(r => r.key === st.sel)) : "";
        zone.querySelector("#libMsg").textContent = st.msg;
        zone.querySelectorAll("[data-fam]").forEach(b => b.addEventListener("click", () => { st.family = b.dataset.fam; st.sel = ""; renderList(); }));
        zone.querySelectorAll("[data-row]").forEach(li => {
            const pick = () => { st.sel = li.dataset.row; if (wide()) renderList(); else openActions(all.find(r => r.key === st.sel)); };
            li.addEventListener("click", pick);
            li.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
        });
        wireActions(zone, all);
    }

    function wireActions(root, all) {
        const land = root.querySelector("[data-land]");
        if (land) land.addEventListener("change", () => { st.landscape = land.checked; });
        root.querySelectorAll("[data-act]").forEach(b => b.addEventListener("click", () => {
            const r = all.find(x => x.key === b.dataset.key), act = b.dataset.act;
            if (act === "back") { st.reader = ""; render(); }
            else if (act === "show") { UI.closeSheet(); st.reader = r.key; render(); }
            else if (act === "download") r.download(st.landscape);
            else if (act === "print") r.print(st.landscape);
            else if (act === "go") { UI.closeSheet(); location.hash = r.hash; }
            else if (act === "export") { UI.closeSheet(); UI.askFormat(["pdf", "xlsx"], f => {
                const n = r.run(f);
                st.msg = n ? t("leave.exported", { n }) : t("leave.nothingToExport");
                if (zone.querySelector("#libMsg")) zone.querySelector("#libMsg").textContent = st.msg;
            }); }
        }));
    }

    /* phone: bottom sheet with the actions of one document */
    function openActions(r) {
        const all = rows();
        UI.openSheet('<div class="lib-sheet"><div class="lib-sheet-head"><span class="lib-type ' + r.type + '" aria-hidden="true">' + TYPE_LABEL[r.type] + '</span><div><b>' + E(t(TEXT[r.key][0])) +
            '</b><span class="info">' + E(t("lib.onDemand", { f: E_FMT(r) })) + '</span></div></div><div class="lib-actions">' + actionsHtml(r, r.kind === "doc") + "</div></div>",
        dlg => wireActions(dlg, all));
    }

    /* phone: the document full screen, Download / Print fixed at the bottom */
    function readerView(r) {
        zone.innerHTML = '<div class="card lib lib-reader"><button type="button" class="lib-back" data-act="back" data-key="' + r.key + '">&lsaquo; ' + E(t("lib.back")) + "</button><h2>" + E(t(TEXT[r.key][0])) +
            '</h2><div class="lib-reader-body">' + r.body() + '</div><div class="lib-sticky lib-actions">' + (r.download ? actionsHtml(r, false) : "") + "</div></div>";
        wireActions(zone, rows());
    }

    function render() {
        const all = rows(), r = st.reader && all.find(x => x.key === st.reader);
        if (r && !wide()) return readerView(r);
        st.reader = "";
        zone.innerHTML = '<div class="card lib"><h2 class="lib-title">' + E(t("set.tabLibrary")) + '</h2><p class="info">' + E(t("lib.info")) + "</p>" +
            '<input type="search" id="libSearch" class="lib-search" placeholder="' + E(t("lib.search")) + '" aria-label="' + E(t("lib.search")) + '" value="' + E(st.text) + '">' +
            '<div class="chips" id="libChips"></div><p class="info" id="libMsg" role="status"></p><div class="lib-grid"><div id="libList"></div><aside id="libAside" class="lib-aside"></aside></div></div>';
        zone.querySelector("#libSearch").addEventListener("input", e => { st.text = e.target.value; renderList(); });
        renderList();
    }

    function init(z) {
        zone = z;
        if (!watching && window.matchMedia && matchMedia("(min-width: 900px)").addEventListener) {
            watching = true;
            matchMedia("(min-width: 900px)").addEventListener("change", () => { if (zone && zone.isConnected && zone.querySelector(".lib")) render(); });
        }
        render();
    }

    return { init };
})();
