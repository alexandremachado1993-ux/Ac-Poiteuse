/* =============================================================
   sw.js — offline mode (PWA)
   ⚠️ ON EVERY DEPLOYMENT: increase CACHE_VERSION, otherwise devices
   keep the old version in their cache.
   Strategy: app files served from the cache, updated in the
   background when the network is available.
   ============================================================= */
const CACHE_VERSION = "acp-v120";
const FILES = [
    "./", "index.html", "manifest.json", "css/style.css",
    "images/logo.png", "images/app-icon.svg", "images/icon-180.png", "images/icon-192.png", "images/icon-512.png",
    "js/storage-adapter.js", "js/i18n.js", "js/translations.js", "js/utils.js", "js/brand.js", "js/holidays.js", "js/store.js",
    "js/permissions.js", "js/validation.js", "js/auth.js", "js/quick-unlock.js", "js/hours.js", "js/segments.js", "js/leave.js", "js/family-events.js",
    "js/countdown.js", "js/explanations.js", "js/profile-doc.js", "js/xlsx.js", "js/hours-csv.js", "js/xlsx-reader.js", "js/register-mirror.js", "js/register-import.js",
    "js/exports.js", "js/editor.js", "js/reminders.js", "js/ui.js", "js/layout.js", "js/welcome.js", "js/page-login.js", "js/register-panel.js", "js/pay-sheet.js", "js/page-timesheet.js",
    "js/page-clock.js", "js/page-dashboard.js", "js/page-leave.js", "js/page-clients.js", "js/page-profile.js", "js/page-team.js",
    "js/report-doc.js", "js/page-reports.js", "js/page-clockings.js", "js/page-admin-panels.js", "js/page-weeks.js", "js/page-library.js", "js/page-settings.js", "js/app.js",
    "fonts/inter.woff2", "fonts/inter-tight.woff2"
];

/* 4.7.51: the page keeps running the version it started with until the person taps "Install".
   - "mtk-meta" / "serving" = name of the cache the app is served from.
   - First install, or a device still on the older worker (no valid pointer): everything is downloaded at once (as before).
   - Update on a device with a pointer: the new worker takes control at once but downloads nothing and keeps serving the old cache.
     The download (with its progress) starts on the page's "mtk-apply" message; only when all files are in does the pointer move. */
const META = "mtk-meta";
const say = async m => (await self.clients.matchAll({ includeUncontrolled: true })).forEach(w => w.postMessage(m));
async function serving() {
    const r = await (await caches.open(META)).match("serving");
    return r ? await r.text() : "";
}
async function validServing() {
    const n = await serving();
    return n && (await caches.has(n)) && (await (await caches.open(n)).match("index.html")) ? n : "";
}
/* downloads every file one by one (fresh from the network), posts the progress, then moves the pointer and drops the old caches */
async function installAll() {
    const c = await caches.open(CACHE_VERSION);
    let done = 0;
    await Promise.all(FILES.map(async f => {
        const r = await fetch(f, { cache: "reload" });
        if (!r.ok) throw new Error(f);
        await c.put(f, r);
        done++; await say({ type: "mtk-progress", done, total: FILES.length });
    }));
    await (await caches.open(META)).put("serving", new Response(CACHE_VERSION));
    await Promise.all((await caches.keys()).filter(k => k !== CACHE_VERSION && k !== META).map(k => caches.delete(k)));
}

self.addEventListener("install", e => {
    e.waitUntil((async () => {
        if (!(await validServing())) await installAll();
        await self.skipWaiting();
    })());
});

self.addEventListener("activate", e => {
    e.waitUntil((async () => {
        const keep = [META, CACHE_VERSION, await serving()];
        await Promise.all((await caches.keys()).filter(k => !keep.includes(k)).map(k => caches.delete(k)));
        await self.clients.claim();
    })());
});

self.addEventListener("message", e => {
    if (!e.data || e.data.type !== "mtk-apply") return;
    e.waitUntil((async () => {
        try {
            if ((await serving()) !== CACHE_VERSION) await installAll();
            await say({ type: "mtk-ready" });
        } catch (x) { await say({ type: "mtk-fail" }); }
    })());
});

/* cache first from the cache the pointer names; no background refresh (it would mix two versions); a file not cached yet comes from the network */
self.addEventListener("fetch", e => {
    if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
    if (new URL(e.request.url).pathname.endsWith("/version.json")) return;   /* 4.7.21: always asked to the network (update check) */
    e.respondWith((async () => {
        const cache = await caches.open((await serving()) || CACHE_VERSION);
        const cached = await cache.match(e.request, { ignoreSearch: true });
        if (cached) return cached;
        try {
            const res = await fetch(e.request);
            if (res && res.ok) cache.put(e.request, res.clone());
            return res;
        } catch (x) { return e.request.mode === "navigate" ? cache.match("index.html") : undefined; }
    })());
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
