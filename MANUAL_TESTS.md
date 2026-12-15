# Manual test scenarios — 4.7.1

To run in the interface, with the **five accounts**, to check that the rights are **really applied** (not only the
menus). Tick each line; note any difference with a screenshot. Labels are given as shown in the **English**
interface (language selector on the sign-in screen).

## Preparation

1. Open `index.html` by double-click in Chrome or Edge (nothing to install).
2. Settings → Backup: if data already exists, **export a full backup** before starting (signed in as Yann or Jérémie).
3. At the first sign-in of each account, choose a password (6 characters minimum) and write it down.

## A. Alexandre Machado — technician, South, mandatory clocking

| # | Action | Expected result | OK |
|---|---|---|---|
| A1 | Sign in | Menu: Dashboard, Clocking, Leave & absences, Reports, Settings. **No** Team | ☐ |
| A1b | First sign-in | Welcome (name, role, 3 lines) → quick tour (phone: step "Your account" on the ⋯ button, titles not doubled) → accesses (3 rows) → quick sign-in (button "Later", "Continue" once a code is saved) → "You are ready" → full tour by chapters. "Skip" closes at any step; nothing comes back at the next sign-in. Check on a real iPhone and a real Android | ☐ |
| A1c | Last step → Allow notifications, protected data, install (https address) | The browser asks; the state becomes "On" | ☐ |
| A1d | Profile → Quick sign-in: PIN 1234 | Refused (too simple); 2580 accepted with the current password | ☐ |
| A1e | Sign out, pick Alexandre | PIN screen; signed in at the 4th digit; "Use my password" works | ☐ |
| A1f | 5 wrong PINs | PIN removed, password asked | ☐ |
| A1g | Phone / laptop with fingerprint or Windows Hello (https): activate, sign out, "Use my fingerprint" | Signed in after the fingerprint | ☐ |
| A1h | Sign-in: type the password with the mouse on the on-screen keyboard (ABC, ⇧, 123, erase), then with the keyboard | Both work; Tab goes from the field to "Sign in" | ☐ |
| A2 | Type `#team` in the address bar | Sent back to the dashboard | ☐ |
| A3 | Clocking → arrival, wait 1 min, Break, Resume, Clock out | Correct status at each step; today's journal up to date; "Undo" banner with a steady 10 s countdown | ☐ |
| A3b | Activity card | Buttons exactly: Work, Home, Meeting, Travel, Meal; Client field, **no** Line field | ☐ |
| A4 | Home | Starts a timer like the other activities (rule "Fixed home day" off by default) | ☐ |
| A5 | (Yann turns "Fixed home day" on) Home on a day with no entry | Day 08:00–12:00 + meal + 13:00–16:00; Alexandre notified of the rule change | ☐ |
| A6 | Home a 2nd time the same day | Refused: "A day at home is already recorded today." | ☐ |
| A7 | Leave & absences → "+" | Request "Waiting for the final decision", shown dashed in the calendar | ☐ |
| A8 | Calendar | Sees only his own absences (rule "Leave calendar for technicians" = only their own) | ☐ |
| A8b | "+" → Save as draft, reopen it, change it, Send the request | Enrique, Yann and Jérémie notified | ☐ |
| A8c | Cancel a request not decided yet | Status "Cancelled", history kept | ☐ |
| A8d | A one-day request | Duration choice: full day / morning / afternoon (0.5 day) | ☐ |
| A8e | A request for tomorrow | Yellow notice-period banner; the deciders receive "late request" | ☐ |
| A9 | Settings | Groups: My account, Data (Backup), Library. **No** Time rules, Audit trail, Rights. My account = one page with four markers (Profile, Security, My workspace, Preferences) that stay under the top bar; a tap scrolls to the section (4.7.44) | ☐ |
| A9b | My workspace → My tabs: drag Reports up by its handle, untick Leave & absences | Menu reordered; Dashboard and Settings cannot be unticked; `#leave` still opens | ☐ |
| A9c | My workspace → Menu position: right; Theme: dark | Menu on the right on a computer, bottom bar on a phone; dark theme | ☐ |
| A9d | Dashboard → Customise: drag a tile, make "My week" wider (+), hide a tile (eye), Done | Order, width and hidden tile kept; nothing else changes (hours, balance) | ☐ |
| A9e | Sign out, close the browser, reopen, sign in | Same menu, theme and dashboard as left | ☐ |
| A9f | Phone or tablet: Customise, drag a block by its handle with the finger | Block moved, the page does not scroll during the drag | ☐ |
| A9g | My workspace → Reset my presentation | Theme automatic, menu on the left, default tabs and dashboard | ☐ |
| A10 | My account > Profile | Job title and section "Sud" shown; hire date cannot be changed | ☐ |
| A11 | Timesheet → open a day | **No** ✎ button, nor "Add", nor "Import"; "Report an error" button | ☐ |
| A12 | Report an error (e.g. "real departure 17:30") | Report sent; error reports card: Pending | ☐ |
| A13 | Settings → Backup → download a backup, open it in an editor, add a request with `"status": "approved"` and change a setting, then restore my settings | Only the setting changes; message "Settings restored (1). Ignored…"; **no leave added**, balance unchanged | ☐ |
| A14 | Same tab | No full backup nor full restore button | ☐ |

## B. Damien Morvan — technician, North

| # | Action | Expected result | OK |
|---|---|---|---|
| B1 | Sign in | Same menu as Alexandre | ☐ |
| B2 | Reports | Only his own hours; no employee choice | ☐ |
| B3 | Calendar | Does not show Alexandre's absences | ☐ |
| B4 | Dashboard (after A9d) | Damien's dashboard is the original one: arrangements are personal | ☐ |

## C. Enrique Soler — team lead, North + South, clocking not mandatory

| # | Action | Expected result | OK |
|---|---|---|---|
| C1 | Sign in | Menu: Dashboard, Validation, Leave & absences, Team, Reports, Settings. **No** Clocking | ☐ |
| C1a | Dashboard → "Team shown": Sud, then Alexandre, then whole team | Figures and lists follow; the names counted are written under the filter | ☐ |
| C1b | Dashboard | "My technicians": Alexandre (Sud) and Damien (Nord) with status, hours, week, result, reports; "To look at": leave to decide and reports; "Next week" grid | ☐ |
| C1c | (Yann removes the Sud section from Enrique) then Enrique's dashboard | Alexandre no longer shown | ☐ |
| C1d | Team, calendar, reports | Never shows Yann nor Jérémie | ☐ |
| C2 | Team → Alexandre's file | **Read-only** (greyed fields), no "New employee" button | ☐ |
| C3 | Settings | No Time rules, Sections, Audit trail tabs | ☐ |
| C4 | Settings → Rights & access → ask for a temporary right **without a reason** | Refused: reason mandatory | ☐ |
| C5 | Same request with a reason | Request sent; status Pending | ☐ |
| C6 | Validation → leave to decide → Alexandre's request | Approve / Reject buttons; flags shown (late, overlap, balance exceeded) | ☐ |
| C6b | Reject **without a comment** | Refused: comment mandatory | ☐ |
| C6c | Leave & absences | No "+" button; Balances tab with Alexandre and Damien | ☐ |
| C7 | Validation → a week sent by Alexandre → Validate and pass on | Status "validated by Enrique", Yann and Jérémie notified | ☐ |
| C8 | A locked week → Ask to unlock (with a reason) | Yann and Jérémie notified | ☐ |

## D. Yann Lefloc'h — Quality Manager, administrator

| # | Action | Expected result | OK |
|---|---|---|---|
| D1 | Sign in | Bell: notifications (Enrique's access request…); clicking a message opens the page concerned | ☐ |
| D2 | Rights & access → grant Enrique's request with a shorter period, **without a comment** | Refused: comment mandatory | ☐ |
| D3 | Same with a comment | Approved; Enrique notified; the right appears in his file with its end date | ☐ |
| D4 | Team → Jérémie's file: change his job title, disable him, enable him | Everything works (no blocking between managers) | ☐ |
| D5 | His own file: change his role or disable himself | Impossible | ☐ |
| D6 | Team → Enrique's file → grant "Clock own hours" | Enrique sees the Clocking menu at his next sign-in | ☐ |
| D7 | Settings → Sections: create "Centre", **Edit** it: tick Damien, Validate | Shown in Damien's file; "Delete" disabled while someone is attached | ☐ |
| D7b | Sections: Edit "Centre", untick Damien, Validate, then Delete | Section removed; "Section deleted" in the audit trail | ☐ |
| D8 | Audit trail: filter by user "Enrique", by type "Access requests", by period | Matching rows; old / new values readable; reason shown | ☐ |
| D9 | Audit trail → CSV | File downloaded; an "Export" event appears in the audit trail | ☐ |
| D10 | Backup → export the full backup, then check a backup with this file | The check reports the file as restorable with nothing missing; current data unchanged | ☐ |
| D11 | Open the backup file in an editor, change a figure, then check it | "Checksum" anomaly detected | ☐ |
| D12 | Backup → storage space | Percentage shown; list of safety copies | ☐ |
| D12b | Full backup → restore a full backup with a healthy file | **Preview** (current / file / after counters, accounts, rules, approved leave) then confirmation; refuse the confirmation | ☐ |
| D12c | Same with a file where an "approved" request without a decider was added | "Refused data (1)"; **no confirmation** offered; "Restore refused" event in the audit trail | ☐ |
| D12d | Restore the healthy file after a change | Data replaced; safety copy named in the message; "Backup restored" event (author, result) | ☐ |
| D13 | Bell | Notification of Alexandre's error report (A12) | ☐ |
| D14 | Team → Alexandre's file → timesheet → reported day → ✎ | A single window: arrival, departure, meal, activity; summary "clocked − meal = day" | ☐ |
| D15 | Save **without a reason** | Refused: reason mandatory | ☐ |
| D16 | With a reason | Day corrected (activity · meal · activity); report "Corrected"; Alexandre notified; audit trail: before / after / reason | ☐ |
| D17 | An old day with the meal included in the work | "To check": meal included in the activity, not deducted; after correction, the meal is deducted | ☐ |
| D18 | Alexandre's file → import the Excel register | Imported into **Alexandre's** data; "Import" event in the audit trail | ☐ |
| D19 | Time rules → **Edit the rules** → change a rule (e.g. notice period for 2 to 5 days: 7 → 10) → **Validate** | Message "1 change saved"; audit trail shows the rule by its name, 7 → 10; the technicians receive "changed the team rules: … 7 → 10" | ☐ |
| D19b | Time rules → Edit → change → Cancel | Nothing changed | ☐ |
| D20 | Reports of a technician hired in the year (e.g. 04/05) | Nothing counted before the hire date (no credited holiday, no goal); note "Hours counted from the hire date" | ☐ |

## E. Jérémie Augé — Sales Manager France & CEO, administrator

| # | Action | Expected result | OK |
|---|---|---|---|
| E1 | Sign in | Profile: "Responsable Commercial France & PDG"; Time rules editable (Edit / Validate), corrections, backups: same rights as Yann (4.1.6) | ☐ |
| E2 | Yann's file: reset his password | Yann must choose a new one at his next sign-in | ☐ |
| E3 | Rights & access: revoke the right granted to Enrique (with a reason) | Status "Revoked"; Enrique notified; the right disappears | ☐ |
| E4 | Validation → a week validated by Enrique → Lock | Locked; the flow shows who decided | ☐ |
| E5 | Leave → To decide → a request of Alexandre → Approve | Approved; Alexandre notified; balance updated | ☐ |
| E5b | Reject a request **without a reason** | Refused: reason mandatory | ☐ |
| E6 | Preferences → My absence (today's dates), then Enrique validates a week | The team lead's validation locks the week directly; Jérémie informed | ☐ |

## F. Cross-checks

| # | Action | Expected result | OK |
|---|---|---|---|
| F1 | Change the language (FR, EN, ES, DE) on every screen | No missing text, no "{variable}" visible | ☐ |
| F2 | Close the browser, reopen `index.html` | Data kept; sign-in asked again | ☐ |
| F3 | Phone (when served by a web server) | Dark top bar, tabs at the bottom, bell visible | ☐ |
| F4 | Leave no action for 15 min | Back to the sign-in screen | ☐ |
| F5 | Calendar with several absences | One band per person, initials badge, background = type, holiday name next to the day; no leave drawn on Saturday, Sunday or a holiday | ☐ |

## G. Forgotten password (4.3)

| # | Action | Expected result | OK |
|---|---|---|---|
| G1 | Sign-in → Alexandre → **Forgot your password?** | Two options; request sent to Enrique, Yann, Jérémie; e-mail / SMS buttons greyed (server) | ☐ |
| G2 | **Send the request**, then open it again | "Request sent on …"; no second request | ☐ |
| G3 | Sign in as Enrique → bell | "Alexandre … asks to unlock the account"; click → Alexandre's file with the banner | ☐ |
| G4 | Enrique → **Reset the password** | Message; Yann and Jérémie notified; Alexandre chooses a new password at sign-in, then sees "reset by Enrique Soler" | ☐ |
| G5 | Enrique opens Yann's or Jérémie's file | Not listed (never upwards); no reset possible | ☐ |
| G6 | Settings → Profile → e-mail "abc" | "Invalid e-mail address"; a valid address is saved | ☐ |

## H. Reports and dashboard (4.4)

| # | Action | Expected result | OK |
|---|---|---|---|
| H1 | Reports → **Export** | Window: PDF / Excel, parts, language; nothing exported before "Export" | ☐ |
| H2 | PDF, all parts, "with the detail of the weeks" | Logo, technician band, indicators, hours to pay, time off, chart; months followed by their weeks; total in burgundy; page n / N | ☐ |
| H3 | Same in **Español** | Document in Spanish; the app stays in French | ☐ |
| H4 | Excel with the weeks | One sheet per part; weeks folded under each month with "+" | ☐ |
| H5 | Yann: whole team, "Team table only" | One page: one line per technician + total | ☐ |
| H6 | Alexandre's dashboard after clocking | "Clocking saved at hh:mm", badge of the day, My calendar with a dot on clocked days; "Request leave" opens the request | ☐ |
| H7 | User menu (name at the top right) → **Mode sombre**, then **Mode clair** | Whole app switches; the choice stays after closing / reopening | ☐ |
| H8 | Report with the weeks, for a technician whose register was imported | Imported weeks show "Import Excel" next to their state | ☐ |

## I. Annual target (4.5)

| # | Action | Expected result | OK |
|---|---|---|---|
| I1 | Yann → Team → Alexandre: hire date 04/05/2026, no contract | "Target 2026: 1 344 h 36 (calendar-day prorata)" | ☐ |
| I2 | Add a contract change (35 h from 01/07) | Hours / month 151 h 40; target lowered from July | ☐ |
| I3 | Leaving date 30/06 | Target stops on 30/06 | ☐ |
| I4 | Report January → November, PDF | Band: valued / target, % done, target at the end, ahead / behind, remaining; recovery balance | ☐ |
| I5 | Alexandre's dashboard | Block "Annual target" = the report figures | ☐ |
| I6 | Clock → Training | Training clocked like an activity, counted as working time | ☐ |

## J. 4.5.1 — Excel register import with pre-validation

1. As Yann: Team → Alexandre → Timesheet → Import → choose the register file.
2. Expected: the sheet list (if several sheets), then "Import preview": period, 4 boxes, table month by month, days to
   check grouped by reason. The timesheet is unchanged.
3. Change the sheet in the list: the preview is recomputed. "Cancel": nothing is imported.
4. "Validate the import": the green sentence "Last Excel import: … by Yann Lefloc'h" appears and stays after reloading.
5. Import the same file again: "Nothing new to import", the "Validate the import" button is disabled.

## K. 4.6.0 — "Clockings" page and steering explanations

1. As Yann (or Enrique, Jérémie): Team → "Clockings" (4.7: no separate menu entry); as Alexandre (technician): absent.
2. Week view: one row per technician, 7 day cells, total, result, state of the week. A running clocking is framed in blue.
3. Click a day: its segments appear below the table; "Open the full timesheet" opens the file on the timesheet tab.
4. "Month": one cell per week; a click opens that week day by day. Section filter: only the technicians of the section.
5. Team → a technician: the file opens on "Timesheet"; "Profile and contract" shows the form, the contract and the rights.
6. As Jérémie, dashboard: click a "Steering" tile — its detail by week and by technician opens, the total equals the
   figure; click its ⓘ — the explanation replaces the detail; a second click closes it.

## L. 4.7.0 — Navigation, state of the app and network

1. Yann: menu Home, To validate, Leave, Team, Reports, then Settings apart. Alexandre: Home, Clock in, Leave, My hours, Settings.
2. To validate: tabs Weeks, Leave, Error reports, History, with a counter when something waits. A leave decision from the
   Leave tab works as before (detail sheet).
3. Team opens on Clockings; Employees shows the list; a file opens on the timesheet, "Profile and contract" next to it.
4. Leave: Alexandre sees "My requests and balances" first; Yann sees Calendar and Balances (no requests to decide here).
5. Settings: 4 groups (My account, Company, Data, Help) and their sub-tabs; Help → Reading the report.
6. Under "My Time Keeper": "Local mode" and "Online" (Wi-Fi / mobile network on a phone that tells it); switch the
   network off: "Offline" in red. On a phone: two dots in the top bar, the gear opens Settings.
7. An old link `#leave/requests` opens To validate → Leave; `#clockings` opens Team → Clockings.

## M. 4.7.1 — Moving dashboard blocks, technician screens

1. Alexandre → Home → Personalise: drag "My calendar" over "Validation of the previous week", wiggle the pointer: the
   blocks swap once, without jumping back and forth. Release: the order is kept after reloading.
2. Out of Personalise: no card stretched with an empty bottom; the holes under short blocks are filled.
3. Clock in: the star is aligned with the client list; favourite / recent clients under the list.
4. Leave → My requests and balances: the current week card shows the figure on one line, "still to work" under it.
5. My hours → This year: the months start at the hiring month (May for Alexandre).

## N. 4.7.2 → 4.7.4 — Clock-in screen, version, data guards
1. Technician, computer: on "Clock in", the clock card and the "My week" card have the same height, no gap.
2. Sign-in screen: the version appears discreetly at the bottom right, in line with the logo (also on a phone).
3. Leave → new request: end date before start date → the message appears; nothing is created.
4. Clock in, then leave the timer running more than 10 h (change the start in a correction) and stop: the segment is
   marked "to check" in the timesheet.
5. Quality manager's dashboard → Compliance: no "Thresholds to confirm…" sentence any more.

## O. 4.7.5 — Alert over 39 h, accesses
1. Technician: clock until the week goes above 39 h (or add worked days in the timesheet with a manager account).
2. On the same device, sign in as the team lead, the quality manager, the director: the bell shows ONE message
   "Attention, the technician … 39 h … day(s) left", in the language of each account.
3. Keep clocking: no second message for the same week; next week, a new one if it happens again.
4. First sign-in of a manager account: last slide shows Notifications, Protected data, Internet, Install.

## P. 4.7.6 — Excel import tag in the hours report
1. As a manager, import an Excel register for a technician (weeks of a past month).
2. My hours / Reports, that month: the row shows "Excel import" (or "Partly Excel import" if some weeks were clocked in the app).
3. Export with the weeks detail (PDF and Excel): imported weeks carry "Excel import" and no "Not sent yet"; the others keep their validation state.
4. The explanatory sentence appears under the table only when something was imported.

## Q. 4.7.7 — Sign-in animation and keypad
1. Computer: click a profile → the others fade, the avatar flies, the card narrows to ~420 px, fields appear one by one. "Switch account" → the list comes back wide.
2. Phone (real): tap the password field → only the digit pad (no system keyboard). Tap "Full keyboard" → the letters keyboard opens; "Number pad" → back.
3. Phone: PIN step → same pad, no system keyboard.
4. System setting "reduce animations" on → the step simply appears.
5. Change the language on the password step → the step is redrawn without animation, card stays narrow.

## R. 4.7.8 — Phone review (dark mode)
1. Sign-in on the phone in dark mode: the digit keys are visible (light round keys); title "Bonjour <first name>" on one line.
2. The language selector shows only "FR" / "EN" / "ES" / "DE" (header and sign-in); the list shows the full names.
3. Home: "Customise" and "Request leave" start at the left, no "Clock" button in the page header.
4. Tap the two dots of the header: a message "Local mode · Online" appears for 4 seconds.
5. Settings → Help → Reference document: the two buttons start at the left.
6. Settings → My account → Current password: the phone no longer shows "No user name" above the keyboard.
7. Remove the old shortcut from the home screen, open the app in the browser, install it again: icon = clock, name "My Time Keeper".
8. Version shown in Settings: 4.7.8.

## X. 4.7.51 — Update on a phone (installed Android app)
1. Publish a new version. Open the installed app, then close it completely and reopen it: it must still show the old version number, with the "new version" message (and the small card).
2. Tap "Install": a bar with a percentage counts to 100 %, then the app reloads on the new version (the confirmation shows for 3 s).
3. Tap "Later" instead, close and reopen the app: still the old version, the small card stays. Settings -> Preferences -> update shows the same state.
4. After the update, switch to airplane mode and reopen the app: it opens from the new copy.
(The first update from 4.7.50 to 4.7.51 still downloads everything at once; the new behaviour starts from the following update.)

## W. 4.7.50 — Library documents on a wide screen
1. Library -> "How the application works, by profile" -> Download, open the .html on a desktop screen (1920 px): the text fills the width in several columns, no empty band on the right.
2. Same file on a phone: one column, no horizontal scroll.
3. Technician: the card lists only the other profiles; the clocking line says "Accueil" or "Pointer".
4. Leave section: "un congé d'1 jour se demande 2 jour(s) avant ..." (no "1 jours").

## V. 4.7.49 — "First sign-in" tag
1. Sign-in screen with accounts that have no password yet: ALL of them (technicians, team lead, quality manager, director, IT) show the tag "première connexion".
2. After an account has chosen its password, its tag disappears.
3. Footer of the sign-in screen: version 4.7.49 (if the old number is still shown, reload the page once: the application keeps its previous version in cache until then).

## U. 4.7.48 — Library document "How the application works, by profile"
1. Settings → Library: the document "How the application works, by profile" is in the family Reference. Open it as a technician: no "Team, reports…" section, no "I'm going on leave", clocking section present.
2. Same document as team lead: "I'm going on leave" present (who it is for, what it is for, the replacement), no clocking. As quality manager / director: the table of all profiles, payment section and the year-end alert.
3. Change a rule (Settings → Time rules: leave notice, campaign weeks): the figures of the document change.
4. Download and Print: every answer of the FAQ is open, logo present. Check on a phone (full-screen reader).
5. The synchronisation note appears in several sections (intro, sign-in, weeks, leave, payment, notifications, data, FAQ).
6. Languages: FR / EN / ES / DE, no "{…}" left, no raw key.

## T. 4.7.47 — New year, unpaid hours, alert to the payment managers
1. Leave board (technician with campaign hours of last year): the Overtime / Sunday figures and "Paid / In progress / To validate" show the year in progress; a line "Still owed from earlier years" appears if last year is not fully paid.
2. From 28/12 to 03/01: an information line explains that S53 stays in the old year and that the new counters start with S1 (Monday).
3. Sign in as the quality manager or the director from 1 December: a notification per technician with hours left to pay (link: his file, Payment tab). Signing in again does not repeat it; it comes back only if the amount changes.
4. Payment tab: "Correct" / "Cancel this payment" still work; after a payment the technician receives the usual notification.
5. Leave > payment tracking (managers): "Inform the technicians" asks a confirmation, then each technician with a balance due receives a notification (check one account); the message says how many were informed.
6. A clocking running over midnight stays whole on its start day (setting "Work after midnight" = start, the default); the running one is not stopped.
7. Version shown in Settings: 4.7.47.

## S. 4.7.46 — Security card, My workspace, tabs on one line
1. Phone (iPhone and Android): Settings, Validation, Leave: the tabs stay on ONE line, same height, nothing cut.
2. Settings > My account > Security: one card "Sign-in and access", one "Current password" field, three tabs on one line (iPhone: "Face ID / Touch ID").
3. Password tab: wrong current password refused; correct one + new password twice = "Password changed", fields emptied.
4. PIN tab: save a code (green dot on the tab, tab stays open); remove it (dot disappears). On a phone over https, the fingerprint / face tab offers the button.
5. No "Sign out" button in Security; sign-out is in the profile menu.
6. My workspace: change the theme, the menu side, hide or move a tab: ONLY the preview changes ("not applied yet"), the app does not move. "Apply" then changes the app; "Cancel" drops the draft. On a phone the preview shows the bottom bar and there is no "Menu position" row.
7. "Menu tabs": chips with a handle and a switch (Home and Settings: no switch); drag a chip, switch another off: the preview follows. "Arrange" opens the dashboard edit mode.
8. "Restore my original layout": fills the preview with the original (theme auto, menu left, tabs, dashboard); "Apply" asks a confirmation and applies it.
9. Library: pick a family, then "All": the first document is highlighted and shown in the preview.
10. Version shown in Settings: 4.7.46; no version tag on the identity card.
11. Computer (wide screen): Security, My workspace (two cards), Rights and access (form | request lists, rights below) and Clients (form | list) show their cards side by side; below 1 100 px (tablet, phone) they stack in one column.


## Y. Relay between managers (4.7.52)
1. Jeremie declares an absence 10 days ahead for 10 days. Log in as Yann, "I'm leaving", dates overlapping: a warning shows the crossing days, Enrique is proposed, 3 actions ticked. Dates not overlapping: nothing shown.
2. "Save and hand over the relay": Enrique gets a notification and a banner; Settings > Rights shows 3 temporary rights ending on the last crossing day. Jeremie is notified.
3. Shorten or cancel Jeremie's absence: the rights shrink or disappear and Enrique is told.
4. "Save without relay": no rights created.
5. Yann, Jeremie and Enrique all away on overlapping days: the last one to save gets a window "No manager present"; an optional contact can be typed; "Warn the technicians" notifies every technician in the app. A technician sees one banner per absent manager and a warning for the uncovered days in Leave. Real e-mail/SMS is not sent (no server yet).

## Z. Tabs, Team buttons, profile card (4.7.54)
1. Settings on a computer: "My account / Company / Data / Library" and the markers "Profile / Security / My workspace / Preferences" are on ONE row; the active marker has a coloured line, no framed box. Scroll down: the row stays at the top and the active marker follows.
2. Same page at tablet width (about 820 px): two tight rows (8 px between them), nothing hidden behind the sticky row. On a phone: the four markers stay under the top bar and a fade shows on the right if they overflow.
3. Company > Time rules: "Edit the rules" is at the right of the sub-tabs row with an "i"; the "i" shows "Rules applied to the whole team. Click "Edit the rules" to change them; nothing is saved until "Validate"." and closes on a click elsewhere. While editing, Restore / Cancel / Validate take the place of the button.
4. Every other tab row (To validate > Weeks / Leave / Error reports / History, Leave, Team > Clockings / Employees): same height and text size, 8 px below. Open a dialog with a selector (Security: Password / PIN / Fingerprint): same scale.
5. Team: with Jeremie, "Import the Excel register" is at the right of the "Clockings / Employees" row; on Employees, "New employee" is next to it. With Enrique only the import. On a phone these are icons (touch each: the name shows).
6. Leave on a phone: calendar and "+" are icons on the same row as the tabs.
7. Settings > My account > Profile: ONE card (name, hire date, language / e-mail, mobile phone); saving still works; hire date only for those who manage employees.
8. Yann declares leave crossing Jeremie's, "Save" WITHOUT relay: Jeremie finds "... handed over no relay: from ... to ..., no manager will be present." in his notifications. With a relay, no such message.

## AA. Timesheet export (4.7.55)

1. Pointer plusieurs jours (trajet, pause, repas, réunion, travail), puis Mes heures / Feuille de temps → Semaine → Exporter (HTML, PDF, Imprimer). Vérifier : un seul titre, l'état de la semaine, le bloc salarié / semaine / période, pas de signature.
2. Récapitulatif par jour : colonnes Pointé, Repas, Pauses, Journée (+ Nuit si besoin) et ligne Total. Détail groupé par jour avec « Journée x h xx » et « Total travaillé » : la somme des lignes = le total du jour, et Journée = Pointé − Repas − Pauses.
3. Colonnes Client / Ligne / Note / Origine : absentes si vides, listées dans la note du bas ; présentes dès qu'une ligne a une valeur.
4. Semaine terminée : « Écart » ±, sans « restant à effectuer » ; semaine en cours : décompte. « Heures faites » seulement avec un jour férié / congé crédité.
5. Mode Mois : « Synthèse du mois », puis un bloc par semaine avec son état ; une semaine vide tient sur une ligne ; une semaine à cheval porte la note. Contrôler à 380 px (téléphone) : aucun défilement horizontal de page.
6. Imprimer / PDF : les jours ne se coupent pas entre deux pages, les en-têtes de tableau se répètent.

## AB. Detail of a day in the week window (4.7.55)

1. Avec un compte technicien, pointer deux jours (dont un avec un client, une ligne et une note, et un repas ou une pause), puis « Envoyer la semaine » : toucher un jour déplie ses lignes ; « Tout déplier » puis « Tout replier » fonctionnent.
2. Avec le chef d'équipe, À valider → Semaines → ouvrir la semaine : mêmes lignes, avec le client en étiquette, la ligne et la note en petit, « payé » ou « non payé » (repas et pause non payés).
3. Les couleurs des pastilles sont celles de l'écran de pointage (Travail vert, Trajet bleu, Réunion violet, Formation rose, Pause orange, Repas marron). Total « Journée » = celui du tableau.
4. Téléphone (390 px) : pas de défilement horizontal, l'horaire passe au-dessus de l'activité, les colonnes « Début → fin » et la barre sont masquées. Clavier : Tab puis Entrée sur le nom du jour déplie.
5. Un jour sans pointage n'a ni flèche ni bouton. Une semaine vide n'affiche pas « Tout déplier ».

## AC. Partial recovery and narrow leave tables (4.7.55)

1. As a manager, import a register where one day has a recovery of 0.1 h. Open the week in À valider: "Heures faites" = hours worked + 0 h 06 (not + 7 h 48), and a line "Dont 0 h 06 crédités sans pointage (récupération 0 h 06)" appears under the table.
2. Approve a one-day recovery without hours: the whole day (7 h 48) is credited, as before.
3. À valider > Congés with a pending request, on a phone and a tablet: the "Décider" button stays visible on the right while the table scrolls.
4. Check the leave balance of the same person: recoveries taken are unchanged (they already used the hours).
5. (4.7.56) A week sent before the fix: the line in À valider and in the home inbox shows the same hours as the window (no old figure).
6. (4.7.56) Timesheet, same week: the Thursday bar is hatched 0 h 06 (not a full day); the summary has a line "Récupération en heures +0 h 06" and no "Jours de récupération" line; the annual target counts 0 h 06, not 7 h 48.

## AD. Phone home page and rest alerts (4.7.57)

1. Phone (360 to 430 px), technician account that still has the "Pour démarrer" card: touch "Tout voir ›". The list opens and the tiles below (Semaine en cours, Heures majorées…) move down; nothing is hidden behind the list. Touch again: they move back. Turn the phone sideways and back: still no overlap.
2. Forget to stop the clock one evening (or enter a day ending 20:00 then a day starting 06:59). The "Repos insuffisant" notification reads "10 h 59", never "10 h 60"; with a rest of 10 h 05 it reads "10 h 05".
3. Close the app completely and open it again (and reload the page) several times during the day: the same "Repos insuffisant" notification is not received again. A new one comes only for a new day or a new week.
4. Same check for the "plus de 48 h" alert: once per week, not at each reopening.
5. Install the update on a phone that already holds several identical "Repos insuffisant" notifications (and the same for the team lead, quality and the director): after the first opening, each person has a single copy of each alert, nothing new arrives at the same time, and an alert of another day is still there.
