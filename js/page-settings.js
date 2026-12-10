/* =============================================================
   page-settings.js — Settings (version 2.6)
   Tabs from the PERMISSIONS (2.8): My account = ONE page (4.7.44) with four
   markers — Profile · Security · My workspace (3.2, everybody: display only,
   layout.js) · Preferences (accesses, reminders, application update) ·
   Team rules and Clients (settings.manage) · Sections (users.manage) ·
   Rights & access (permissions.request / permissions.manage) · Audit
   trail (audit.view) · Backup (own account; full backup with
   users.manage) · Reference document. Panels: page-admin-panels.js.
   Fields are saved as soon as they change; the page is not rebuilt on
   every data change (typing is never lost): only refresh().
   ============================================================= */

const SettingsPage = (() => {
    "use strict";

    const E = Utils.escape;
    const t = I18n.t;
    const APP_VERSION = "4.7.54";
    let root = null;
    let tab = "profile";

    /* Tabs from the PERMISSIONS (2.8): [key, label key, rights (null = everyone)] */
    const TABS = [
        ["profile", "set.tabProfile", null],
        ["workspace", "set.tabWorkspace", null],       /* 3.2: "My workspace" (display only) for everybody */
        /* 3.0: "My preferences" — 3.3: accesses of the app and presentation (everybody), reminders (who clocks); 4.7.42: the manager absence moved to Leave ("I am going on leave") */
        ["preferences", "set.tabPreferences", null],
        ["rules", "set.tabRules", ["settings.view", "settings.manage"]],       /* read only with settings.view */
        ["clients", "set.tabClients", ["settings.view", "settings.manage"]],
        ["sections", "set.tabSections", ["employees.manage"]],
        ["access", "set.tabAccess", ["permissions.request", "permissions.manage"]],
        ["audit", "set.tabAudit", ["audit.view"]],
        ["backup", "set.tabBackup", null],
        ["library", "set.tabLibrary", null]             /* 4.7.16: documents library (replaces the Help group), for everybody */
    ];
    /* 4.7: ten tabs → four groups, each with its sub-tabs */
    const GROUPS = [["account", "set.g.account", ["profile", "workspace", "preferences"]], ["company", "set.g.company", ["rules", "clients", "sections", "access"]],
        ["data", "set.g.data", ["backup", "audit"]], ["library", "set.g.library", ["library"]]];

    function tabsOf() {
        return TABS.filter(x => !x[2] || Permissions.canAny(x[2])).map(x => [x[0], t(x[1])]);
    }
    const groupOf = k => GROUPS.find(g => g[2].indexOf(k) >= 0);
    const subsOf = g => g[2].map(k => tabsOf().find(x => x[0] === k)).filter(Boolean);   /* in the order of the group */
    const groupsOf = () => GROUPS.filter(g => subsOf(g).length);

    function refresh() {
        if (!root) return;
        const state = root.querySelector("#stNotifState");
        if (state) state.textContent = typeof Notification === "undefined" ? t("settings.notif.unsupported")
            : Notification.permission === "granted" ? t(Store.settings().notifications ? "settings.notif.on" : "settings.notif.allowedOff")
            : Notification.permission === "denied" ? t("settings.notif.denied") : t("settings.notif.notYet");
    }

    /* 4.7.46: "My workspace" — every choice is shown on the live preview FIRST (a draft, `ws`); the app itself changes only on "Apply".
       Display only, saved in the person's own settings. The preview shows the menu on the side (computer) or the bar at the bottom (phone) by CSS. */
    let ws = null;
    const effective = d => JSON.stringify([d.theme, d.menuSide, d.startPage || "", App.pagesOfUser(d).join(","), !!d.resetDash]);
    function previewHtml(d) {
        const dark = d.theme === "dark" || (d.theme === "auto" && !!window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
        const shown = App.pagesOfUser(d), open = shown.indexOf(d.startPage) >= 0 ? d.startPage : shown[0];
        const one = k => '<span' + (k === open ? ' class="on"' : "") + ">" + E(App.labelOf(k)) + "</span>";
        return '<div class="pv' + (dark ? " dark" : "") + (d.menuSide === "right" ? " right" : "") + '" aria-hidden="true"><div class="pv-menu">' + shown.map(one).join("") +
            '</div><div class="pv-page"><i class="w3"></i><i></i><i></i><i class="w3"></i></div><div class="pv-bar">' +
            shown.filter(k => k !== "settings").slice(0, 4).map(one).join("") + "</div></div>";
    }

    function workspace(zone, keep) {
        const s = Store.settings();
        if (!keep || !ws) ws = { theme: s.theme, menuSide: s.menuSide, startPage: s.startPage || "", navOrder: (s.navOrder || []).slice(), navHidden: (s.navHidden || []).slice(), resetDash: false };
        const shown = App.pagesOfUser(ws);
        const tabs = shown.concat(App.allowedPages().filter(k => shown.indexOf(k) < 0));
        const handle = (id, name) => '<button type="button" class="icon-button drag-handle" data-drag data-drag-id="' + E(id) + '" aria-label="' + E(t("lay.move", { name })) +
            '" title="' + E(t("lay.moveHint")) + '">' + UI.icon("grip") + "</button>";
        zone.innerHTML = '<div class="card ws"><h2>' + E(t("ws.cardLook")) + '</h2><p class="info">' + E(t("lay.intro")) + "</p>" + previewHtml(ws) +
            '<div class="ws-apply"><span id="wsState" class="ws-state"></span><span class="actions"><button type="button" class="button" id="wsCancel">' + E(t("common.cancel")) +
            '</button><button type="button" class="button primary" id="wsApply">' + E(t("ws.apply")) + "</button></span></div>" +
            '<div class="ws-row"><strong>' + E(t("pref.theme")) + "</strong>" + UI.tabs([["auto", t("ws.themeAuto")], ["light", t("pref.theme.light")], ["dark", t("pref.theme.dark")]], ws.theme, "stTheme") + "</div>" +
            '<div class="ws-row ws-wide"><strong>' + E(t("pref.menuSide")) + "</strong>" + UI.tabs([["left", t("pref.side.left")], ["right", t("pref.side.right")]], ws.menuSide, "stSide") + "</div>" +
            '<p class="info ws-wide">' + E(t("pref.menuSideInfo")) + "</p>" +
            '<div class="ws-row"><span><strong>' + E(t("pref.startPage")) + '</strong></span><select id="stStart" aria-label="' + E(t("pref.startPage")) + '"><option value="">' + E(t("pref.startDefault")) + "</option>" +
            shown.map(k => '<option value="' + k + '"' + (ws.startPage === k ? " selected" : "") + ">" + E(App.labelOf(k)) + "</option>").join("") + "</select></div>" +
            "</div>" +
            '<div class="card ws"><h2>' + E(t("ws.cardNav")) + '</h2><strong>' + E(t("pref.tabs")) + '</strong><p class="info">' + E(t("pref.tabsInfo")) + '</p><ul class="mt" id="stTabs">' +
            tabs.map(k => { const pinned = App.PINNED.indexOf(k) >= 0, on = shown.indexOf(k) >= 0, name = App.labelOf(k);
                return '<li data-tab-key="' + k + '"' + (on ? "" : ' class="off"') + ">" + handle(k, name) + "<span>" + E(name) + "</span>" +
                    (pinned ? "" : '<label class="sw"><input type="checkbox" data-tab-show' + (on ? " checked" : "") + ' aria-label="' + E(name) + '"><i></i></label>') + "</li>"; }).join("") +
            '</ul>' +
            '<div class="ws-row"><span><strong>' + E(t("nav.dashboard")) + "</strong><small>" + E(t("ws.dashInfo")) + '</small></span><a class="button primary" href="#dashboard" id="stDashEdit">' +
            UI.icon("dashboard") + E(t("ws.arrange")) + "</a></div>" +
            '<p class="ws-reset"><button type="button" class="link" id="stResetAll">' + E(t("lay.resetAll")) + "</button></p></div>";
        wireWorkspace(zone);
        sync(zone);
    }

    /* redraws the preview and the Apply bar from the draft */
    function sync(zone, message) {
        const dirty = effective(ws) !== effective(Store.settings());
        zone.querySelector(".pv").outerHTML = previewHtml(ws);
        const st = zone.querySelector("#wsState");
        st.textContent = message || t(dirty ? "ws.state.dirty" : "ws.state.clean");
        st.className = "ws-state" + (dirty ? " dirty" : message ? " done" : "");
        zone.querySelector("#wsApply").disabled = zone.querySelector("#wsCancel").disabled = !dirty;
    }

    function wireWorkspace(zone) {
        const q = x => zone.querySelector(x);
        q("#stStart").addEventListener("change", e => { ws.startPage = e.target.value; sync(zone); });
        UI.onTabs(zone, "stTheme", k => { ws.theme = k; sync(zone); });
        UI.onTabs(zone, "stSide", k => { ws.menuSide = k; sync(zone); });
        /* tabs: the list on screen IS the order; it is read into the draft, nothing is saved yet */
        const readTabs = () => {
            const items = [].slice.call(zone.querySelectorAll("#stTabs li"));
            ws.navOrder = items.map(li => li.dataset.tabKey);
            ws.navHidden = items.filter(li => { const c = li.querySelector("[data-tab-show]"); return c && !c.checked; }).map(li => li.dataset.tabKey);
            items.forEach(li => li.classList.toggle("off", ws.navHidden.indexOf(li.dataset.tabKey) >= 0));
            sync(zone);
        };
        Layout.sortable(q("#stTabs"), { item: "li", onEnd: readTabs });
        zone.querySelectorAll("[data-tab-show]").forEach(c => c.addEventListener("change", readTabs));
        q("#wsCancel").addEventListener("click", () => workspace(zone));
        q("#wsApply").addEventListener("click", () => {
            if (ws.resetDash && !confirm(t("lay.resetAllConfirm"))) return;
            Store.updateSettings(Object.assign({ theme: ws.theme, menuSide: ws.menuSide, startPage: ws.startPage, navOrder: ws.navOrder, navHidden: ws.navHidden }, ws.resetDash ? { dashLayout: {} } : {}));
            App.applyDisplay(); App.buildNav();
            workspace(zone); sync(zone, t("ws.applied"));
        });
        q("#stDashEdit").addEventListener("click", () => DashboardPage.setEditing(true));
        q("#stResetAll").addEventListener("click", () => {
            ws = { theme: "auto", menuSide: "left", startPage: "", navOrder: [], navHidden: [], resetDash: true };
            workspace(zone, true);
        });
    }

    function preferences(zone) {
        const s = Store.settings();
        const dayName = d => new Date(2024, 0, 7 + d).toLocaleDateString(I18n.locale(), { weekday: "short" });
        const access = '<div class="card"><h2>' + E(t("access.title")) + '</h2><p class="info">' + E(t("access.intro")) + '</p><div id="stAccess"></div>' +
            '<div class="actions"><button type="button" class="button" id="stIntro">' + UI.icon("play") + E(t("access.replay")) + "</button></div></div>";
        const general = access;
        if (!Permissions.can("timeclock.self")) {
            zone.innerHTML = general;
            wireGeneral(zone);
            return;
        }
        zone.innerHTML = general + '<div class="card"><h2>' + E(t("settings.reminders")) + "</h2>" +
            "<label>" + E(t("settings.forgotReminder")) + '<input type="time" id="stForgot" value="' + E(s.forgotReminderTime) + '"></label>' +
            '<div class="choices" id="stDays">' + [1, 2, 3, 4, 5, 6, 0].map(d =>
                '<label><input type="checkbox" value="' + d + '"' + (s.reminderDays.indexOf(d) >= 0 ? " checked" : "") + "> " + E(dayName(d)) + "</label>").join("") + "</div>" +
            '<p class="info">' + E(t("settings.remindersInfo")) + "</p>" +
            '<label class="check"><input type="checkbox" id="stVibration"' + (s.vibration ? " checked" : "") + "> " + E(t("settings.vibration")) + "</label>" +
            '<p class="info" id="stNotifState"></p></div>';
        wireGeneral(zone);
        zone.querySelector("#stVibration").addEventListener("change", e => Store.updateSettings({ vibration: e.target.checked }));
        zone.querySelector("#stForgot").addEventListener("change", e => Store.updateSettings({ forgotReminderTime: e.target.value }));
        zone.querySelector("#stDays").addEventListener("change", () => {
            Store.updateSettings({ reminderDays: [].slice.call(zone.querySelectorAll("#stDays input:checked")).map(i => +i.value) });
        });
    }

    function wireGeneral(zone) {
        const q = x => zone.querySelector(x);
        Welcome.fillAccesses(q("#stAccess")).then(refresh);
        q("#stIntro").addEventListener("click", () => Welcome.open());
    }

    /* Fills the zone under the tabs */
    /* 4.7.22: "Application update" card (4.7.44: in Preferences, after the reminders): version, manual check, automatic check + permission */
    function mountUpdate(zone) {
        const on = !!Store.settings().autoUpdate;
        zone.insertAdjacentHTML("beforeend", '<div class="card" id="stUpd"><h2>' + E(t("set.upd.title")) + "</h2><p>" + E(t("settings.version", { v: APP_VERSION })) + "</p>" +
            '<div class="actions"><button type="button" class="button" id="stUpdCheck">' + E(t("set.upd.check")) + "</button></div>" +
            '<p class="info" id="stUpdMsg" role="status"></p>' +
            '<label class="check"><input type="checkbox" id="stUpdAuto"' + (on ? " checked" : "") + "> " + E(t("set.upd.auto")) + '</label><p class="info" id="stUpdAutoMsg"></p></div>');
        const q = s => zone.querySelector(s);
        q("#stUpdCheck").addEventListener("click", async () => {
            q("#stUpdMsg").textContent = "\u2026";
            const r = await App.checkUpdate(true);
            q("#stUpdMsg").textContent = !r ? t("set.upd.fail") : r.newer ? t("set.upd.new", { v: r.latest }) : t("set.upd.ok", { v: r.running });
        });
        const state = () => {
            const box = q("#stUpdAuto"), m = q("#stUpdAutoMsg");
            if (!box.checked) { m.textContent = t("set.upd.autoOff"); return; }
            m.textContent = typeof Notification === "undefined" ? t("set.upd.autoNoNotif")
                : Notification.permission === "granted" ? t("set.upd.autoOn") : Notification.permission === "denied" ? t("set.upd.autoDenied") : t("set.upd.autoOff");
        };
        q("#stUpdAuto").addEventListener("change", async e => {
            const box = e.target;
            Store.updateSettings({ autoUpdate: box.checked });
            if (box.checked && typeof Notification !== "undefined" && Notification.permission === "default") {
                try { const p = await Notification.requestPermission(); if (p === "granted") Store.updateSettings({ notifications: true }); } catch (x) { /* the state below tells */ }
            }
            App.setAutoUpdate(box.checked);
            state();
        });
        state();
    }

    function zone() {
        const z = root.querySelector("#stZone");
        /* 4.1.2: short forms on two columns (computer), wide tables and rule grids on the full width */
        stopSpy();
        const tl = root.querySelector("#stSubTools"); if (tl) tl.innerHTML = "";
        z.className = "st-zone " + (tab === "backup" ? "st-columns" : tab === "profile" ? "st-account" : "st-full");
        if (tab === "profile") accountPage(z);
        else if (tab === "backup") AdminPanels.BackupPanel.init(z);
        else if (tab === "sections") AdminPanels.SectionsPanel.init(z);
        else if (tab === "access") AdminPanels.AccessPanel.init(z);
        else if (tab === "audit") AdminPanels.AuditPanel.init(z);
        else if (tab === "rules") RulesPanel.init(z);
        else if (tab === "clients") ClientsPage.init(z);
        else if (tab === "library") LibraryPage.init(z);
        /* settings.view without settings.manage: consultation only (the store refuses the changes too) */
        const readOnly = (tab === "rules" || tab === "clients") && !Permissions.can("settings.manage");
        z.classList.toggle("read-only", readOnly);
        if (readOnly) {
            z.querySelectorAll("input:not([type=search]), select, textarea").forEach(el => { el.disabled = true; });
            z.insertAdjacentHTML("afterbegin", '<p class="banner info">' + E(t("set.readOnly")) + "</p>");
        }
        /* 4.7.46: cards side by side on a computer (CSS above 1 100 px): request form | the two request lists, rights below; add-a-client | the list */
        const cards = z.querySelectorAll(":scope > .card").length;
        z.classList.toggle("st-access", tab === "access" && cards === 4);
        z.classList.toggle("st-clients", tab === "clients" && cards === 2);
        refresh();
    }

    /* 4.7.44: My account = one page, four markers that stay under the top bar; the one of the visible section lights up */
    const ACCOUNT = ["profile", "security", "workspace", "preferences"];   /* markers of the one page; the former sub-tabs and #settings/security stay valid in a link */
    const MARKERS = [["profile", "set.tabProfile"], ["security", "set.tabSecurity"], ["workspace", "set.tabWorkspace"], ["preferences", "set.tabPreferences"]];
    let target = "";
    let spyOff = null;
    function stopSpy() { if (spyOff) { spyOff(); spyOff = null; } }
    const chipsInner = () => MARKERS.map(([k, l]) => '<button type="button" class="ac-chip" data-go="' + k + '">' + E(t(l)) + "</button>").join("");
    function accountPage(z) {
        const navEl = root.querySelector(".ac-chips");
        if (navEl) navEl.innerHTML = chipsInner();
        z.innerHTML = '<div class="ac-page">' +
            MARKERS.map(([k, l]) => '<section class="ac-sec" id="ac-' + k + '" data-sec="' + k + '"><h2 class="ac-title">' + E(t(l)) + '</h2><div class="st-zone ' + (k === "security" || k === "workspace" ? "st-pair" : "st-columns") + '" data-body></div></section>').join("") + "</div>";
        const body = k => z.querySelector("#ac-" + k + " [data-body]");
        ProfilePage.init(body("profile"), body("security"));
        workspace(body("workspace"));
        preferences(body("preferences"));
        mountUpdate(body("preferences"));
        const nav = root.querySelector(".ac-chips");
        const head = root.querySelector("#stHead");
        const chips = [].slice.call(nav.querySelectorAll(".ac-chip"));
        const secs = MARKERS.map(m => z.querySelector("#ac-" + m[0]));
        /* 4.7.54: computer and tablet: the whole header row sticks; phone: only the markers (the header row is "display: contents") */
        const stick = () => (getComputedStyle(head).position === "sticky" ? head : nav);
        /* the phone has a sticky top bar: the markers sit under it, and a jump leaves the title visible */
        const place = () => {
            const tb = document.querySelector(".topbar");
            const h = tb && tb.offsetParent !== null ? tb.offsetHeight : 0;
            const sb = stick(); head.style.top = ""; nav.style.top = ""; sb.style.top = h + "px";
            z.querySelector(".ac-page").style.setProperty("--ac-top", (h + sb.offsetHeight + 8) + "px");
            nav.classList.toggle("scrolls", nav.scrollWidth > nav.clientWidth + 1);
        };
        const light = () => {
            if (!nav.offsetParent) return;
            const line = stick().getBoundingClientRect().bottom + 24;
            let on = 0;
            secs.forEach((el, i) => { if (el.getBoundingClientRect().top <= line) on = i; });
            if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) on = secs.length - 1;   /* end of page: the last marker */
            chips.forEach((c, i) => { c.classList.toggle("on", i === on); if (i === on) c.setAttribute("aria-current", "true"); else c.removeAttribute("aria-current"); });
        };
        const go = k => {
            const el = z.querySelector("#ac-" + k);
            if (!el || !el.scrollIntoView) return;
            place();
            const calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            el.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
        };
        chips.forEach(c => c.addEventListener("click", () => go(c.dataset.go)));
        let frame = 0;
        const onScroll = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; light(); }); };
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", place);
        spyOff = () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", place); };
        place(); light();
        if (target) { const k = target; target = ""; requestAnimationFrame(() => go(k)); }
    }

    /* Group tabs and sub-tabs drawn once per group; a sub-tab click only redraws the zone */
    function subTabs() {
        const subs = subsOf(groupOf(tab));
        const z = root.querySelector("#stSubs");
        const acc = groupOf(tab)[0] === "account";
        root.querySelector("#stHead").classList.toggle("st-acc", acc);
        if (acc) { z.innerHTML = '<nav class="ac-chips" aria-label="' + E(t("set.g.account")) + '">' + chipsInner() + "</nav>"; return; }
        z.innerHTML = subs.length > 1 ? '<div class="tab-row">' + UI.tabs(subs, tab, "settingsSub", "sub") + '<div id="stSubTools" class="sub-tools"></div></div>' : "";
        UI.onTabs(z, "settingsSub", k => { tab = k; App.setSub("settings", k); zone(); UI.fadeIn(root.querySelector("#stZone")); });
    }
    function layout() {
        const tabs = tabsOf();
        if (!tabs.some(x => x[0] === tab)) tab = "profile";
        root.innerHTML = UI.pageHeader(t("nav.settings"), t("set.subtitle")) +
            '<div class="tab-row st-head" id="stHead">' + UI.tabs(groupsOf().map(g => [g[0], t(g[1])]), groupOf(tab)[0], "settings") + '<div id="stSubs"></div></div><div id="stZone"></div>' +
            '<p class="info center">' + E(t("app.title")) + " — " + E(t("settings.version", { v: APP_VERSION })) + "</p>" +
            "";
        UI.onTabs(root, "settings", g => {
            tab = subsOf(GROUPS.find(x => x[0] === g))[0][0];
            App.setSub("settings", tab); subTabs(); zone(); UI.fadeIn(root.querySelector("#stZone"));
        });
        subTabs();
        zone();
    }

    /* Deep link (#settings/rules) and URL sync */
    function setTab(k) {
        if (!tabsOf().some(x => x[0] === (k === "security" ? "profile" : k))) return;
        if (ACCOUNT.indexOf(k) >= 0) {   /* the three former sub-tabs are now markers of one page */
            target = k === "profile" ? "" : k;
            if (tab !== "profile") { tab = "profile"; if (root) layout(); }
            else if (target && root && root.querySelector("#ac-" + target)) { const k2 = target; target = ""; const e2 = root.querySelector("#ac-" + k2); if (e2.scrollIntoView) e2.scrollIntoView(); }
            return;
        }
        if (k === tab) return;
        tab = k;
        if (root) layout();
    }

    function init() {
        root = document.getElementById("page-settings");
        layout();
    }

    /* The clients list follows the data (imports); other tabs keep what is typed */
    function lightRefresh() {
        if (tab === "clients") ClientsPage.render(); else refresh();
    }

    return { init, refresh: lightRefresh, setTab, getTab: () => tab, mountUpdate, APP_VERSION };
})();

/* Team rules (admins): moved here from page-admin.js (2.4), unchanged behaviour */
const RulesPanel = (() => {
    "use strict";

    const E = Utils.escape;
    const t = I18n.t;
    let root = null;

    /* [key, type, label key, extra] — numbers in hours unless said otherwise */
    const SECTIONS = [
        ["config.s.week", [["weeklyBase", "number", "config.weeklyBase", { step: 0.5, min: 0, max: 60 }],
            ["dayHours", "number", "config.dayHours", { step: 0.01, min: 0, max: 12 }],
            ["creditWeekdaysOnly", "check", "config.creditWeekdaysOnly"],
            ["weekendHolidays", "check", "config.weekendHolidays"]]],
        /* 3.0: the managers' register "OK" (decisions 11.1 → 11.8 and 10.7 of the profile list) */
        ["config.s.register", [["hoursMethod", "select", "config.hoursMethod", { options: ["register", "countdown"] }],
            ["overtimeRecoveryRate", "percent", "config.overtimeRecoveryRate"],
            ["overtime50InRecovery", "check", "config.overtime50InRecovery"],
            ["negativeWeeks", "select", "config.negativeWeeks", { options: ["zero", "carry"] }],
            ["timeOffReducesGoal", "check", "config.timeOffReducesGoal"],
            ["leaveReducesGoal", "check", "config.leaveReducesGoal"],
            ["premiumsBeforeOvertime", "check", "config.premiumsBeforeOvertime"],
            ["paidOvertimeFromWeek", "number", "config.paidOvertimeFromWeek", { step: 1, min: 0, max: 53 }],
            ["paidOvertimeToWeek", "number", "config.paidOvertimeToWeek", { step: 1, min: 0, max: 53 }],
            ["sundayRate", "percent", "config.sundayRate"],
            ["dayAttribution", "select", "config.dayAttribution", { options: ["split", "start"] }],
            ["nightMethod", "select", "config.nightMethod", { options: ["app", "register"] }]]],
        ["config.s.rest", [["restDailyHours", "number", "config.restDailyHours", { step: 1, min: 0, max: 24 }],
            ["restWeeklyHours", "number", "config.restWeeklyHours", { step: 1, min: 0, max: 72 }],
            ["maxWeekHours", "number", "config.maxWeekHours", { step: 1, min: 0, max: 80 }]]],
        ["config.s.overtime", [["overtime25From", "number", "config.overtime25From", { step: 1, min: 0, max: 60 }],
            ["overtime50From", "number", "config.overtime50From", { step: 1, min: 0, max: 80 }]]],
        ["config.s.premiums", [["nightStart", "number", "config.nightStart", { step: 1, min: 0, max: 23 }],
            ["nightEnd", "number", "config.nightEnd", { step: 1, min: 0, max: 12 }],
            ["nightRate", "percent", "config.nightRate"], ["holidayRate", "percent", "config.holidayRate"],
            ["absenceWorkedRate", "percent", "config.absenceWorkedRate"]]],
        ["config.s.clocking", [["countShortBreaks", "check", "config.countShortBreaks"],
            ["autoStopTime", "time", "config.autoStopTime"],
            ["longTimerAlertH", "number", "config.longTimerAlertH", { step: 0.5, min: 0, max: 48 }],
            ["breakReminderH", "number", "config.breakReminderH", { step: 0.5, min: 0, max: 24 }],
            ["undoSeconds", "number", "config.undoSeconds", { step: 1, min: 0, max: 60 }],
            ["nightCountdown", "check", "config.nightCountdown"],
            ["weekClosureRequired", "check", "config.weekClosureRequired"],
            ["idleLogoutMinutes", "number", "config.idleLogoutMinutes", { step: 1, min: 0, max: 240 }]]],
        ["config.s.home", [["homeWorkHours", "number", "config.homeWorkHours", { step: 0.25, min: 0, max: 12 }],
            ["homeDayPreset", "check", "config.homeDayPreset"],
            ["homeDayStart", "time", "config.homeDayStart"],
            ["homeLunchMinutes", "number", "config.homeLunchMinutes", { step: 5, min: 0, max: 180 }],
            ["homeReducesHabitual", "check", "config.homeReducesHabitual"]]],
        ["config.s.leave", [["leaveDayMode", "select", "config.leaveDayMode", { options: ["monFri", "monSat"] }],
            ["leaveDaysPerMonth", "number", "config.leaveDaysPerMonth", { step: 0.01, min: 0, max: 5 }],
            ["leaveAcquisitionStart", "select", "config.leaveAcquisitionStart", { options: ["05-01", "06-01", "01-01", ""] }],
            ["leaveSingleDecision", "check", "config.leaveSingleDecision"],
            ["calendarForTechnicians", "select", "config.calendarForTechnicians", { options: ["none", "noReason", "withReason"] }],
            ["leaveNoticeShort", "number", "config.leaveNoticeShort", { step: 1, min: 0, max: 90 }],
            ["leaveNoticeMid", "number", "config.leaveNoticeMid", { step: 1, min: 0, max: 90 }],
            ["leaveNoticeLong", "number", "config.leaveNoticeLong", { step: 1, min: 0, max: 120 }],
            ["leaveRemind1", "number", "config.leaveRemind1", { step: 1, min: 0, max: 60 }],
            ["leaveRemind2", "number", "config.leaveRemind2", { step: 1, min: 0, max: 60 }],
            ["leaveRemind3", "number", "config.leaveRemind3", { step: 1, min: 0, max: 60 }],
            ["payLateDays", "number", "config.payLateDays", { step: 1, min: 0, max: 120 }],
            ["unlockEscalationDays", "number", "config.unlockEscalationDays", { step: 1, min: 1, max: 60 }],
            ["leaveNoticeBlocks", "check", "config.leaveNoticeBlocks"]]],
        /* 4.7.11: family-event leave of the metallurgy convention: the managers tick what technicians may request (family-events.js) */
        ["config.s.family", FamilyEvents.LIST.map(e => [FamilyEvents.orgKey(e.code), "check", "config." + FamilyEvents.orgKey(e.code)])]
    ];

    /* labels of the choices of the "select" rules (literal keys: checked by the translation test) */
    const OPTION_KEYS = {
        "hoursMethod:register": "config.opt.register", "hoursMethod:countdown": "config.opt.countdown",
        "leaveDayMode:monFri": "config.opt.monFri", "leaveDayMode:monSat": "config.opt.monSat",
        "negativeWeeks:zero": "config.opt.zero", "negativeWeeks:carry": "config.opt.carry",
        "leaveAcquisitionStart:05-01": "config.opt.may", "leaveAcquisitionStart:06-01": "config.opt.june",
        "leaveAcquisitionStart:01-01": "config.opt.january", "leaveAcquisitionStart:": "config.opt.hireDate",
        "calendarForTechnicians:none": "config.opt.calNone", "calendarForTechnicians:noReason": "config.opt.calNoReason",
        "calendarForTechnicians:withReason": "config.opt.calWithReason",
        "dayAttribution:split": "config.opt.attrSplit", "dayAttribution:start": "config.opt.attrStart",
        "nightMethod:app": "config.opt.nightApp", "nightMethod:register": "config.opt.nightRegister"
    };

    function fieldHtml(o, f) {
        const [key, type, label, extra] = f;
        const id = "cf_" + key;
        if (type === "check") return '<label class="check"><input type="checkbox" id="' + id + '" data-key="' + key + '" data-type="check"' + (o[key] ? " checked" : "") + "> " + E(t(label)) + "</label>";
        if (type === "select") return "<label>" + E(t(label)) + '<select id="' + id + '" data-key="' + key + '" data-type="select">' +
            extra.options.map(v => '<option value="' + E(v) + '"' + (o[key] === v ? " selected" : "") + ">" + E(t(OPTION_KEYS[key + ":" + v])) + "</option>").join("") + "</select></label>";
        if (type === "time") return "<label>" + E(t(label)) + '<input type="time" id="' + id + '" data-key="' + key + '" data-type="time" value="' + E(o[key]) + '"></label>';
        if (type === "percent") return "<label>" + E(t(label)) + '<input type="number" id="' + id + '" data-key="' + key + '" data-type="percent" min="0" max="300" step="5" value="' + Math.round(o[key] * 100) + '"></label>';
        const value = Math.round(o[key] * 100) / 100;   /* 39 ÷ 7 shown as 5.57 */
        return "<label>" + E(t(label)) + '<input type="number" id="' + id + '" data-key="' + key + '" data-type="number" min="' + extra.min + '" max="' + extra.max + '" step="' + extra.step + '" value="' + value + '"></label>';
    }

    /* 4.1.7: the rules are shown LOCKED; "Edit" unlocks them, "Validate" saves every change at once
       (one audit line per rule changed, one notice to the technicians), "Cancel" drops the changes. */
    function valueOf(f) {
        if (f.dataset.type === "check") return f.checked;
        if (f.dataset.type === "time" || f.dataset.type === "select") return f.value;
        let v = Math.max(0, parseFloat(f.value) || 0);
        if (f.max) v = Math.min(v, parseFloat(f.max));
        if (f.dataset.type === "percent") v = v / 100;
        /* 5.57 typed or kept as shown = exactly base ÷ 7 (no rounding drift: 7 × 5.57 ≠ 39) */
        if (f.dataset.key === "dayHours" && Math.abs(v - Store.org().weeklyBase / 7) < 0.006) v = Store.org().weeklyBase / 7;
        if (f.dataset.key === "dayHours" && Math.abs(v - Store.org().weeklyBase / 5) < 0.006) v = Store.org().weeklyBase / 5;
        if (f.dataset.key === "leaveDaysPerMonth" && Math.abs(v - 25 / 12) < 0.006) v = 25 / 12;   /* 2.08 shown = exactly 25 days a year */
        return v;
    }

    function init(container, editing) {
        root = container;
        const o = Store.org();
        const canEdit = Permissions.can("settings.manage");
        /* 4.7.54: the buttons sit at the right of the sub-tabs row, the explanation hides behind an "i" (the long message stays visible only while editing) */
        const slot = document.getElementById("stSubTools");
        const msgKey = editing ? "config.editing" : canEdit ? "config.locked" : "config.readOnlyInfo";
        const btns = canEdit ? (editing
            ? '<button type="button" class="button" id="cfDefaults">' + E(t("config.defaults")) + "</button>" +
              '<button type="button" class="button" id="cfCancel">' + E(t("common.cancel")) + "</button>" +
              '<button type="button" class="button primary" id="cfSave">' + UI.icon("check") + E(t("config.validate")) + "</button>"
            : '<button type="button" class="button primary" id="cfEdit">' + UI.icon("wrench") + E(t("config.edit")) + "</button>") : "";
        const tip = '<span class="tip"><button type="button" class="tip-i" aria-expanded="false" aria-label="' + E(t(msgKey)) + '">i</button><span class="tip-pop" role="tooltip" hidden>' + E(t(msgKey)) + "</span></span>";
        const msg = '<p id="cfMessage" class="info"' + (editing ? "" : " hidden") + ">" + E(t(msgKey)) + "</p>";
        const bar = slot ? msg : '<div class="card rules-bar"><div class="title-row">' + msg.replace(" hidden", "") + (btns ? '<div class="actions">' + btns + "</div>" : "") + "</div></div>";
        if (slot) slot.innerHTML = (editing ? "" : tip) + btns;
        root.innerHTML = '<p class="banner warn">' + E(t("admin.demoWarning")) + "</p>" + bar +
            SECTIONS.map(([title, fields]) => '<div class="card"><h2>' + E(t(title)) + '</h2><div class="config-grid">' +
                fields.map(f => fieldHtml(o, f)).join("") + "</div></div>").join("");
        root.querySelectorAll("[data-key]").forEach(f => { f.disabled = !editing; });
        const q = x => root.querySelector(x) || (slot && slot.querySelector(x));
        const tipBtn = slot && slot.querySelector(".tip-i");
        if (tipBtn) tipBtn.addEventListener("click", e => { e.stopPropagation(); const pop = slot.querySelector(".tip-pop"); pop.hidden = !pop.hidden; tipBtn.setAttribute("aria-expanded", String(!pop.hidden)); const close = () => { pop.hidden = true; tipBtn.setAttribute("aria-expanded", "false"); document.removeEventListener("click", close); }; if (!pop.hidden) document.addEventListener("click", close); });
        if (q("#cfEdit")) q("#cfEdit").addEventListener("click", () => init(root, true));
        if (q("#cfCancel")) q("#cfCancel").addEventListener("click", () => init(root, false));
        if (q("#cfSave")) q("#cfSave").addEventListener("click", () => {
            const cur = Store.org(), changes = {};
            root.querySelectorAll("[data-key]").forEach(f => {
                const v = valueOf(f), k = f.dataset.key;
                const same = typeof v === "number" ? Math.abs(v - cur[k]) < 1e-9 : v === cur[k];
                if (!same) changes[k] = v;
            });
            const n = Object.keys(changes).length;
            if (!n) { init(root, false); UI.toast(E(t("config.noChange")), null, 4); return; }
            if (!Store.updateOrg(changes)) { q("#cfMessage").hidden = false; q("#cfMessage").className = "error"; q("#cfMessage").textContent = t("config.refused"); return; }
            init(root, false);
            q("#cfMessage").hidden = false;
            q("#cfMessage").className = "success";
            q("#cfMessage").textContent = t("config.savedN", { n });
            UI.toast("<strong>" + E(t("config.savedN", { n })) + "</strong><br><small>" + E(t("config.savedWhere")) + "</small>", null, 6);
        });
        if (q("#cfDefaults")) q("#cfDefaults").addEventListener("click", () => {
            if (!confirm(t("config.confirmDefaults"))) return;
            const def = Store.DEFAULT_ORG;
            root.querySelectorAll("[data-key]").forEach(f => {
                const v = def[f.dataset.key];
                if (f.dataset.type === "check") f.checked = !!v;
                else if (f.dataset.type === "percent") f.value = Math.round(v * 100);
                else if (f.dataset.type === "number") f.value = Math.round(v * 100) / 100;
                else f.value = v;
            });
            q("#cfMessage").className = "info";
            q("#cfMessage").textContent = t("config.defaultsShown");
        });
    }

    return { init };
})();
