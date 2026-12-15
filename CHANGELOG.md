# CHANGELOG — My Time Keeper (formerly "AC Conger Payer + pointage")

The consolidation mission was requested as "V2.7". Version 2.7.0 already existed (company colours, responsive
tabs), so the consolidation was numbered **2.8**. Dates are written day/month/year.

## 4.7.57 - Phone home page, rest alert wording, alerts sent twice

Three defects reported from a phone (iPhone, 15/12/2026), each fixed everywhere it appears:

- **Home page on a phone: the "Pour démarrer" card covered the tiles below it** once opened with "Tout voir". The card is added after the masonry grid has been wired, so its height was never observed and the tiles below kept their old position. `Layout.wirePack` is now exported and called right after the card is inserted (`page-dashboard.js`); tested at 360, 375, 390, 430 and 820 px, closed / open / closed again, no overlap.
- **"10 h 60" in the "Repos insuffisant" notification.** The minutes were rounded on their own (`Math.round((gap % H) / 60000)`), so 10 h 59 min 30 s printed 10 h 60. Hours and minutes now both come from the same whole number of minutes (truncated, so the text never reaches the limit it says was missed), with two digits for the minutes (`10 h 05`). The other rest alerts (35 h, 48 h) already printed whole hours only.
- **The same "repos insuffisant" alert came back at noon.** `normaliseUserData` rebuilt each person's data keeping only settings, entries, requests and two import fields, so the "already told" lists `restSent` (11 h / 35 h / 48 h rest alerts) and `weekOverSent` (week-over-limit alerts) were erased at every load: closing and reopening the app, or the phone reloading the page, sent each alert again. Both lists are now kept. The other once-only alerts (year-end carry-over, year-end payment, leave reminders) look in the stored notifications or on the request itself, so they were not affected.
- **Copies already received disappear with this version.** When the data is read (opening the app, restoring a backup), the repeated rest / 48 h / week-over-limit alerts are merged: one copy is kept per person, for every profile (technician, team lead, quality, director), the oldest, shown as read if any copy was read. Another day's or another week's alert is never touched. Because the "already told" memory is empty on the first start after the update, `checkRest` / `checkWeekOver` also look for an existing identical alert before sending, so nothing new is sent at that first start.
- Tests: `tests/rest-start-4-7-57.js` (14 checks: 10 h 59 min 30 s reads 10 h 59 in the 4 languages, and the alert is not repeated after a restart; both checks fail on the 4.7.56 code).

## 4.7.56 - Partial recovery: every place that reads the credit

Follow-up of the 4.7.55 fix (the 49 h 46 was still visible in a list). Everything that reads the credit of a day without clocking now follows the same rule (a recovery entered in hours is worth those hours, never more than the day):

- Lists of weeks to validate (À valider, home page inbox) showed the hours **stored when the week was sent** (`r.done`), so a week sent before the fix still read 49 h 46 while its window said 42 h 04. They now recompute with `ValidationPage.doneOf(r)`.
- Week bars (`UI.weekBars`, used by the clock page, the home page and the timesheet) hatched a whole day for any absence; they now use `Hours.weekCredits(...).perDay`, the same figure as the week total (this also makes them follow the weekdays-only and hire-date rules).
- Annual target (`Hours.hoursBetween` / `yearProgress`) credited a whole day per recovery day; it now credits the hours.
- Timesheet page: the "Jours de récupération (× 7 h 48)" line no longer carries a partial recovery; a new line "Récupération en heures" does (`sheet.l.timeOffHours`).
- `weekCredits` returns `timeOffHours` and `perDay`; one helper `exactTimeOff` for the week and the year.

## 4.7.55 - Sign-in date, timesheet export, day detail, partial recovery

- Timesheet export (HTML file, PDF and printout share `Exports.documentHtml`; Excel and CSV unchanged). Layout "A + D" validated on mock-up: one title and the **state of the week** (existing status + validator name), identity block (employee / week / period), synthesis in two cards (hours of the week, goal and result) with an optional "premiums and counters" card, recap per day with a **Pauses** column and a **Total** row, detail **grouped by day** with the day total and a "Total travaillé" row, empty columns (Client, Line, Note, Origin) hidden and announced in a note. No signature box.
- Line durations are taken between the displayed times (13:15 → 13:56 = 0 h 41, no more 0 h 40 from a hundredths-of-hour rounding), so the lines add up to the day total; the official synthesis is unchanged and a note appears only if the two ever differ.
- A completed week shows "Écart" (+/−) instead of "restant à effectuer"; "Heures faites" only appears when leave / holiday / time-off credits exist (no more duplicate of "Heures travaillées").
- Holiday and approved-absence weekdays are listed in the recap. Month mode: "Synthèse du mois" table (gap counted for completed weeks only), then one block per week with its own status; empty weeks collapse to one line; a week across two months lists only the days of the month (note). Phone: tables fit 380 px.
- New test `tests/export-doc-4-7-55.js`.
- **Fix, week total with a partial recovery.** `Hours.weekCredits` credited a full day (7 h 48) for any approved `time_off`, ignoring `request.hours`, while the balance code (`timeOffTaken`) used the hours. A register recovery of 0.1 h (six minutes) therefore showed "Heures faites 49 h 46" instead of 41 h 58 + 0 h 06. Now a day whose credited absences are all `time_off` with hours credits those hours (capped at one day or half day); requests without hours still credit the whole day. Found by comparing the managers' register with the week window.
- Week window (validation and technician review): a line "Dont X crédités sans pointage (férié, congé, récupération)" explains why the total is higher than the sum of the days (`creditLine`, 4 `week.credit.*` keys).
- Fix, À valider > Congés (and any leave table): under about 1100 px the table scrolled sideways and hid the "Décider" button. The action column is now sticky on the right (`.req-act`).
- Help text `expl.p.timeOff` and `pd.weeks.s2` completed in 4 languages. New test `tests/partial-recovery-4-7-55.js`.
- Week validation window (managers) and week review before sending (technician): each day with entries **unfolds its lines** on a click or from the keyboard (time range, activity with the colour of the clock screen, **client**, line and note, duration, paid / unpaid, day total); "Tout déplier / Tout replier" for the whole week. Nothing unfolds by default; days without entries stay plain. Phone: the "Début → fin" and bar columns are hidden so the table fits, and the line shows its time above. Contrast checked (WCAG): activity dots >= 3:1 on white and on the open row, pills 6.1 to 6.5:1, small texts raised to 6.1:1 (the shared `--muted` is 4.3:1 on white and 4.0:1 on the open row, left unchanged elsewhere). Help texts updated (document by profile, guide). New test `tests/week-day-detail-4-7-55.js`.

- Sign-in screen: the long date is no longer title-cased ("Jeudi 10 Décembre 2026" became "Jeudi 10 décembre 2026"); only the first letter is capitalised, in the 4 languages. The other `capitalize` rules (compact week header, mini-calendar month and day heads) are short labels and are left as they are.
- No change to the update mechanism: its first full check on a phone is the update after 4.7.54 (see MANUAL_TESTS section X).

## 4.7.54 - One tab scale, profile in one card, rules buttons in the sub-tabs row

- One tab scale for the whole app: level 1 = grey track, level 2 = text with a coloured line (sub-tabs and the markers of My account), level 3 = compact track (Week/Month/Year). Same 13 px text and the same 8 px gap under every row. Height: 30 px computer, 32 px tablet, 34 px touch tablet, phone 34 to 40 px following the screen width (so it follows the phone model). Dialog selectors (password / PIN / fingerprint, theme, menu side) use the same scale.
- Team: "Import the Excel register" and "New employee" moved from their own row to the right end of the tabs row (icons only on a phone, with the name as tooltip and accessible label). Same rights, same dialogs.
- "I'm leaving" without a relay while nobody else is present: the other managers are told (notification "relay.none", read on return).
- Visit text of the "..." button now lists "your workspace display" (4 languages).
- To confirm with the managers (no code change): the setting "Work after midnight" stays on "start day" (as the register); "cut at midnight" remains an option.
- Settings: level 1 and level 2 (or the My account markers) share one row on computer and tablet when they fit, otherwise two tight rows; on phone the markers stay sticky under the top bar. Leave: on phone the calendar and + buttons are icons on the same row as the tabs. Sub-tabs that overflow on phone fade out on the right.
- Settings > Company > Time rules: "Edit the rules" (and Restore defaults / Cancel / Validate while editing) moved to the right end of the sub-tabs row; the explanation is behind an "i" bubble (tap to open, tap elsewhere to close). The long message stays visible only while editing.
- Settings > My account > Profile: "My profile" and "Contact - forgotten password" are one full-width card (name, hire date, language / e-mail, mobile phone) with a single short note. Same fields, same saving rules. Three columns on a wide screen, two then one on smaller ones.

## 4.7.53 - Library document updated for the relay and the "nobody in charge" case

- "How the application works, by profile": new section "When the managers are away" in 4 languages, filtered by profile (technician: notification; team lead: relay received; quality/director: relay, window to warn technicians, current e-mail/SMS limit). Rule kept from now on: a change of behaviour updates the library documents in the same version.

## 4.7.52 - Temporary manager ("relay") when the managers' absences cross

- "I'm leaving" detects the days when no manager is present (every other manager away). It proposes a team lead (fewest days away first) and the actions handed over: payment, time corrections, week locking (leave overview optional). The right to manage rights, accounts, settings and backups is never handed over.
- The handover is a set of temporary grants limited to the crossing days; they end by themselves and are recalculated when either leave is changed or cancelled. The replacement and the other manager are notified, the replacement sees a banner.
- Everybody sees in Leave a banner per absent manager or team lead (with the relay holder) and a warning for the days when nobody is in charge. When the person who leaves is the last one present, a window lets him warn the technicians (optional contact to call); they get an in-app notification. Real e-mail and SMS wait for the online platform.
- "Save without relay" keeps the old behaviour. Not done yet: a reminder on the other manager's page when a crossing is left uncovered.

## 4.7.51 — Update only after "Install"; no own-requests tab for the managers (11/12/2026)
- Cause of the phone behaviour (installed Android app): the service worker downloaded every file and took control by itself as soon as the browser found a new `sw.js` (`skipWaiting` at the end of `install`). On a phone that happens in the background or at launch, so the app was already on the new version when the person opened it: no message, no download bar.
- `sw.js`: the cache the app is served from is named by a pointer (`mtk-meta` / `serving`). A first install, or a device whose worker is older (no valid pointer), downloads everything at once (as before). Otherwise the new worker takes control but downloads nothing and keeps serving the old cache; the page's "Install" sends `mtk-apply`, the worker downloads every file (progress messages), moves the pointer, drops the old caches and answers `mtk-ready`. The background refresh of the cache was removed (it would have mixed two versions).
- `app.js` `applyUpdate`: sends `mtk-apply` to the worker in control and waits for `mtk-ready` (3 min limit, then the existing fallback: clear the offline copy and reload when online).
- Leave page: the quality manager and the director no longer get the tab "Mes demandes et soldes" (they declare their absences with "Je pars en congé" and do not clock hours). The calendar and the team balances stay. A manager can still grant `leave.self.view` to bring the tab back. Test: leave-tabs-4-7-51.js.
- Leave page: the quality manager and the director no longer list themselves in the "+" (new request); the team lead has no "+" any more. They all signal their absence with the away button ("Je pars en congé"). The managers keep the "+" to request on behalf of a technician. Tests: leave-tabs-4-7-51.js, ui.js (old "+ to declare his own absence" check replaced).
- Checked in Chromium with a real service worker: old worker -> new (message, install, pointer moved), new -> new (nothing downloaded before the click, reopening the app keeps the old version, progress 16 % -> 100 %, old cache dropped, offline reload works). Not checked on a real Android.

## 4.7.50 — Library documents adapt to the screen; profile document wording (10/12/2026)
- Downloaded / printed library documents (profile document, calculation rules, guide, reports) no longer stop at a fixed 1000 px: the page fills the screen, the font and margins scale (`clamp`), and the profile document flows into 2 or 3 columns on a wide screen (1 column on a phone). Print keeps its own margins.
- Profile document: the profile card no longer lists the reader's own profile among "the other profiles"; the clocking line uses the real menu names ("Accueil" / "Pointer"); the leave notice sentence is rewritten and reads "jour(s)" (no more "1 jours"). 4 languages.
- Test: profile-doc-4-7-48.js (no fixed width, columns, menu name, other profiles).

## 4.7.49 — "First sign-in" tag on every account without a password (10/12/2026)
- Sign-in list: the "première connexion" tag was shown for technicians only; the team lead, the quality manager and the director (who also have to choose a password) had none. It is now shown for every account that has no password yet. Includes 4.7.48 (library document by profile).
- Test: ui.js (5 accounts, 5 tags before any password is set).

## 4.7.48 — Library document "How the application works, by profile" (10/12/2026)
- New document in the Library (family "Reference", show / download / print, 4 languages): `js/profile-doc.js` (`ProfileDoc`). One body filtered by the reader's profile (technician, team lead, quality manager / director, IT administrator): profiles and rights, first sign-in and security, clocking, weeks and validation, hours, leave, "I'm going on leave" (team lead, quality manager, director: what it is, what it is for, replacement of the validation), payment of hours, new year, notifications, team / reports / data, a typical week, 7 frequent questions.
- Figures are read from the time rules (`Store.org()`: leave notice, reminders, campaign weeks, idle sign-out, undo, rest alerts, overtime thresholds, night period, unlock escalation): the document follows the configuration.
- Synchronisation is mentioned where it matters (intro, sign-in, validation, leave, payment, notifications, data, FAQ): for now data stays on the device; synchronisation comes once the hosting platform is chosen.
- Guide "Reading the time report": kept (it explains each figure of the exported report, which the new document does not); the sentence about hourly rates now says "quality manager and director" (was "management only"; both record payments since 4.7.26).
- Texts: `pd.*` (105 keys), `lib.d.profiles.*`, `guide.rates.d`. Tests: profile-doc-4-7-48.js (new), ui.js (library lists the new document), i18n-check (dynamic keys).

## 4.7.47 — New year: counters restart, unpaid hours stay due, payment managers told (10/12/2026)
- The year is the ISO year: S1 = first week of the year, so S53 of 2026 (28/12 → 03/01) stays in 2026 and the 2027 counters start with S1 (04/01/2027). A note on the Leave board explains it from 28/12 ("On 1 January 2027 a new year begins…").
- `Hours.recoveryBalance()`: the yearly counters (Sundays, holidays, leave worked, night, overtime 25 / 50 %, overtime paid) count the current year only. New fields `year`, `yr` (campaign due / paid / in progress / to validate, Sundays due / paid, current year) and `leftPrev` (campaign and Sunday hours still unpaid from earlier years; payments cover the oldest year first). Nothing is erased: past years stay in "Balance year by year".
- Kept as they were: hours to recover (carried over year after year), paid leave (May → May), the cumulative "due / paid / left" of the Payment tab (so managers pay everything owed).
- Leave board and employee file: figures of the year in progress + a line "Still owed from earlier years"; payment cards show "Of which … owed for earlier years".
- From 1 December (and while an earlier year is unpaid), `Hours.notifyPayYearEnd()` (at sign-in of a payment manager: quality manager, director) tells them once per amount what each technician still has to be paid (`notif.pay.yearEnd`, link to his file → Payment tab: correct a payment already made, or pay; the technician is told at each payment, as before).
- New button "Inform the technicians" (Leave > payment tracking, payment managers): each technician receives what is still due to him (`Store.noticePayDue`, `notif.pay.due`).
- CORRECTION (4.7.48): an entry crossing midnight is NOT cut by default. The setting "Work after midnight" (`dayAttribution`) is "start" (the whole entry stays on its start day, like the managers' register); "split" cuts at midnight. For 31/12 → 01/01 2027 both days are in S53 of 2026, so no counter is affected.
- Texts (4 languages): lb.newYear, lb.r.leftPrev, pay.prevLeft, pay.inform.*, notif.pay.yearEnd, notif.pay.due.
- Tests: year-end-4-7-47.js (new); i18n-check lists the two notification types.

## 4.7.46 — Security in one card, "My workspace" simplified, tabs on one line (09/12/2026)
- Tabs (every `.segmented`: Settings, Validation, Leave, status and balance filters, report format): on a phone they used to wrap onto two rows. Now ONE line, same height, width shared between the tabs, sideways scrolling as a last resort. Measured on the 5 accounts: 21 cases at 360 px before, none after; computer unchanged (none).
- Settings > My account > Security: ONE card "Sign-in and access" with ONE current-password field and a selector [Password | PIN | Fingerprint / face] (iPhone / iPad: "Face ID / Touch ID") showing one form at a time; a green dot marks a method already on. "My data" stays below. The "Sign out" button is removed (it is in the profile menu). The first sign-in journey keeps its own quick sign-in card (shared forms: `quickForms`, `wireQuick`).
- Settings > My account > My workspace: every choice (theme, menu side, start page, menu tabs) is shown on a live read-only preview FIRST (menu left / right on a computer, bottom bar on a phone, start page lit); the app itself changes only on "Apply" ("Cancel" drops the draft, the bar says "not applied yet"). Menu tabs are chips with a handle and a switch (Home and Settings: no switch). "Arrange" opens the dashboard edit mode; "Restore my original layout" is a draft too. The list of the 10 dashboard blocks and the up / down arrows are removed (the dashboard edit mode already does drag, width and hide).
- Cards side by side on a computer (above 1 100 px; one column below): Security ("Sign-in and access" | "My data"), My workspace ("Display" | "Navigation", split in two cards), Rights and access (request form | the two request lists, individual rights below), Clients (add a client | the list). Profile, Preferences and Backup already had two columns; Team rules keep full-width cards (their fields are already on three columns). The sticky markers get a thin line and a light shadow.
- Library: at each filter change the first document shown is selected (the preview no longer shows a document that is out of the list).
- Identity card: the version tag is removed (still in the update card and the footer).
- Texts (4 languages): new profile.access, ws.cardLook, ws.cardNav, ws.state.clean, ws.state.dirty, ws.apply, ws.applied, ws.dashInfo, ws.arrange, ws.themeAuto; changed lay.resetAll ("Restore my original layout"), lay.resetAllConfirm, pref.tabs ("Menu tabs"), pref.tabsInfo; removed lay.title, lay.general, lay.dash, lay.dashInfo, lay.kind.*, lay.width, lay.w.*, lay.resetAllInfo, lay.editOnDash, pref.tabUp, pref.tabDown, pref.tabsReset, pref.theme.auto.
- Tests: ui.js (security card, workspace, dashboard arranged in edit mode, library), phone-review.js (tabs on one line); 5692 checks.

## 4.7.45 — New first sign-in journey, corrected paths in the texts (09/12/2026)
- First sign-in: welcome (name, role, the three first tabs of the person's own menu) → quick tour → accesses → quick sign-in → "You are ready" → optional full tour. Same flow on computer, iPhone and Android.
- Quick tour: titles no longer doubled on a phone ("AccueilAccueil"); new step "Your account" lights the ⋯ button, which holds the settings on a phone; the bubble never goes below the screen.
- Accesses: three rows (notifications, protected data, installation) with one-line texts, the network state as a mention. The long texts stay when something is wrong (refused, unsupported, Apple instructions).
- Quick sign-in step: the same card as Settings > My account > Security (current password asked, PIN, Face ID / fingerprint). The button reads "Later" until a code is saved, then "Continue".
- "You are ready" screen offers the full tour (chapters: one per tab of the person's menu, then "My workspace" and "Reminders and update"; each chapter opens its page and lights its title, Leave also lights "I'm going on leave" for the managers). A chapter can be run alone or all in a row; the tour comes back to the page it started from. Seen again from Settings > My account > Preferences > "See the presentation again".
- Direct link #settings/security (the quick sign-in link of the journey). Texts corrected in 4 languages: Settings > Data > Backup / Audit trail (library cards, storage-full message, "my data" card, "rules saved" notice), Settings > My account > Profile (hire date, forgotten password), Settings > My account > Security (quick sign-in).
- Texts: new tour.account*, access.*.short, intro.later/continue/ready/full.*, chap.*; changed intro.welcome.title ({name}), intro.tour.start, intro.quick, intro.quickLink; removed intro.welcome.text, intro.start.
- Tests: ui.js updated for the new journey (welcome, tour, accesses, quick sign-in, ready, chapters, #settings/security).

## 4.7.44 — My account on one page, register reading by week (08/12/2026)
- Settings > My account: the three sub-tabs (Profile, My workspace, Preferences) become ONE page with four markers that stay under the top bar: Profile · Security · My workspace · Preferences. The marker of the visible section lights up; a tap scrolls to the section (no scrolling animation when the device asks for reduced motion). The former links (#settings/workspace, #settings/preferences) still work: they open My account and scroll to the section.
- New identity card on top (avatar, name, job title, role, sections, version) replacing the former "Account" card. New "Security" section: change password, quick sign-in, my data, sign out.
- "Application update" card moved from the Data tab to Preferences (after the reminders).
- Phone: markers sit under the sticky top bar. iPhone / iPad: the quick sign-in says "Face ID / Touch ID" (other devices: "Empreinte / visage"). Safe areas, 16 px fields and the dynamic viewport height were already handled by the app.
- Register viewer (read only): sheets with a DATE column are read week by week — one block per week (number, dates, days worked, total hours), dates "lun. 03/11/2025", days without hours and empty columns folded away (boxes "Afficher les jours sans heures" and "Afficher toutes les colonnes du fichier" bring them back), 8 weeks per page, rows without a date (TOTAL) kept at the end. Summary strip: sheet, period, weeks, days with hours, total hours. Sheets without a date (e.g. "Resumen") keep the plain Excel-like grid with its marks. The stored file is never changed.
- Removed unused text: "profile.account", "reg.sum.sheets". New texts in 4 languages: set.tabSecurity, quick.bioApple, reg.sum.weeks, reg.tbl.*.
- Tests: ui.js updated (My account has no sub-tabs, 4 markers, update card in Preferences and absent from Data); new tests/register-view-4-7-44.js (9 checks).

## 4.7.43 — Leave calendar opens on the week (08/12/2026)
- The leave calendar now opens on the first tab, "Semaine" (it opened on "Mois").

## 4.7.42 — Quick leave declaration, own balances by grant, register reading (08/12/2026)
- Leave: new button "Je pars en congé" (team lead, quality manager, director). One window: dates, show in the calendar, replacements validate in my place. The absence appears in the calendar (type "other", declared, no circuit, no effect on balances), the replacement dates are saved, the deciders are notified; a banner shows the current leave with Edit / Cancel (cancelling removes the absence and the replacement). The "Mon absence (remplacement)" card is removed from Preferences.
- A team lead no longer sees "Mes demandes et soldes" by default: it appears when a manager grants "Consulter ses congés et soldes" (Settings > Access). Quality manager and director keep it.
- Register (read only): summary strip (sheet, number of sheets, period, days with hours) and a second reading "Par semaine" (week number, dates, days worked, total hours, time off, holidays and leave) next to the table; tighter table. File and values untouched. The file has one sheet per person and one row per day, so "per person" is the sheet tabs.
- New test: tests/away-register-4-7-42.js (22 checks).
- Update: the update went through without anything shown when the "new version" window was closed (Escape, click outside) or postponed ("Plus tard" = silent for 3 weeks), because the new worker takes over by itself. Now a card stays at the bottom of the screen as long as a newer version waits ("Version X disponible" + "Mettre à jour"), it carries the download bar (% ) while the files come in, and Escape / click outside no longer silence the window for 3 weeks (only "Plus tard" does).

## 4.7.41 — First sign-in: no more scrolling (08/12/2026)
- "Choisir un mot de passe" (first sign-in) on a computer: wider card, fields on the left, digit pad on the right; everything fits without scrolling (checked at 1900x990, 1366x640, 1280x720). Short screens get a tighter version. Phones keep the single column.
- New test: tests/first-signin-4-7-41.js.

## 4.7.40 — Sign-in screen: seconds and time zone (08/12/2026)
- The clock of the left panel now shows the seconds, small and bold, on the baseline next to the minutes, and ticks every second (it used to be fixed until the next redraw). The ticking stops as soon as the sign-in screen is hidden.
- A thin line between the time and the date gives the time zone of the device ("Europe/Paris · UTC+1", UTC+2 in summer).
- New test: tests/login-clock-4-7-40.js (6 checks).

## 4.7.39 — Leave > Balances: one theme at a time, no sideways scroll (08/12/2026)
- "Soldes de chaque salarié" no longer shows 13 columns side by side (sideways scroll). A selector (Congé payé / Hors campagne / Campagne) shows one theme at a time: 4 or 5 columns, everybody comparable. Same figures, same labels, same "Reporter des jours" button.
- On a phone each employee becomes a small card with labelled lines.
- New test: tests/balances-4-7-39.js (8 checks).

## 4.7.38 — Team: payment tab with correction, readable stored register, view order (08/12/2026)
- Leave > Calendar: the view switch reads Week / Month / Year (was Month / Week / Year).
- Team (managers): the stored Excel register now sits below the clockings / employees (it used to be above them).
- Stored register (read-only): framed table with its own scroll (about 60 % of the screen), header row and first column kept in view, compact rows with alternating tint and hover, French decimals (7,8) right-aligned, negatives in red, one tab per sheet, a search field, Excel marks (A, B, C / 1, 2, 3) hidden unless asked, shorter help text.
- Employee file > Payment: key figures (left to pay with gross amount, already paid, total due, overall progress), one card per kind (Sundays, Campaign) with progress bar, gross amount, hours due per week and payment history.
- Payment tab: "Feuille de paiement des heures dues" button on each card prints the sheet of that person only (same document as Leave > payment sheet).
- New: "Correct" on each payment (hours, reason) and "Cancel this payment", both with a warning that the technician is told; the technician receives a notification (new: cancelling a payment now notifies too). The correction keeps the rate of the day of the payment and is traced in the audit log and in the history.
- New test: tests/pay-corr-4-7-38.js (21 checks).

## 4.7.37 — Export: payment sheet, documents without cut cells (08/12/2026)
- Reports > Campaign: the export window offers "Feuille de paiement des heures dues" (checked by default) for the people who record payments (quality manager, director). It adds one page per technician at the end of the PDF (week by week, premiums, paid, left) and the grand total on the last page. Not offered on the other tabs, not for technicians and team leads, not in Excel.
- The Export button now sits in the "Période d'affichage" card, on the right; a small "i" next to it shows the line that points to the reading guide of the report (it used to be a line under the title).
- Report PDF: the two overtime columns ("hours worked -> hours valued") were cut with "..." (e.g. "8 h 30 -> 1..."). They are now wide enough, the first column is slightly wider (German "Noch nicht gesendet"), the total row uses 8 pt. Checked on 272 generated documents (3 profiles, 4 languages, every tab, team and individual).
- New test: tests/pay-doc-4-7-37.js (10 checks).

## 4.7.36 — Reports: simpler period card (08/12/2026)
- The summary chips (Year / Months / Weeks) are removed: they repeated the tabs.
- Only the menus of the active tab are shown (Year: year; Month: year + from/to months; Weeks: year + from/to weeks; Campaign and Off campaign: year + the automatic line). No more greyed-out menus.
- One summary card replaces the two cards and the information bar: campaign = total, progress bar, paid, balance due, status and the "To settle" button; off campaign = balance to recover, taken, left. Several technicians at once: one information line as before.
- 8 unused translation keys removed (rep.pd.chip*, month, week, status, left, paidPct).

## 4.7.35 — Clean-up and safety before publication (08/12/2026)
- Reports: on screens up to 900 px the period menus come before the figures; the summary chips are plain text (no longer look like buttons); the information bar sits under the cards (no empty space on wide screens); two hard-coded colours now follow the theme.
- Code: dead CSS removed (old period bar), 7 undefined CSS variables replaced by the real ones, one `Utils.eur` instead of 3 copies, one function each for break detection (page-clock), team totals (report-doc) and the "imported" flag (hours).
- Safety: the address in the team document window is escaped (page-team).
- Loading: the 46 scripts of index.html now use `defer` (local measure: 178 -> 164 ms). The 4 test files that inline the scripts accept `defer`.
- No business rule, account, translation key or export changed.

## 4.7.34 — Reports: new period display (08/12/2026)
- New "Période d'affichage" card: main tabs Year / Month / Weeks | Campaign / Off campaign, a summary line of the period, a panel with the menus (year, months from-to, weeks from-to) and, under it, cards and an information bar. The two pairs of menus are two views of the same period: changing one switches to the Month or Weeks tab.
- Campaign and Off campaign are automatic (menus locked). Off campaign = all the weeks outside the campaign (S1 -> S22 and S41 -> S53 with the current setting).
- Campaign cards (total, progress bar, balance due, status) only when the period contains the campaign entirely; if it cuts it, the orange alert now has an "Add <month>" button. The "To settle" button opens the balances page (right "hours.payment.manage" only).
- Off campaign cards: balance to recover, hours taken, balance left.
- The export follows the tab: Campaign = block 1 only, Off campaign = block 2 only, other tabs = the two blocks (each block now follows its own checkbox).
- Not done on purpose: several years at once (the engine works on one year).

## 4.7.33 — My hours: period by months or by weeks, campaign precision (07/12/2026)
- New period bar: switch Months / Weeks, a "Campaign S23 -> S40" shortcut, and "From week / To week" lists showing the dates of each week. The search by weeks is free: no precision line.
- When the weeks chosen are exactly the campaign (S23 -> S40), a window asks "Do these weeks concern the campaign?" (Yes / No) with the amount due. Yes: campaign view (small line with total, already settled, balance still due, status; the export keeps the two blocks). No: plain hours, the export has no campaign blocks.
- By months, a small line says when the period contains the campaign but cuts it (for example June - September: the S40 belongs to October, hours not included) or contains it entirely.
- Checked: weeks S23-S39 give the same hours as the months June - September, and S23-S40 the same as June - October.

## 4.7.32 — Export: payment statuses and wording (07/12/2026)
- Category 1 (campaign hours, to pay): "Montant total", "Montant déjà réglé", "Solde restant dû", with a status: À régler, Partiellement réglé, Réglé, En retard de paiement.
- "En retard de paiement" = validated campaign hours still unpaid more than N days after the end of their week (payments cover the oldest weeks first). N is a new setting (Settings, organisation); 0 = not used, which is the default: no delay is assumed.
- Category 2 (off-campaign hours, to recover): "Solde d'heures à récupérer", "Heures de récupération prises", "Solde restant à récupérer"; the carry-over and the weeks awaiting validation are shown underneath.

## 4.7.31 — Export (Reports > Export): hours to pay / hours to recover (04/12/2026)
- Summary page of the export: two blocks with one colour each. 1 - Campaign hours (S23-S40), to pay: acquired, already paid, left to pay (of which awaiting validation). 2 - Off-campaign hours, to recover: carried over from earlier years + earned (validated weeks) - taken - asked or planned = available balance, so the balance no longer looks different from the period figure.
- Paid hours are the payments already recorded by the director / quality manager (nothing new to enter).
- Fixed: the header of the export showed "Contract: {goal} per week" literally; it now shows the weekly hours.

## 4.7.30 — iPhone, iPad and Android compatibility audit (04/12/2026)
- Fields and selects are at least 16 px on touch screens: iOS Safari no longer zooms the page when a field is tapped (the language selector was 13 px).
- Landscape: the content, top bar, bottom bar and side menu keep clear of the notch and rounded corners (safe areas left/right; top/bottom were already handled).
- Page and dialog heights follow the visible area (dvh) so the Safari / Chrome address bar no longer hides the bottom of a page.
- Home-screen installation on iPhone/iPad: app name, standalone mode and status bar declared; no telephone-number auto-links.
- Touch targets: small buttons (week arrows, day cells of the team file) are at least 40 px.
- Not changed: notifications are local alerts (no server push); they work on iPhone only once the app is installed on the home screen.

## 4.7.29 — Leave: calendar for all, legal warnings, reminders; update bar; hours export (04/12/2026)
- Leave calendar: the type of absence is a light tint with a coloured left edge; the person stays the saturated round badge (no more look-alike colours). The calendar opens by default and shows who is away (validated absences, all profiles). Reason shown or hidden for technicians follows the existing team setting.
- Managers (team lead, direction...) declare their own absences: visible to everyone, no approval circuit.
- Paid leave, French rules as warnings (nothing is blocked): outside the 1 May - 31 Oct period, more than 24 working days in a row, late notice. Reminders J-7 / J-3 / J-1 (delays configurable in Settings) to the people who must decide, never after the start date, never twice, never an automatic acceptance. On-device only: reminders appear when the app is opened (no e-mail, no push, no cross-phone escalation without a server).
- Update: the download bar and percentage are always shown (at least 2 seconds), even for a light update.
- My hours > Export: one table "Campaign / Off campaign" with months and week numbers, with or without the week-by-week detail.

## 4.7.28 — iPhone: pages no longer jump back to the top (04/12/2026)
- Cause found by measurement (iPhone SE emulation): every minute the rest-time check saved and announced a data change even when nothing had changed, and each announcement rebuilt the open page entirely. On Safari for iPhone, a rebuilt page can return to the top while the person is reading.
- Fixed at the source: the check now saves and announces only when it really sent an alert. Measured: 0 page rebuilds in 70 s of reading (it was 2 on the Leave page).
- Safety net: when a page is rebuilt for a real reason (a change of data, return to the app, the clock page each minute), the scroll position is kept.

## 4.7.27 — Team file: tabs, register after the timesheet, managers (04/12/2026)
- The stored Excel register card (read only) now comes after the week/month table, for every profile (it opened the page before).
- Technician file in Team: tabs Summary · Clockings · Payment (only people who record payments) · Profile and contract. The file opens on the summary.
- Fixed: the summary showed "campagne S{from}–S{to}" (weeks were passed to the wrong text).
- A manager's file (team lead, quality, director) no longer shows contract lines, annual target or hourly rate; documents stay. No right was removed (the quality manager keeps the payment rights given in 4.7.26).
- Team lead file: reminder that a right can be delegated for a period ("Grant a right" with an end date) when the other managers are away; the team lead can ask for it himself. No automatic detection: managers' absences are not recorded in the app.

## 4.7.26 — Payment of hours: window, page and gross amounts (04/12/2026)
- The quality manager (Yann) now has the same payment rights as the director (Jérémie): records and cancels payments, reads and types the gross hourly rates, sees the payment history. Tests adapted (the team lead and the technician stay without them).
- Fix: typing "163.53" in the payment box gave 163 h 32 paid instead of 163 h 53 (the box read a decimal while the page shows hours and minutes). The browser prompt is replaced by a payment window: pre-filled with what is left, "Everything left" and "Half" buttons, "163h53", "163:53" and "163,88" accepted, and the result (hours, rate, gross amount, left after payment) shown before saving. A comma or a dot is always a decimal. An entry within one minute of what is left pays exactly what is left.
- Payment page: totals strip (left in hours and gross amount, already paid), one card per person with due / paid / left per line and a "Pay…" button, history with the amount.
- Payment sheet: amounts are now labelled GROSS everywhere (column, totals, grand total, CSV, printed page) with a sentence saying it is not the net pay.
- Removed the unused text of the old prompt; permission comments and ARCHITECTURE updated.

## 4.7.25 — Centred update window with real progress (02/12/2026)
- The "new version" bar at the bottom is replaced by a centred window: version number, "Later" and "Update".
- While updating: progress bar with percentage and number of files (the service worker downloads the files one by one and posts its progress). The old version stays in place until every file is in; on failure the window says so and offers "Try again".
- After the reload: "Update installed" confirmation, closed by itself after 3 seconds.
- "Later" keeps the window quiet for 3 weeks, then a reminder comes back. Settings → Data → "Check for updates" always shows it.
- Removed the old bar and its styles/texts. Note: the window itself exists from 4.7.25 on; moving from a previous version to 4.7.25 still uses the previous bar.

## 4.7.24 — Wide tables keep their sideways scroll (02/12/2026)
- The "Month summary" and "My technicians" tables of the manager home are back to full columns with sideways scrolling (the 4.7.23 phone-only column hiding is removed, as decided).

## 4.7.23 — Strict phone audit: defects found and fixed (02/12/2026)
- Numeric headers ("25 %", "50 %") never break over two lines.
- Tabs and sub-tabs are 40 px high on a phone (were 30 px); the "i" buttons of the manager tiles have a 44 px touch area.
- Profile: a long job title ("Responsable Commercial France & PDG") wrapped instead of leaving the screen on a 360 px phone.
- New tests/audit-phone.py: Playwright audit (overflow, clipped text, wrapped buttons and numbers, small touch targets) on every page and tab of the 5 accounts, to run before each delivery.

## 4.7.22 — Logo = home, update card in Settings → Data (02/12/2026)
- The logo (top-left, phone and computer) opens the home page.
- Settings → Data: installed version, "Check for updates" button and an "automatic search" box; ticking it asks the notification permission and registers a background check (Periodic Background Sync, where the phone allows it).
- Home: the "Current week" tile only shows "left to do", equal heights so the tiles sit side by side.
- Phone: the width selectors of the home-page editor are hidden.

## 4.7.21 — Update check that no longer depends on the service worker (02/12/2026)

- On the owner's Android phone the service-worker events never produced the "new version" bar (two deployments in a row), although the same flow works in a desktop browser. The app now also compares its own version with `version.json` (a file never served from the offline copy: sw.js lets it go straight to the network). Checked at start, 4 s later, on return to the app, on focus, when the network comes back and every 5 minutes; a different version shows the bar.
- "Update" now clears the offline copy and the service worker, then reloads, so the new files are downloaded again at once.
- Settings (bottom): button "Check for updates" with the answer (up to date / version X available / could not check).
- The bar no longer hides the end of a page.
- **Each release must bump `version.json` together with APP_VERSION** (a test compares them).
- sw.js cache acp-v87; tests: +12 checks.

## 4.7.20 — Update message fix + fingerprint at profile choice (02/12/2026)

- **Update bar:** it was shown only when the page already had a service worker at load. A page opened right after a first install (or a reinstall) ignored the next real update. The state is now tracked all along, so any later deployment shows the bar. Tested with a real service worker: first visit, no reload, deployment, bar.
- **Sign-in:** when the fingerprint / face is activated for a profile, it is asked at once when the profile is chosen (a cancel simply leaves the PIN / password form; the button stays to retry).
- **Phone, found by walking every tab as technician, team lead and director:**
  - tab rows no longer cut their last tab ("Bibliotheque", "Historique") - they wrap on two lines;
  - "Nothing to pay for now" fills the whole table row (it was squeezed into a 90 px cell);
  - the 12 month labels of the monthly chart no longer overlap;
  - a long job title no longer runs over the card padding (Settings > Account);
  - long buttons wrap inside their card (backup screen);
  - team clockings: the week arrows stay on the title line, "Today" goes below;
  - weekly tile: "0 h 00 sur 39 h 00" stays together.
- sw.js cache acp-v86; tests: +1 check.

## 4.7.19 — Phone fixes after the second recording (02/12/2026)

- **Clock (phone):** no more sideways overflow when "At work" (the decorative ring of the card stuck out of the screen; the page is now clipped, the Pause / Departure buttons share the width and may wrap).
- **Whole app (phone):** no scrollbar gutter on the right, no blue flash when tapping the tab bar.
- **Figures:** "+ 39 h 00", "(0 j)", "x % ·" stay in one piece; "recuperations prises :" keeps its colon with a non-breaking space; the weekly tile says "0 h 00 sur 39 h 00" (shorter).
- **Tiles and lists:** legend under overtime tiles a bit larger; last odd tile of the report goes full width; "Repartition du temps" no longer cuts "Formation"; leave calendar filters are full width (no more "Tous les type"); the "who validates" pill sits under its label; "To pay" shows in neutral colour when it is zero.
- **Reports (phone):** monthly history shows 3 columns; button "Show all columns" brings the others back (horizontal scroll).
- **Undo message:** more compact on a phone, closes with a tap on its text (the duration stays the "undoSeconds" setting, 10 s by default).
- **Library (phone):** the chip row fades at its right edge to show it scrolls.
- **Update bar:** full width above the tab bar (one line); the app now looks for a new version at start, every 5 minutes, on return to the app, on focus and when the network comes back; the bar also appears when the new worker reaches "installed" (not only on controllerchange). Checked with a real service worker: first visit = no bar; after a deployment = bar, then reload = new version.
- sw.js cache acp-v85; tests: +3 checks (5 166 in total).

## 4.7.18 — Mobile pass + update message (01/12/2026)

- **Update message:** when a new version has been installed by the service worker, a bar "A new version is available - Update" stays at the bottom until the person reloads (no more reinstalling); the app also asks for an update each time it comes back to the foreground. Cache acp-v84.
- **Top bar (phone):** language, settings and sign-out move into one "..." menu (closes on outside tap, Escape, a choice or a page change); the sign-out is no longer next to the gear.
- **Home (phone):** clock block and "Clock in" first; the "To get started" card is folded to one line ("See all >"); "Customise" and shortcuts go under the tiles; tiles on two columns, twin counter side by side.
- **Clock (phone):** the start button is kept above the tab bar while scrolling; the note is folded behind "+ Add a note"; the "no client" hint is hidden for technicians.
- **Leave:** the round "+" becomes a full-width "New request" button on a phone; the four balance tiles have short titles with the qualifier below ("hors campagne", "campagne S23-S40 . reste ..."); the pills have dark-theme colours and wrap properly.
- **Reports (phone):** period filters on a grid (year full width, from / to side by side), tiles on two columns, overtime tiles full width when they show "before -> after".
- Figures such as "0 h 00", "0 h 00 a 25 %", "12,5 j" are no longer cut in the middle (display only, texts unchanged).
- Reports: the help line now says "Settings -> Documents library" (it still said "Help -> Reading the report").

## 4.7.17 — Documents library: preview panel on computer, easy phone use (01/12/2026)

- Computer (>= 900 px): list on the left, **preview panel** on the right (document content, "generated on demand", landscape box, Download / Print, or "Open the screen"). One click on a row selects it.
- Phone/tablet: the list has one tap target per row (no small buttons). A tap opens an **action sheet** from the bottom (Show, Download, Print / landscape switch / Export / Open the screen); **Show** opens the document full screen with Download and Print fixed at the bottom and a "< Library" back button. Family chips scroll sideways; all targets are at least 44 px. Settings group label shortened to "Library" so it is no longer cut. Cache acp-v83.

## 4.7.16 — Documents library replaces the Help group (01/12/2026)

- Settings > **Documents library** (all profiles) replaces Help (reference document, reading guide, special leave). One list of the documents that really exist for the profile's rights, with search, family filters, type badges, and Show / Download / Print, the leave-request export (asks PDF or Excel) or "Open the screen" for the others. Nothing is stored: documents are generated on demand. Old addresses #settings/reference, readReport, familyLeave redirect to it. Cache acp-v82.

## 4.7.15 — Overtime "before → after" on the Reports tiles (01/12/2026)

- The two overtime tiles of the Reports page (the white cards with the icon) were still plain text; they now show the grey "before", the arrow and the bold "after", with the legend "before premium → with premium" under the title, on one line (`UI.kpi` accepts trusted HTML and a legend). Cache acp-v81.

## 4.7.14 — Overtime "worked → with premium" + format asked on every export (01/12/2026)

- **Overtime shown as hours worked → hours with the premium** (80 h 04 → 100 h 05) everywhere (dashboard tiles and month recap, time sheet, weeks, reports, PDF). Grey before, bold after on the screens; one figure when there is no premium. Tiles carry the legend "before premium → with premium".
- **Excel keeps numbers**: two numeric columns per rate ("without premium" / "with premium") in the report workbook, two lines in the time-sheet export.
- **Every export button asks the format after the click** (new `UI.askFormat`): My requests and team requests (PDF / Excel), payment sheet (PDF / Excel / CSV), audit trail (PDF / Excel / CSV / JSON). The time-sheet "Save as" list and the report export window already asked. Backups (JSON, needed to restore) and import templates are not exports of a document and are unchanged.
- The printed payment sheet now carries the company header and logo (it opened a pop-up without them) and prints through the shared frame.
- Tests: format, chooser, Excel. Cache acp-v80.

## 4.7.13 — Company logo on every document (01/12/2026)

- **Professional header on everything that is printed or saved**: logo + company name + "printed on" date (new `js/brand.js`). Applies to the printed / PDF and downloaded HTML documents (time sheet export, reference document, special-leave document, time report) and to the Excel files (logo picture at the top of every sheet; the rows below are shifted by three).
- The logo is embedded in the file (120 px), so a downloaded HTML shows it offline (the time report used to point to `images/logo.png`, which a saved copy could not find).
- CSV and JSON files (data, backups) have no header by nature.
- Tests: header and logo checked on the three HTML documents and the report. Cache acp-v79.

## 4.7.12 — Legal minimums + "Special leave" document (01/12/2026)

- **Three durations corrected** (found while writing the document): the Labour Code (L3142-4, public order; laws 2023-622 and 2026-492) gives more than the convention for the death of a child and the announcement of a child's disability / cancer / chronic illness. Legal working days converted to Monday-Friday days: death of a child 25 or over **10** (was 5), death of a child under 25 **12** (was 7), announcement **9** (was 2). Date of entry into force of the law of 12/06/2026 still to be confirmed with HR.
- **New document "Special leave"** (Settings > Help > Special leave), visible to every profile: principles, how it works in the app, and a 14-row table (Reason / Number of days / Exception / Reference article). Show, download (HTML) and print / PDF; "Print in landscape" box ticked by default. The days of the table are read from the rules table, so the document can never differ from what the app applies.
- Tests updated (days, help sub-tabs, document). Cache acp-v78.

## 4.7.11 — Family-event leave of the metallurgy convention (02/12/2026)

- **New request type "Family event"** with the 13 events of art. 90 of the convention (IDCC 3248: marriage / PACS, birth, adoption, deaths, mourning, announcement of a child's illness...) and the sick-child leave of art. 92.3 (3 or 5 days a year). The table is fixed in `js/family-events.js` (not editable from the screens).
- **Days counted Monday to Friday, public holidays excluded** ("one week" = 5 days). The end date is proposed from the start date; the days can be split over several requests of the same event (the technician continues "the event of dd/mm"); the total can never exceed the convention's days.
- **Credited like paid leave, without touching the leave balance**: each approved day is worth the day's hours (week stays at 39 h), no day is taken from the paid-leave balance, no hours to recover. The sick-child leave is NOT credited (half pay after one year of service: payroll).
- **Managers choose the events** that technicians may request (Settings > "Family-event leave", one tick per event, all open by default). No notice period for these requests. Validation through the usual circuit (team lead opinion, then manager).
- Tests: new `tests/family-events.js` (30 checks), form checked in `tests/ui.js`, `tests/forgot-clock.js` no longer depends on the real date. Cache acp-v77.

## 4.7.10 — Travel read in the managers' notation (30/11/2026)

- **Travel columns "Heures d'Aller / de Retour"**: the whole part is hours, the fraction is read with the managers' table (0.1 = 10 min, 0.15 = 15, 0.2 = 20, 0.25 = 15, 0.5 = 30, 0.6 = 60, 0.65 = 39, 0.75 = 45); before, 0.2 was read as 12 min.
- **Work = "Total des heures" − travel**: the day's total stays exactly the register's (146 days of Alexandre 2026 = 77 458 min, same as Excel), only the work/travel split changes (30/11: 40 min of travel + 7 h 20 of work = 8 h 00, as Jibble).
- **Re-import**: days imported with the old split are detected by the preview ("to replace") and corrected. Cache acp-v76.

## 4.7.9 — Import identical to the managers' Excel register (26/11/2026)

Delivered as "4.7.8_excel-corriger" (separate from the 4.7.8 package). Checked on the real file
(2026_Registres_Heures_4.xlsx): with the two options below, Alexandre (285.431 h), Damien 2026 (235.963 h) and Damien
2025 (237.025 h) give exactly the register's valued hours, and the same campaign weeks 23-40.

- **Re-import corrects a recovery imported by an older version** (cache acp-v75): a day imported as a whole day (7.8 h) while the register holds 0.1 h was not seen as a change, so the preview said "nothing to import" and the button stayed disabled. The preview now lists these days ("26/11 : 7 h 48 → 0 h 06"), the import is enabled, and it replaces them. Tested with an old-style state (4.9.2).
- **25 % / 50 % counters identical to the register** (Resumen "(H) avec Revalo >39" and ">43H"): on the hours above the goal, the first 4 h are valued x1.25 and the rest x1.5, week by week (the app used a legal rank split that differed: Alexandre 2026 66 h 04 / 98 h 36 against 80 h 04 / 126 h 02). Screens, PDF and Excel summary now show the VALUED hours (Resumen figure) with the hours worked in brackets, e.g. "100 h 05 (80 h 04)". Total and pay are unchanged. Checked week by week against the file (Damien 2025/2026 exact; Alexandre 15 s from the register's rounded cell, week 48).
- **Display-only alert before an Excel import**: recoveries smaller than one day are listed with their h:mm reading ("26/11 : 0,1 h = 0 h 06"). Nothing is modified or blocked.
- **Register import: recovery column in hours** (cache acp-v74): the column "Heures Jours Récupération" holds HOURS (7.8 = one day, 0.1 = six minutes). The import took any value as a full day (26/11: 0.1 h became 7.8 h, "to recover" 86 h 04 instead of the register's 93 h 57). The request now keeps the exact hours (`hours`), counted by `Hours.timeOffTaken` and shown as a fraction of a day.
- **Forgotten clocking, option B** (cache acp-v74): the technician (or his team lead for him) proposes the real hours of an empty day, with a reason, from "Report an error". Nothing counts until the team lead or a manager accepts (manual correction, reason and author kept); a refusal needs a comment. A day that already has clockings is never doubled (error report instead).
- **Unlock of a locked week asked by the technician** (cache acp-v74): with a mandatory reason; quality / director decide as before. Unanswered after `unlockEscalationDays` (5, editable in the team rules) the team lead is told once and may take over (reopen the week with a comment). The technician then proposes his hours (reason required) and sends the week again.
- **Totals on "My hours"** (cache acp-v74): a "My totals: to recover and to be paid" strip above the weeks (same figures as the Leave page), with a link to the detail.
- **Balance year by year, carried over (option D)** (cache acp-v74): `Hours.yearBalances()` gives, per year, hours done, gained to recover, taken, opening carry-over and balance at year end; the balance of each year is carried to the next. A "Remaining 20xx" counter per closed year goes down as recoveries are taken (oldest first). Shown on "My hours" and Leave, in each technician's file (Team) and in the exported PDF. The person and the managers who decide on his leave are notified (once per amount) after an import and at sign-in.
- **First sign-in** (cache acp-v74): the 7 slides are replaced by a welcome card, then a guided tour that lights up the real menu tab by tab (only the tabs of the person's role), then the accesses sheet. A "To get started" card on the home page ticks itself as pages are opened (can be hidden; the tour can be replayed from it or from Settings).
- **Same figures on every page tied to Leave** (cache acp-v70): the manager "Balances" table now shows, per technician, paid leave, then outside campaign (available / taken / requested / to validate) and campaign (paid / in payment / to validate / total) from the same `recoveryBalance()` fields as the personal board; Team file and technician dashboard tiles use the same available/taken/to-pay figures; report export adds taken / requested / to validate.
- **Faithful copy of the Excel register ("mirror")** (cache acp-v73): the whole-workbook import (Team page and hours sheet) now first copies the FOUR allowed sheets (2025 - Damien OK, 2026 - Damien OK, 2026 - Alexandre OK, Resumen — exact names, others ignored, import blocked if one is missing) cell by cell into IndexedDB, outside the 5 MB of the main data: value as written (numbers stay the file's text, no rounding), formula, style/format, empty cells, zeros. The copy is written, READ BACK and compared with the file on every cell (+ an independent count made on the raw XML); only a 100 % conform copy is promoted (one transaction, previous copy kept once) and only then the clockings are imported. Re-import of the same file is detected (hash), a different file asks before replacing. Conformity report on screen, read-only viewer of the stored sheets, CSV of the 20 formulas containing #REF! (kept and reported, never corrected). New `tests/mirror.js` (30 checks on the real file). The single-tab import keeps its previous behaviour.
- **Excel import, validated weeks** (cache acp-v72): the same confirmation box now also covers weeks already locked whose hours were imported with older rules (they stayed untouched and kept the old figures): once confirmed they are recomputed from the register; without confirmation they stay as they are. Two tests added.
- **Excel import: duplicates asked and removed, then a success summary** (cache acp-v71): when the register covers days where the person also has own clockings (before: they added up with the register, e.g. +60 h valued outside the campaign), the preview lists the weeks concerned (those already sent/validated apart) and asks, with a ticked box, to count them from the Excel (common reference) and delete the duplicates, validated weeks included. After the import a success message sums up days, entries, absences, replaced days and duplicates deleted (new column in the multi-technician result). Checked on the real backup: 13 duplicate clockings → 121.54 h / 90.34 h available, equal to the register.
- **New defaults** (rulesVersion 32; a value changed by a manager is kept): hours above the 43rd valued × 1.5, a paid
  leave day lowers the week goal, overtime paid from week 23 to week 40.
- **Import**: hidden sheets are ignored; column "Heures jours fériés et congés" (a day that is not a public holiday
  becomes an approved paid leave, half a day below 6 h); a "Total des heures" typed by hand wins over the sum of its
  parts (the lunch is not deducted twice, row flagged "to check"); on a travel day without work the lunch goes in the
  middle of the travel; the end as typed in the register is kept (24:30 or 0:30).
- **Whole-workbook import** (button "Import the Excel register" on the Team page, and Import on an hours sheet; new right
  `timeclock.import` for the team lead, the quality manager and the director): every tab goes to the account of the
  person named in the tab ("2026 - Alexandre OK" → Alexandre; "2025 - Damien OK" and "2026 - Damien OK" → Damien). One
  pre-validation table (person, days, hours, leave, to check, duplicates), one button, nothing written before. A tab with no
  recognised name is listed and ignored. The importing manager's own account receives nothing.
- **New rules** (Settings → Registre): "Work after midnight" (cut at midnight, or all on the start day like the Excel)
  and "Night hours calculation" (really worked, or the register's formula on the typed start and end of the day, which
  reproduces its under-count when an end is typed 0:30).
- **Rest alerts** (Settings → Repos et durée maximale): less than 11 h between two days, no 35 h weekly rest, more than
  48 h in a week. Once each, to the technician, the team lead, quality and the director (internal notifications).
- **Re-import** replaces the days of an earlier register import recalculated with the current rules (no overlap, no
  duplicate); identical days are left alone. The result is a table per person (period of the file, days added /
  replaced / already there, hours, leave, to check) instead of one long sentence; the period shown is the whole period
  of the file (e.g. Alexandre from 04/05), not only the days newly added.
- The re-import also removes what an earlier import left in the period of the file and the file no longer holds (other
  days, old leave / time off), announced in the pre-validation; the period shown starts at the first real day (04/05).
- **Payment tracking** of the due hours (Sundays, campaign S23-40): the new right `hours.payment.manage` (director only)
  records "paid X h" per person and category (button "+ Dimanches" / "+ Campagne" in the balances table, Leave page).
  Everybody who sees the person gets a visual line per category: bar green = settled, orange = "N h left to pay",
  "paid X of Y"; only the director sees and can cancel the list of payments. The technician is notified of each payment.
- **Gross hourly rate on the contract line** (Team → profile → Profile → Contract): a "Gross hourly rate (€)" column, dated
  like the contract (a rate per line, so a raise follows the contract); visible and editable by the director only (stored
  apart, never in the user list). A person without a dated line gets one single rate field.
- **Payment sheet** (Leave page → Balances, director): computed on every opening from those rates — nothing to type:
  week by week the gross hours then each premium in its own column (+25 %, +50 %, night / holiday, Sundays), total due, already paid, left, in hours and in euros (each week at the rate in force at its end). Print, CSV
  export, "Mark as paid" (one payment per person and category, euros included, technicians notified). Total checked equal
  to the Leave page's "to pay" (163.89 h of campaign for Alexandre = register 164 h).
- **Register rules by default**: "Work after midnight" = whole on the start day and "Night hours" = register formula are now the
  defaults (rules version 33; only the old defaults move, a choice made by a manager stays). Checked on the register: the three
  tabs (Alexandre, Damien 2025, Damien 2026) equal the Excel week by week, campaign and out-of-campaign.
- **"How to read the time report"** rewritten: paid weeks S23–S40 only, Sundays paid all year, work during leave not added,
  recovery = weeks outside the campaign, night rule of the register, new entry "Hourly rate and payment". The report line
  "Urgent work during leave" no longer says "paid + 50 %".
- **Validation of the paid weeks**: a campaign week (S23–S40) is payable only once LOCKED (technician sent → team lead validated →
  quality / director locked); hours imported from the register count as validated. The payment sheet lists the other weeks
  "To validate" with the missing step, outside the amounts, the CSV (new "Status" column) and "Mark as paid". Explained in
  "How to read the time report" (new entry) and in the first sign-in slide.
- **Reference document** ("Rules applied" + "Examples") rewritten for the register rules: campaign paid / outside recovered,
  Sundays paid all year, work during leave not counted, validation, night rule; exactly 5 examples (45 h outside and inside the
  campaign, Sunday, night 21:00 → 01:00, week not locked yet). Sources now name the register 4.
- **Leave page redesigned (personal board)**: 4 key figures (paid leave, to recover outside the campaign, to pay on the campaign, payment
  in progress), then two cards side by side: "outside the campaign" (earned − taken − asked / planned − weeks still to validate =
  available) and "campaign" (paid / in payment = validated, not paid / to validate), Sundays below, calculation detail folded.
  New engine fields in `recoveryBalance()`: `available`, `requested`, `bankPending`, `payPaid`, `payInProgress`, `payPending`.
  The dashboard, the team page, the report (screen and Excel) now show the same "available" figure.
- **Leave page, audit of a screenshot**: the card "Overtime (payroll)" added every week of the year (198 h) although only S23–S40 is
  paid → renamed "Overtime (whole year)" with two lines "of which campaign (paid)" / "of which outside the campaign (to recover)";
  "To be paid (summer period)" → "To be paid (campaign S23–S40)" (weeks from the organisation's rules).
- **First sign-in presentation**: new slide "Hours to pay and to recover" (8 steps), the Leave slide mentions the twin counter.
- **Fix, payment sheet**: only the weeks S23–S40 are paid; the weeks before S23 and after S40 stay hours to RECOVER and are
  never listed. Sundays outside the campaign are one separate line (register "Dimanches payés"). "Work during leave" is no
  longer added to the amount to pay (not in the register); the Leave page's "to pay" now equals the register (135.5 h).
- **Contract documents** (same section): PDF / PNG / JPEG, 1 MB each, 3 MB in all, added and deleted by the managers of
  accounts, read by the person himself; each content has its own storage key (a full storage cannot damage the main data);
  NOT part of the backups.
- **Twin counter** "Paid leave = x days | Hours to recover = x h" replaces the two tiles of the dashboard (week · twin
  counter · overtime) and heads the Leave page balances.
- Fix (audit): the "paid / left" bars were in a table column that pushed "To pay" off the screen — now cards under the
  balances; payment sheet fits the page (short dates, week/year, wrapped headers); Reports: a technician picked
  individually now always shows lit (picking the second one used to light "Whole team" and unlight both).
- Fix: the paid totals of a person looked at by a manager are read from that person's account.
- Tests: tests/excel-4-8.js (57 checks) + the dashboard and profile checks of tests/ui.js; register.js follows its old file with the old defaults set explicitly.

## 4.7.8 — Corrections of the review on the phone (26/11/2026)

Review made on screenshots of the installed app (dark mode, Android). 4.7.7 and 4.7.8 are delivered together.

- **Keypad in dark mode**: light keys on the dark card (they were invisible).
- **Password step on a phone**: smaller title and avatar (the title no longer wraps).
- **Language selector**: on a phone the closed selector shows only the code ("FR"); the list keeps the full names
  (header and sign-in). The options are redrawn when the screen crosses the phone width.
- **Settings → Help → Reference document**: the two buttons start at the left (they were pushed right).
- **Home on a phone**: the page buttons start at the left; the "Clock" button of the page header is hidden on phones
  (the clocking card and the bottom bar already have it).
- **Header dots** (Local mode / Online): a tap shows what they mean.
- **Password managers**: invisible read-only account-name field before the password fields (sign-in, first password,
  change password, quick-unlock card) - the phone no longer says "No user name". The PIN fields were already numeric.
- **Avatars**: the grey (#6B6B6B) is removed from the palette (7 colours; the colour of some profiles changes).
- **Icon and name**: `short_name` "My Time Keeper", stable `id`, icons declared "any" + "maskable", 180 px icon for the
  iPhone, cache 'acp-v61'. The icon files themselves did not change (already the clock icon).
  An already installed shortcut keeps its old icon / name: remove it and install the app again.
- New test file `tests/phone-review.js` (12 checks).

## 4.7.7 — Sign-in: animated profile → password step, round keypad, phone keyboard (26/11/2026)

- **Animation** (profile → password): the other profiles fade, the avatar of the chosen one flies to its place, the card
  narrows to the width of the pad (740 → 420 px) and the fields rise one after the other. Nothing runs with
  "reduce motion". The password / PIN step now starts with avatar + first name + full name.
- **Keypad**: round, discreet keys (phone dial: 1-9, empty cell, 0, erase). The "wide 0" is gone.
- **Phones / tablets** (touch screen): only the digit pad shows when the field is tapped (`inputmode="none"`);
  a "Full keyboard" link brings the system keyboard back for a password with letters ("Number pad" to go back).
  Computers are unchanged.
- New keys `login.fullKeyboard`, `login.numericPad` (4 languages). Test of the pad updated.

## 4.7.6 — "Excel import" tag on months and weeks of the hours report (26/11/2026)

- **My hours → Export** (and the table on screen): a month whose weeks come from an Excel import (managers' register,
  timesheet import) shows "Excel import" (all its weeks) or "Partly Excel import"; the weeks keep their own tag.
- An imported week no longer shows "Not sent yet" (it never goes through the validation chain of the app): only the
  "Excel import" tag. A week clocked in the app keeps its validation state (sent / validated by / locked by).
- One explanatory sentence under the table (screen, PDF, Excel): imported weeks do not follow the validation chain.
- New suite `tests/import-tag.js` (12 checks).

## 4.7.5 — Alert when a technician goes over 39 h, accesses at first sign-in (23/11/2026)

- **Weekly base exceeded**: when a technician's week (hours worked + credited holidays / leave) goes above the weekly
  base (`weeklyBase`, 39 h), the team lead, the quality manager and the director who see him receive ONE notification
  per week: "Attention, the technician X has worked more than 39 h this week and has N day(s) left to do" (N = working
  days Monday → Friday after today, minus holidays and approved leave). Checked after each clocking action and every
  minute by the reminders while a timer runs. The text is built when the notification is read: each person reads it in
  their own language. Audit trail: `clock.weekOver`. Today the notification stays on the device where the technician
  clocks (data local): it reaches the managers' own devices only with the company server.
- **First sign-in accesses**: offered to every account (the managers receive the team alerts too); new line "Internet"
  (state only: a browser has no such permission). No camera / location request: the app does not use them.
- New suite `tests/week-over.js` (33 checks, date frozen).

## 4.7.4 — Data guards, forgotten departure flagged (23/11/2026)

- **Leave requests**: the Store itself now refuses missing, impossible or inverted dates (before, only the form checked
  them: a request without dates made the whole list of requests fail). The sort of the list tolerates a damaged record.
- **Forgotten departure**: a segment closed after more than the "long timer" alert (10 h by default) is marked
  "to check" (`toCheck`), so the managers see it in the timesheet.
- Removed the outdated text "Thresholds to confirm with the managers" (thresholds decided on 10/11/2026) and its key.
- New suite `tests/guards.js` (8 checks).

## 4.7.3 — Version shown on the sign-in screen (20/11/2026)

- The version of the app is written, discreetly, at the bottom right of the sign-in screen (`.login-version`).

## 4.7.2 — Clock-in screen: same height for the clock card and "My week" (19/11/2026)

- The clock card and the "My week" card now have the same height and their content fills it (`.clock-hero`,
  `.ck-bars`); no more gap between the two.

## 4.7.1 — Dashboard blocks: moving and packing, technician screens (18/11/2026)

- **Moving blocks** (Personalise): a block now swaps only once the pointer passes the middle of its neighbour, and never
  back with the block it has just passed — no more blocks jumping back and forth while the page reflows under the
  pointer; one move per frame.
- **Packing**: each block takes the height of its content and the holes are filled ("wall of blocks", `Layout.pack`,
  recomputed when a block changes size) — no more stretched empty cards next to a tall block (validation, requests,
  annual target). The small figure widgets keep one common height on a computer.
- **Technician screens**:
  - Clock in: the star (favourite client) has the height of the list and is aligned with it; favourite / recent clients
    are shown under the list (they were above its title); the decorative ring stays behind the clock figures; with no
    client, a technician no longer reads "add some in the Clients tab" (a tab he does not have).
  - Leave: subtitle without "the team's absences"; current week card: "−19 h 24" in big and "still to work" under it
    (it wrapped on two lines); "time off taken" no longer shows "−0 h 00".
  - My hours: "This year" starts at the hiring month (no empty months before it).
  - Home: the leave ring shows its percentage.

## 4.7.0 — Navigation reorganised, app and network state, clean-up (18/11/2026)

- **Menu** (decision of 18/11/2026): managers and team lead 7 → 5 entries + Settings at the bottom — Home, To validate,
  Leave, Team, Reports; technician: Home, Clock in, Leave, My hours, Settings.
  - **To validate** = weeks + leave decisions (moved from Leave → Requests, no second list) + error reports + history,
    each tab with its counter.
  - **Team** = Clockings (former "Clockings" page) + Employees (list and files; a file opens on its timesheet, the
    profile and contract in a second-level tab).
  - **Leave** = consultation: my requests and balances (who requests leave), calendar, team balances.
  - **Settings**: 10 tabs → 4 groups with sub-tabs — My account, Company, Data, Help (reference document, reading the
    report).
  - Old addresses redirected: `#leave/requests` → `#validation/leave`, `#clockings` → `#team/clockings`.
- **Tabs**: level 1 36 px / 14 px on one line (horizontal scroll on phone), level 2 30 px outlined, counters as pills,
  16 px between tabs and content; side menu 40 px entries, 4 px apart, Settings separated.
- **Phone**: bottom bar without Settings (gear in the top bar) — 5 entries at most.
- **State of the app and of the network** under "My Time Keeper" (every profile): "Local mode" today ("Connected" once
  the company server answers, `StorageAdapter.mode`), "Online · Wi-Fi / mobile network" or "Offline" (network type
  when the browser gives it). Same state, as two dots, in the phone top bar (replaces the former "Offline" text).
- **Clean-up**: unused exports removed (27 names in 10 modules), duplicated translations merged (19 keys) and 3 unused ones removed, duplicated
  CSS rules merged, unused `.cols-4` grid and dead tab styles removed, second list of leave to decide removed.

## 4.6.1 — Steering: detail of each figure (18/11/2026)

- **Dashboard → Steering** (director): a click on a tile now shows where its figure comes from, for the current month:
  by week (week number and dates) and by technician, with a total equal to the figure of the tile. "Accumulated time off":
  balance by technician. The ⓘ button of each tile keeps the explanation of what the figure means (one panel at a time).

## 4.6.0 — "Clockings" page, steering explanations (18/11/2026)

- **New "Clockings" page** (team lead, quality manager, director): the clocking of each technician day by day, like the
  managers' Excel table. Week view: one row per technician, one cell per day (hours, first → last time, clocking
  running, leave / absence, holiday, day to check against the thresholds), total, result of the week, validation state.
  Month view: one cell per week (hours + state), a click opens the week. A click on a day opens its detail below the
  table (segments, clients, total) with "Open the full timesheet" and "Correct the day" (managers). Section filter.
- **Team → file of a technician**: opens on the timesheet; profile, contract and rights move to a "Profile and contract"
  tab (no more scrolling past the form).
- **Dashboard → Steering** (director): each of the four tiles opens, inside itself, a short explanation of its figure
  (what is counted, period, curve). Note: the curve of "Accumulated time off" shows the night hours (as before).
- Known limit, unchanged: data stay on the device until the company server (solution A, decided on 18/11/2026).

## 4.5.1 — Excel register import: pre-validation (18/11/2026)

- **Pre-validation** before any import of the managers' Excel register (Team → person → Timesheet → Import), for a file
  with one sheet or several: period found, days to import, hours (work + travel), time-off days, duplicates skipped,
  a table month by month and the days to check grouped by reason. Nothing is written before "Validate the import";
  "Cancel" leaves the data untouched. Changing the sheet in the list recomputes the preview. Same reading as the import
  (`RegisterImport.analyse` / `importSheet` share `dayPlan` and the duplicate rules).
- **Sentence kept on the timesheet** after the import: date, time, who imported, sheet, days, period, hours, time-off
  days, days to check, duplicates. Stored with the person's data (`perUser.lastImport`), shown until the next import.

## 4.5.0 — Annual target, contracts, training (17/11/2026)

Decisions of 17/11/2026: prorata in calendar days (365 / 366, following years included); worked = every clocked hour
with "of which validated"; every approved absence type assimilated; training added to the clocking; done in 2 stages.
- **Annual target** computed automatically for each person: weekly hours × 52 × employed days ÷ days of the year, from
  the hire date to the leaving date, contract by contract (39 h → 169 h a month → 2 028 h a full year; Alexandre,
  hired on 04/05/2026: 1 344 h 36 for 2026).
- **Reading guide** "How to read the time report" in Settings → Reference document (and in the printed / downloaded
  reference document), 4 languages; a short line under "Export" in Reports points to it.
- **Three counters**: worked (every clocked hour, of which validated), assimilated (holidays not worked, paid leave,
  time off, justified absences, family events, training, other — worth the contract hours of a day), valued = worked +
  assimilated. Never counted twice.
- **Report** (PDF and Excel): goal in the technician band — valued / annual target, % done, target to the end of the
  report, ahead / behind / on target, remaining, worked (validated) + assimilated. Recovery: earned, taken and
  **available balance**. Chart values written vertically (readable with 12 months); months lists on two columns beyond
  6 months (they were cut at the bottom of the page).
- **Team file** (Yann, Jérémie): **leaving date** and **contracts** with their start date (hours a week, of which normal,
  working days; hours a month computed); before the first contract, the team rule (39 h).
- **Dashboard** of the person who clocks: block **Annual target**. The month recap now uses the same calculation as the
  reports (its "result" follows the register "OK" method).
- **Clocking**: new activity **Training** (working time).
- Not changed (stage 2): weeks are still computed with the team rule (39 h, 25 % from the 40th hour).

## 4.4.1 — Excel import mark, theme button (17/11/2026)

- Report (PDF and Excel), detail of the weeks: a week whose hours were imported from an Excel file shows
  **Excel import** next to its state (e.g. "Not sent yet · Excel import").
- Header, user menu: **Dark mode / Light mode** button — the theme can be switched in one click (same setting as
  Settings → My workspace → Theme, which also works when index.html is opened by double-click since 4.2).

## 4.4.0 — Report export, PDF redesign, technician dashboard (17/11/2026)

No change of business rule: every figure comes from the existing engine.
- **Reports → Export**: one button opens a window — PDF or Excel; parts to keep (summary, hours to be paid, time off
  follow-up, chart, monthly table **with or without the detail of the weeks**); for several technicians, one report each
  or the team table only; **language of the document** (FR / EN / ES / DE, the app keeps its own). Choices remembered.
- **New PDF** (A4 landscape, validated mock-up): Auxiliar Conservera logo, technician band, 7 indicators, "Summary of the
  hours to be paid", "Time off hours follow-up" (result and time off taken shown apart, no balance computed), chart, then
  the monthly table — each month followed by its weeks with their validation state, total in burgundy, a month never cut
  between two pages, header and footer (page n / N) on every page.
- **Excel**: one sheet per part (one per technician when several); weeks grouped under their month (fold with "+").
- Reports screen: shortcuts **This month / This year**, tile **Absences**, card **Time split** per activity.
- Dashboard of the person who clocks: **Clocking saved at hh:mm** (also on the clock page), **Request leave** button,
  badge **Day compliant / To check** (10 h a day, meal after 6 h, 11 h rest — information only), block **My calendar**
  (clocked days, leave / time off, other absences, holidays).

## 4.3.1 — Sign-in keypad of the mock-up (17/11/2026)

- On-screen keypad replaced by the one of the mock-up: digits only, full width, 1 to 9, a wide 0 and erase; no grey
  box. Same pad on the PIN screen. A password containing letters is still typed with the computer or phone keyboard.
- Password fields (sign-in, first password, profile): eye button to show / hide what is typed.
- Links under "Sign in" closer together; sign-in and PIN still fit a 1 280 × 720 screen without scrolling.

## 4.3.0 — Forgotten password (17/11/2026)

- Sign-in (password and PIN screens): **Forgot your password?** opens two options:
  1. **Ask my manager to unlock my account** — the request goes up the hierarchy: technician → team lead (Enrique),
     quality manager (Yann) and director (Jérémie); team lead → Yann and Jérémie; Yann ↔ Jérémie. They get a
     notification that opens the person's file (Team), where a banner offers **Reset the password**. One request at a
     time; it closes by itself if the person signs in after all.
  2. **Receive a code by e-mail or SMS** — shown but inactive: a browser alone cannot send e-mails or SMS; it will work
     with the company server. E-mail and mobile phone can already be filled in (Settings → Profile; managers in the
     Team file), visible only to the person and the people above them.
- **Who may reset**: Yann and Jérémie (everybody but themselves), and now Enrique for the technicians of his sections
  (new right "Reset the password of the people of one's team"). After a reset: the person is told at the next sign-in,
  the other managers get a notification, everything is in the audit trail. The confirmation e-mail comes with the
  server.
- Limit (unchanged): like the leave requests, the request is stored on this device until the server exists.

## 4.2.0 — Clean code, theme by double-click, on-screen keyboard (17/11/2026)

No change of business rule (hours, leave, rights).
- **Theme**: the Light / Dark choice (Settings → My workspace) now also works when `index.html` is opened by
  double-click (before, the browser refused and the device theme stayed).
- **Reference document**: the credited day reads "+7 h 48 (39 h 00 ÷ 5)", "Monday → Friday" — the real rule (it
  still said 39 h ÷ 7, Monday → Sunday, from version 2.5). The texts are computed from the time rules.
- **Sign-in keyboard**: one layout that fills its box — digit row, letters, shift / erase, symbols; no ABC / 123
  switch. PIN: narrow phone pad. The title no longer touches the field; the language selector no longer covers the
  card; sign-in and PIN fit a 1 280 × 720 screen without scrolling.
- **Phones**: the password fields open the normal keyboard (they opened the numeric one, although a password may
  contain letters).
- **Code**: style sheet cleaned (387 overridden declarations and 6 unused classes removed, 49 rules merged: 1 379 →
  1 296 lines, identical display checked element by element); copies of the same code replaced by shared helpers
  (days format, printing, state of a person, name of an account, password field, rights of the two managers,
  period of a right); functions never called removed. Documentation and file headers updated.

## 4.1.8 — Link to the collective agreement (16/11/2026)

- Reference document (every profile): link to the metal-industry collective agreement (IDCC 3248) on
  code.travail.gouv.fr, in addition to the existing content.

## 4.1.7 — Rules with Edit / Validate, sections editable, hire date (16/11/2026)

Includes the corrections given as edit blocks in 4.1.3 → 4.1.6:
- 4.1.3: no breadcrumb; every page: title + description on the left, bell + profile on the right, then commands, then
  content.
- 4.1.4 / 4.1.5: Leave & absences — smaller "+" at the right end of the tab line; month calendar exactly the height of
  the window (the page scrolls only when needed).
- 4.1.6: Jérémie (director) has all the rights, like Yann (corrections, time rules, clients, balances, full backups,
  sensitive absences); his dashboard keeps the steering view.

New in 4.1.7:
- **Time rules**: locked by default; **Edit the rules** unlocks them, **Validate the changes** saves everything at once,
  **Cancel** drops the changes; message + notice "n change(s) saved — details in Settings → Audit trail; the technicians
  are informed" (one notice for all the changes). The audit trail shows each rule by its name (not its code), with
  before → after values rounded and "yes / no" for the options.
- **Sections**: **Edit** (name + people attached, managers shown as "all sections") and **Delete** — only when nobody is
  attached any more (disabled accounts included), with confirmation; every change written in the audit trail.
- **Hire date**: nothing is counted before it — no credited holiday or leave, and the goal of the hiring week is
  lowered day by day (prorata). Reports, dashboards and timesheets of every technician follow; the reports say
  "Hours counted from the hire date: …".
- Dashboards: Customise / Validation / Leave buttons on the line of "Your team — sections …", on the right.

## 4.1.2 — Settings layout, on-screen keyboard (13/11/2026)

- Settings: Profile, My workspace, Preferences and Backup show their cards on two balanced columns on a computer
  (one column below 1 100 px) instead of full-width forms; tables and rule grids (Time rules, Clients, Sections,
  Rights, Audit trail, Reference) keep the full width. Spacing of the help texts tightened; PIN confirmation labelled
  "Confirm the PIN code".
- Sign-in: on-screen keyboard under the password (and the first password, and the PIN): type with the keyboard OR
  click / tap the keys — digits, letters (AZERTY in French, QWERTZ in German, QWERTY otherwise), capitals, common
  symbols, erase. Digits only for the PIN.

## 4.1.1 — Who is counted, clock page proportions (13/11/2026)

- Dashboards of the team lead, the quality manager and the director: filter **"Team shown"** — whole team, one section
  (Nord, Sud…) or one technician; every block follows (banner, to do, tiles, technicians, month summary, activity).
  The names counted are written next to the filter, and the director's banner says which team it shows.
- Clock page (technician): live card and "My week" sized down — clock 28 → 36 px, fields 40 px, activities 56 px,
  start button 44 px, week ring 96 px, figures 20 px, week bars 88 px; the two cards no longer stretch each other.
- Review of every tab and sub-tab of the four profiles at 1440 × 900, 1366 × 768 and 390 × 844: empty zones no longer
  add a gap, counters in titles at their normal size, section comparison labels on one line, report chart 150 px.

## 4.1.0 — Proportions (13/11/2026)

Same design, same functions; sizes and spacing corrected everywhere.
- One type scale (page titles 24 → 30 px, sections 18 px, text 15 px, secondary 13 px, captions 12 px) and one spacing
  scale on multiples of 4 px, as CSS variables; fluid sizes with `clamp()`.
- Container limited to 1 320 px with balanced margins; cards 24 px padding (16 px on phone), 20 px between blocks.
- Buttons and fields 40 px with a mouse (44 px on touch screens), small buttons 32 px, tabs 30 px; avatars 36 px.
- Navy blocks: live clocks 36 → 48 px, KPI values 22 → 26 px, dashboard ring 128 px (the former `scale()` removed).
- Sign-in following the brief: left 34 % (logo 44 px, clock 64 → 88 px, date 16 → 18 px, padding 32 → 40 px); card
  centred, max 740 px, padding 32 → 40 px, title 28 → 34 px, accounts 76 px high, avatars 42 px, names 15 px, 12 px
  gaps, two columns when there is room.
- Checked at 1920 × 1080, 1440 × 900, 1366 × 768, 1024 × 768, 768 × 1024 and 390 × 844 on 14 screens (no horizontal
  overflow).

## 4.0.3 — Lighter sign-in screen (13/11/2026)

- Search by name removed (not needed).
- Smaller scale, as asked: whole sign-in page about 80 % of 4.0.2, profile card about 65 % (card 690 px wide,
  smaller avatars, text and spacing). Same layout, accounts and steps.

## 4.0.2 — Sign-in screen like the mock-up (13/11/2026)

- Full navy screen with burgundy curves; on the left the My Time Keeper brand, the big clock with the date and the
  Auxiliar Conservera logo; on the right a large white card: "Hello 👋", "Select your profile to continue", search by
  name (filters the list on screen), accounts on two columns with chevrons, "first sign-in" badge with a dot,
  information line at the bottom. Language selector at the top right (globe).
- Same accounts, same steps (password, PIN, fingerprint, first password); phone: single column, compact header.

## 4.0.1 — Closer to the mock-ups, denser screens (13/11/2026)

- Computer header like the mock-ups: breadcrumb (first page › current page), bell, user chip with a menu (My profile,
  Sign out). The side menu keeps the same pages; its bottom keeps the Auxiliar Conservera logo and the language.
  Phone and tablet: unchanged top bar and bottom tabs.
- Lighter screens: smaller tabs (sized to their text), buttons and fields one notch smaller with a mouse (touch keeps
  44 px), less padding in cards, tiles and hero, wider work area (1 440 px).
- Leave calendar (month): the cells follow the window height — the whole month fits in one screen; filters on one line.
- Discreet burgundy curves in the page background and on the sign-in panel; accent line and chevrons on the sign-in card.
- Menu labels, Team and Settings layouts unchanged (your choice); no search on the sign-in screen.

## 4.0.0 — New visual identity "Corporate Dark + Soft Premium" (13/11/2026)

Same application: functions, menus, screens, routes, data, rights, translations and sign-in unchanged (3.3.0 included).
- Charter in CSS variables: navy #111D2D (menu, navigation, top bar, hero blocks, sign-in panel), burgundy #801F35
  (main buttons, active menu item, accents), background #F3F2EF, white cards, text #172033, muted #737B89, borders
  #E6E7EB, statuses green #15803D / orange #D97706 / red #DC2626 on tinted backgrounds.
- Components: cards 18 px, buttons 11 px with hover / focus / disabled states, fields with a discreet burgundy focus,
  sober tables with header band and row hover, softer dialogs, transitions 180 ms; dark theme kept.
- Icons: Lucide (same places, same meaning).
- Side menu: original Auxiliar Conservera logo added in the brand zone; My Time Keeper logo kept at the top.
- Theme colour of the browser / installed app: navy.
- Exported and printed documents keep their former colours (not part of the screens).

## 3.3.0 — Presentation, accesses, quick sign-in (13/11/2026)

- **Presentation at the first sign-in** (computer, tablet, phone): 7 short steps, the same for everybody, can be
  skipped, seen again from Settings → Preferences → "See the presentation again". Every account sees it once after
  the update.
- **Accesses like the other apps**, asked only on a tap: notifications (people who clock), protected data
  (the browser does not erase the data when space is lacking), installation of the app. Card "Accesses of the app" in
  Settings → Preferences (now shown to every account); the former "Enable notifications" button moved there.
- **Quick sign-in on this device** (Settings → Profile): 4-digit PIN code and fingerprint / face (Windows Hello,
  Touch ID, Face ID, Android). Current password asked; 5 wrong PINs remove the PIN; the password stays possible;
  a reset by a manager removes both. Fingerprint only through an https address.
- Not done: **location** (needs a decision, see the open points).
- New files `js/welcome.js`, `js/quick-unlock.js`, `tests/quick.js`; `CACHE_VERSION` `acp-v30`.

## 3.2.0 — Personal workspace (13/11/2026)

Display only: no change to hours, clocking, leave, validation, rights, accounts, sign-in, reports, imports / exports,
backups or data.
- **Settings → My workspace** (new tab, every account), "Customise my workspace": theme, menu position (left / right
  only), start page, menu tabs, dashboard blocks and widgets, reset of the dashboard layout and of the whole
  presentation.
- **Menu tabs**: drag and drop by the handle (mouse, touch, keyboard arrows), up / down buttons kept, show / hide,
  default order. Hiding a tab removes nothing and changes no right (3.1 behaviour kept).
- **Dashboard**: each block and widget can be moved (drag and drop), hidden / shown and resized (1/4, 1/3, 1/2, 2/3,
  full width, depending on what its content accepts), from Settings or directly on the dashboard with **Customise**.
  Original layout unchanged until the person changes it (12-column grid with the same widths; the 2/3 + 1/3 rows are
  about 6 px different).
- **Saved per person** with his settings (`dashLayout`), found again after sign-out, refresh or closing the browser;
  never shared; validated in personal and full backups; data from 3.1 opens with the original layout.
- **Preferences** tab: keeps the reminders and the absence for replacements; shown only to the accounts concerned.
- New file `js/layout.js`; `CACHE_VERSION` `acp-v29`.

## 3.1.1 — Source code in English (13/11/2026)

No change in behaviour or appearance.
- Documentation translated into English: `README.md`, `ARCHITECTURE.md`, `CHANGELOG.md` (formerly
  `CHANGELOG_V2.7.md`), `MANUAL_TESTS.md` (formerly `TESTS_MANUELS.md`), `tests/README.md`.
- Automated tests: comments, check labels and sample texts in English (the expected **French screen texts** stay,
  since those tests check the French interface).
- Leave counting rule: stored values `"ouvres"` / `"ouvrables"` renamed `"monFri"` / `"monSat"`; data saved by
  3.1.0 is converted automatically on load.
- `ARCHITECTURE.md`: permission table regenerated from `js/permissions.js` (it still showed the 2.8 matrix).
- What stays in French on purpose, see `ARCHITECTURE.md` § 11.

## 3.1.0 — Feedback from the test of 12/11/2026

1. **"Undo" countdown (10 s)**: the banner is no longer rebuilt every second (it blinked); only the figure and the bar
   change, and it disappears at 0.
2. **Home work**: normal timer clocking, like the other activities. The fixed day (one tap) becomes an employer rule,
   off by default ("Fixed home day"). Clocking can no longer start on top of hours already recorded (declared day,
   import). Still available as rules: 7 h maximum per home day and goal reduced by 0 h 48 per home day.
3. **Leave counted Monday → Friday** (French "jours ouvrés"): a week = 5 days, 25 days a year (25 ÷ 12 a month),
   equivalent to 30 days counted Monday → Saturday. Rule "Leave counting" (Mon–Fri / Mon–Sat). Saturdays, Sundays and
   public holidays are neither counted nor drawn.
4. **Calendar**: one line per person and per week (continuous band), round badge with the person's initials and
   colour, background = absence type, holiday name next to the day number, own colour for "Training".
5. **Display preferences (every account)**: automatic / light / dark theme, menu on the left or on the right (bottom
   bar on tablet and phone), order and hiding of the tabs (dashboard and settings always visible; rights unchanged).

## 3.0.1 — Feedback from the test "Alexandre's leave → Enrique's validation" (12/11/2026)

1. Calendar: a leave is drawn and counted only on working days (Monday → Saturday at that time), never on Sundays
   nor public holidays.
2. Notifications: the whole message is clickable and opens the page concerned (validation, my requests, timesheet,
   rights…), for every account; it is marked as read.
3. Team lead dashboard, "Next week": day and date on two aligned lines, one coloured bar per day of absence, Sundays
   and holidays greyed out.
4. Validation tab: leave and absences to decide are shown with the weeks; the menu counter includes them.
5. "New request" button replaced by a "+" (the type is chosen in the form).
6. A waiting request is clearly visible to the managers (tinted background + dashed border): preview before deciding.

## 3.0.0 — MY TIME KEEPER: HIERARCHY, REGISTER "OK", LEAVE, ACCOUNT (10/11/2026)

Starting point: 2.9.1 (2,895 checks). Decisions: 45-point questionnaire and the managers' register "2026 – OK"
(10/11/2026). Points still open are **rules** set to the proposed default, editable by the managers
(Settings › Rules); every change is announced to the technicians.

**Name and logo**: "My Time Keeper", black and white clock icon with red hands, Auxiliar Conservera logo unchanged as
a badge and as the signature on the sign-in screen. The data key (`acp_data_v5`) and the backup identifier do not
change: no data lost.

**Hierarchy**: people only see the people below them (quality manager and director see each other); a technician
sees nobody. The team lead no longer requests leave for himself, nor do the quality manager and the director; he
validates his technicians' leave (the first validation among team lead, quality, director is final — rule 10.1) and
sees their balances (Balances tab). New "IT department" role: accounts, rights, backups, no access to hours or leave.
Replacements: team lead away → quality / director lock directly; quality and director away → the team lead's
validation is final ("My absence" in Preferences). The team lead can ask for a locked week to be unlocked.

**Hours — register "OK" method (default)**: credited day 7.8 h (39 ÷ 5) Monday → Friday; every hour above 39 h valued
× 1.25 (night 25 % and holiday 50 % premiums added first); a week under 39 h = 0; weeks 22 to 39: overtime **paid**
("To pay" counter), the rest banked as time off; time off taken recorded apart; Sunday + 100 % in a separate counter
(art. 146 of the metal industry agreement); urgent work during leave: paid + 50 %, outside the value of the week.
Checked week by week against the register (45 weeks, 43 identical, 2 differences caused by the register).
The 2.9.1 method (countdown) stays available as a rule.

**Leave**: 2.5 days a month from May to May, days Monday → Saturday, half days, notice periods (1 day → 2 days,
2 to 5 days → 1 week, > 5 days → 2 weeks; request flagged, or refused depending on the rule), cancellation of an
approved leave on request, overlap flagged to the managers, balance exceeded flagged, carry-over of the previous
period on request and validation, new types (justified absence, family event, training, other with a mandatory
comment). The reason of a justified absence is only visible with the "sensitive absences" right.

**Account**: "My preferences" for everyone (start page), sign-out after 15 min of inactivity, account deletion request
to the managers, export of one's own data (Backup tab).

**Reports**: "To pay" column (summer + urgent work), "Result" = time off.

⚠️ Good to know: with the register method, overtime from June to September is paid; the time off taken (117 h for
Alexandre in 2026) is deducted from the rest of the year — his time-off counter is therefore negative (−33 h on
08/11/2026). This is a direct consequence of the register; to be confirmed by the managers.

## 2.9.1 — Adjustments after testing (10/11/2026)

- Even spacing: a single rhythm (1.1 rem) between all blocks and inside grids; cards of the same row have the same
  height. Technician dashboard reorganised: My week | My requests, then Validation | Summary, then Activity. Menu:
  same height for every tab, hover only with a mouse.
- Sign-in: no role shown in the list of profiles; the "first sign-in" label only for technicians (same in the team
  for "no password yet"). Once signed in, the status in the company (role, job, sections) is shown under "Hello".
- Reports: team lead and managers choose several technicians (multiple choice, limited to their sections); one chosen
  = month by month, several = one row each; chart and exports follow the choice.

## 2.9.0 — DESIGN OVERHAUL, WEEK VALIDATION, CLOCKING SAFEGUARDS (10/11/2026)

Starting point: 2.8.0-beta.6 (2,450 checks passing).

**Design (mock-up approved on 10/11/2026)**: dark side menu, "hero" blocks, progress rings, sparklines, week bars per
activity, one icon per activity, avatars with live status, red counters in the menu, two-panel sign-in, dark mode,
embedded fonts. Bottom tab navigation on tablet and phone (< 900 px) — fixes the missing navigation between 480 and
899 px.

**Dashboards per profile**: technician, team lead, quality manager, director (see ARCHITECTURE § 9).

**Clocking**: client → activity → start in a single block; favourite and recent clients; "Undo" 10 s after each
action; 10 s countdown before 21:00 (no answer: departure at 21:00 and flagged); leave / time-off status read from the
calendar; urgent work possible during a day off (day still counted + hours with a 50 % premium).

**Week validation**: sent by the technician, validated by the team lead, locked by quality OR director, returned with
a comment, "Validation" page, visual follow-up showing who decided. The previous week must be sent before clocking.
A locked week cannot be modified.

**Rule changed**: a day of leave / time off that was worked stays credited and counted (before: not credited, not
taken). New rules `absenceWorkedRate` (50 %), `undoSeconds`, `nightCountdown`, `weekClosureRequired`.

**Reports**: month-by-month chart. **Team**: progress of the week and validation state per person.
**Calendar**: names of public holidays, holidays hatched (no longer confused with the active tab colour).

**Tests**: new suite `tests/week-clock.js` (68 checks); interface journeys added (closing, undo, validation by the
team lead then the director); engine tests updated for the new rule.
Total: **2,892 checks, 0 failures** (Excel register not provided: suite skipped).

**Open decisions**: compliance thresholds (10 h / 48 h / 11 h / meal after 6 h / clocking open 16 h).

## 2.8.0-beta.6 — CLEAN-UP, BATCH 1: backups and data integrity (10/11/2026)

Starting point: 2.8.0-beta.5 (original copy kept), reproducible initial state: 2,346 checks passing.

**Anomaly C1 fixed** (critical) — first reproduced by a test on the original code: a modified personal backup raised the
"taken" leave balance from 0 to 9 days, added an entry and a shared client, without any trace.
- **Personal** restore limited to personal settings; entries, requests, balances and clients of the file are never
  written (they are counted and reported as ignored). Safety copy of the settings before restoring.
- **Full** restore reserved to `backups.manage`, checked in the logic; strict validation of the file (new
  `js/validation.js`); any inconsistent, forged or forbidden data refused; **preview** with no writing before
  restoring; safety copy read back; audit events (author, date, scope, result), refusals included.
- Interface texts fixed: the personal button promised to "replace ALL data".
- No design change (same components, same styles).

**Tests**: new suite `tests/backup-security.js` (74 checks: injection of approved leave, of an entry, of a client, of
invalid settings; refusal for technician, team lead, director; 14 forged full files; preview; safety copy; audit trail)
+ interface scenarios (preview, refusal without confirmation, technician restore) + check on the real register data
(no false positive). **Counter-test**: three protections switched off one by one, each time detected. Suite stabilised
by 30 consecutive runs. Total: **2,479 checks, 0 failures** (all run).

**Findings during the batch**
- My first replacement in `page-admin-panels.js` duplicated code (marker present twice): detected by the syntax check,
  file redone from the original.
- One test was unstable (order of audit events with the same millisecond): made order-independent. To handle in the
  "audit" batch: add a sequence number for a deterministic order.
- The v3 migration test data was unrealistic (decision without a date): completed as the real 2.7 wrote it (checked
  in the 2.7 code: `decidedBy` and `decidedAt` together, `imported: true` for imported history).
- `Store.testRestore` is kept (alias of `previewRestore`) for the existing screens and tests.

**Documented limit**: a manager with `backups.manage` can restore *consistent* data he forged himself; the traceability
(audit trail, safety copy) makes it detectable, not preventable.

## 2.8.0-beta.5 — IN PROGRESS ("evolution per profile" mission, 06/11/2026)

**Permission matrix and profiles**
- New matrix (names of the mission: `timeclock.*`, `leave.*`, `employees.*`, `reports.*`, `settings.*`,
  `permissions.*`, `backups.manage`, `audit.view`); full table in `ARCHITECTURE.md`.
- Four roles: technician, team lead, **quality manager** (Yann Lefloc'h), **director** (Jérémie Augé).
  Quality = control, corrections, settings, backups; director = steering, consulting settings and corrections. Both:
  accounts, rights, global view, leave decision (either one), exports, audit trail; each can ask the other for a
  missing right.
- Perimeter: a global permission only works with "all sections".
- No payroll module (decision of 06/11/2026): no `payroll.*` permissions.
- Settings and clients viewable **read-only** with `settings.view`.
- Error report: `timeclock.report_issue` for oneself, `timeclock.correction.request` for a technician of the perimeter.
- Full backups under `backups.manage`, separate from account management.
- "New employee": four roles and choice of the sections at creation.
- **Migration v4 → v5**: verified copy, roles converted (Yann → quality, Jérémie → director, other administrator →
  quality), individual rights and access requests renamed (no right lost), audit trail.
- Defects fixed: the director could not request a right; an "admin" value sent by an old screen or an old backup was
  silently ignored (now converted to "quality").

**Two-step leave circuit**
- Statuses: draft, waiting for the team lead's opinion, favourable opinion, unfavourable opinion, waiting for the final
  decision, approved, refused, cancelled. Every step is stored (who, when, from / to, comment) and traced.
- The team lead gives an opinion (comment mandatory if unfavourable or if he asks for a change) on the requests of the
  employees of his perimeter; he does not decide. The final decision belongs to the quality manager or the director
  (either one); a reason is mandatory for a refusal. The decider must be the signed-in person.
- Exception: deciding without the team lead's opinion needs a justification, kept and displayed. Requests of a team
  lead or a manager go directly to the final decision (never decided by oneself).
- Delegation: temporary right "Decide leave finally" granted through access requests (expires by itself).
- Draft editable then sent; cancellation by the requester before the decision (the request and its history are kept);
  the balance only moves on approval, open requests remaining a forecast.
- Request sheet: steps, team lead's opinion, **conflicts** with the other absences of the perimeter, actions by rights.
- Queue per profile (team lead: To review / Sent on / Decided; managers: To decide / With the team lead / Approved /
  Refused); calendar: open requests dashed, visible within the perimeter.
- Notifications at every step (team lead, managers, requester). Old "pending" requests → "waiting for the team lead's
  opinion".
- Defects fixed: the CSV leave import was still shown to technicians while importing nothing (regression of beta.3);
  a team lead would have given his opinion on the managers' leave; leave under review would have shown as approved in
  the calendar; notifications showed a code instead of the leave type.
- Tests made independent of the current date (register, timesheet).

**Remaining for this mission**: anomaly register (status, owner, resolution, filters), hours summary for accounting
(weekly, monthly, yearly, export, history of sendings), "control" and "director" dashboards, reports per period,
section, client and activity.

## 2.8.0-beta.4 — INTERMEDIATE version (06/11/2026)

**Team lead dashboard** (defect reported on 06/11/2026)
- The dashboard chose its view only from the "manage accounts" right: the team lead got the technician view (unusable
  "Clock" button, 39 h countdown, invitation to enter a hire date he can no longer change). The view now follows the
  permissions.
- **Team view** (team lead and managers), **limited to the sections** of the signed-in person: present / on break /
  off / on leave; "My technicians" table (live status, hours of the day, week done / goal, result, last entry, open
  error reports); "To look at" (leave waiting and error reports); team hours; overtime; activity; month summary per
  technician. The managers decide; the team lead follows (reminder shown) and has no "Decide" button.
- The team lead sees the error reports of his perimeter (read only).
- Disabled accounts are not shown.
- "Clock" button shown only for an account allowed to clock; message "hire date to be entered by a manager" for the
  others.

## 2.8.0-beta.3 — INTERMEDIATE version (06/11/2026)

**Clocking corrections reserved to the managers** (request of 06/11/2026)
- Technician: no more correction, addition, deletion or import; **"Report an error"** button on every day and every
  anomaly (description sent to the managers, follow-up "Pending / Corrected / Refused"). Live clocking (arrival, break,
  departure, Home) is unchanged.
- Team lead: consults and can report an error for a person of his sections; does not correct.
- Managers: correct from **Team → file → timesheet**; import a technician's register from his file (the import writes
  into the technician's data); every import is traced.
- **Day correction window**: a single form for arrival, departure, **meal** (start / end), activity, client, line and
  note; live summary "clocked − meal = day"; **mandatory reason**; name of the person concerned; reminder of the
  previous corrections.
- Saved as clean pieces (activity · meal · activity): an old meal **included** in the work (not deducted) is rebuilt
  correctly. Original values kept, a single audit event, employee notified, error reports of the day closed
  automatically.
- New explicit anomaly: "Meal included in the activity: it is not deducted from the day (to correct)".

**Security defects fixed** (checks added in the logic, not only in the screens)
- Reading another account's data temporarily replaced the signed-in user: rights checks and the author in the audit
  trail became those of the person consulted. Actor / subject separated.
- A new request accepted an "approved" status given by the caller: every request is now created "pending"; approved
  history (register import) is reserved to the managers.
- Shared clients could be created, changed or deleted by any account: reserved to the managers.
- Imports announced entries as imported even when they were refused: what is really saved is counted.

## 2.8.0-beta.2 — INTERMEDIATE version (06/11/2026)

**Clocking categories** (request of 05/11/2026): buttons **Work, Home, Meeting, Travel, Meal**, in that order.
- "Home" replaces the separate "Home work" button: same fixed day in one tap (7 h + meal, 35 h basis).
- "Lunch" becomes "Meal" (4 languages; Spanish agreements fixed).
- Break stays available through the Break / Resume button of the top card.
- "Other" is no longer offered; existing "Other" entries stay visible and correctable.
- The **Line** field is removed from the Clock screen only (kept in Clients, corrections, exports); the "move to another
  client" button now only compares the client.

## 2.8.0-beta.1 — INTERMEDIATE version (05/11/2026)

Delivered on request, before the end of the mission. Everything listed under "Done" is implemented and tested; the
"Still to do" part is **not** available yet.

### Done

**Foundations**
- `js/storage-adapter.js`: the only file accessing the browser storage (replaceable later by an API).
- Data schema **v4**. Automatic migration from v1, v2 and **v3 (2.7 data)**: safety copy **read back and compared**,
  migration to a new key (old data never rewritten), integrity check, report written to the audit trail.
- Device identifier (`deviceId`) and stable identifiers, for a future synchronisation (not developed).

**Roles, permissions, sections**
- `js/permissions.js`: central module, 20 permissions, default rights per role, permanent or temporary individual rights
  (expiry checked at every check, even if the app stayed closed), revocation.
- Checks **in the business logic** (`store.js`), not only by hiding buttons.
- Roles: technician, team lead, administrator. Role, sections, account status and clocking obligation are separate
  fields; no rule depends on a person's name.
- Reference accounts: Alexandre Machado (technician, South), Damien Morvan (technician, North) — clocking mandatory;
  Enrique Soler (team lead, North + South); Yann Lefloc'h (Quality Manager) and Jérémie Augé (Sales Manager France &
  CEO), administrators with identical rights, all sections. Clocking off by default for Enrique, Yann and Jérémie,
  can be turned on account by account.
- Safeguards: nobody grants himself rights nor approves his own request; nobody disables nor demotes himself; never
  zero active administrator. The two managers manage each other without blocking.
- North and South sections, can be created and renamed; assignments in each person's file.
- Menus and tabs computed from the permissions.

**Access requests**: mandatory reason, temporary or permanent, approval / refusal / request for details / other
justified period, "expired" and "revoked" statuses, notification of the requester and the managers.

**Audit trail**: every important action (sign-ins, accounts, roles, rights, access requests, settings, sections,
backups, imports, exports, migrations) with author, date, old and new value, reason. Screen with search by user,
period, action type and text; values shown in plain language; CSV and JSON export.

**Internal notifications**: bell with the number of unread items (computer and phone), list, mark as read.

**Backups**: **full** backup (every account) with manifest and checksum; **check on a copy** in memory, with no
writing; restore preceded by a verified safety copy; storage use measured, warning above 80 %, management of the
safety copies.

**Leave**: acquisition changed to **2.5 days per full month** (30 days a year).

**Home work** (information of 05/11/2026), renamed **Home** in beta.2: one tap records the day (home + meal);
**7 h maximum**, no night hours; day on the **35 h basis** (the week goal loses 0 h 48 per home work day); refused
if the day already holds other entries; declared directly, traced; every value editable (Time rules).

**Tests**: `tests/` folder in the project, single launcher `node tests/run-all.js` (1,941 checks at that version).

### Defects fixed during these steps
- Administrators received the right to clock by default (contrary to the decision of 05/11): fixed.
- Account sorting only knew two roles: fixed.
- A damaged backup (emptied content) passed the check: manifest and checksum added.
- The audit trail showed unreadable technical values: values translated.
- The Time rules screen still offered "25 days a year", a rule removed by schema v4 (change silently ignored): replaced
  by "2.5 days a month".
- A "Synchronisation" box suggested a synchronisation between devices: removed.
- The README claimed the app did not work by double-clicking `index.html`: wrong, checked and fixed.

### Still to do at that time (next steps of the mission)
1. Two-step leave validation — done in beta.5, simplified to a single decision in 3.0.
2. Leave counting and movement journal — counting rule settled in 3.1 (Monday → Friday).
3. Absence categories and half days — done in 3.0.
4. 39 h / 169 h engine: separate display of the monthly contractual time (169 h = 151.67 h + 17.33 h) and of the
   time actually clocked.
5. Clocking: additional checks (forgotten departure over several days, abnormal break, incomplete day).
6. Payroll preparation exports and documented adaptation layer.
7. Complete final documentation.

### Business parameters to confirm (HR / payroll) at that time
- Value of a credited day — settled in 3.0 (7.8 h, register "OK").
- Public holiday on a Saturday or Sunday — settled in 3.0 (not credited, register "OK").
- Travel time counted as working time (as in the register).
- Carry-over, acquisition period, rounding — period and carry-over settled in 3.0 (May → May, on request).
- Short breaks counted or not (rule, off by default).
