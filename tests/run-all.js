/* Runs every automated test suite of the project and prints a summary.
   Usage (from the project folder):   node tests/run-all.js
   - engine / rights / backups / home work: Node.js only;
   - interface and register suites: need "jsdom" (tests only, never used by
     the app): npm install --prefix tests  (see tests/README.md);
   - register suite: needs the managers' register (personal data, NOT in the
     project): ACP_REGISTER=/path/to/2026_Registres_Heures_1.xlsx */
const { spawnSync } = require("child_process");
const path = require("path");
const SUITES = [
    ["i18n-check.js", "Translations (4 languages)", false],
    ["logic.js", "Hours / leave engine, accounts, migrations", false],
    ["perms.js", "Foundations: permissions, sections, access, audit trail, backups", false],
    ["backup-security.js", "Batch 1: backups, restore, data integrity", false],
    ["admins.js", "Two managers, backups, filterable audit trail", false],
    ["home.js", "Home work (fixed day option)", false],
    ["corrections.js", "Corrections reserved to managers, error reports", false],
    ["leave-circuit.js", "Leave circuit (team lead opinion, final decision)", false],
    ["week-clock.js", "2.9: week validation, undo, night period, urgent call-out, favourites", false],
    ["v3.js", "3.0: hierarchy, leave, register \"OK\", replacements, rules", false],
    ["quick.js", "3.3: quick sign-in (PIN, fingerprint signature check)", false],
    ["targets.js", "4.5: annual target, contracts, worked / assimilated / valued", false],
    ["forgot.js", "4.3: forgotten password (request, hierarchy, reset, contact)", false],
    ["guards.js", "4.7.4: leave date guards, forgotten departure flagged", false],
    ["family-events.js", "4.7.11: family-event leave of the metallurgy convention (days, quota, credit, managers' choice)", false],
    ["forgot-clock.js", "4.9.1: forgotten clocking (proposal, acceptance, locked week unlock, escalation after 5 days)", false],
    ["years.js", "4.9: balance by year, carry-over, \"remaining 20xx\" counter and notifications", false],
    ["week-over.js", "4.7.5: notification when a technician goes over 39 h (3 languages of reading, once a week)", false],
    ["import-tag.js", "4.7.6: Excel-import tags on weeks and months (screen, PDF, Excel)", true],
    ["phone-review.js", "4.7.8: phone review (manifest, icons, palette, account-name field, language selector)", false],
    ["leave-4-7-29.js", "4.7.29: leave reminders (7/3/1 days), legal warnings, managers' own absences, open calendar", false],
    ["pay-4-7-32.js", "4.7.32: campaign hours paid late (oldest weeks first), rule off by default", false],
    ["weeks-4-7-33.js", "4.7.33: period by weeks (= months), campaign payment status", false],
    ["tabs-4-7-34.js", "4.7.34: off-campaign weeks, recovery summary", false],
    ["pay-doc-4-7-37.js", "4.7.37: payment sheet in the campaign export, Export + i in the period card, overtime columns", true],
    ["rest-start-4-7-57.js", "4.7.57: rest alert 10 h 59 (not 60), alert memory survives a restart", true],
    ["partial-recovery-4-7-55.js", "4.7.55: partial recovery credits its hours, the window explains credited hours", true],
    ["week-day-detail-4-7-55.js", "4.7.55: week validation, each day unfolds its lines (client, clock colours)", true],
    ["export-doc-4-7-55.js", "4.7.55: timesheet export A + D layout (week and month)", true],
    ["profile-doc-4-7-48.js", "4.7.48: library document by profile (filtered, figures from the rules, 4 languages)", true],
    ["leave-tabs-4-7-51.js", "4.7.51: leave tabs by profile (no own requests tab for the quality manager and the director)", true],
    ["relay-4-7-52.js", "4.7.52: temporary manager (relay) when the managers absences cross", true],
    ["nomanager-4-7-52.js", "4.7.52: nobody in charge (banner, window, technicians warned)", true],
    ["year-end-4-7-47.js", "4.7.47: new year (counters restart, unpaid hours stay due), alert to the payment managers, inform the technicians", false],
    ["year-end-ui-4-7-47.js", "4.7.47 (interface): board of the year in progress, earlier-year line, new-year note, \"Inform the technicians\" button", true],
    ["pay-corr-4-7-38.js", "4.7.38: payment tab, correction with notification, stored-register viewer", true],
    ["balances-4-7-39.js", "4.7.39: balances of each employee, one theme at a time", true],
    ["login-clock-4-7-40.js", "4.7.40: sign-in clock with seconds and time zone", true],
    ["first-signin-4-7-41.js", "4.7.41: first sign-in two-column layout", true],
    ["away-register-4-7-42.js", "4.7.42: quick leave, own balances by grant, register week view", true],
    ["register-view-4-7-44.js", "4.7.44: register viewer — weeks, French dates, folded days and columns", true],
    ["ui.js", "Interface (5 accounts, 4 languages)", true],
    ["excel-4-8.js", "4.8: Excel register matched (defaults, import, day attribution, night formula, rest alerts)", false],
    ["mirror.js", "4.9: faithful copy of the 4 register sheets (comparator, transaction, tamper detection) — needs ACP_REGISTER", true],
    ["register.js", "Managers' register \"OK\": week by week", true]
];
let hasJsdom = true;
try { require.resolve("jsdom", { paths: [__dirname] }); } catch (e) { hasJsdom = false; }
let total = 0, failed = 0;
for (const [file, label, needsDom] of SUITES) {
    if (needsDom && !hasJsdom) { console.log("SKIP  " + label + " — jsdom absent (npm install --prefix tests)"); continue; }
    const r = spawnSync(process.execPath, [path.join(__dirname, file)], { env: Object.assign({}, process.env, { TZ: "Europe/Paris" }), encoding: "utf8" });
    const out = (r.stdout || "") + (r.stderr || "");
    const m = out.match(/OK (\d+) KO (\d+)\s*$/m);
    const ok = m ? +m[1] : 0, ko = m ? +m[2] : 1;
    total += ok; failed += ko;
    console.log((ko ? "FAIL  " : "OK    ") + label + ": " + ok + " check(s)" + (ko ? ", " + ko + " failure(s)" : "") + (out.includes("SKIPPED") ? " (skipped: file missing)" : ""));
    if (ko) console.log(out.split("\n").filter(l => l.startsWith("FAIL") || l.startsWith("EXCEPTION")).slice(0, 10).join("\n"));
}
console.log("\nTotal: " + total + " check(s), " + failed + " failure(s).");
process.exit(failed ? 1 : 0);
