/* =============================================================
   welcome.js — first sign-in presentation + accesses of the app (3.3)
   - Presentation: the same short slides for everybody (computer, tablet,
     phone), shown once per account (setting "introDone"), can be skipped,
     seen again from Settings → Preferences.
   - Accesses, asked like the other apps, only when the person taps:
       · notifications (accounts that clock: forgotten clocking reminder);
       · protected storage (navigator.storage.persist: the browser does not
         erase the data of the app when the device lacks space);
       · installation (Chrome / Edge / Android prompt; Safari: instructions).
     Each one says honestly when the browser or the address does not allow it.
   ============================================================= */

const Welcome = (() => {
    "use strict";

    const E = Utils.escape;
    const t = I18n.t;
    let installEvent = null;   /* kept until the person taps "Install" */
    let installed = false;

    window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvent = e; });
    window.addEventListener("appinstalled", () => { installed = true; installEvent = null; });

    const NAMES = { notif: "access.notif", storage: "access.storage", install: "access.install", internet: "access.internet" };

    /* ---------------- Accesses ---------------- */
    const webAddress = () => location.protocol === "http:" || location.protocol === "https:";
    const standalone = () => installed || (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
    const appleDevice = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

    /* [{ key, icon, state: "on" | "todo" | "off", note }] — state "off" = not possible here */
    async function accesses() {
        const list = [];
        {   /* 4.7.5: everybody — the managers receive the team alerts too */
            const p = typeof Notification === "undefined" ? "off" : Notification.permission;
            list.push({ key: "notif", icon: "bell", state: p === "granted" && Store.settings().notifications ? "on" : p === "denied" || p === "off" ? "off" : "todo",
                note: p === "denied" ? "access.notif.denied" : p === "off" ? "access.notif.unsupported" : "access.notif.info" });
        }
        let persisted = false, canPersist = false;
        try { canPersist = !!(navigator.storage && navigator.storage.persist); persisted = canPersist && await navigator.storage.persisted(); } catch (e) { canPersist = false; }
        list.push({ key: "storage", icon: "lock", state: persisted ? "on" : canPersist ? "todo" : "off", note: canPersist ? "access.storage.info" : "access.storage.unsupported" });
        /* 4.7.5: "Internet" is not a permission a browser can ask: only its state is shown, nothing to tap */
        list.push({ key: "internet", icon: "globe", state: navigator.onLine === false ? "offline" : "online", note: navigator.onLine === false ? "access.internet.off" : "access.internet.on" });
        list.push({ key: "install", icon: "download",
            state: standalone() ? "on" : installEvent ? "todo" : webAddress() ? "manual" : "off",
            note: standalone() ? "access.install.done" : installEvent ? "access.install.info" : !webAddress() ? "access.needsWeb" : appleDevice() ? "access.install.apple" : "access.install.menu" });
        return list;
    }

    async function ask(key) {
        if (key === "notif" && typeof Notification !== "undefined") {
            const perm = await Notification.requestPermission();
            Store.updateSettings({ notifications: perm === "granted" });
        } else if (key === "storage" && navigator.storage && navigator.storage.persist) {
            try { await navigator.storage.persist(); } catch (e) { /* the browser decides */ }
        } else if (key === "install" && installEvent) {
            const ev = installEvent;
            installEvent = null;
            ev.prompt();
            try { installed = (await ev.userChoice).outcome === "accepted"; } catch (e) { /* nothing */ }
        }
    }

    /* List of the accesses with their button; redrawn after each answer */
    /* compact (4.7.45, first sign-in): no "Internet" row (a mention instead) and a one-line text when nothing is wrong */
    const SHORT = { "access.notif.info": "access.notif.short", "access.storage.info": "access.storage.short", "access.install.info": "access.install.short" };
    async function accessesHtml(compact) {
        const list = (await accesses()).filter(a => !compact || a.key !== "internet");
        return '<ul class="access-list">' + list.map(a => '<li class="' + a.state + '"><span class="access-icon">' + UI.icon(a.icon) + "</span>" +
            "<div><strong>" + E(t(NAMES[a.key])) + "</strong><small>" + E(t(compact && SHORT[a.note] || a.note)) + "</small></div>" +
            (a.state === "todo" ? '<button type="button" class="button mini primary" data-access="' + a.key + '">' + E(t("access.allow")) + "</button>"
                : UI.badge(t(a.state === "on" ? "access.state.on" : a.state === "online" ? "access.state.online" : a.state === "offline" ? "access.state.offline" : a.state === "manual" ? "access.state.manual" : "access.state.off"), a.state === "on" || a.state === "online" ? "success" : "neutral")) + "</li>").join("") + "</ul>" +
            (compact ? '<p class="info access-net">\u25CF ' + E(t(navigator.onLine === false ? "access.state.offline" : "access.state.online")) + "</p>" : "");
    }

    async function fillAccesses(zone, compact) {
        zone.innerHTML = await accessesHtml(compact);
        zone.querySelectorAll("[data-access]").forEach(b => b.addEventListener("click", async () => {
            b.disabled = true;
            await ask(b.dataset.access);
            await fillAccesses(zone, compact);
        }));
    }

    /* ---------------- First sign-in journey (4.7.45): welcome → quick tour → accesses → quick sign-in → ready → full tour ---------------- */
    const markSeen = () => { if (!Store.settings().introDone) Store.updateSettings({ introDone: true }); };
    const ICONS = { clock: "clock", leave: "calendar", validation: "shield", team: "team", reports: "reports", settings: "settings", dashboard: "dashboard" };

    /* The steps of the journey share one dialog: a new step replaces the content of the open one */
    function sheet(html, wire) {
        const dlg = document.getElementById("sheet");
        if (dlg.hasAttribute("open")) { dlg.innerHTML = '<div class="sheet-body">' + html + "</div>"; wire(dlg); }
        else UI.openSheet(html, wire);
    }
    const intro = (icon, title, body) => '<div class="intro" role="group" aria-label="' + E(t("intro.label")) + '"><div class="intro-art">' + UI.icon(icon) + "</div><h2>" + E(title) + "</h2>" + body + "</div>";

    function openAccess() {
        sheet(intro("shield", t("intro.access.title"), "<p>" + E(t("intro.access.text")) + '</p><div id="introAccess"></div>' +
            '<div class="actions"><span class="spacer"></span><button type="button" class="button primary" id="introDone">' + E(t("intro.continue")) + "</button></div>"), dlg => {
            dlg.querySelector("#introDone").addEventListener("click", openQuick);
            fillAccesses(dlg.querySelector("#introAccess"), true);
            dlg.querySelector("#introDone").focus();
        });
    }

    /* Quick sign-in: the same card as Settings → My account → Security (password asked, as there) */
    function openQuick() {
        sheet(intro("lock", t("quick.title"), '<div class="card" id="introQuickCard"></div><p class="info">' + E(t("intro.quick")) + ' <a href="#settings/security" id="introQuick">' + E(t("intro.quickLink")) + "</a></p>" +
            '<div class="actions"><span class="spacer"></span><button type="button" class="button primary" id="introQuickNext">' + E(t("intro.later")) + "</button></div>"), dlg => {
            const next = dlg.querySelector("#introQuickNext");
            const sync = () => { const st = QuickUnlock.state(Store.currentUserId()); next.textContent = t(st.pin || st.bio ? "intro.continue" : "intro.later"); };
            const card = dlg.querySelector("#introQuickCard");
            ProfilePage.quickCard(card, sync).then(() => { const h = card.querySelector("h2"); if (h) h.remove(); sync(); });   /* the title is the one of the step */
            next.addEventListener("click", openReady);
            dlg.querySelector("#introQuick").addEventListener("click", () => UI.closeSheet());
        });
    }

    /* After the key points: offer the full tour */
    function openReady() {
        sheet(intro("check", t("intro.ready.title"), "<p>" + E(t("intro.ready.text")) + '</p><ul class="access-list"><li><span class="access-icon">' + UI.icon("play") + "</span><div><strong>" + E(t("intro.full.title")) +
            "</strong><small>" + E(t("intro.full.text")) + '</small></div></li></ul><div class="actions"><button type="button" class="button" id="introLater">' + E(t("intro.later")) +
            '</button><span class="spacer"></span><button type="button" class="button primary" id="introFull">' + E(t("intro.full.title")) + UI.icon("right") + '</button></div><p class="info">' + E(t("intro.full.where")) + "</p>"), dlg => {
            dlg.querySelector("#introLater").addEventListener("click", () => UI.closeSheet());
            dlg.querySelector("#introFull").addEventListener("click", () => { doneChapters = []; openChapters(); });
            dlg.querySelector("#introFull").focus();
        });
    }

    /* ---------------- Guided tour (4.9): the real menu, lit up one tab at a time, adapted to the role ---------------- */
    const TOUR_TEXT = { dashboard: "tour.dashboard", clock: "tour.clock", validation: "tour.validation", leave: "tour.leave", team: "tour.team", reports: "tour.reports", settings: "tour.settings" };
    const visible = a => { const r = a.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    /* 4.7.45: the phone bar holds two labels per tab (long + short): take one, never the two glued together */
    const labelOf = a => ((a.querySelector(".long, span") || a).textContent || "").replace(/\d+$/, "").trim();
    const textOf = p => t(p === "reports" && !Permissions.can("reports.team.view") ? "tour.myHours" : TOUR_TEXT[p] || "tour.dashboard");

    /* The tabs of the menu the person really has, in menu order (the side menu always exists, even hidden on a phone) */
    function menuPages() {
        const list = [];
        document.querySelectorAll("#sideNav a[data-page]").forEach(a => { if (!list.some(x => x.page === a.dataset.page)) list.push({ page: a.dataset.page, title: labelOf(a) }); });
        return list;
    }

    /* [{ el, title, text }] — one step per tab of the menu the person really has, the account button on a phone, then the "To get started" card */
    function tourSteps() {
        const seen = {}, steps = [];
        document.querySelectorAll("#sideNav a[data-page], #bottomNav a[data-page]").forEach(a => {
            const p = a.dataset.page;
            if (seen[p] || !visible(a)) return;
            seen[p] = true;
            steps.push({ el: a, title: labelOf(a), text: textOf(p) });
        });
        const more = document.getElementById("moreMobile");   /* phone: settings are behind this button */
        if (more && visible(more)) steps.push({ el: more, title: t("tour.account.title"), text: t("tour.account") });
        const card = document.getElementById("startCard");
        if (card && visible(card)) steps.push({ el: card, title: t("start.title"), text: t("tour.card") });
        return steps;
    }

    /* Lights the elements of `steps` one by one. onEnd(finished): finished = the last step was validated (false = left before the end).
       lastKey: label of the button of the last step. */
    function spotlight(steps, onEnd, lastKey) {
        let i = 0;
        const block = document.createElement("div"), spot = document.createElement("div"), pop = document.createElement("div");
        block.className = "tour-block"; spot.className = "tour-spot"; pop.className = "tour-pop";
        pop.setAttribute("role", "dialog"); pop.setAttribute("aria-live", "polite");
        document.body.append(block, spot, pop);
        const end = finished => {
            document.removeEventListener("keydown", key);
            window.removeEventListener("resize", draw);
            block.remove(); spot.remove(); pop.remove();
            onEnd(finished);
        };
        const key = ev => { if (ev.key === "Escape") end(false); else if (ev.key === "ArrowRight") go(1); else if (ev.key === "ArrowLeft") go(-1); };
        const go = n => { i = Math.min(steps.length - 1, Math.max(0, i + n)); draw(); };
        function draw() {
            const s = steps[i], last = i === steps.length - 1;
            if (s.el.scrollIntoView) s.el.scrollIntoView({ block: s.center ? "center" : "nearest" });
            const r = s.el.getBoundingClientRect(), pad = 4;
            Object.assign(spot.style, { left: r.left - pad + "px", top: r.top - pad + "px", width: r.width + 2 * pad + "px", height: r.height + 2 * pad + "px" });
            pop.innerHTML = "<strong>" + E(s.title) + '</strong><p>' + E(s.text) + '</p><div class="tour-nav"><span class="tour-count">' + E(t("tour.count", { n: i + 1, total: steps.length })) + '</span><span class="tour-btns">' +
                '<button type="button" class="button mini" id="tourSkip">' + E(t(last ? "tour.close" : "intro.skip")) + "</button>" +
                (i > 0 ? '<button type="button" class="button mini" id="tourPrev">' + E(t("intro.prev")) + "</button>" : "") +
                '<button type="button" class="button mini primary" id="tourNext">' + E(t(last ? lastKey || "tour.finish" : "intro.next")) + "</button></span></div>";
            const w = Math.min(300, window.innerWidth - 16);
            pop.style.width = w + "px";
            const high = r.top > window.innerHeight * 0.55;   /* bottom menu on a phone: the bubble goes above */
            const left = r.right + 14 + w <= window.innerWidth ? r.right + 14 : Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
            pop.style.left = left + "px";
            if (high) { pop.style.top = ""; pop.style.bottom = window.innerHeight - r.top + 14 + "px"; }
            else {
                pop.style.bottom = "";
                const top = Math.max(8, r.right + 14 + w <= window.innerWidth ? r.top : r.bottom + 14);
                pop.style.top = Math.min(top, Math.max(8, window.innerHeight - pop.offsetHeight - 8)) + "px";   /* 4.7.45: never below the screen */
            }
            pop.querySelector("#tourSkip").addEventListener("click", () => end(false));
            pop.querySelector("#tourNext").addEventListener("click", () => (last ? end(true) : go(1)));
            const prev = pop.querySelector("#tourPrev");
            if (prev) prev.addEventListener("click", () => go(-1));
            pop.querySelector("#tourNext").focus();
        }
        if (!steps.length) { end(true); return; }
        document.addEventListener("keydown", key);
        window.addEventListener("resize", draw);
        draw();
    }

    /* Quick tour: the menu. Then the accesses (the journey goes on). */
    function startTour() {
        spotlight(tourSteps(), () => { markSeen(); openAccess(); });
    }

    /* ---------------- Full tour (4.7.45): chapters, one per tab of the menu + the account ---------------- */
    let doneChapters = [];
    const PAGE_CHAPTERS = ["clock", "validation", "leave", "team", "reports"];

    function chapters() {
        const pages = menuPages();
        const list = pages.filter(x => PAGE_CHAPTERS.indexOf(x.page) >= 0).map(x => ({ id: x.page, title: x.title, text: textOf(x.page), hash: "#" + x.page, sel: "#page-" + x.page + " > .page-header" }));
        if (pages.some(x => x.page === "settings")) {
            list.push({ id: "workspace", title: t("set.tabWorkspace"), text: t("chap.workspace"), hash: "#settings/workspace", sel: "#ac-workspace .ac-title" });
            list.push({ id: "prefs", title: t("chap.prefs.title"), text: t("chap.prefs.text"), hash: "#settings/preferences", sel: "#ac-preferences .ac-title" });
        }
        return list;
    }

    function openChapters() {
        const list = chapters();
        sheet(intro("play", t("chap.title"), "<p>" + E(t("chap.sub")) + '</p><ul class="chap-list">' + list.map((c, i) => '<li><button type="button" class="chap-row' + (doneChapters.indexOf(c.id) >= 0 ? " done" : "") + '" data-chap="' + i + '">' +
            '<span class="chap-tick" aria-hidden="true">' + (doneChapters.indexOf(c.id) >= 0 ? UI.icon("check") : "") + "</span><span><strong>" + E(c.title) + "</strong><small>" + E(c.text) + "</small></span></button></li>").join("") + "</ul>" +
            '<div class="actions"><button type="button" class="button" id="introChapClose">' + E(t("tour.close")) + '</button><span class="spacer"></span><button type="button" class="button primary" id="introChapAll">' + E(t("chap.all")) + "</button></div>"), dlg => {
            dlg.querySelectorAll("[data-chap]").forEach(b => b.addEventListener("click", () => runChapter(+b.dataset.chap, false)));
            dlg.querySelector("#introChapAll").addEventListener("click", () => runChapter(0, true));
            dlg.querySelector("#introChapClose").addEventListener("click", () => UI.closeSheet());
        });
    }

    /* Goes to the page of the chapter, lights what is there; all = the chapters follow each other */
    function runChapter(i, all, from) {
        const list = chapters(), c = list[i], back = from || location.hash || "#dashboard";   /* from: the page the tour started on, kept from chapter to chapter */
        if (!c) return;
        UI.closeSheet();
        location.hash = c.hash;
        setTimeout(() => {
            const title = t("chap.of", { n: i + 1, total: list.length, title: c.title }), steps = [], main = document.querySelector(c.sel);
            if (main && visible(main)) steps.push({ el: main, title, text: c.text, center: true });
            const away = c.id === "leave" && document.getElementById("lvAway");
            if (away && visible(away)) steps.push({ el: away, title, text: t("chap.away") });
            const more = all && i < list.length - 1;
            spotlight(steps, finished => {
                if (finished && doneChapters.indexOf(c.id) < 0) doneChapters.push(c.id);
                if (finished && more) { runChapter(i + 1, true, back); return; }
                location.hash = back;
                if (!all && finished) setTimeout(openChapters, 80);
            }, more ? "intro.next" : "tour.finish");
        }, 250);
    }

    /* Welcome → quick tour → accesses → quick sign-in → ready → full tour. Seen again from Settings → Preferences. */
    function open() {
        const p = Store.profile();
        const lines = menuPages().filter(x => x.page !== "dashboard" && x.page !== "settings").slice(0, 3);
        if (!lines.length) lines.push({ page: "settings", title: t("nav.settings") });
        sheet(intro("dashboard", t("intro.welcome.title", { name: p.name || "" }), '<p class="intro-role">' + E(p.jobTitle || t("role." + p.role)) + '</p><ul class="access-list intro-lines">' +
            lines.map(x => '<li><span class="access-icon">' + UI.icon(ICONS[x.page] || "dashboard") + "</span><div><strong>" + E(x.title) + "</strong><small>" + E(textOf(x.page)) + "</small></div></li>").join("") + "</ul>" +
            '<div class="actions"><button type="button" class="button" id="introSkip">' + E(t("intro.skip")) + '</button><span class="spacer"></span><button type="button" class="button primary" id="introTour">' + E(t("intro.tour.start")) + UI.icon("right") + "</button></div>"), dlg => {
            dlg.querySelector("#introSkip").addEventListener("click", () => { markSeen(); UI.closeSheet(); });
            dlg.querySelector("#introTour").addEventListener("click", () => { markSeen(); UI.closeSheet(); setTimeout(startTour, 60); });
            dlg.querySelector("#introTour").focus();
        });
        /* closed with Escape: seen as well (the person chose to leave it) */
        document.getElementById("sheet").addEventListener("close", markSeen, { once: true });
    }

    /* At sign-in: once per account */
    function maybeOpen() { if (!Store.settings().introDone) open(); }

    /* ---------------- "To get started" card of the home page (4.9): ticks itself ---------------- */
    function startItems() {
        const visited = Store.settings().visited || {};
        const items = [];
        document.querySelectorAll("#sideNav a[data-page]").forEach(a => {
            const p = a.dataset.page;
            if (p === "dashboard" || p === "settings" || items.some(x => x.page === p)) return;
            items.push({ page: p, label: t("start.discover", { name: a.textContent.replace(/\d+$/, "").trim() }), done: !!visited[p], href: "#" + p });
        });
        const granted = typeof Notification !== "undefined" && Notification.permission === "granted" && Store.settings().notifications;
        if (typeof Notification !== "undefined" && Notification.permission !== "denied") items.push({ page: "notif", label: t("start.notif"), done: granted, ask: "notif" });
        return items;
    }

    function startHtml() {
        if (Store.settings().startHidden) return "";
        const items = startItems();
        if (!items.length) return "";
        const done = items.filter(x => x.done).length;
        if (done === items.length) return "";
        return '<section class="start-card" id="startCard"><div class="between"><h3>' + E(t("start.title")) + " · " + E(t("start.progress", { done, total: items.length })) + '</h3><span class="actions">' +
            '<button type="button" class="button mini" data-start="replay">' + E(t("start.replay")) + '</button><button type="button" class="button mini" data-start="hide">' + E(t("start.hide")) + "</button></span></div>" +
            '<ul class="start-list">' + items.map(x => '<li class="' + (x.done ? "done" : "") + '"><span class="start-tick" aria-hidden="true">' + (x.done ? UI.icon("check") : "") + "</span>" +
                (x.done ? "<span>" + E(x.label) + "</span>" : x.ask ? '<button type="button" class="linkish" data-ask="' + x.ask + '">' + E(x.label) + "</button>" : '<a href="' + x.href + '">' + E(x.label) + "</a>") + "</li>").join("") + "</ul></section>";
    }

    function wireStart(root, redraw) {
        root.querySelectorAll("[data-start]").forEach(b => b.addEventListener("click", () => {
            if (b.dataset.start === "hide") { Store.updateSettings({ startHidden: true }); redraw(); }
            else startTour();
        }));
        root.querySelectorAll("[data-ask]").forEach(b => b.addEventListener("click", async () => { await ask(b.dataset.ask); redraw(); }));
    }

    return { open, maybeOpen, accesses, fillAccesses, startHtml, wireStart };
})();
