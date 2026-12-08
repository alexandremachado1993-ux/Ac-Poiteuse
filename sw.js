/* =============================================================
   sw.js — offline mode (PWA)
   ⚠️ ON EVERY DEPLOYMENT: increase CACHE_VERSION, otherwise devices
   keep the old version in their cache.
   Strategy: app files served from the cache, updated in the
   background when the network is available.
   ============================================================= */
const CACHE_VERSION = "acp-v105";
const FILES = [
    "./", "index.html", "manifest.json", "css/style.css",
    "images/logo.png", "images/app-icon.svg", "images/icon-180.png", "images/icon-192.png", "images/icon-512.png",
    "js/storage-adapter.js", "js/i18n.js", "js/translations.js", "js/utils.js", "js/brand.js", "js/holidays.js", "js/store.js",
    "js/permissions.js", "js/validation.js", "js/auth.js", "js/quick-unlock.js", "js/hours.js", "js/segments.js", "js/leave.js", "js/family-events.js",
    "js/countdown.js", "js/explanations.js", "js/xlsx.js", "js/hours-csv.js", "js/xlsx-reader.js", "js/register-mirror.js", "js/register-import.js",
    "js/exports.js", "js/editor.js", "js/reminders.js", "js/ui.js", "js/layout.js", "js/welcome.js", "js/page-login.js", "js/register-panel.js", "js/pay-sheet.js", "js/page-timesheet.js",
    "js/page-clock.js", "js/page-dashboard.js", "js/page-leave.js", "js/page-clients.js", "js/page-profile.js", "js/page-team.js",
    "js/report-doc.js", "js/page-reports.js", "js/page-clockings.js", "js/page-admin-panels.js", "js/page-weeks.js", "js/page-library.js", "js/page-settings.js", "js/app.js",
    "fonts/inter.woff2", "fonts/inter-tight.woff2"
];

/* 4.7.25: files are downloaded one by one (fresh from the network) and the progress is posted to the open pages */
self.addEventListener("install", e => {
    e.waitUntil((async () => {
        const c = await caches.open(CACHE_VERSION);
        let done = 0;
        const say = async () => (await self.clients.matchAll({ includeUncontrolled: true })).forEach(w => w.postMessage({ type: "mtk-progress", done, total: FILES.length }));
        await Promise.all(FILES.map(async f => {
            const r = await fetch(f, { cache: "reload" });
            if (!r.ok) throw new Error(f);
            await c.put(f, r);
            done++; await say();
        }));
        await self.skipWaiting();
    })());
});

self.addEventListener("activate", e => {
    e.waitUntil(caches.keys()
        .then(keys => Promise.all(keys.filter(k => k !== CACHE_VERSION && k !== "mtk-meta").map(k => caches.delete(k))))
        .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
    if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
    if (new URL(e.request.url).pathname.endsWith("/version.json")) return;   /* 4.7.21: always asked to the network (update check) */
    e.respondWith(caches.open(CACHE_VERSION).then(cache =>
        cache.match(e.request, { ignoreSearch: true }).then(cached => {
            const network = fetch(e.request).then(res => {
                if (res && res.ok) cache.put(e.request, res.clone());
                return res;
            }).catch(() => cached || (e.request.mode === "navigate" ? cache.match("index.html") : undefined));
            return cached || network;
        })));
});

/* 4.7.22: automatic update search (Periodic Background Sync, Chrome/Android): notifies when version.json differs from the version the page last ran */
self.addEventListener("periodicsync", e => {
    if (e.tag !== "mtk-update") return;
    e.waitUntil((async () => {
        try {
            const latest = (await (await fetch("version.json?t=" + Date.now(), { cache: "no-store" })).json()).version;
            const meta = await caches.open("mtk-meta"), run = await meta.match("running");
            if (latest && run && (await run.text()) !== latest && Notification.permission === "granted")
                await self.registration.showNotification("My Time Keeper", { body: "\u2191 " + latest, icon: "images/icon-192.png", tag: "mtk-update" });
        } catch (x) { /* next time */ }
    })());
});

self.addEventListener("notificationclick", e => {
    e.notification.close();
    e.waitUntil(self.clients.matchAll({ type: "window" }).then(list =>
        list.length ? list[0].focus() : self.clients.openWindow("index.html")));
});
