/* =============================================================
   utils.js — shared helpers (no business logic)
   - dates: clocking works in the DEVICE'S LOCAL TIME (a day runs
     from local midnight to midnight); ISO-week calculations taken
     from CONGER PAYER work in UTC on "YYYY-MM-DD" strings (no
     time part, so no offset problem);
   - display formats, HTML escaping, CSV reading, file download.
   Day and month names come from Intl in the current language.
   ============================================================= */

const Utils = (() => {
    "use strict";

    const pad = n => String(n).padStart(2, "0");

    /* Date (or timestamp) → "YYYY-MM-DD" in local time */
    function isoLocal(d) {
        const x = d instanceof Date ? d : new Date(d);
        return x.getFullYear() + "-" + pad(x.getMonth() + 1) + "-" + pad(x.getDate());
    }

    /* "YYYY-MM-DD" → local Date at midnight */
    function localDate(iso) {
        const p = iso.split("-").map(Number);
        return new Date(p[0], p[1] - 1, p[2]);
    }

    /* "YYYY-MM-DD" → UTC Date at midnight (ISO weeks, public holidays) */
    function utcDate(iso) {
        return new Date(iso + "T00:00:00Z");
    }

    function addDays(iso, days) {
        const d = localDate(iso);
        d.setDate(d.getDate() + days);
        return isoLocal(d);
    }

    /* "YYYY-MM-DD" + "HH:MM" → local timestamp (ms) */
    function timestamp(iso, hhmm) {
        const p = iso.split("-").map(Number);
        const h = (hhmm || "00:00").split(":").map(Number);
        return new Date(p[0], p[1] - 1, p[2], h[0] || 0, h[1] || 0).getTime();
    }

    /* Duration in ms → "7 h 48" (rounded to the minute, sign kept) */
    function hm(ms) {
        const minutes = Math.round(Math.abs(ms) / 60000);
        return (ms < 0 && minutes > 0 ? "−" : "") + Math.floor(minutes / 60) + " h " + pad(minutes % 60);
    }

    /* Decimal hours → "7 h 48" */
    function hours(h) {
        return hm(h * 3600000);
    }

    /* 4.7.26: typed hours → decimal hours, or null. Accepts "163 h 53", "163h53", "163:53", "163h", "163,88", "163.88", "-4h30".
       A comma or a dot is ALWAYS a decimal separator ("163.53" = 163,53 h = 163 h 32), never hours.minutes. */
    function parseHours(text) {
        const s = String(text == null ? "" : text).trim().toLowerCase().replace(/\u2212/g, "-").replace(/\s+/g, "");
        let m = /^([+-]?)(\d+)(?:h|:)(\d{0,2})(?:min|m)?$/.exec(s);
        if (m) {
            const min = m[3] === "" ? 0 : Number(m[3]);
            if (min > 59) return null;
            return (m[1] === "-" ? -1 : 1) * (Number(m[2]) + min / 60);
        }
        m = /^([+-]?\d+(?:[.,]\d+)?)h?$/.exec(s);
        return m ? Number(m[1].replace(",", ".")) : null;
    }

    /* Duration in ms → "03:42:17" */
    function stopwatch(ms) {
        const s = Math.max(0, Math.floor(ms / 1000));
        return pad(Math.floor(s / 3600)) + ":" + pad(Math.floor((s % 3600) / 60)) + ":" + pad(s % 60);
    }

    /* Timestamp → "08:05" */
    function clock(ms) {
        const d = new Date(ms);
        return pad(d.getHours()) + ":" + pad(d.getMinutes());
    }
    /* 4.7.40: seconds of a time ("42") and the time zone of the device ("Europe/Paris · UTC+1") */
    function clockSeconds(ms) { return pad(new Date(ms).getSeconds()); }
    function timeZoneLabel(ms) {
        const off = -new Date(ms).getTimezoneOffset(), a = Math.abs(off), h = Math.floor(a / 60), m = a % 60;
        const utc = "UTC" + (off < 0 ? "−" : "+") + h + (m ? ":" + pad(m) : "");
        let zone = "";
        try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { zone = ""; }
        return zone ? zone + " · " + utc : utc;
    }

    /* "YYYY-MM-DD" → "DD/MM/YYYY" (format used in every language and in CSV files) */
    /* amount in euros, in the language of the app (one definition for the pay sheet and the balances page) */
    function eur(n) { return (Number(n) || 0).toLocaleString(I18n.language(), { style: "currency", currency: "EUR" }); }

    function dateDmy(iso) {
        const p = iso.split("-");
        return p[2] + "/" + p[1] + "/" + p[0];
    }

    function dayName(iso) {
        return localDate(iso).toLocaleDateString(I18n.locale(), { weekday: "long" });
    }

    function longDate(iso) {
        return localDate(iso).toLocaleDateString(I18n.locale(), { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    }

    function monthName(index) {
        return new Date(2000, index, 1).toLocaleDateString(I18n.locale(), { month: "long" });
    }

    function dateTime(ms) {
        return new Date(ms).toLocaleString(I18n.locale());
    }

    /* 2.5 → "2,5 j" (leave days, rounded to the hundredth) */
    function days(n) {
        return (Math.round(n * 100) / 100).toLocaleString(I18n.locale()) + " " + I18n.t("common.daysShort");
    }

    /* Prints (or saves as PDF) a whole HTML document in an invisible frame */
    function printHtml(html) {
        const old = document.getElementById("printFrame");
        if (old) old.remove();
        const frame = document.createElement("iframe");
        frame.id = "printFrame";
        frame.setAttribute("aria-hidden", "true");
        frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
        document.body.appendChild(frame);
        const doc = frame.contentWindow.document;
        doc.open(); doc.write(html); doc.close();
        const go = () => { try { frame.contentWindow.focus(); frame.contentWindow.print(); } catch (e) { alert(I18n.t("export.printFailed")); } };
        /* 4.4: the logo and the fonts of the report must be loaded before printing (3 s at most) */
        const waits = [].slice.call(doc.images).filter(i => !i.complete).map(i => new Promise(r => { i.onload = i.onerror = r; }));
        if (doc.fonts && doc.fonts.ready) waits.push(doc.fonts.ready);
        let done = false;
        const once = () => { if (!done) { done = true; setTimeout(go, 100); } };
        Promise.all(waits).then(once, once);
        setTimeout(once, 3000);
    }

    function escape(text) {
        return String(text == null ? "" : text)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    /* Lower case, no accents: to compare texts typed in any language */
    function simplify(text) {
        return String(text || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    }

    function uid(prefix) {
        return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
    }

    function download(content, fileName, type) {
        const blob = new Blob([content], { type: type || "text/plain;charset=utf-8" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }

    /* Reads a text file. A CSV saved by a French/Spanish Excel is ANSI:
       if it contains characters invalid in UTF-8, read it again as
       windows-1252 (same rule as CONGER PAYER). */
    function readText(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onerror = () => reject(reader.error);
            reader.onload = () => {
                const text = String(reader.result);
                if (!text.includes("\uFFFD")) { resolve(text); return; }
                const ansi = new FileReader();
                ansi.onerror = () => reject(ansi.error);
                ansi.onload = () => resolve(String(ansi.result));
                ansi.readAsText(file, "windows-1252");
            };
            reader.readAsText(file, "utf-8");
        });
    }

    /* CSV → array of rows (arrays of fields).
       Separator ";" or "," detected on the first line; quotes handled. */
    function parseCsv(text) {
        const content = String(text).replace(/^\uFEFF/, "");
        const first = content.split(/\r?\n/)[0] || "";
        const sep = first.split(";").length >= first.split(",").length ? ";" : ",";
        const rows = [];
        let row = [], field = "", quoted = false;
        for (let i = 0; i < content.length; i++) {
            const c = content[i];
            if (quoted) {
                if (c === '"' && content[i + 1] === '"') { field += '"'; i++; }
                else if (c === '"') quoted = false;
                else field += c;
            } else if (c === '"') {
                quoted = true;
            } else if (c === sep) {
                row.push(field); field = "";
            } else if (c === "\n" || c === "\r") {
                if (c === "\r" && content[i + 1] === "\n") i++;
                row.push(field); field = "";
                if (row.some(x => x.trim() !== "")) rows.push(row);
                row = [];
            } else {
                field += c;
            }
        }
        row.push(field);
        if (row.some(x => x.trim() !== "")) rows.push(row);
        return rows;
    }

    /* One CSV field, quoted when needed */
    function csvField(value) {
        const t = String(value == null ? "" : value);
        return /[;"\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
    }

    /* Rows → CSV text (";" separator, BOM so that Excel reads UTF-8) */
    function toCsv(rows) {
        return "\uFEFF" + rows.map(r => r.map(csvField).join(";")).join("\r\n") + "\r\n";
    }

    /* "31/12/2025" or "2025-12-31" → "2025-12-31"; impossible date → null */
    function parseDate(raw) {
        const t = String(raw || "").trim();
        let y, m, d;
        let r = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
        if (r) { d = +r[1]; m = +r[2]; y = +r[3]; }
        else {
            r = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
            if (!r) return null;
            y = +r[1]; m = +r[2]; d = +r[3];
        }
        const iso = y + "-" + pad(m) + "-" + pad(d);
        const x = utcDate(iso);
        return (x.getUTCFullYear() === y && x.getUTCMonth() + 1 === m && x.getUTCDate() === d) ? iso : null;
    }

    /* "8:05", "08h05" → "08:05"; invalid → null */
    function parseTime(raw) {
        const m = String(raw || "").trim().match(/^(\d{1,2})[:hH](\d{2})$/);
        if (!m || +m[1] > 23 || +m[2] > 59) return null;
        return pad(+m[1]) + ":" + m[2];
    }

    function vibrate() {
        try {
            if (typeof Store !== "undefined" && Store.settings().vibration && navigator.vibrate) navigator.vibrate(35);
        } catch (e) { /* not supported */ }
    }

    return {
        pad, isoLocal, localDate, utcDate, addDays, timestamp,
        hm, hours, parseHours, stopwatch, clock, clockSeconds, timeZoneLabel, dateDmy, dayName, longDate, monthName, dateTime, days, printHtml,
        escape, simplify, uid, eur, download, readText, parseCsv, toCsv, parseDate, parseTime, vibrate
    };
})();
