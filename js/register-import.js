/* =============================================================
   register-import.js — imports the Excel hours register used
   today with the managers ("2026_Registres_Heures.xlsx": one row
   per day; French column titles, compared without accents:
   DATE, Heure de debut, Heures d'Aller, Heures de Travail, Heures
   de Retour, Heure de fin, Heures de Repas, Recuperation, CLIENT,
   Commentaire…).

   Columns are found by their TITLE (row 1), not by position, so
   that a moved column does not break the import.

   Each day becomes time-stamped entries:
     start time → travel out → work → lunch → work → travel back.
   The register does not say when lunch was taken: it is placed at
   12:00 when noon falls inside the working time, otherwise in the
   middle of it. A day whose span (end − start) does not match the
   typed durations, or with no start time (08:00 assumed), is
   flagged "to check".
   - "Recuperation" > 0 → approved time-off day (history);
   - holidays, night hours, standard hours, premiums: NOT imported,
     the app computes them itself (the register values are known to
     be unreliable — see the analysis of the file);
   - CLIENT → client (created when unknown); Commentaire → note;
   - only days up to today; re-importing the same file adds nothing
     (same duplicate rule as the CSV import).
   ============================================================= */

const RegisterImport = (() => {
    "use strict";

    /* simplified header text → field (first match wins) */
    const HEADERS = [
        ["date", ["date"]],
        ["start", ["heure de debut"]],
        ["travelOut", ["heures d'aller", "heures daller"]],
        ["work", ["heures de travail"]],
        ["travelBack", ["heures de retour"]],
        ["end", ["heure de fin"]],
        ["lunch", ["heures de repas"]],
        ["total", ["total des heures"]],
        ["holidayLeave", ["heures jours feries et conges", "heures jours feries", "jours ferie", "jours feries"]],
        ["recovery", ["heures jours recuperation", "recuperation"]],
        ["client", ["client"]],
        ["comment", ["commentaire"]]
    ];

    function columns(headerRow) {
        const map = {};
        (headerRow || []).forEach((cell, i) => {
            const s = Utils.simplify(cell);
            if (!s) return;
            HEADERS.forEach(([field, names]) => {
                if (map[field] === undefined && names.some(n => s === n)) map[field] = i;
            });
        });
        return map;
    }

    /* Sheets that look like an hours register */
    function registerSheets(sheets) {
        return sheets.filter(s => !s.hidden).filter(s => {   /* 4.8: hidden sheets (old copies of the register) are ignored */
            const c = columns(s.rows[0]);
            return c.date !== undefined && c.start !== undefined && c.work !== undefined;
        });
    }

    const hoursToMin = v => (typeof v === "number" && v > 0 ? Math.round(v * 60) : 0);

    /* 4.9.3: travel columns (Aller / Retour) are typed in the managers' own notation: the whole part is hours, the fraction
       is read with this table (0.2 = 20 min, 0.15 = 15 min, 0.25 = 15 min, 0.5 = 30 min, 0.6 = 60 min, 0.75 = 45 min).
       shortcut: any other fraction is read as a decimal of an hour, ask the user to extend the table if one shows up. */
    const TRAVEL_FRACTION = { 0.1: 10, 0.15: 15, 0.2: 20, 0.25: 15, 0.5: 30, 0.6: 60, 0.65: 39, 0.75: 45 };
    function travelToMin(v) {
        if (typeof v !== "number" || !(v > 0)) return 0;
        const h = Math.floor(v + 1e-9), fr = Math.round((v - h) * 100) / 100;
        return h * 60 + (fr === 0 ? 0 : TRAVEL_FRACTION[fr] !== undefined ? TRAVEL_FRACTION[fr] : Math.round(fr * 60));
    }

    /* Entries of one register row (pure: no storage) */
    function dayPlan(row, c) {
        const iso = XlsxReader.toIsoDate(row[c.date]);
        if (!iso) return null;
        const out = travelToMin(row[c.travelOut]);
        let work = hoursToMin(row[c.work]);
        const back = travelToMin(row[c.travelBack]);
        let lunch = hoursToMin(row[c.lunch]);
        /* 4.9.3: the register's "Total des heures" (work + travel added as decimals) is the day's paid time and stays as Excel
           counts it; travel is read in minutes (table above), so the work is what remains: total − travel (8 h − 40 min = 7 h 20).
           4.8: a total typed by hand (different from the formula's sum) also counts the lunch → the lunch is not deducted twice. */
        const total = c.total !== undefined ? hoursToMin(row[c.total]) : 0;
        let totalTyped = false;
        if (total > 0) {
            const n = x => (typeof x === "number" ? x : 0), sum = hoursToMin(n(row[c.travelOut]) + n(row[c.work]) + n(row[c.travelBack]));   /* the formula's own result */
            work = Math.max(0, total - out - back);
            if (Math.abs(total - sum) > 1) { lunch = 0; totalTyped = true; }
        }
        const startMin = XlsxReader.toMinutes(row[c.start]);
        const endMin = XlsxReader.toMinutes(row[c.end]);
        const plan = { iso, segments: [], toCheck: false, reasons: [],
            recovery: typeof row[c.recovery] === "number" && row[c.recovery] > 0,
            /* 4.9.1: the column holds HOURS (7.8 = a day, 0.1 = six minutes): taken exactly as typed, like the register's own total */
            recoveryHours: typeof row[c.recovery] === "number" && row[c.recovery] > 0 ? row[c.recovery] : 0,
            holidayLeave: c.holidayLeave !== undefined && typeof row[c.holidayLeave] === "number" && row[c.holidayLeave] > 0 ? row[c.holidayLeave] : 0,
            registerEnd: false, typedEnd: null,
            client: c.client !== undefined && row[c.client] != null ? String(row[c.client]).trim() : "",
            comment: c.comment !== undefined && row[c.comment] != null ? String(row[c.comment]).trim() : "" };
        if (out + work + back === 0) return plan;

        if (totalTyped) { plan.toCheck = true; plan.reasons.push("total"); }
        let t = startMin;
        if (t === null) { t = 8 * 60; plan.toCheck = true; plan.reasons.push("noStart"); }
        const push = (category, minutes) => { if (minutes > 0) { plan.segments.push({ category, from: t, to: t + minutes }); t += minutes; } };

        /* an end typed before the start ("0:30") is the NEXT day; the register's night formula then counts nothing after 21:00 */
        if (startMin !== null && typeof row[c.end] === "number" && row[c.end] > 0) plan.typedEnd = Math.round(row[c.end] * 1440);   /* the end AS TYPED (24:30 = 1470) */
        if (startMin !== null && endMin !== null && endMin < startMin && typeof row[c.end] === "number" && row[c.end] < 1) plan.registerEnd = true;   /* typed 24:30 (= 1.02) is NOT this case */
        if (work === 0 && lunch > 0 && out + back > 0) {
            /* 4.8: no work typed (a travel day): the lunch goes in the middle of the travel, not right after the first leg */
            const noon = 12 * 60, travel = out + back;
            const cut = t <= noon && noon <= t + travel ? noon - t : Math.round(travel / 2);
            const first = Math.min(travel, Math.max(0, cut));
            push("travel", first); push("lunch", lunch); push("travel", travel - first);
        } else {
            push("travel", out);
            if (work > 0) {
                const noon = 12 * 60;
                const split = lunch > 0 ? (t <= noon && noon <= t + work ? noon - t : Math.round(work / 2)) : work;
                push("work", split);
                push("lunch", lunch);
                push("work", work - split);
            } else {
                push("lunch", lunch);
            }
            push("travel", back);
        }

        if (startMin !== null && endMin !== null) {
            const span = (endMin < startMin ? endMin + 1440 : endMin) - startMin;
            if (Math.abs(span - (out + work + back + lunch)) > 3) { plan.toCheck = true; plan.reasons.push("span"); }
        }
        return plan;
    }

    /* Segments of a day plan as timestamps (local time) */
    function segmentTimes(plan) {
        const p = plan.iso.split("-").map(Number);
        const at = minutes => new Date(p[0], p[1] - 1, p[2], 0, minutes).getTime();
        return plan.segments.map(s => ({ category: s.category, start: at(s.from), end: at(s.to), typedEnd: plan.typedEnd != null ? at(plan.typedEnd) : null }));
    }
    const minute = ms => Math.floor(ms / 60000);
    const isDuplicate = (list, s) => list.some(e => e.end != null && e.category === s.category &&
        minute(e.start) === minute(s.start) && minute(e.end) === minute(s.end));
    const overlaps = (list, s) => list.some(e => e.start < s.end && (e.end == null ? Date.now() : e.end) > s.start);
    /* 4.8: what a register day meets in the data. "same": an earlier import already holds exactly these segments;
       "replace": an earlier import holds this day with other segments (older rules) → replaced; "new": nothing imported there. */
    function classify(plan, existing) {
        const segs = segmentTimes(plan);
        const old = existing.filter(e => e.imported === true && e.end != null && Utils.isoLocal(e.start) === plan.iso);
        if (!old.length) return { kind: "new", segs, old };
        const same = old.length === segs.length && segs.every(sg => old.some(e => e.category === sg.category && minute(e.start) === minute(sg.start) && minute(e.end) === minute(sg.end)));
        return { kind: same ? "same" : "replace", segs, old };
    }
    /* a day that really carries something from the register (a public holiday alone does not) */
    const hasContent = plan => plan.segments.length > 0 || plan.recovery || (plan.holidayLeave > 0 && !Holidays.isHoliday(Utils.utcDate(plan.iso)));
    const counted = { work: "work", travel: "travel" };   /* lunch is not working time */

    /* 4.5.1: pre-validation — the same reading as importSheet, NOTHING is written.
       Returns { name, from, to, days, entries, work, travel (minutes), timeOff, duplicates,
       overlaps, future, toCheck: [{ iso, reasons }], months: { "YYYY-MM": { days, work, travel, timeOff, toCheck } } } */
    /* 4.9: own clockings (not imported) on days the register also covers = duplicates of the register once it is the reference */
    function liveOnRegisterDays(plans, entries) {
        const days = new Set(plans.filter(p => p.segments.length).map(p => p.iso));
        return entries.filter(e => e.imported !== true && e.end != null && days.has(Utils.isoLocal(e.start)));
    }

    function analyse(sheet) {
        const c = columns(sheet.rows[0]);
        const today = Utils.isoLocal(Date.now());
        const existing = Store.entries();
        /* same duplicate rule as Store.addApprovedRequest: a day already approved is not counted again */
        const approvedOff = new Set(Store.requests().filter(x => x.type === "time_off" && x.status === "approved" && x.startDate === x.endDate).map(x => x.startDate));
        const a = { name: sheet.name, from: "", to: "", days: 0, entries: 0, work: 0, travel: 0, timeOff: 0, leave: 0,
            duplicates: 0, overlaps: 0, future: 0, partialRecoveries: [], recoveryFixed: [], present: 0, replaced: 0, fileFrom: "", fileTo: "", toCheck: [], months: {} };
        /* what an earlier import left in the period and the file no longer produces (removed by the import) */
        const all = sheet.rows.slice(1).map(row => row ? dayPlan(row, c) : null).filter(p => p && p.iso <= today && hasContent(p));
        a.stale = 0;
        const live = liveOnRegisterDays(all, existing);
        const weekOf = e => Hours.isoWeek(Utils.utcDate(Utils.isoLocal(e.start)));
        const wkKey = w => w.year * 100 + w.week;
        const liveWeeks = {};
        live.forEach(e => { const w = weekOf(e); liveWeeks[wkKey(w)] = w; });
        a.live = { changed: [], entries: live.length, days: new Set(live.map(e => Utils.isoLocal(e.start))).size,
            weeks: Object.keys(liveWeeks).sort().map(k => liveWeeks[k].week),
            validated: Object.keys(liveWeeks).sort().filter(k => { const r = Store.weekValidation(null, liveWeeks[k].year, liveWeeks[k].week); return r && ["sent", "pending_lock", "locked"].indexOf(r.status) >= 0; }).map(k => liveWeeks[k].week) };
        if (all.length) {
            const lo = all.reduce((m, p) => p.iso < m ? p.iso : m, all[0].iso), hi = all.reduce((m, p) => p.iso > m ? p.iso : m, all[0].iso);
            const kept = new Set(all.filter(p => p.segments.length).map(p => p.iso));
            const want = new Set();
            all.forEach(p => { if (p.recovery) want.add("time_off|" + p.iso); if (p.holidayLeave > 0 && !Holidays.isHoliday(Utils.utcDate(p.iso))) want.add("paid_leave|" + p.iso); });
            const days = new Set(existing.filter(e => e.imported === true && e.end != null && !kept.has(Utils.isoLocal(e.start)) && Utils.isoLocal(e.start) >= lo && Utils.isoLocal(e.start) <= hi).map(e => Utils.isoLocal(e.start)));
            /* an earlier import read the recovery column as whole days (7.8 h): the day exists but not with the register's hours →
               the re-import replaces it, so it counts as a change (otherwise the preview says "nothing to import") */
            const dayH = Store.org().dayHours, planOf = {};
            all.forEach(p => { if (p.recovery) planOf[p.iso] = p.recoveryHours; });
            a.recoveryFixed = Store.requests().filter(x => x.imported === true && x.type === "time_off" && x.status === "approved" && x.startDate === x.endDate &&
                planOf[x.startDate] !== undefined && Math.abs((x.hours > 0 ? x.hours : dayH) - planOf[x.startDate]) > 1e-9)
                .map(x => ({ iso: x.startDate, from: x.hours > 0 ? x.hours : dayH, to: planOf[x.startDate] }));
            a.stale = a.recoveryFixed.length + days.size + Store.requests().filter(x => x.imported === true && x.status === "approved" && x.startDate === x.endDate && x.startDate >= lo && x.startDate <= hi && !want.has(x.type + "|" + x.startDate)).length;
        }
        sheet.rows.slice(1).forEach(row => {
            if (!row) return;
            const plan = dayPlan(row, c);
            if (!plan || (!plan.recovery && !plan.holidayLeave && !plan.segments.length)) return;
            if (plan.iso > today) { a.future += 1; return; }
            /* display only: recovery smaller than one day, the register decimal (0.1 = 6 min) next to its h:mm reading */
            if (plan.recovery && plan.recoveryHours < Store.org().dayHours - 1e-9) a.partialRecoveries.push({ iso: plan.iso, hours: plan.recoveryHours });
            if (hasContent(plan)) { if (!a.fileFrom || plan.iso < a.fileFrom) a.fileFrom = plan.iso; if (plan.iso > a.fileTo) a.fileTo = plan.iso; }
            const key = plan.iso.slice(0, 7);
            const m = a.months[key] || (a.months[key] = { days: 0, work: 0, travel: 0, timeOff: 0, toCheck: 0 });
            if (plan.recovery && !approvedOff.has(plan.iso)) { a.timeOff += 1; m.timeOff += 1; }
            if (plan.holidayLeave > 0 && !Holidays.isHoliday(Utils.utcDate(plan.iso)) && !Store.absencesOn(plan.iso).length) { a.leave = (a.leave || 0) + 1; }
            let added = 0;
            const kind = classify(plan, existing);
            if (kind.kind === "same") { a.duplicates += kind.segs.length; a.present += 1; return; }
            if (kind.kind === "replace") {
                a.replaced += 1;
                const w = Hours.isoWeek(Utils.utcDate(plan.iso)), rec = Store.weekValidation(null, w.year, w.week);
                if (rec && rec.status === "locked" && a.live.changed.indexOf(w.week) < 0) a.live.changed.push(w.week);
            }
            const others = kind.kind === "replace" ? existing.filter(e => kind.old.indexOf(e) < 0) : existing;
            segmentTimes(plan).forEach(s => {
                if (isDuplicate(others, s)) { a.duplicates += 1; return; }
                if (overlaps(others, s)) a.overlaps += 1;
                added += 1;
                const k = counted[s.category];
                if (k) { const min = minute(s.end) - minute(s.start); a[k] += min; m[k] += min; }
            });
            if (!added) return;
            a.days += 1; m.days += 1; a.entries += added;
            if (!a.from || plan.iso < a.from) a.from = plan.iso;
            if (plan.iso > a.to) a.to = plan.iso;
            if (plan.toCheck) { a.toCheck.push({ iso: plan.iso, reasons: plan.reasons }); m.toCheck += 1; }
        });
        Object.keys(a.months).forEach(k => { const m = a.months[k]; if (!m.days && !m.timeOff) delete a.months[k]; });   /* nothing new that month */
        return a;
    }

    /* Imports one sheet. Returns a summary (4.5.1: + from, to, minutes of work and travel saved). */
    function importSheet(sheet, opts) {
        return Store.batch(() => {
            const c = columns(sheet.rows[0]);
            const today = Utils.isoLocal(Date.now());
            const r = { days: 0, entries: 0, duplicates: 0, timeOff: 0, leave: 0, toCheck: 0, overlaps: 0, present: 0, replaced: 0, from: "", to: "", fileFrom: "", fileTo: "", minutes: 0, liveRemoved: 0 };
            /* 4.8: the register is the reference for its own period. What an EARLIER import left there (other rules, other
               days, leave created by an older reading) is removed first, so that a re-import never adds up twice. */
            const plans = sheet.rows.slice(1).map(row => row ? dayPlan(row, c) : null).filter(p => p && p.iso <= today && hasContent(p));
            if (plans.length) {
                const lo = plans.reduce((m, p) => p.iso < m ? p.iso : m, plans[0].iso), hi = plans.reduce((m, p) => p.iso > m ? p.iso : m, plans[0].iso);
                const kept = new Set(plans.filter(p => p.segments.length).map(p => p.iso));
                const stale = Store.entries().filter(e => e.imported === true && e.end != null && !kept.has(Utils.isoLocal(e.start)) && Utils.isoLocal(e.start) >= lo && Utils.isoLocal(e.start) <= hi);
                const days = new Set(stale.map(e => Utils.isoLocal(e.start)));
                days.forEach(d => { const ids = stale.filter(e => Utils.isoLocal(e.start) === d).map(e => e.id); if (Store.removeImportedEntries(ids, opts && opts.replaceLive)) r.replaced += 1; });
                Store.removeImportedRequests(lo, hi);
                /* 4.9: on request, the register replaces the person's own clockings of the same days (duplicates), validated weeks included */
                if (opts && opts.replaceLive) {
                    const dup = liveOnRegisterDays(plans, Store.entries()).map(e => e.id);
                    if (dup.length && Store.removeLiveEntries(dup)) r.liveRemoved = dup.length;
                }
            }
            sheet.rows.slice(1).forEach(row => {
                if (!row) return;
                const plan = dayPlan(row, c);
                if (!plan || plan.iso > today) return;
                if (hasContent(plan)) {
                    if (!r.fileFrom || plan.iso < r.fileFrom) r.fileFrom = plan.iso;
                    if (plan.iso > r.fileTo) r.fileTo = plan.iso;
                }
                if (plan.recovery && Store.addApprovedRequest({ type: "time_off", startDate: plan.iso, endDate: plan.iso, hours: plan.recoveryHours,
                    comment: I18n.t("reg.fromRegister") })) r.timeOff += 1;
                /* 4.8: column "holidays and leave": a public holiday is credited by the app itself; any other
                   day is a day of paid leave (half a day when the value is below 6 h) */
                if (plan.holidayLeave > 0 && !Holidays.isHoliday(Utils.utcDate(plan.iso)) && !Store.absencesOn(plan.iso).length) {
                    const half = plan.holidayLeave < 6;
                    if (Store.addApprovedRequest(Object.assign({ type: "paid_leave", startDate: plan.iso, endDate: plan.iso,
                        comment: I18n.t("reg.fromRegister") }, half ? { half: "am" } : {}))) r.leave += 1;
                }
                if (!plan.segments.length) return;
                const kind = classify(plan, Store.entries());
                if (kind.kind === "same") { r.duplicates += kind.segs.length; r.present += 1; return; }
                if (kind.kind === "replace") {
                    if (Store.removeImportedEntries(kind.old.map(e => e.id), opts && opts.replaceLive)) r.replaced += 1;
                    else { r.duplicates += kind.segs.length; r.present += 1; return; }   /* locked week: left as it is */
                }

                const clientId = plan.client ? HoursCsv.clientForName(plan.client, "") : "";
                let added = 0;
                segmentTimes(plan).forEach((s, i) => {
                    const existing = Store.entries();
                    if (isDuplicate(existing, s)) { r.duplicates += 1; return; }
                    if (overlaps(existing, s)) r.overlaps += 1;
                    const withClient = Segments.category(s.category).client;
                    /* counted only when really saved (the store refuses without the right) */
                    if (Store.addEntry({ category: s.category, clientId: withClient ? clientId : "", start: s.start, end: s.end, imported: true,
                        toCheck: plan.toCheck, registerEnd: plan.registerEnd, typedEnd: s.typedEnd, note: i === 0 ? plan.comment.slice(0, 200) : "" })) {
                        added += 1;
                        if (counted[s.category]) r.minutes += minute(s.end) - minute(s.start);
                    }
                });
                if (added) {
                    r.days += 1; r.entries += added; if (plan.toCheck) r.toCheck += 1;
                    if (!r.from || plan.iso < r.from) r.from = plan.iso;
                    if (plan.iso > r.to) r.to = plan.iso;
                }
            });
            if (typeof Hours !== "undefined") Hours.notifyCarryOver();   /* 4.9: "remaining 20xx" counters */
            return r;
        });
    }

    function message(r) {
        const parts = [I18n.t("reg.msg.imported", { days: r.days, entries: r.entries })];
        if (r.timeOff) parts.push(I18n.t("reg.msg.timeOff", { n: r.timeOff }));
        if (r.leave) parts.push(I18n.t("reg.msg.leave", { n: r.leave }));
        if (r.toCheck) parts.push(I18n.t("reg.msg.toCheck", { n: r.toCheck }));
        if (r.replaced) parts.push(I18n.t("reg.msg.replaced", { n: r.replaced }));
        if (r.liveRemoved) parts.push(I18n.t("reg.msg.live", { n: r.liveRemoved }));
        if (r.duplicates) parts.push(I18n.t("csv.msg.duplicates", { n: r.duplicates }));
        if (r.overlaps) parts.push(I18n.t("csv.msg.overlaps", { n: r.overlaps }));
        return parts.join(" — ") + ".";
    }

    return { columns, registerSheets, analyse, importSheet, message, travelToMin };
})();
