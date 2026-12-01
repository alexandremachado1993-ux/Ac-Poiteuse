/* =============================================================
   register-mirror.js — faithful copy of the managers' Excel register (4.9)

   The Excel file is the source of truth. This module keeps a READ-ONLY mirror of exactly four sheets,
   cell by cell (value as written in the file, formula, style), next to — and independent from — the
   clockings the application computes with. It never interprets, rounds, corrects or evaluates anything.

   Steps:  analyse(raw)         → what would be imported (nothing written), blocks on a missing sheet
           importMirror(raw)    → writes a "pending" copy, READS IT BACK, compares it cell by cell with the file,
                                  and only when 100 % identical promotes it to "current" in ONE transaction
   Storage: IndexedDB (own database, outside the 5 MB of the main data). The previous mirror is kept as "previous".
   ============================================================= */

const RegisterMirror = (() => {
    "use strict";

    const ALLOWED = ["2025 - Damien OK", "2026 - Damien OK", "2026 - Alexandre OK", "Resumen"];
    const FORMAT = 1;
    const MAX_DIFFS = 200;

    /* ---------- storage (IndexedDB; a memory adapter is used by the tests) ---------- */
    function idbAdapter() {
        let db = null;
        const open = () => db ? Promise.resolve(db) : new Promise((resolve, reject) => {
            const req = indexedDB.open("acp_register_mirror", 1);
            req.onupgradeneeded = () => req.result.createObjectStore("kv");
            req.onsuccess = () => { db = req.result; resolve(db); };
            req.onerror = () => reject(req.error);
        });
        return {
            get: key => open().then(d => new Promise((resolve, reject) => {
                const r = d.transaction("kv", "readonly").objectStore("kv").get(key);
                r.onsuccess = () => resolve(r.result === undefined ? null : r.result); r.onerror = () => reject(r.error);
            })),
            /* ops = [{ op: "put", key, value } | { op: "del", key }] applied in ONE transaction (all or nothing) */
            batch: ops => open().then(d => new Promise((resolve, reject) => {
                const tx = d.transaction("kv", "readwrite"), os = tx.objectStore("kv");
                ops.forEach(o => { if (o.op === "put") os.put(o.value, o.key); else os.delete(o.key); });
                tx.oncomplete = () => resolve(true); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error || new Error("aborted"));
            }))
        };
    }
    function memoryAdapter() {
        const map = new Map();
        return { map, get: key => Promise.resolve(map.has(key) ? JSON.parse(map.get(key)) : null),
            batch: ops => { const copy = new Map(map); ops.forEach(o => { if (o.op === "put") copy.set(o.key, JSON.stringify(o.value)); else copy.delete(o.key); });
                map.clear(); copy.forEach((v, k) => map.set(k, v)); return Promise.resolve(true); } };
    }
    let store = null;
    const getStore = () => store || (store = idbAdapter());
    const setStore = adapter => { store = adapter; };
    const available = () => !!store || typeof indexedDB !== "undefined";

    /* ---------- helpers ---------- */
    const colLetters = ref => ref.replace(/[0-9]/g, "");
    const rowOf = ref => Number(ref.replace(/[^0-9]/g, ""));
    function colNumber(ref) { let n = 0; colLetters(ref).split("").forEach(ch => { n = n * 26 + ch.charCodeAt(0) - 64; }); return n; }
    const refSort = (a, b) => rowOf(a) - rowOf(b) || colNumber(a) - colNumber(b);
    const cellOf = c => ({ t: c.t, v: c.v, f: c.f, ft: c.ft, fref: c.fref, fsi: c.fsi, s: c.s });
    const same = (a, b) => ["t", "v", "f", "ft", "fref", "fsi", "s"].every(k => a[k] === b[k]);

    function allowedSheets(raw) {
        return ALLOWED.map(name => raw.sheets.find(s => s.name === name) || null);
    }

    /* anomalies: formulas holding #REF!, cells in error, formula followers of such a formula */
    function anomalies(sheet) {
        const masters = {};
        Object.keys(sheet.cells).forEach(ref => { const c = sheet.cells[ref]; if (c.f && c.ft === "shared" && c.fsi !== undefined) masters[c.fsi] = c.f; });
        const out = [];
        Object.keys(sheet.cells).sort(refSort).forEach(ref => {
            const c = sheet.cells[ref];
            const own = c.f && c.f.indexOf("#REF!") >= 0;
            const inherited = c.f === "" && c.fsi !== undefined && masters[c.fsi] && masters[c.fsi].indexOf("#REF!") >= 0;
            if (own || inherited || c.t === "e") out.push({ sheet: sheet.name, cell: ref, kind: c.t === "e" ? "errorValue" : inherited ? "refInherited" : "ref", formula: own ? c.f : inherited ? masters[c.fsi] : "", cached: c.v === undefined ? null : c.v });
        });
        return out;
    }

    function stats(sheet) {
        const refs = Object.keys(sheet.cells);
        let rows = 0, cols = 0, formulas = 0, shared = 0, emptyText = 0;
        refs.forEach(r => { const c = sheet.cells[r]; rows = Math.max(rows, rowOf(r)); cols = Math.max(cols, colNumber(r));
            if (c.f !== undefined) { formulas += 1; if (c.ft === "shared") shared += 1; }
            if ((c.t === "str" || c.t === "s" || c.t === "inlineStr") && c.v === "") emptyText += 1; });
        return { cells: refs.length, rows, cols, formulas, shared, emptyText, styledEmpty: sheet.styledEmpty || 0, merges: (sheet.merges || []).length };
    }

    /* ---------- step A: analysis, nothing is written ---------- */
    function analyse(raw, fileName) {
        const found = allowedSheets(raw);
        const missing = ALLOWED.filter((n, i) => !found[i]);
        const ignored = raw.sheets.filter(s => ALLOWED.indexOf(s.name) < 0).map(s => ({ name: s.name, hidden: s.hidden }));
        const sheets = found.map((s, i) => s ? Object.assign({ name: ALLOWED[i], hidden: s.hidden, dimension: s.dimension }, stats(s), { anomalies: anomalies(s) }) : { name: ALLOWED[i], missing: true });
        return { file: fileName || "", expected: ALLOWED.length, found: ALLOWED.length - missing.length, missing, ignored, sheets,
            anomalies: sheets.reduce((a, s) => a.concat(s.anomalies || []), []), comments: raw.parts ? raw.parts.comments.length : 0, blocked: missing.length > 0 };
    }

    /* ---------- the copy that is stored ---------- */
    async function sha256(text) {
        const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
        return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
    }
    function canonical(sheets) {
        return sheets.map(s => s.name + "\u0001" + Object.keys(s.cells).sort(refSort).map(r => r + "\u0002" + ["t", "v", "f", "ft", "fref", "fsi", "s"].map(k => s.cells[r][k] === undefined ? "\u0004" : s.cells[r][k]).join("\u0003")).join("\u0000")).join("\u0005");
    }
    async function snapshot(raw, fileName, fileSize) {
        const found = allowedSheets(raw);
        const sheets = found.map((s, i) => { const cells = {}; Object.keys(s.cells).sort(refSort).forEach(r => { cells[r] = cellOf(s.cells[r]); Object.keys(cells[r]).forEach(k => { if (cells[r][k] === undefined) delete cells[r][k]; }); });
            return { name: ALLOWED[i], hidden: s.hidden, dimension: s.dimension, merges: s.merges || [], styledEmpty: s.styledEmpty || 0, cells }; });
        const used = {};
        sheets.forEach(s => Object.keys(s.cells).forEach(r => { const st = s.cells[r].s; if (st !== undefined && raw.styles[st]) used[st] = raw.styles[st]; }));
        return { format: FORMAT, file: fileName || "", size: fileSize || 0, at: new Date().toISOString(), hash: await sha256(canonical(sheets)), styles: used, sheets };
    }

    /* ---------- the comparator: every cell of the four sheets, file vs stored copy ---------- */
    function compare(raw, stored) {
        const found = allowedSheets(raw);
        const report = { sheetsExpected: ALLOWED.length, sheetsStored: 0, compared: 0, identical: 0, different: 0, missing: 0, extra: 0, formulasAltered: 0, valuesAltered: 0, stylesAltered: 0,
            namesOk: true, perSheet: [], differences: [], xml: [], conform: false };
        const add = d => { if (report.differences.length < MAX_DIFFS) report.differences.push(d); };
        ALLOWED.forEach((name, i) => {
            const src = found[i], got = stored && stored.sheets && stored.sheets[i] && stored.sheets[i].name === name ? stored.sheets[i] : null;
            if (!src || !got) { report.namesOk = false; add({ sheet: name, cell: "", kind: "sheet", source: src ? "present" : "absent", stored: got ? "present" : "absent" }); return; }
            report.sheetsStored += 1;
            const header = {};
            Object.keys(src.cells).forEach(r => { if (rowOf(r) === 1) header[colLetters(r)] = src.cells[r].v; });
            const line = { name, compared: 0, identical: 0, different: 0, missing: 0, extra: 0, srcRows: 0, srcCols: 0, gotRows: 0, gotCols: 0 };
            const refs = new Set(Object.keys(src.cells).concat(Object.keys(got.cells)));
            Array.from(refs).sort(refSort).forEach(ref => {
                const a = src.cells[ref], b = got.cells[ref];
                line.compared += 1; report.compared += 1;
                const where = { sheet: name, cell: ref, row: rowOf(ref), column: colLetters(ref), header: header[colLetters(ref)] === undefined ? "" : header[colLetters(ref)] };
                if (a && !b) { line.missing += 1; report.missing += 1; add(Object.assign({ kind: "missing", source: a.v, formula: a.f, stored: null }, where)); return; }
                if (!a && b) { line.extra += 1; report.extra += 1; add(Object.assign({ kind: "extra", source: null, stored: b.v, formula: b.f }, where)); return; }
                if (same(a, b)) { line.identical += 1; report.identical += 1; return; }
                line.different += 1; report.different += 1;
                const kinds = [];
                if (a.f !== b.f || a.ft !== b.ft || a.fref !== b.fref || a.fsi !== b.fsi) { kinds.push("formula"); report.formulasAltered += 1; }
                if (a.t !== b.t || a.v !== b.v) { kinds.push("value"); report.valuesAltered += 1; }
                if (a.s !== b.s) { kinds.push("style"); report.stylesAltered += 1; }
                add(Object.assign({ kind: kinds.join("+"), source: a.v === undefined ? null : a.v, stored: b.v === undefined ? null : b.v, sourceFormula: a.f === undefined ? null : a.f, storedFormula: b.f === undefined ? null : b.f,
                    sourceType: a.t, storedType: b.t }, where));
            });
            Object.keys(src.cells).forEach(r => { line.srcRows = Math.max(line.srcRows, rowOf(r)); line.srcCols = Math.max(line.srcCols, colNumber(r)); });
            Object.keys(got.cells).forEach(r => { line.gotRows = Math.max(line.gotRows, rowOf(r)); line.gotCols = Math.max(line.gotCols, colNumber(r)); });
            if (line.srcRows !== line.gotRows || line.srcCols !== line.gotCols) { report.namesOk = false; add({ sheet: name, cell: "", kind: "shape", source: line.srcRows + "×" + line.srcCols, stored: line.gotRows + "×" + line.gotCols }); }
            /* independent control: counts made on the raw XML text, not by the reader's DOM */
            const x = src.xmlCounts, st = stats(got), withValue = Object.keys(got.cells).filter(r => got.cells[r].v !== undefined).length;
            const xml = { name, xmlCells: x.cells, xmlWithValue: x.withValue, xmlFormulas: x.formulas, storedWithValue: withValue, storedFormulas: st.formulas, styledEmpty: got.styledEmpty,
                ok: x.withValue === withValue && x.formulas === st.formulas && x.cells === st.cells + got.styledEmpty };
            report.xml.push(xml);
            if (!xml.ok) { report.namesOk = false; add({ sheet: name, cell: "", kind: "xmlCount", source: x.withValue + "/" + x.formulas + "/" + x.cells, stored: withValue + "/" + st.formulas + "/" + (st.cells + got.styledEmpty) }); }
            report.perSheet.push(line);
        });
        report.conform = report.sheetsStored === ALLOWED.length && report.namesOk && report.different === 0 && report.missing === 0 && report.extra === 0 && report.compared > 0;
        return report;
    }

    /* ---------- step B: write, read back, compare, promote (or leave everything untouched) ---------- */
    async function importMirror(raw, fileName, fileSize, opts) {
        const a = analyse(raw, fileName);
        if (a.blocked) return { status: "blocked", analysis: a };
        const db = getStore();
        const snap = await snapshot(raw, fileName, fileSize);
        const current = await db.get("current");
        if (current && current.hash === snap.hash) return { status: "identical", analysis: a, current: { file: current.file, at: current.at, hash: current.hash } };
        if (current && !(opts && opts.replace)) return { status: "needsReplace", analysis: a, current: { file: current.file, at: current.at } };
        try {
            await db.batch([{ op: "put", key: "pending", value: snap }]);
            const back = await db.get("pending");
            const report = compare(raw, back);
            report.hashOk = !!back && back.hash === snap.hash && (await sha256(canonical(back.sheets))) === snap.hash;
            report.conform = report.conform && report.hashOk;
            if (!report.conform) { await db.batch([{ op: "del", key: "pending" }]); return { status: "nonConform", analysis: a, report }; }
            const ops = [{ op: "put", key: "current", value: back }, { op: "del", key: "pending" }];
            if (current) ops.unshift({ op: "put", key: "previous", value: current });
            await db.batch(ops);
            return { status: "ok", analysis: a, report, hash: snap.hash };
        } catch (e) {
            try { await db.batch([{ op: "del", key: "pending" }]); } catch (e2) { /* nothing more to do */ }
            return { status: "error", analysis: a, error: String(e && e.message || e) };
        }
    }

    const current = () => getStore().get("current");

    /* CSV of the anomalies, for the people who correct the Excel file */
    function anomaliesCsv(list) {
        const q = v => '"' + String(v === null || v === undefined ? "" : v).replace(/"/g, '""') + '"';
        return "﻿" + [["Feuille", "Cellule", "Type", "Formule", "Valeur en cache"]].concat(list.map(x => [x.sheet, x.cell, x.kind, x.formula ? "=" + x.formula : "", x.cached])).map(r => r.map(q).join(";")).join("\r\n");
    }

    return { ALLOWED, analyse, snapshot, compare, importMirror, current, setStore, memoryAdapter, available, anomalies, anomaliesCsv, colLetters, rowOf, colNumber, refSort };
})();
