/* =============================================================
   page-leave.js — "Leave & absences" (version 2.6, priority screen)
   A. COLLECTIVE CALENDAR (real data: Store.allRequests)
      - month / week / year views, navigation, today;
      - name on each absence, colour per type (paid leave, time off,
        other absence), pending = dashed, rejected hidden (admins can
        show them); public holidays marked;
      - filters: person, type; click on an absence → detail sheet
        (approve / reject for admins, cancel for the requester);
      - "New request" button (admins: for a chosen employee).
      Visibility: admins see everything; technicians see the APPROVED
      absences of the team and all their own requests.
   B. MANAGEMENT
      - technician: balances, own requests (cancel while pending),
        CSV template / import (approved history) / export;
      - admin: requests by status (pending → approve / reject,
        approved, rejected, history), balances of each employee,
        CSV export of every request.
   Rules unchanged: the requester never chooses the status; an admin
   never decides on their own request (Store.decideRequest); days
   counted by Leave.workingDaysOf; "other" absences have no effect on
   any calculation (hours.js).
   ============================================================= */

const LeavePage = (() => {
    "use strict";

    const E = Utils.escape;
    const t = I18n.t;
    const TYPE_KEYS = UI.LEAVE_TYPE_KEYS;
    /* the 8 statuses of the leave circuit (06/11/2026) → "leave.status.<status>" */
    const STATUS_KEYS = {};
    Store.REQUEST_STATUSES.forEach(k => { STATUS_KEYS[k] = "leave.status." + k; });
    const TYPES = Store.REQUEST_TYPES;
    let root = null;
    let informItems = [];   /* 4.7.47: what each person is still owed, for "Inform the technicians" */
    const st = { tab: "", view: "week", year: 0, month: 0, weekStart: "", person: "", type: "", showRejected: false, status: "", msg: null, bal: "cp" };

    /* rights (permissions.js): final decision, team lead's opinion, team view.
       3.0: with rule 10.1 the team lead decides too (first decision is final) */
    const single = () => !!Store.org().leaveSingleDecision;
    const canDecide = () => Permissions.can("leave.global.approve") || (single() && Permissions.can("leave.team.approve"));
    const canDecideFor = ownerId => Store.canDecideLeave(me(), ownerId);
    const canReview = () => Permissions.can("leave.team.review") && !single();
    const seesTeam = () => canDecide() || canReview() || Permissions.canAny(["leave.team.view", "leave.global.view"]);
    const isAdmin = () => Permissions.can("leave.global.approve");   /* request on behalf of a technician */
    const me = () => Store.currentUserId();
    const typeLabel = type => t(TYPE_KEYS[type] || "leave.type.other");
    /* 4.7.11: a family-event request shows its event (family event - birth) */
    const withEvent = (r, label) => (r.type === "family_event" && FamilyEvents.find(r.event) ? label + " — " + t(FamilyEvents.find(r.event).name) : label);
    const daysOfRequest = r => (r.type === "family_event" && FamilyEvents.find(r.event) ? FamilyEvents.daysOf(r.startDate, r.endDate) : workingDays(r));
    /* 3.0: what a viewer may read of someone else's absence — a justified absence
       (sickness…) is health-related: its type only with "absence.sensitive.view" */
    function shownType(r) {
        if (r.userId === me()) return withEvent(r, typeLabel(r.type));
        if (!seesTeam() && Store.org().calendarForTechnicians !== "withReason") return t("leave.type.absent");
        if (r.type === "justified" && !Permissions.can("absence.sensitive.view")) return t("leave.type.absent");
        return withEvent(r, typeLabel(r.type));
    }
    const shownComment = r => (r.userId === me() || (seesTeam() && (r.type !== "justified" || Permissions.can("absence.sensitive.view"))) ? r.comment : "");
    const halfLabel = r => (r.half === "am" ? " (" + t("leave.half.am") + ")" : r.half === "pm" ? " (" + t("leave.half.pm") + ")" : "");

    /* ---------- Data ---------- */

    /* Calendar: drafts and cancelled requests never shown; approved absences of the
       team for everybody; open and refused requests only within one's perimeter. */
    function visibleRequests() {
        const all = Store.allRequests();
        const techMode = Store.org().calendarForTechnicians;
        return all.filter(r => {
            if (r.status === "draft" || r.status === "cancelled") return false;
            /* 3.0 (10.2): a technician sees only his own absences unless the rule opens the team calendar */
            if (r.userId !== me() && !seesTeam() && (techMode === "none" || r.status !== "approved")) return false;   /* 4.7.29: every profile, not only the technicians */
            if (r.status !== "approved" && r.userId !== me() && !(seesTeam() && Permissions.canSeeUser(me(), r.userId))) return false;
            if (r.userId !== me() && seesTeam() && r.status !== "approved" && !Permissions.canSeeUser(me(), r.userId)) return false;   /* never upwards (3.0), except an approved absence: everybody sees who is away (4.7.29) */
            if (r.status === "rejected" && !st.showRejected) return false;
            if (st.person && r.userId !== st.person) return false;
            if (st.type && r.type !== st.type) return false;
            return true;
        });
    }

    /* 3.0.1: a leave is drawn only on the days it counts (Monday → Saturday, holidays excluded) */
    const onDay = (list, iso) => (Leave.countsOn(iso) ? list.filter(r => r.startDate <= iso && iso <= r.endDate) : []);

    function workingDays(r) {
        return Store.withUser(r.userId, () => Leave.workingDaysOf(r, Store.profile(), Store.entries(), Store.settings()));
    }

    /* People offered in the filters: one's perimeter (team lead, managers), else the technicians */
    function people() {
        if (seesTeam()) return Store.users().filter(x => x.role !== "it_admin" && x.id !== me() && (x.accountStatus !== "disabled" || canDecide()));
        if (Store.org().calendarForTechnicians === "none") return Store.users().filter(x => x.id === me());
        return Store.users().filter(x => x.role !== "it_admin" && (x.accountStatus !== "disabled" || x.id === me()));
    }

    /* Absence label. Background = type of absence (legend); the round badge = the person
       (same colour everywhere). Month view: the name is written where the absence starts
       in the row, the following days continue the band (pos.prev / pos.next). Week view
       (one row per person): the type is written. */
    function chip(r, showType, pos) {
        const p = pos || {};
        const cls = r.userId !== me() && shownType(r) === t("leave.type.absent") ? "other" : r.type;   /* the colour must not reveal a masked type */
        const label = showType ? E(shownType(r)) : p.prev ? "" : UI.who(r.userName) + "<span>" + E(r.userName.split(" ")[0]) + "</span>";
        /* any request not decided yet is drawn dashed ("pending"), whatever its step */
        return '<button type="button" class="absence ' + cls + " " + (Store.isOpenRequest(r) ? "pending" : r.status) + (p.prev ? " cont-prev" : "") + (p.next ? " cont-next" : "") +
            '" data-req="' + E(r.userId + "|" + r.id) + '" title="' + E(r.userName + " — " + shownType(r) + halfLabel(r) + " — " + t(STATUS_KEYS[r.status])) + '">' + label + "</button>";
    }

    /* ---------- Calendar views ---------- */

    /* ISO date of the Monday of the week of `d` */
    function mondayIso(d) {
        const w = Hours.isoWeek(Utils.utcDate(Utils.isoLocal(d)));
        return Utils.isoLocal(Hours.mondayOf(w.year, w.week));
    }

    function ensureDate() {
        if (!st.year) {
            const d = new Date();
            st.year = d.getFullYear(); st.month = d.getMonth();
            st.weekStart = mondayIso(d);
        }
    }

    const weekdayNames = () => [1, 2, 3, 4, 5, 6, 0].map(d => new Date(2024, 0, 7 + d).toLocaleDateString(I18n.locale(), { weekday: "short" }));

    /* Month view (3.1): one LINE per person in each week row — an absence keeps the same
       height from day to day and reads as one band; the holiday name sits next to the day number. */
    const MAX_LINES = 4;
    function monthView(list) {
        const first = new Date(st.year, st.month, 1);
        const lead = (first.getDay() + 6) % 7;
        const daysIn = new Date(st.year, st.month + 1, 0).getDate();
        const today = Utils.isoLocal(Date.now());
        let cells = weekdayNames().map(n => '<div class="cal-head">' + E(n) + "</div>").join("");
        for (let i = 0; i < lead; i++) cells += '<div class="cal-cell empty"></div>';
        const isoOf = d => Utils.isoLocal(new Date(st.year, st.month, d));
        let lines = [];   /* people absent in the current week row, in a fixed order */
        for (let d = 1; d <= daysIn; d++) {
            const date = new Date(st.year, st.month, d);
            const iso = isoOf(d);
            const col = (lead + d - 1) % 7;
            if (col === 0 || d === 1) {
                const seen = {};
                for (let k = d; k <= Math.min(daysIn, d + 6 - col); k++) onDay(list, isoOf(k)).forEach(r => { seen[r.userId] = r.userName; });
                lines = Object.keys(seen).sort((a, b) => seen[a].localeCompare(seen[b]));
            }
            const hol = Holidays.isHoliday(Utils.utcDate(iso));
            const items = onDay(list, iso);
            const of = (uid, day) => (day >= 1 && day <= daysIn ? onDay(list, isoOf(day)).find(r => r.userId === uid) : null);
            const wd = date.getDay();
            cells += '<div class="cal-cell' + (wd === 0 || wd === 6 ? " weekend" : "") + (hol ? " holiday" : "") + (iso === today ? " today" : "") + '">' +
                '<div class="cal-day"><span class="day-num">' + d + "</span>" + (hol ? '<span class="holiday-name">' + E(Holidays.name(Utils.utcDate(iso)) || t("tag.holiday")) + "</span>" : "") + "</div>" +
                lines.slice(0, MAX_LINES).map(uid => {
                    const r = items.find(x => x.userId === uid);
                    if (!r) return '<span class="absence-slot"></span>';
                    const before = col > 0 ? of(uid, d - 1) : null, after = col < 6 ? of(uid, d + 1) : null;
                    return chip(r, false, { prev: !!before && before.id === r.id, next: !!after && after.id === r.id });
                }).join("") +
                (lines.length > MAX_LINES && items.some(r => lines.indexOf(r.userId) >= MAX_LINES)
                    ? '<span class="more">+' + items.filter(r => lines.indexOf(r.userId) >= MAX_LINES).length + "</span>" : "") + "</div>";
        }
        const trail = (7 - (lead + daysIn) % 7) % 7;   /* complete the last week */
        for (let i = 0; i < trail; i++) cells += '<div class="cal-cell empty"></div>';
        return '<div class="calendar">' + cells + "</div>";
    }

    function weekView(list) {
        const monday = st.weekStart;
        const daysIso = [0, 1, 2, 3, 4, 5, 6].map(i => Utils.addDays(monday, i));
        const persons = people().filter(x => !st.person || x.id === st.person);
        const names = weekdayNames();
        let html = '<div class="wg-head"></div>' + daysIso.map((iso, i) => '<div class="wg-head">' + E(names[i]) + " " + Utils.dateDmy(iso).slice(0, 5) +
            (Holidays.isHoliday(Utils.utcDate(iso)) ? '<br><span class="holiday-name">' + E(Holidays.name(Utils.utcDate(iso)) || t("tag.holiday")) + "</span>" : "") + "</div>").join("");
        persons.forEach(x => {
            html += '<div class="wg-person">' + UI.avatar(x.name, "small") + "<span>" + E(x.name) + "</span></div>" +
                daysIso.map(iso => "<div>" + onDay(list.filter(r => r.userId === x.id), iso).map(r => chip(r, true)).join("") + "</div>").join("");
        });
        return '<div class="scroll"><div class="week-grid">' + html + "</div></div>" +
            (persons.length ? "" : '<p class="empty">' + E(t("admin.noTechnician")) + "</p>");
    }

    function yearView(list) {
        let html = "";
        for (let m = 0; m < 12; m++) {
            const first = new Date(st.year, m, 1);
            const lead = (first.getDay() + 6) % 7;
            const daysIn = new Date(st.year, m + 1, 0).getDate();
            let cells = "";
            for (let i = 0; i < lead; i++) cells += "<span></span>";
            for (let d = 1; d <= daysIn; d++) {
                const iso = Utils.isoLocal(new Date(st.year, m, d));
                const items = onDay(list, iso);
                const hol = Holidays.isHoliday(Utils.utcDate(iso));
                const r = items[0];
                const cls = r && r.userId !== me() && shownType(r) === t("leave.type.absent") ? "other" : r ? r.type : "";
                cells += '<span class="' + (r ? cls + (items.every(Store.isOpenRequest) ? " pending" : "") : "") + (hol ? " holiday" : "") + '"' +
                    (items.length ? ' title="' + E(items.map(x => x.userName + " — " + shownType(x)).join("\n")) + '"' : "") + ">" + d + "</span>";
            }
            html += '<div class="card mini-month"><h3>' + E(Utils.monthName(m)) + '</h3><div class="mini-days">' + cells + "</div></div>";
        }
        return '<div class="year-grid">' + html + "</div>";
    }

    function calendarTitle() {
        if (st.view === "year") return String(st.year);
        if (st.view === "week") {
            const w = Hours.isoWeek(Utils.utcDate(st.weekStart));
            return t("sheet.navWeek", { n: w.week, year: w.year });
        }
        return Utils.monthName(st.month) + " " + st.year;
    }

    function move(n) {
        if (n === 0) { st.year = 0; ensureDate(); return; }
        if (st.view === "year") st.year += n;
        else if (st.view === "week") {
            st.weekStart = Utils.addDays(st.weekStart, 7 * n);
            const d = Utils.localDate(st.weekStart); st.year = d.getFullYear(); st.month = d.getMonth();
        } else {
            const d = new Date(st.year, st.month + n, 1); st.year = d.getFullYear(); st.month = d.getMonth();
            st.weekStart = mondayIso(d);
        }
    }

    function calendarHtml() {
        ensureDate();
        const list = visibleRequests();
        const persons = people();
        return '<div class="card"><div class="toolbar">' +
            '<div class="toggle">' + [["week", "cal.week"], ["month", "cal.month"], ["year", "cal.year"]].map(([k, l]) =>
                '<button type="button" data-view="' + k + '" class="' + (st.view === k ? "active" : "") + '">' + E(t(l)) + "</button>").join("") + "</div>" +
            '<div class="nav"><button type="button" class="icon-button" data-move="-1" aria-label="' + E(t("common.previous")) + '">' + UI.icon("left") + "</button>" +
            '<strong style="min-width:150px;text-align:center;text-transform:capitalize">' + E(calendarTitle()) + "</strong>" +
            '<button type="button" class="icon-button" data-move="1" aria-label="' + E(t("common.next")) + '">' + UI.icon("right") + "</button>" +
            '<button type="button" class="button mini" data-move="0">' + E(t("common.today")) + "</button></div></div>" +
            '<div class="filters" style="margin-bottom:1rem">' +
            "<label>" + E(t("cal.filterPerson")) + '<select id="lvPerson"><option value="">' + E(t("cal.everyone")) + "</option>" +
            persons.map(x => '<option value="' + E(x.id) + '"' + (st.person === x.id ? " selected" : "") + ">" + E(x.name) + "</option>").join("") + "</select></label>" +
            "<label>" + E(t("cal.filterType")) + '<select id="lvType"><option value="">' + E(t("cal.allTypes")) + "</option>" +
            TYPES.map(k => '<option value="' + k + '"' + (st.type === k ? " selected" : "") + ">" + E(typeLabel(k)) + "</option>").join("") + "</select></label>" +
            (seesTeam() ? '<label class="check"><input type="checkbox" id="lvRejected"' + (st.showRejected ? " checked" : "") + "> " + E(t("cal.showRejected")) + "</label>" : "") +
            "</div>" +
            (st.view === "month" ? monthView(list) : st.view === "week" ? weekView(list) : yearView(list)) +
            '<div class="legend">' + TYPES.map(k => '<span><i class="legend-swatch ' + k + '"></i>' + E(typeLabel(k)) + "</span>").join("") +
            '<span><i class="legend-swatch pending"></i>' + E(t("leave.status.pending")) + "</span>" +
            '<span><i class="legend-swatch holiday"></i>' + E(t("tag.holiday")) + "</span></div>" +
            (seesTeam() ? "" : '<p class="info">' + E(t("cal.visibilityInfo")) + "</p>") + "</div>";
    }

    /* ---------- Detail and new request (sheets) ---------- */

    /* Other absences of the perimeter overlapping these dates (conflicts) */
    function conflictsOf(r) {
        return Store.allRequests().filter(x => x.userId !== r.userId && (x.status === "approved" || Store.isOpenRequest(x)) &&
            x.startDate <= r.endDate && r.startDate <= x.endDate && Permissions.canSeeUser(me(), x.userId));
    }

    const nameOf = id => UI.nameOf(id, "—");

    /* Detail sheet: dates, timeline of every step, team lead's opinion, conflicts,
       and the actions the signed-in person may take (the store checks again). */
    function openDetail(ownerId, id) {
        const r = Store.allRequests().find(x => x.userId === ownerId && x.id === id);
        if (!r) return;
        const mine = ownerId === me();
        const review = canReview() && !mine && r.status === "pending_lead" && Permissions.canSeeUser(me(), ownerId);
        const decide = canDecideFor(ownerId) && !mine && Store.isOpenRequest(r);
        const needsBypass = decide && r.status === "pending_lead" && Store.leadsOf(ownerId).length > 0;
        /* 3.0 (16): cancellation of an APPROVED leave — asked by the requester, decided by a decider */
        const askCancel = mine && r.status === "approved" && !r.cancelRequest && !r.imported;
        const decideCancel = !mine && r.status === "approved" && !!r.cancelRequest && canDecideFor(ownerId);
        const flags = (decide || seesTeam()) && Store.isOpenRequest(r)
            ? [r.lateNotice && "lv.flag.late", r.overlap && "lv.flag.overlap", r.overBalance && "lv.flag.overBalance", r.offPeriod && "lv.flag.offPeriod", r.tooLong && "lv.flag.tooLong"].filter(Boolean) : [];
        const conflicts = !mine || seesTeam() ? conflictsOf(r) : [];
        const editDraft = mine && r.status === "draft";
        UI.openSheet('<div class="title-row"><div class="person">' + UI.avatar(r.userName, "large") + "<div><h2 style=\"margin:0\">" + E(r.userName) + "</h2>" +
            "<small>" + E(shownType(r) + halfLabel(r)) + "</small></div></div>" + UI.badge(t(STATUS_KEYS[r.status]), UI.STATUS_KIND[r.status]) + "</div>" +
            (flags.length ? '<div class="banner warn">' + flags.map(k => E(t(k))).join("<br>") + "</div>" : "") +
            (r.cancelRequest ? '<div class="banner warn">' + E(t("lv.cancelAsked", { date: Utils.dateTime(new Date(r.cancelRequest.at).getTime()) })) +
                (r.cancelRequest.comment ? " — « " + E(r.cancelRequest.comment) + " »" : "") + "</div>" : "") +
            (editDraft
                ? '<div class="grid-2"><label>' + E(t("leave.col.type")) + '<select id="drType"' + (r.event ? " disabled" : "") + '>' + TYPES.map(k => '<option value="' + k + '"' + (k === r.type ? " selected" : "") + ">" +
                    E(typeLabel(k)) + "</option>").join("") + "</select></label><span></span>" +
                  "<label>" + E(t("leave.from")) + '<input type="date" id="drStart" value="' + E(r.startDate) + '"></label>' +
                  "<label>" + E(t("leave.to")) + '<input type="date" id="drEnd" value="' + E(r.endDate) + '"></label></div>' +
                  "<label>" + E(t("leave.comment")) + '<input type="text" id="drComment" maxlength="200" value="' + E(r.comment) + '"></label>'
                : "<dl><dt>" + E(t("leave.col.from")) + "</dt><dd>" + Utils.dateDmy(r.startDate) + "</dd>" +
                  "<dt>" + E(t("leave.col.to")) + "</dt><dd>" + Utils.dateDmy(r.endDate) + "</dd>" +
                  "<dt>" + E(t("leave.col.days")) + "</dt><dd>" + (r.type === "paid_leave" ? Utils.days(workingDays(r)) : daysOfRequest(r) + " " + E(t("common.daysShort"))) + "</dd>" +
                  (shownComment(r) ? "<dt>" + E(t("leave.comment")) + "</dt><dd>" + E(shownComment(r)) + "</dd>" : "") +
                  (r.review ? "<dt>" + E(t("lv.review")) + "</dt><dd>" + E(t("lv.opinion." + r.review.opinion)) + " — " + E(nameOf(r.review.by)) +
                      (r.review.comment ? " : « " + E(r.review.comment) + " »" : "") + "</dd>" : "") +
                  (r.decidedBy ? "<dt>" + E(t("cal.decision")) + "</dt><dd>" + E(t("leave.decidedBy", { name: r.decidedBy })) +
                      (r.decisionComment ? " : « " + E(r.decisionComment) + " »" : "") + (r.bypassReason ? "<br><small>" + E(t("lv.bypassDone", { reason: r.bypassReason })) + "</small>" : "") + "</dd>" : "") +
                  (r.imported ? "<dt></dt><dd>" + UI.badge(t("flag.imported"), "neutral") + "</dd>" : "") + "</dl>") +
            (r.type === "family_event" && FamilyEvents.find(r.event) ? '<p class="info">' + E(t(FamilyEvents.isCredited(r) ? "fe.creditedInfo" : "fe.sickInfo", { ref: FamilyEvents.find(r.event).ref })) + "</p>"
                : ["paid_leave", "time_off"].indexOf(r.type) < 0 ? '<p class="info">' + E(t("leave.otherInfo")) + "</p>" : "") +
            /* conflicts within the perimeter */
            (conflicts.length ? '<div class="banner warn"><strong>' + E(t("lv.conflicts", { n: conflicts.length })) + "</strong><br>" +
                conflicts.map(x => E(x.userName) + " — " + E(typeLabel(x.type)) + " " + Utils.dateDmy(x.startDate) + " → " + Utils.dateDmy(x.endDate) +
                    " (" + E(t(STATUS_KEYS[x.status])) + ")").join("<br>") + "</div>" : "") +
            /* timeline */
            ((r.history || []).length ? "<h3>" + E(t("lv.timeline")) + '</h3><ul class="feed">' + r.history.map(h => "<li>" + UI.avatar(nameOf(h.by), "small") +
                "<div><strong>" + E(nameOf(h.by)) + "</strong> — " + E(t(STATUS_KEYS[h.to] || "leave.status.draft")) + "<br><small class=\"muted\">" +
                E(Utils.dateTime(new Date(h.at).getTime())) + (h.comment ? " · « " + E(h.comment) + " »" : "") + "</small></div></li>").join("") + "</ul>" : "") +
            /* actions */
            (review ? '<div class="ed-section"><h3>' + E(t("lv.giveOpinion")) + "</h3>" +
                "<label>" + E(t("lv.opinionComment")) + '<textarea id="rvComment" rows="2" maxlength="300" style="width:100%"></textarea></label>' +
                '<div class="actions"><button type="button" class="button success" data-review="favorable">' + UI.icon("check") + E(t("lv.opinion.favorable")) + "</button>" +
                '<button type="button" class="button danger solid" data-review="unfavorable">' + UI.icon("x") + E(t("lv.opinion.unfavorable")) + "</button>" +
                '<button type="button" class="button" data-review="changes">' + E(t("lv.opinion.changes")) + "</button></div></div>" : "") +
            (decide ? '<div class="ed-section"><h3>' + E(t("lv.finalDecision")) + "</h3>" +
                (needsBypass ? '<p class="banner warn">' + E(t("lv.noOpinionYet")) + "</p><label>" + E(t("lv.bypassReason")) + '<input type="text" id="dcBypass" maxlength="200"></label>' : "") +
                "<label>" + E(t("lv.decisionComment")) + '<textarea id="dcComment" rows="2" maxlength="300" style="width:100%"></textarea></label>' +
                '<div class="actions"><button type="button" class="button success" data-decide="approved">' + UI.icon("check") + E(t("admin.approve")) + "</button>" +
                '<button type="button" class="button danger solid" data-decide="rejected">' + UI.icon("x") + E(t("admin.reject")) + "</button></div></div>" : "") +
            (decideCancel ? '<div class="ed-section"><h3>' + E(t("lv.cancelDecision")) + "</h3>" +
                "<label>" + E(t("lv.decisionComment")) + '<textarea id="ccComment" rows="2" maxlength="300" style="width:100%"></textarea></label>' +
                '<div class="actions"><button type="button" class="button success" data-cancelok="1">' + UI.icon("check") + E(t("lv.cancelAccept")) + "</button>" +
                '<button type="button" class="button danger solid" data-cancelok="0">' + UI.icon("x") + E(t("lv.cancelRefuse")) + "</button></div></div>" : "") +
            (askCancel ? '<div class="ed-section"><h3>' + E(t("lv.askCancel")) + "</h3>" +
                "<label>" + E(t("leave.comment")) + '<input type="text" id="acComment" maxlength="200"></label>' +
                '<div class="actions"><button type="button" class="button danger" data-askcancel>' + E(t("lv.askCancelBtn")) + "</button></div></div>" : "") +
            '<p class="error" id="dtErr"></p><div class="actions">' +
            (editDraft ? '<button type="button" class="button primary" data-submit>' + UI.icon("check") + E(t("leave.send")) + "</button>" +
                '<button type="button" class="button" data-savedraft>' + E(t("lv.saveDraft")) + "</button>" : "") +
            (mine && (r.status === "draft" || Store.isOpenRequest(r)) && (r.history || []).length ? '<button type="button" class="button danger" data-cancel>' + E(t("leave.cancelRequest")) + "</button>" : "") +
            (editDraft && !(r.history || []).length ? '<button type="button" class="button danger" data-deldraft>' + E(t("common.delete")) + "</button>" : "") +
            '<span class="spacer"></span><button type="button" class="button" data-close>' + E(t("common.close")) + "</button></div>",
        dlg => {
            const q = x => dlg.querySelector(x);
            const err = code => { q("#dtErr").textContent = t("lv.err." + code); };
            dlg.querySelectorAll("[data-review]").forEach(b => b.addEventListener("click", () => {
                const res = Store.reviewRequest(ownerId, id, b.dataset.review, q("#rvComment").value);
                if (res !== true) return err(res);
                UI.closeSheet();
            }));
            dlg.querySelectorAll("[data-cancelok]").forEach(b => b.addEventListener("click", () => {
                const res = Store.decideCancellation(ownerId, id, b.dataset.cancelok === "1", q("#ccComment").value);
                if (res !== true) return err(res);
                UI.closeSheet();
            }));
            if (q("[data-askcancel]")) q("[data-askcancel]").addEventListener("click", () => {
                if (!Store.requestCancellation(id, q("#acComment").value)) return err("notWaiting");
                UI.closeSheet();
            });
            dlg.querySelectorAll("[data-decide]").forEach(b => b.addEventListener("click", () => {
                const o = { comment: q("#dcComment").value, bypass: q("#dcBypass") ? q("#dcBypass").value : "" };
                if (!Store.decideRequest(ownerId, id, b.dataset.decide, me(), o)) return err(o.result || "forbidden");
                UI.closeSheet();
            }));
            const draftFields = () => ({ type: r.event ? r.type : q("#drType").value, startDate: q("#drStart").value, endDate: q("#drEnd").value, comment: q("#drComment").value.trim() });
            const draftOk = f => {
                if (!f.startDate || !f.endDate) { q("#dtErr").textContent = t("leave.errDates"); return false; }
                if (f.endDate < f.startDate) { q("#dtErr").textContent = t("leave.errOrder"); return false; }
                if (f.type === "other" && !f.comment) { q("#dtErr").textContent = t("leave.errComment"); return false; }
                if (r.event) {   /* 4.7.11: the days of the convention */
                    const bad = Store.withUser(ownerId, () => FamilyEvents.check(Object.assign({}, r, f), Store.requests(), r.id));
                    if (bad) { q("#dtErr").textContent = t("lv.err." + bad); return false; }
                }
                return true;
            };
            if (q("[data-savedraft]")) q("[data-savedraft]").addEventListener("click", () => {
                const f = draftFields(); if (!draftOk(f)) return;
                Store.updateDraft(id, f); UI.closeSheet();
            });
            if (q("[data-submit]")) q("[data-submit]").addEventListener("click", () => {
                const f = draftFields(); if (!draftOk(f)) return;
                if (overlaps(ownerId, f.startDate, f.endDate, id)) { q("#dtErr").textContent = t("leave.errOverlap"); return; }
                Store.updateDraft(id, f); Store.submitRequest(id); UI.closeSheet();
            });
            if (q("[data-cancel]")) q("[data-cancel]").addEventListener("click", () => {
                if (confirm(t("leave.confirmCancel"))) { Store.cancelRequest(id); UI.closeSheet(); }
            });
            if (q("[data-deldraft]")) q("[data-deldraft]").addEventListener("click", () => {
                if (confirm(t("lv.confirmDeleteDraft"))) { Store.deleteRequest(id); UI.closeSheet(); }
            });
        });
    }

    function overlaps(ownerId, start, end, exceptId) {
        return Store.allRequests().some(r => r.userId === ownerId && r.id !== exceptId && (r.status === "approved" || Store.isOpenRequest(r)) &&
            r.startDate <= end && start <= r.endDate);
    }

    function openNewRequest() {
        const admin = isAdmin();
        /* 4.7.51: the quality manager and the director do not request leave for themselves (they signal their absence with the away button) */
        const persons = people().filter(x => x.accountStatus !== "disabled" && Permissions.has(x.id, "leave.self.request"));
        UI.openSheet("<h2>" + E(t("leave.newRequest")) + "</h2>" +
            (admin ? "<label>" + E(t("cal.employee")) + '<select id="nrWho">' + persons.map(x => '<option value="' + E(x.id) + '">' + E(x.name) + "</option>").join("") + "</select></label>" : "") +
            "<label>" + E(t("leave.col.type")) + '<select id="nrType">' + TYPES.map(k => '<option value="' + k + '">' + E(typeLabel(k)) + "</option>").join("") + "</select></label>" +
            /* 4.7.11: family event of the convention — the event, then a new event or the rest of one already started */
            '<div id="nrFamRow" hidden><label>' + E(t("leave.event")) + '<select id="nrEvent"></select></label>' +
                '<label id="nrOccRow">' + E(t("leave.occurrence")) + '<select id="nrOcc"></select></label>' +
                '<p class="info" id="nrFamInfo"></p></div>' +
            '<div class="grid-2"><label>' + E(t("leave.from")) + '<input type="date" id="nrStart"></label><label>' + E(t("leave.to")) + '<input type="date" id="nrEnd"></label></div>' +
            /* 3.0: half day, only for a one-day request */
            '<label id="nrHalfRow" hidden>' + E(t("leave.half")) + '<select id="nrHalf"><option value="">' + E(t("leave.half.full")) + "</option>" +
                '<option value="am">' + E(t("leave.half.am")) + '</option><option value="pm">' + E(t("leave.half.pm")) + "</option></select></label>" +
            "<label>" + E(t("leave.comment")) + '<input type="text" id="nrComment" maxlength="200"></label>' +
            '<p class="info" id="nrDays"></p>' +
            '<p class="banner warn" id="nrWarn" hidden></p>' +
            '<p class="info">' + E(t(admin ? "cal.adminRequestInfo" : "leave.requestInfo")) + "</p>" +
            '<p id="nrError" class="error"></p>' +
            '<div class="actions"><button type="button" class="button primary" id="nrSend">' + UI.icon("check") + E(t("leave.send")) + "</button>" +
            (admin ? "" : '<button type="button" class="button" id="nrDraft">' + E(t("lv.saveDraft")) + "</button>") +
            '<span class="spacer"></span><button type="button" class="button" data-close>' + E(t("common.cancel")) + "</button></div>",
        dlg => {
            const q = s => dlg.querySelector(s);
            const owner = () => (admin ? q("#nrWho").value : me());
            const isFam = () => q("#nrType").value === "family_event";
            const fields = () => Object.assign({ type: q("#nrType").value, startDate: q("#nrStart").value, endDate: q("#nrEnd").value,
                half: !isFam() && q("#nrStart").value && q("#nrStart").value === q("#nrEnd").value ? q("#nrHalf").value : "", comment: q("#nrComment").value.trim() },
                isFam() ? { event: q("#nrEvent").value, eventGroup: q("#nrOcc").value } : {});
            /* 4.7.11: events the managers opened, the occurrences left to take, the days left, the end proposed (Monday → Friday, holidays excluded) */
            let endTouched = false;
            const ownRequests = () => Store.withUser(owner(), () => Store.requests());
            const fillEvents = () => {
                const list = FamilyEvents.enabledList();
                q("#nrEvent").innerHTML = list.map(e => '<option value="' + E(e.code) + '">' + E(t(e.name)) + " (" + E(t("fe.days", { n: e.days })) + ")</option>").join("");
                q("#nrFamInfo").textContent = list.length ? "" : t("fe.noneEnabled");
            };
            const fillOccurrences = () => {
                const code = q("#nrEvent").value, reqs = ownRequests();
                const open = code ? FamilyEvents.openOccurrences(code, reqs) : [];
                q("#nrOccRow").hidden = !open.length;
                q("#nrOcc").innerHTML = '<option value="">' + E(t("leave.occNew")) + "</option>" +
                    open.map(o => '<option value="' + E(o.group) + '">' + E(t("fe.occLabel", { date: Utils.dateDmy(o.start), left: o.left })) + "</option>").join("");
            };
            const famPreview = () => {
                const ev = FamilyEvents.find(q("#nrEvent").value);
                if (!ev) return;
                const start = q("#nrStart").value, year = (start || Utils.isoLocal(Date.now())).slice(0, 4);
                const left = FamilyEvents.daysLeft(ev.code, ownRequests(), q("#nrOcc").value, year, "");
                q("#nrFamInfo").textContent = t(ev.pool ? "fe.hintYear" : "fe.hint", { days: ev.days, ref: ev.ref, left }) +
                    (ev.code === "spouseDeathKids" ? " " + t("fe.nonCumul") : "") + " " + t("fe.proof");
                if (start && !endTouched && left > 0) q("#nrEnd").value = FamilyEvents.endFor(start, left);
            };
            /* live preview: days counted, notice period (15 + 10.4), balance exceeded — shown when typing (10/11/2026) */
            const preview = () => {
                const f = fields();
                q("#nrFamRow").hidden = !isFam();
                q("#nrHalfRow").hidden = isFam() || !(f.startDate && f.startDate === f.endDate);
                const ok = f.startDate && f.endDate && f.endDate >= f.startDate;
                const r = Object.assign({ userId: owner() }, f);
                q("#nrDays").textContent = ok ? t("cal.daysPreview", { n: isFam() ? FamilyEvents.daysOf(f.startDate, f.endDate) : workingDays(r) }) : "";
                const warn = [];
                if (ok && owner()) {
                    const n = Store.noticeOf(r, owner());
                    if (n.late) warn.push(t("lv.warn.late", { required: n.required, given: Math.max(0, n.given) }) +
                        (Store.org().leaveNoticeBlocks && !admin ? " " + t("lv.warn.lateBlocked") : ""));
                    if (f.type === "paid_leave") {
                        const b = Store.withUser(owner(), () => Leave.balance());
                        if (b && b.available - b.pending - workingDays(r) < -1e-9) warn.push(t("lv.warn.overBalance"));
                    }
                }
                q("#nrWarn").hidden = !warn.length;
                q("#nrWarn").textContent = warn.join(" ");
            };
            const refresh = () => { if (isFam()) { famPreview(); } preview(); };
            ["#nrStart", "#nrType", "#nrHalf", "#nrOcc"].forEach(s => q(s).addEventListener("change", () => { if (s === "#nrStart" || s === "#nrType" || s === "#nrOcc") endTouched = false; refresh(); }));
            q("#nrEnd").addEventListener("change", () => { endTouched = true; preview(); });
            q("#nrEvent").addEventListener("change", () => { endTouched = false; fillOccurrences(); refresh(); });
            if (admin) q("#nrWho").addEventListener("change", () => { fillOccurrences(); refresh(); });
            fillEvents(); fillOccurrences();
            const create = draft => {
                const f = fields();
                if (!f.startDate || !f.endDate) { q("#nrError").textContent = t("leave.errDates"); return; }
                if (f.endDate < f.startDate) { q("#nrError").textContent = t("leave.errOrder"); return; }
                if (admin && !owner()) { q("#nrError").textContent = t("admin.noTechnician"); return; }
                if (f.type === "other" && !f.comment) { q("#nrError").textContent = t("leave.errComment"); return; }
                if (f.type === "family_event") {   /* 4.7.11: an event of the convention, within its days */
                    const bad = !f.event ? "familyUnknown" : FamilyEvents.check(f, ownRequests(), "");
                    if (bad) { q("#nrError").textContent = t("lv.err." + bad); return; }
                }
                if (overlaps(owner(), f.startDate, f.endDate)) { q("#nrError").textContent = t("leave.errOverlap"); return; }
                if (!Store.withUser(owner(), () => Store.addRequest(Object.assign(f, { draft })))) {
                    q("#nrError").textContent = t(Store.org().leaveNoticeBlocks && Store.noticeOf(f, owner()).late ? "lv.warn.lateBlocked" : "lv.err.forbidden");
                    return;
                }
                UI.closeSheet();
                st.year = 0; ensureDate();
                const d = Utils.localDate(f.startDate); st.year = d.getFullYear(); st.month = d.getMonth();
                render();
            };
            q("#nrSend").addEventListener("click", () => create(false));
            if (q("#nrDraft")) q("#nrDraft").addEventListener("click", () => create(true));
        });
    }

    /* ---------- Management ---------- */

    const weeks = () => ({ from: Store.org().paidOvertimeFromWeek, to: Store.org().paidOvertimeToWeek });   /* campaign weeks of the organisation */
    /* 4.8: what is due vs what has been paid — green bar = settled, orange = still to pay. Totals only (no payment detail). */
    /* 4.7.26: one block per kind (Sundays, campaign): bar, then due / paid / left, then the "Pay…" button for the people who record payments */
    function payRowsHtml(r, uid, manage) {
        const wk = weeks(), H = Utils.hours;
        const kinds = [["sunday", r.sundayPremium || 0], ["campaign", r.toPay || 0]];
        const rows = kinds.filter(k => k[1] > 0.004 || (r.paid && r.paid[k[0]] > 0)).map(([k, due]) => {
            const prev = Math.max(0, r.leftPrev[k]), paid = (r.paid && r.paid[k]) || 0, left = due - paid, pct = due > 0 ? Math.max(0, Math.min(100, paid / due * 100)) : 100, done = left <= 0.004;
            return '<div class="pay-row"><div class="pay-head"><strong>' + E(t("pay.kind." + k, wk)) + "</strong>" +
                UI.badge(done ? t("pay.settled") : t("pay.left", { n: H(left) }), done ? "success" : "warning") + '</div><div class="pay-bar" role="img" aria-label="' + Math.round(pct) + ' %"><i class="' +
                (done ? "done" : "left") + '" style="width:' + pct.toFixed(0) + '%"></i></div>' +
                '<div class="pay-nums"><div><b>' + E(H(due)) + "</b>" + E(t("pay.due")) + "</div><div><b>" + E(H(paid)) + "</b>" + E(t("pay.paid")) + "</div><div><b>" + E(H(Math.max(0, left))) + "</b>" + E(t("pay.rest")) + "</div></div>" +
                (prev > 0.004 ? '<p class="info">' + E(t("pay.prevLeft", { h: H(prev) })) + "</p>" : "") +
                (manage ? '<button type="button" class="button mini primary" data-pay="' + E(uid + "|" + k) + '">' + E(t("pay.btn")) + "</button>" : "") + "</div>";
        }).join("");
        return rows ? '<div class="pay-block">' + rows + "</div>" : "";
    }

    /* 4.9: the personal board — 4 key figures, then "outside the campaign" (to recover) and "campaign" (to pay) side by side */
    function boardHtml(b, r, opts) {
        const D = Store.org().dayHours || 7.8, wk = weeks(), H = Utils.hours, c = r.counters;
        const seg = (parts, total) => '<div class="lb-bar" role="img">' + parts.map(x => x[0] > 0.004 && total > 0.004 ? '<i class="' + x[1] + '" style="width:' + Math.min(100, x[0] / total * 100).toFixed(1) + '%"></i>' : "").join("") + "</div>";
        const row = (dot, label, value, side, cls) => '<div class="lb-r ' + (cls || "") + '"><span class="lb-dot ' + dot + '"></span><span>' + label + '</span><strong>' + E(value) + '</strong><small>' + E(side || "") + "</small></div>";
        const pill = (text, kind) => ' <span class="lb-pill ' + kind + '">' + E(text) + "</span>";
        const Y = r.yr, camp = Math.max(0, Y.camp), left = Math.max(0, camp - Y.paid), avail = r.available;   /* 4.7.47: the year in progress; what earlier years still owe is its own line */
        const usedOut = Math.max(0, r.bank), sunDue = Y.sunday, sunPaid = Y.sundayPaid, prevLeft = Math.max(0, r.leftPrev.campaign) + Math.max(0, r.leftPrev.sunday);
        const noLeave = !!(opts && opts.noLeave);
        const strip = '<div class="lb-strip' + (noLeave ? " three" : "") + '">' + (noLeave ? "" :
            '<div class="lb-k"><small>' + E(t("lb.k.leave")) + "</small><b>" + E(b ? Utils.days(b.available) : "—") + "</b><span>" + E(b ? t("lb.k.leaveSub", { taken: Utils.days(b.taken) }) + (b.pending ? " · " + t("lb.k.leavePending", { n: Utils.days(b.pending) }) : "") + (b.carried ? " · " + t("leave.carriedDays") + " " + Utils.days(b.carried) : "") : t("leave.needHireDate")) + "</span></div>") +
            '<div class="lb-k"><small>' + E(t("lb.k.recover")) + '</small><b class="' + (avail < 0 ? "negative" : "") + '">' + E(H(avail)) + "</b><span>" + UI.nw(E(t("lb.k.recoverSub", { taken: H(r.taken), days: Utils.days(r.taken / D) }))) + "</span></div>" +
            '<div class="lb-k pay"><small>' + E(t("lb.k.pay", wk)) + '</small><b class="' + (camp > 0.004 ? "" : "zero") + '">' + E(H(camp)) + "</b><span>" + UI.nw(E(t("lb.k.paySub", Object.assign({ left: H(left) }, wk)))) + "</span></div>" +
            '<div class="lb-k"><small>' + E(t("lb.k.progress")) + "</small><b>" + E(H(Y.inProgress)) + "</b><span>" + E(t("lb.k.progressSub")) + "</span></div></div>";
        if (opts && opts.stripOnly) return strip;
        const out = '<div class="lb-card"><h3>' + E(t("lb.out.title")) + "</h3><p>" + E(t("lb.out.sub", Object.assign({ day: H(D) }, wk))) + "</p>" +
            seg([[r.taken, "m"], [r.requested, "hatch"], [r.bankPending, "o"], [avail, "g"]], usedOut) +
            row("m2", E(t("leave.l.valued", { date: Utils.dateDmy(r.upTo) })), H(r.bank), Utils.days(r.bank / D)) +
            row("m", E(t("leave.l.taken")), (r.taken > 0 ? "− " : "") + H(r.taken), Utils.days(r.taken / D)) +
            (r.requested > 0.004 ? row("hatch", E(t("lb.r.requested")) + pill(t("lb.pill.deducted"), "w"), "− " + H(r.requested), Utils.days(r.requested / D)) : "") +
            (r.bankPending > 0.004 ? row("o", E(t("lb.r.toValidateOut")) + pill(t("lb.pill.deducted"), "w"), "− " + H(r.bankPending), Utils.days(r.bankPending / D)) : "") +
            row("g", E(t("lb.r.available")), H(avail), Utils.days(avail / D), "total") + "</div>";
        const pay = '<div class="lb-card"><h3>' + E(t("lb.pay.title", wk)) + "</h3><p>" + E(t("lb.pay.sub")) + "</p>" +
            seg([[Y.paid, "g"], [Y.inProgress, "b"], [Y.pending, "o"]], camp) +
            row("g", E(t("lb.r.paid")), H(Y.paid), "") +
            row("b", E(t("lb.r.inProgress")) + pill(t("lb.pill.validated"), "i"), H(Y.inProgress), "") +
            row("o", E(t("lb.r.toValidate")) + pill(t("lb.pill.who"), "w"), H(Y.pending), "") +
            row("p", E(t("lb.r.totalCampaign")), H(camp), "", "total") +
            (prevLeft > 0.004 ? row("o", E(t("lb.r.leftPrev")), H(prevLeft), "") : "") +
            (sunDue > 0.004 || sunPaid > 0 ? '<div class="lb-sun">' + row("p", E(t("lb.r.sunday")), t("pay.paidOf", { paid: H(sunPaid), due: H(sunDue) }), "") +
                seg([[Math.min(sunPaid, sunDue), "g"]], sunDue) + UI.badge(sunDue - sunPaid <= 0.004 ? t("pay.settled") : t("pay.left", { n: H(sunDue - sunPaid) }), sunDue - sunPaid <= 0.004 ? "success" : "warning") + "</div>" : "") + "</div>";
        const detail = '<details class="lb-detail"><summary>' + E(t("lb.detail")) + "</summary><dl>" +
            "<dt>" + E(t("leave.l.ot25")) + "</dt><dd>" + E(Hours.otText(c.h25, c.v25)) + "</dd><dt>" + E(t("leave.l.ot50")) + "</dt><dd>" + E(Hours.otText(c.h50, c.v50)) + "</dd>" +
            (r.paidOvertime && c.h25 + c.h50 > 0.004 ? "<dt>" + E(t("leave.l.otPaid", wk)) + "</dt><dd>" + E(H(r.paidOvertime.h25 + r.paidOvertime.h50)) + "</dd><dt>" + E(t("leave.l.otRecover")) + "</dt><dd>" + E(H(c.h25 + c.h50 - r.paidOvertime.h25 - r.paidOvertime.h50)) + "</dd>" : "") +
            (r.current ? "<dt>" + E(t("leave.currentWeekTitle", { n: r.current.week })) + "</dt><dd>" + E(Countdown.parts(r.current.toRecover).value) + "</dd>" : "") + "</dl></details>";
        const ny = Hours.newYearNote();
        return strip + (ny ? '<p class="info">' + E(t("lb.newYear", { year: ny.year, prev: ny.prev, week: ny.week, from: Utils.dateDmy(ny.from), to: Utils.dateDmy(ny.to), start: Utils.dateDmy(ny.start) })) + "</p>" : "") + '<div class="lb-two">' + out + pay + "</div>" + detail;
    }

    /* 4.9: balance year by year (option D): carried over to the next year, with a "remaining 20xx" counter per closed year */
    function yearsHtml() {
        const y = Hours.yearBalances(), H = Utils.hours;
        if (y.rows.length < 2 && !y.rows.some(r => r.year < y.current)) return "";
        const chips = y.rows.filter(r => r.year < y.current && r.remaining > 1 / 120)
            .map(r => '<span class="yr-chip">' + E(t("yr.remaining", { year: r.year, h: H(r.remaining) })) + "</span>").join("");
        return '<section class="yr-balance"><h3>' + E(t("yr.title")) + "</h3>" + (chips ? '<div class="yr-chips">' + chips + "</div>" : "") +
            '<div class="table-wrap"><table><thead><tr><th>' + E(t("yr.year")) + "</th>" +
            ["yr.c.opening", "yr.c.worked", "yr.c.gained", "yr.c.taken", "yr.c.closing", "yr.c.toPay"].map(k => '<th class="n">' + E(t(k)) + "</th>").join("") + "</tr></thead><tbody>" +
            y.rows.slice().reverse().map(r => "<tr><td>" + r.year + '</td><td class="n">' + E(H(r.opening)) + '</td><td class="n">' + E(H(r.worked)) + '</td><td class="n">' + E(H(r.gained)) +
                '</td><td class="n">' + E(r.taken > 0 ? "− " + H(r.taken) : H(0)) + '</td><td class="n"><b>' + E(H(r.closing)) + '</b></td><td class="n">' + E(H(r.toPay)) + "</td></tr>").join("") +
            '</tbody></table></div><p class="info">' + E(t("yr.info")) + "</p></section>";
    }

    function balancesHtml() {
        const b = Leave.balance();
        const r = Hours.recoveryBalance();
        return boardHtml(b, r) + yearsHtml() +
            /* 3.0 (13): carry-over on request — the deciders record it */
            (b && b.previousLeft > 0 && Permissions.can("leave.self.request")
                ? '<div class="card" style="margin-top:1rem"><p>' + E(t("leave.carryInfo", { n: Utils.days(b.previousLeft) })) + "</p>" +
                  '<div class="actions"><input type="number" id="lvCarryDays" min="0.5" step="0.5" max="' + b.previousLeft + '" value="' + b.previousLeft + '" style="max-width:7rem" aria-label="' + E(t("leave.carryDays")) + '">' +
                  '<button type="button" class="button" id="lvCarryAsk">' + E(t("leave.carryAsk")) + '</button><span id="lvCarryMsg" class="success"></span></div></div>' : "");
    }

    function requestsTable(list, withPerson, actions) {
        if (!list.length) return '<p class="empty">' + E(t("leave.none")) + "</p>";
        return '<div class="scroll"><table class="table"><thead><tr>' + (withPerson ? "<th>" + E(t("admin.col.person")) + "</th>" : "") +
            "<th>" + E(t("leave.col.type")) + "</th><th>" + E(t("leave.col.from")) + "</th><th>" + E(t("leave.col.to")) + '</th><th class="num">' +
            E(t("leave.col.days")) + "</th><th>" + E(t("leave.col.status")) + '</th><th class="req-act"></th></tr></thead><tbody>' +
            list.map(r => '<tr class="clickable" data-open="' + E(r.userId + "|" + r.id) + '">' +
                (withPerson ? '<td><span class="person">' + UI.avatar(r.userName, "small") + E(r.userName) + "</span></td>" : "") +
                "<td>" + E(shownType(r) + halfLabel(r)) + (shownComment(r) ? "<br><small>" + E(shownComment(r)) + "</small>" : "") +
                (r.cancelRequest ? " " + UI.badge(t("lv.cancelAskedShort"), "warning") : "") +
                (Store.isOpenRequest(r) && (r.lateNotice || r.overlap || r.overBalance) && r.userId !== me() ? " " + UI.badge(t("lv.flagged"), "warning") : "") +
                (r.imported ? " " + UI.badge(t("flag.imported"), "neutral") : "") + "</td>" +
                "<td>" + Utils.dateDmy(r.startDate) + "</td><td>" + Utils.dateDmy(r.endDate) + '</td><td class="num">' + workingDays(r) + "</td>" +
                "<td>" + UI.badge(t(STATUS_KEYS[r.status]), UI.STATUS_KIND[r.status]) +
                (r.decidedBy ? "<br><small>" + E(t("leave.decidedBy", { name: r.decidedBy })) + "</small>" : "") + "</td>" +
                '<td class="req-act">' + actions(r) + "</td></tr>").join("") + "</tbody></table></div>";
    }

    /* "My requests": own balances and requests, drafts included. Importing approved
       history is a manager's correction (timeclock.correction.approve). */
    function myRequestsHtml() {
        const mine = Store.allRequests().filter(r => r.userId === me()).sort((a, b) => b.startDate.localeCompare(a.startDate));
        const canImport = Permissions.can("timeclock.correction.approve");
        return balancesHtml() +
            '<div class="card" style="margin-top:1rem"><div class="title-row"><h2>' + E(t("leave.myRequests")) + '</h2><div class="actions">' +
            (canImport ? '<button type="button" class="button mini" id="lvTemplate">' + UI.icon("file") + E(t("common.importTemplate")) + "</button>" +
                '<button type="button" class="button mini" id="lvImport">' + UI.icon("upload") + E(t("common.import")) + "</button>" : "") +
            '<button type="button" class="button mini" id="lvExport">' + UI.icon("download") + E(t("common.export")) + "</button>" +
            (canImport ? '<input type="file" id="lvFile" accept=".csv,text/csv" hidden>' : "") + "</div></div>" +
            (canImport ? '<p class="info">' + E(t("leave.importInfo")) + "</p>" : "") +
            '<p id="lvImportMessage"' + (st.msg ? ' class="' + st.msg.cls + '">' + E(st.msg.text) : ">") + "</p>" +
            requestsTable(mine, false, r => r.status === "draft"
                ? '<button type="button" class="button mini primary" data-open-req="' + E(r.userId + "|" + r.id) + '">' + E(t("lv.edit")) + "</button>"
                : Store.isOpenRequest(r) ? '<button type="button" class="button mini danger" data-cancel="' + E(r.id) + '">' + E(t("common.cancel")) + "</button>"
                : r.status === "approved" && !r.cancelRequest && !r.imported ? '<button type="button" class="button mini" data-open-req="' + E(r.userId + "|" + r.id) + '">' + E(t("lv.askCancelBtn")) + "</button>" : "") +
            "</div>";
    }

    /* Queue tabs per profile: team lead (opinion) or managers (final decision) */
    function queueTabs() {
        return canDecide()
            ? [["decide", "lv.q.decide"]].concat(single() ? [] : [["lead", "lv.q.atLead"]],
                [["approved", "cal.approvedPlural"], ["rejected", "cal.rejectedPlural"], ["history", "cal.history"]])
            : [["review", "lv.q.review"], ["sent", "lv.q.sent"], ["decided", "lv.q.decided"], ["history", "cal.history"]];
    }

    /* Requests of the perimeter (never someone else's drafts) */
    function teamRequests() {
        return Store.allRequests().filter(r => r.userId !== me() && r.status !== "draft" && Permissions.canSeeUser(me(), r.userId));
    }

    function inQueue(r, tab) {
        const hasLead = r.status === "pending_lead" && Store.leadsOf(r.userId).length > 0;
        switch (tab) {
            case "decide": return (Store.isOpenRequest(r) && !hasLead) || (r.status === "approved" && !!r.cancelRequest);
            case "lead": return hasLead;
            case "review": return r.status === "pending_lead";
            case "sent": return Store.isOpenRequest(r) && r.status !== "pending_lead";
            case "decided": return r.status === "approved" || r.status === "rejected";
            case "history": return true;
            default: return r.status === tab;
        }
    }

    function queueTableHtml() {
        const tab = st.status || queueTabs()[0][0];
        const list = teamRequests().filter(r => inQueue(r, tab)).sort((a, b) =>
            ["decide", "lead", "review", "sent"].indexOf(tab) >= 0 ? a.startDate.localeCompare(b.startDate) : (b.decidedAt || b.startDate).localeCompare(a.decidedAt || a.startDate));
        return requestsTable(list, true, r => {
            const act = canDecideFor(r.userId) && (Store.isOpenRequest(r) || r.cancelRequest) ? "lv.decideBtn" : canReview() && r.status === "pending_lead" ? "lv.reviewBtn" : "";
            return act ? '<button type="button" class="button mini primary" data-open-req="' + E(r.userId + "|" + r.id) + '">' + E(t(act)) + "</button>" : "";
        });
    }

    function queueHtml() {
        const all = teamRequests();
        const tabs = queueTabs();
        if (!tabs.some(x => x[0] === st.status)) st.status = tabs[0][0];
        const count = k => all.filter(r => inQueue(r, k)).length;
        const waiting = all.filter(r => Store.isOpenRequest(r) && canDecideFor(r.userId)), left = r => Math.round((Utils.utcDate(r.startDate) - Utils.utcDate(Utils.isoLocal(Date.now()))) / 86400000);
        const soon = waiting.filter(r => left(r) >= 0 && left(r) <= (Number(Store.org().leaveRemind1) || 7)).length, past = waiting.filter(r => left(r) < 0).length;
        return (soon || past ? '<div class="banner ' + (past ? "danger" : "warn") + ' block">' + UI.icon("alert") + "<span>" + E(t("lv.late.banner", { soon: String(soon), days: String(Number(Store.org().leaveRemind1) || 7) }) + (past ? " " + t("lv.late.past", { n: String(past) }) : "")) + "</span></div>" : "") +
            '<div class="card"><div class="title-row"><h2>' + E(t(canDecide() ? "admin.requests" : "lv.teamRequests")) + '</h2><div class="actions">' +
            '<button type="button" class="button mini" id="lvExportAll">' + UI.icon("download") + E(t("common.export")) + "</button></div></div>" +
            (canReview() ? '<p class="info">' + E(t("lv.leadInfo")) + "</p>" : "") +
            UI.tabs(tabs.map(([k, label]) => [k, t(label), ["decide", "lead", "review", "sent"].indexOf(k) >= 0 ? count(k) : 0]), st.status, "status", "sub") +
            '<div id="lvReqTable">' + queueTableHtml() + "</div></div>";
    }

    /* 4.8: paid / left to pay per person (everybody who sees the balances); 4.7.26: those who record payments (director, quality manager) also get the totals strip and the "Pay…" buttons */
    function payTrackingHtml(rows) {
        const manage = Permissions.can("hours.payment.manage");
        const cards = rows.map(({ x, rb }) => ({ x, html: payRowsHtml(rb, x.id, manage) })).filter(c => c.html);
        if (!cards.length) return "";
        const eur = Utils.eur, today = Utils.isoLocal(Date.now());
        /* same figures as the cards below: what is left (due − paid) at the gross hourly rate in force today */
        const sum = manage ? rows.reduce((o, { x, rb }) => {
            const rate = Store.rateOn(x.id, today) || 0, paidT = Store.paidTotals(x.id);
            let mine = 0;
            [["sunday", rb.sundayPremium || 0], ["campaign", rb.toPay || 0]].forEach(([k, due]) => { const left = Math.max(0, due - ((rb.paid && rb.paid[k]) || 0)); o.hours += left; mine += left; o.amount += left * rate; if (left > 0.004 && !rate) o.noRate = true; });
            o.items.push({ userId: x.id, hours: mine });
            o.paidHours += paidT.sunday + paidT.campaign; o.paidAmount += paidT.amount || 0;
            return o;
        }, { hours: 0, amount: 0, paidHours: 0, paidAmount: 0, noRate: false, items: [] }) : null;
        informItems = sum ? sum.items : [];
        const strip = sum ? '<div class="pay-sum"><div class="pay-k"><small>' + E(t("pay.sum.hours")) + "</small><b>" + E(Utils.hours(sum.hours)) + "</b></div>" +
            '<div class="pay-k"><small>' + E(t("pay.sum.amount")) + "</small><b>" + (sum.noRate && sum.amount <= 0 ? "—" : E(eur(sum.amount))) + "</b><span>" + E(t("pay.sum.amountSub")) + (sum.noRate ? " · " + E(t("pay.dlg.noRate")) : "") + "</span></div>" +
            '<div class="pay-k"><small>' + E(t("pay.sum.paid")) + "</small><b>" + E(Utils.hours(sum.paidHours)) + "</b><span>" + (sum.paidAmount > 0 ? E(eur(sum.paidAmount)) + " " + E(t("pay.dlg.gross").toLowerCase()) : "") + "</span></div></div>" : "";
        const inform = sum && sum.hours > 0.004 ? '<p class="actions"><button type="button" class="button" id="payInform">' + E(t("pay.inform.btn")) + '</button><span class="info">' + E(t("pay.inform.hint")) + '</span> <strong id="payInformMsg" role="status"></strong></p>' : "";
        return "<h3>" + E(t("pay.title")) + "</h3>" + strip + inform + '<div class="pay-track">' + cards.map(c => '<div class="pay-card"><div class="pay-who">' + UI.avatar(c.x.name, "small") + "<span><strong>" + E(c.x.name) + "</strong><small>" + E(c.x.jobTitle || "") + "</small></span></div>" + c.html + "</div>").join("") + "</div>";
    }

    /* 4.7.26: the payment window (was a browser prompt): the field is pre-filled with what is left, "163h53", "163:53" and "163,88" mean the same, the result is shown before saving */
    function openPayDialog(uid, kind, done) {
        const today = Utils.isoLocal(Date.now()), H = Utils.hours, wk = weeks();
        const rb = Store.withUser(uid, () => Hours.recoveryBalance());
        const due = kind === "sunday" ? (rb.sundayPremium || 0) : (rb.toPay || 0), paid = (rb.paid && rb.paid[kind]) || 0, left = Math.max(0, due - paid);
        const rate = Store.rateOn(uid, today), eur = n => (Number(n) || 0).toLocaleString(I18n.language(), { style: "currency", currency: "EUR" });
        UI.openSheet("<h2>" + E(t("pay.dlg.title")) + '</h2><p class="info">' + E(nameOf(uid)) + " · " + E(t("pay.kind." + kind, wk)) + " · " + E(t("pay.rest")) + " " + E(H(left)) + "</p>" +
            '<label for="payHours"><strong>' + E(t("pay.dlg.hours")) + '</strong></label><div class="pay-field"><input id="payHours" type="text" inputmode="text" autocomplete="off" value="' + E(H(left)) + '"><span>' + E(t("pay.dlg.unit")) + "</span></div>" +
            '<div class="pay-chips"><button type="button" class="button mini" data-fill="all">' + E(t("pay.dlg.all", { n: H(left) })) + '</button><button type="button" class="button mini" data-fill="half">' + E(t("pay.dlg.half", { n: H(left / 2) })) + "</button></div>" +
            '<p class="info">' + E(t("pay.dlg.hint")) + '</p><div class="pay-preview" id="payPreview" aria-live="polite"></div>' +
            '<label for="payNote"><strong>' + E(t("pay.dlg.note")) + '</strong></label><input id="payNote" type="text" maxlength="200" autocomplete="off">' +
            '<p class="error" id="payErr" hidden></p><div class="actions"><span class="spacer"></span><button type="button" class="button" data-close>' + E(t("common.cancel")) +
            '</button><button type="button" class="button primary" id="paySave">' + E(t("pay.dlg.save")) + "</button></div>", dlg => {
            const input = dlg.querySelector("#payHours"), prev = dlg.querySelector("#payPreview"), err = dlg.querySelector("#payErr"), save = dlg.querySelector("#paySave");
            /* within one minute of what is left = what is left, exactly (the displayed "163 h 53" hides a few seconds) */
            const value = () => { const n = Utils.parseHours(input.value); return n !== null && left > 0 && Math.abs(n - left) < 1 / 60 ? left : n; };
            const draw = () => {
                const n = value(); err.hidden = true;
                if (n === null || n === 0) { prev.innerHTML = '<span class="error">' + E(t("pay.dlg.invalid")) + "</span>"; save.disabled = true; return; }
                save.disabled = false;
                const line = (k, v, big) => "<span" + (big ? ' class="big"' : "") + ">" + E(k) + "</span><b" + (big ? ' class="big"' : "") + ">" + v + "</b>";
                prev.innerHTML = line(t("pay.dlg.youPay"), E(H(n)) + " (= " + E(String(Math.round(n * 100) / 100).replace(".", ",")) + " h)") +
                    (rate ? line(t("pay.dlg.rate"), E(eur(rate))) + line(t("pay.dlg.gross"), E(eur(n * rate))) : line(t("pay.dlg.gross"), '<span class="pay-missing">' + E(t("pay.dlg.noRate")) + "</span>")) +
                    line(t("pay.dlg.after"), E(H(Math.max(0, left - n))), true) + (n > left + 0.004 ? '<span class="warning pay-over">' + E(t("pay.dlg.over", { n: H(left) })) + "</span>" : "");
            };
            input.addEventListener("input", draw);
            dlg.querySelectorAll("[data-fill]").forEach(b => b.addEventListener("click", () => { input.value = H(b.dataset.fill === "all" ? left : left / 2); draw(); input.focus(); }));
            save.addEventListener("click", () => {
                const n = value();
                if (n === null || n === 0) { draw(); return; }
                const res = Store.addPayment(uid, kind, n, dlg.querySelector("#payNote").value);
                if (res !== true) { err.textContent = t("pay.err." + res); err.hidden = false; return; }
                UI.closeSheet(); done();
            });
            draw();
        });
    }

    /* 4.7.38: correction of a payment already recorded (hours, reason) or its cancellation — the technician is told either way */
    function openPayCorrectDialog(id, done) {
        const p = Store.payments().find(x => x.id === id);
        if (!p) return;
        const H = Utils.hours, eur = Utils.eur, wk = weeks();
        const rb = Store.withUser(p.userId, () => Hours.recoveryBalance());
        const due = p.kind === "sunday" ? (rb.sundayPremium || 0) : (rb.toPay || 0), paidOthers = ((rb.paid && rb.paid[p.kind]) || 0) - p.hours;
        const who = nameOf(p.userId);
        UI.openSheet("<h2>" + E(t("pay.corr.title")) + '</h2><p class="info">' + E(who) + " · " + E(t("pay.kind." + p.kind, wk)) + "<br>" +
            E(t("pay.corr.was", { date: Utils.dateDmy(p.at.slice(0, 10)), hours: H(p.hours), amount: p.amount ? eur(p.amount) : "—" })) + "</p>" +
            '<label for="pcHours"><strong>' + E(t("pay.corr.hours")) + '</strong></label><div class="pay-field"><input id="pcHours" type="text" autocomplete="off" value="' + E(H(p.hours)) + '"><span>' + E(t("pay.dlg.unit")) + "</span></div>" +
            '<div class="pay-preview" id="pcPrev" aria-live="polite"></div>' +
            '<label for="pcWhy"><strong>' + E(t("pay.corr.reason")) + '</strong></label><input id="pcWhy" type="text" maxlength="200" autocomplete="off">' +
            '<p class="banner" id="pcWarn">' + E(t("pay.corr.warn", { name: who })) + '</p><p class="error" id="pcErr" hidden></p>' +
            '<div class="actions"><button type="button" class="button danger" id="pcCancelPay">' + E(t("pay.corr.cancelPay")) + '</button><span class="spacer"></span><button type="button" class="button" data-close>' + E(t("common.cancel")) +
            '</button><button type="button" class="button primary" id="pcSave">' + E(t("pay.corr.save")) + "</button></div>", dlg => {
            const input = dlg.querySelector("#pcHours"), prev = dlg.querySelector("#pcPrev"), err = dlg.querySelector("#pcErr"), save = dlg.querySelector("#pcSave");
            const draw = () => {
                const n = Utils.parseHours(input.value); err.hidden = true;
                if (n === null || n <= 0) { prev.innerHTML = '<span class="error">' + E(t("pay.dlg.invalid")) + "</span>"; save.disabled = true; return; }
                save.disabled = false;
                prev.innerHTML = "<span>" + E(t("pay.dlg.youPay")) + "</span><b>" + E(H(n)) + "</b><span class=\"big\">" + E(t("pay.corr.after")) + '</span><b class="big">' + E(H(Math.max(0, due - paidOthers - n))) + "</b>" +
                    (n > due - paidOthers + 0.004 ? '<span class="warning pay-over">' + E(t("pay.dlg.over", { n: H(Math.max(0, due - paidOthers)) })) + "</span>" : "");
            };
            input.addEventListener("input", draw);
            save.addEventListener("click", () => {
                const n = Utils.parseHours(input.value);
                if (n === null || n <= 0) { draw(); return; }
                const res = Store.correctPayment(id, n, dlg.querySelector("#pcWhy").value);
                if (res !== true) { err.textContent = t("pay.err." + res); err.hidden = false; return; }
                UI.closeSheet(); done();
            });
            dlg.querySelector("#pcCancelPay").addEventListener("click", () => {
                if (!confirm(t("pay.confirmRemove"))) return;
                Store.removePayment(id, dlg.querySelector("#pcWhy").value); UI.closeSheet(); done();
            });
            draw();
        });
    }

    /* 4.7.38: the "Payment" tab of an employee's file (managers): key figures, one card per kind with its history and a correction button */
    function payTabHtml(r, uid) {
        const H = Utils.hours, eur = Utils.eur, wk = weeks(), today = Utils.isoLocal(Date.now());
        const manage = Permissions.can("hours.payment.manage"), rate = Store.rateOn(uid, today), paidT = Store.paidTotals(uid), list = Store.payments(uid);
        const kinds = [["sunday", r.sundayPremium || 0], ["campaign", r.toPay || 0]].filter(k => k[1] > 0.004 || (r.paid && r.paid[k[0]] > 0));
        if (!kinds.length) return '<p class="info">' + E(t("team.pay.none")) + "</p>";
        const totalDue = kinds.reduce((a, k) => a + Math.max(0, k[1]), 0), totalPaid = kinds.reduce((a, k) => a + ((r.paid && r.paid[k[0]]) || 0), 0);
        const left = kinds.reduce((a, k) => a + Math.max(0, k[1] - ((r.paid && r.paid[k[0]]) || 0)), 0), pct = totalDue > 0 ? Math.min(100, Math.round(totalPaid / totalDue * 100)) : 100;
        const kpi = (cls, k, v, sub) => '<div class="pt-kpi ' + cls + '"><small>' + E(k) + "</small><b>" + E(v) + "</b><span>" + E(sub) + "</span></div>";
        const strip = '<div class="pt-kpis">' + kpi("pri", t("pay.t.left"), H(left), rate ? t("pay.t.leftSub", { amount: eur(left * rate) }) : t("pay.dlg.noRate")) +
            kpi("", t("pay.t.paid"), H(totalPaid), manage ? t("pay.t.paidSub", { amount: eur(paidT.amount || 0), n: list.length }) : "") +
            kpi("", t("pay.t.total"), H(totalDue), kinds.map(k => t("pay.kind." + k[0], wk) + " " + H(Math.max(0, k[1]))).join(" + ")) +
            kpi("", t("pay.t.progress"), pct + " %", list.length ? t("pay.t.last", { date: Utils.dateDmy(list[0].at.slice(0, 10)) }) : t("pay.t.none")) + "</div>";
        const cards = kinds.map(([k, due]) => {
            const paid = (r.paid && r.paid[k]) || 0, rest = due - paid, p = due > 0 ? Math.max(0, Math.min(100, paid / due * 100)) : 100, done = rest <= 0.004;
            const mine = list.filter(x => x.kind === k), amountPaid = mine.reduce((a, x) => a + (x.amount || 0), 0);
            const weeksHtml = k === "campaign" && r.payWeeks && r.payWeeks.length ? '<details open><summary>' + E(t("pay.t.weeks")) + '</summary><div class="pt-weeks">' + r.payWeeks.map(w =>
                '<div class="' + (w.v > 0.004 ? "" : "z") + '"><b>S' + w.week + "</b>" + (w.v > 0.004 ? E(H(w.v)) : "—") + "</div>").join("") + '</div><p class="info">' + E(t("pay.t.weeksInfo")) + "</p></details>" : "";
            const hist = manage && mine.length ? "<details><summary>" + E(t("pay.t.hist", { n: mine.length })) + '</summary><div class="pt-hist">' + mine.map(x =>
                '<div class="pt-hrow"><div class="pt-hmain"><b>' + Utils.dateDmy(x.at.slice(0, 10)) + "</b><small>" + E(t("pay.t.by", { name: nameOf(x.by) })) + (x.note ? " · " + E(x.note) : "") +
                (x.corrected ? "<br>" + E(t("pay.corr.done", { date: Utils.dateDmy(x.corrected.at.slice(0, 10)), from: H(x.corrected.from) })) + (x.corrected.reason ? " · " + E(x.corrected.reason) : "") : "") + '</small></div><div class="pt-hnum"><b>' + H(x.hours) +
                "</b><span>" + (x.amount ? E(eur(x.amount)) : "—") + '</span></div><button type="button" class="button mini" data-paycorr="' + E(x.id) + '">' + E(t("pay.corr.btn")) + "</button></div>").join("") + "</div></details>" : "";
            return '<div class="pt-card"><div class="pt-hd"><h3>' + E(t("pay.kind." + k, wk)) + "</h3>" + UI.badge(done ? t("pay.settled") : t("pay.left", { n: H(rest) }), done ? "success" : "warning") + "</div>" +
                '<div class="pay-bar" role="img" aria-label="' + Math.round(p) + ' %"><i class="' + (done ? "done" : "left") + '" style="width:' + p.toFixed(0) + '%"></i></div>' +
                '<div class="pay-nums"><div><b>' + E(H(due)) + "</b>" + E(t("pay.due")) + "</div><div><b>" + E(H(paid)) + "</b>" + E(t("pay.paid")) + "</div><div><b>" + E(H(Math.max(0, rest))) + "</b>" + E(t("pay.rest")) + "</div></div>" +
                (manage ? '<div class="pt-eur"><span>' + E(done ? t("pay.t.grossPaid") : t("pay.t.grossLeft")) + "</span><b>" + E(done ? eur(amountPaid) : rate ? eur(Math.max(0, rest) * rate) : "—") + "</b></div>" +
                    '<div class="pt-acts"><button type="button" class="button primary"' + (done ? " disabled" : "") + ' data-pay="' + E(uid + "|" + k) + '">' + E(t("pay.btn")) + '</button> <button type="button" class="button" data-paysheet="' + E(uid) + '">' + E(t("pay.sheetTitle")) + "</button></div>" : "") + weeksHtml + hist + "</div>";
        }).join("");
        return strip + '<div class="pt-cards">' + cards + "</div>";
    }

    /* 4.8: the director alone sees the detail of the payments (and can cancel one) */
    function paymentsHistoryHtml() {
        const list = Store.payments();
        if (!list.length) return "";
        const eur = Utils.eur;
        return "<h3>" + E(t("pay.history")) + '</h3><div class="scroll"><table class="table"><thead><tr><th>' + E(t("pay.h.date")) + "</th><th>" + E(t("admin.col.person")) + "</th><th>" + E(t("pay.h.kind")) +
            '</th><th class="num">' + E(t("pay.h.hours")) + '</th><th class="num">' + E(t("pay.col.amount")) + '</th><th></th></tr></thead><tbody>' + list.slice(0, 30).map(p =>
            "<tr><td>" + Utils.dateDmy(p.at.slice(0, 10)) + "</td><td>" + E(nameOf(p.userId)) + "</td><td>" + E(t("pay.kind." + p.kind, weeks())) + '</td><td class="num">' + Utils.hours(p.hours) +
            '</td><td class="num">' + (p.amount ? E(eur(p.amount)) : "—") + '</td><td><button type="button" class="button mini danger" data-unpay="' + E(p.id) + '">' + E(t("common.cancel")) + "</button></td></tr>").join("") + "</tbody></table></div>";
    }

    /* 3.0: balances of one's perimeter — the team lead sees his technicians, the managers everybody */
    function balancesAdminHtml() {
        const rows = people().filter(x => Permissions.has(x.id, "leave.self.request"))
            .map(x => Store.withUser(x.id, () => ({ x, lb: Leave.balance(), rb: Hours.recoveryBalance() })));
        const wk = weeks(), H = Utils.hours, D = Utils.days;
        /* 4.7.39: one theme at a time (4 or 5 columns, everybody comparable, no sideways scroll); on a phone each row becomes a small card */
        const themes = {
            cp: { title: t("leave.type.paid"), cols: ["leave.earned", "leave.carriedDays", "leave.taken", "leave.pending", "leave.available"],
                cells: ({ lb }) => lb ? [D(lb.earned), D(lb.carried), D(lb.taken), D(lb.pending), "<strong>" + D(lb.available) + "</strong>" + (lb.previousLeft ? "<small>" + E(t("leave.previousLeftShort", { n: D(lb.previousLeft) })) + "</small>" : "")] : null },
            out: { title: t("lb.out.title"), cols: ["lb.r.available", "leave.l.taken", "lb.r.requested", "lb.r.toValidateOut"],
                cells: ({ rb }) => [rb.available < -0.004 ? '<span class="negative">' + H(rb.available) + "</span>" : "<strong>" + H(rb.available) + "</strong>", H(rb.taken), H(rb.requested), H(rb.bankPending)] },
            camp: { title: t("lb.pay.title", wk), cols: ["lb.r.paid", "lb.r.inProgress", "lb.r.toValidate", "lb.r.totalCampaign"],
                cells: ({ rb }) => [H(rb.payPaid), H(rb.payInProgress), H(rb.payPending), "<strong>" + H(Math.max(0, rb.toPay || 0)) + "</strong>"] }
        };
        const th = themes[st.bal] || themes.cp;
        const tabs = UI.tabs([["cp", t("leave.type.paid")], ["out", t("bal.t.out")], ["camp", t("bal.t.camp", wk)]], st.bal, "balTheme", "sub");
        return '<div class="card"><div class="bal-head"><h2>' + E(t("cal.balancesTitle")) + "</h2>" + tabs + '</div><p class="info">' + E(th.title) + '</p><table class="table bal-cmp"><thead><tr><th>' + E(t("admin.col.person")) + "</th>" +
            th.cols.map(k => '<th class="num">' + E(t(k)) + "</th>").join("") + "<th></th></tr></thead><tbody>" +
            rows.map(r => { const { x, lb } = r, cells = th.cells(r);
                return '<tr><td><span class="person">' + UI.avatar(x.name, "small") + "<span>" + E(x.name) + "<small>" + E(x.jobTitle || "") + "</small></span></span></td>" +
                    (cells ? cells.map((c, i) => '<td class="num" data-l="' + E(t(th.cols[i])) + '">' + c + "</td>").join("") : '<td colspan="' + th.cols.length + '" class="info">' + E(t("leave.needHireDate")) + "</td>") +
                    "<td>" + (lb && canDecideFor(x.id) ? '<button type="button" class="button mini" data-carry="' + E(x.id) + '">' + E(t("leave.carryRecord")) + "</button>" : "") + "</td></tr>"; }).join("") +
            "</tbody></table>" + '<p class="info" id="lvCarryResult"></p>' + payTrackingHtml(rows) + paymentsHistoryHtml() + "</div>" + PaySheet.panelHtml();
    }

    /* ---------- CSV (technician: own requests) ---------- */

    function matchAny(raw, map) {
        const s = Utils.simplify(raw);
        let found = null;
        Object.keys(map).forEach(value => {
            map[value].forEach(key => {
                if (found) return;
                if (Utils.simplify(key) === s || I18n.allTranslations(key).some(l => Utils.simplify(l) === s)) found = value;
            });
        });
        return found;
    }

    function typeFromCsv(raw) {
        if (String(raw || "").trim() === "") return "paid_leave";
        const direct = matchAny(raw, { paid_leave: ["leave.type.paid", "paid_leave", "conge_paye", "cp"], time_off: ["leave.type.timeOff", "time_off", "heure_recuperer"],
            other: ["leave.type.other", "other"] });
        if (direct) return direct;
        const s = Utils.simplify(raw);
        if (s.includes("recup") || s.includes("recov")) return "time_off";
        if (s.includes("cong") || s.includes("vacac") || s.includes("urlaub") || s.includes("leave")) return "paid_leave";
        return null;
    }

    function statusImportable(raw) {
        return String(raw || "").trim() === "" ||
            matchAny(raw, { approved: ["leave.status.approved", "approved", "acceptee", "accordee"] }) === "approved";
    }

    function importCsv(text) { return Store.batch(() => importRows(text)); }

    function importRows(text) {
        let imported = 0, ignored = 0, notApproved = 0;
        Utils.parseCsv(text).forEach((r, i) => {
            if (i === 0 && !Utils.parseDate(r[0])) return;
            if (!statusImportable(r[4])) { notApproved += 1; return; }
            const start = Utils.parseDate(r[0]);
            const end = Utils.parseDate(r[1]);
            const type = typeFromCsv(r[2]);
            if (!start || !end || !type || end < start) { ignored += 1; return; }
            if (Store.addApprovedRequest({ type, startDate: start, endDate: end, comment: (r[3] || "").trim() })) imported += 1;
            else ignored += 1;
        });
        return { imported, ignored, notApproved };
    }

    const COLUMN_KEYS = ["leave.csv.start", "leave.csv.end", "leave.csv.type", "leave.csv.comment"];

    function template() {
        const rows = [COLUMN_KEYS.map(k => t(k)),
            ["14/07/2025", "25/07/2025", t("leave.type.paid"), ""],
            ["23/12/2025", "31/12/2025", "", ""],
            ["09/03/2026", "09/03/2026", t("leave.type.timeOff"), ""]];
        Utils.download(Utils.toCsv(rows), t("leave.templateFile") + ".csv", "text/csv;charset=utf-8");
    }

    /* Own requests (technician) or every request with the person (admin) */
    function exportList(all, format) {
        /* "all" = the requests of one's perimeter (never other people's drafts) */
        const list = all ? teamRequests() : Store.allRequests().filter(r => r.userId === me());
        const head = (all ? [t("admin.col.person")] : []).concat(COLUMN_KEYS.map(k => t(k)), [t("leave.csv.status"), t("leave.csv.days")]);
        const rows = [head].concat(list.map(r => (all ? [r.userName] : []).concat([Utils.dateDmy(r.startDate), Utils.dateDmy(r.endDate), typeLabel(r.type),
            r.comment, t(STATUS_KEYS[r.status] || r.status), workingDays(r)])));
        if (rows.length > 1) Exports.tableOut(format, { title: t(all ? "nav.team" : "nav.leave") + " — " + t("leave.exportFile").replace(/_/g, " "), head, rows: rows.slice(1), fileBase: t("leave.exportFile") + "_" + Utils.isoLocal(Date.now()) });
        return rows.length - 1;
    }

    /* ---------- 4.7.42: quick access "I'm going on leave" (team lead, quality manager, director) ---------- */
    const awayOffer = () => Permissions.can("leave.self.declare") && !Permissions.can("leave.self.request");
    function awayDates() {
        const p = Store.profile(), today = Utils.isoLocal(Date.now());
        let from = p.awayFrom, to = p.awayTo;
        if (!from && p.awayRequestId) {
            const r = Store.requests().find(x => x.id === p.awayRequestId);
            if (r) { from = r.startDate; to = r.endDate; }
        }
        return from && to && to >= today ? { from, to, replace: !!p.awayFrom } : null;
    }
    function awayBarHtml() {
        const a = awayOffer() ? awayDates() : null;
        return a ? '<div class="banner info away-bar">' + UI.icon("calendar") + "<span>" + E(t(a.replace ? "away.bar" : "away.barCal", { from: Utils.dateDmy(a.from), to: Utils.dateDmy(a.to) })) +
            '</span><span class="spacer"></span><button type="button" class="button" id="lvAwayEdit">' + E(t("away.edit")) + '</button><button type="button" class="button" id="lvAwayOff">' + E(t("away.cancel")) + "</button></div>" : "";
    }
    /* 4.7.52: the temporary manager sees what he holds and until when */
    function relayBarHtml() {
        return Store.relaysFor(me()).map(r => '<div class="banner info relay-bar">' + UI.icon("shield") + "<span>" +
            E(t("away.relay.banner", { from: Utils.dateDmy(r.from), to: Utils.dateDmy(r.to), by: r.by, rights: r.rights.map(x => t("perm." + x)).join(", ") })) + "</span></div>").join("");
    }
    /* 4.7.52: everybody sees who decides and is away, who holds the relay, and the days when nobody is in charge */
    function staffBarHtml() {
        const today = Utils.isoLocal(Date.now());
        const rows = Store.staffAway().filter(x => x.id !== me()).map(x => '<div class="banner info staff-bar">' + UI.icon("calendar") + "<span>" +
            E(t("staff.bar.away", { name: x.name, from: Utils.dateDmy(x.from), to: Utils.dateDmy(x.to) }) + (x.relayTo.length ? " " + t("staff.bar.relay", { who: x.relayTo.join(", ") }) : "")) + "</span></div>");
        const gap = Store.noOneInCharge(today, Utils.addDays(today, 120));
        if (gap) rows.push('<div class="banner warn staff-bar">' + UI.icon("calendar") + "<span>" + E(t("staff.bar.none", { from: Utils.dateDmy(gap.from), to: Utils.dateDmy(gap.to) })) + "</span></div>");
        return rows.join("");
    }
    /* 4.7.52: after "I am leaving", when nobody is left in charge: warn the technicians (in-app now, e-mail and SMS with the platform) */
    function openNoManager(gap) {
        const par = { from: Utils.dateDmy(gap.from), to: Utils.dateDmy(gap.to) }, list = Store.technicians();
        UI.openSheet("<h2>" + E(t("nm.title", par)) + '</h2><p class="info">' + E(t("nm.intro")) + "</p>" +
            "<label>" + E(t("nm.contact")) + '<input id="nmContact" maxlength="160" placeholder="' + E(t("nm.contactPh")) + '"></label>' +
            "<b>" + E(t("nm.recipients")) + " (" + list.length + ")</b><ul class=\"nm-list\">" +
            list.map(x => "<li>" + E(x.name) + (x.email ? "" : ' <small class="error">' + E(t("nm.noMail")) + "</small>") + (x.phone ? "" : ' <small class="error">' + E(t("nm.noPhone")) + "</small>") + "</li>").join("") + "</ul>" +
            '<p class="info">' + E(t("nm.note")) + "</p><p id=\"nmMsg\" class=\"info\"></p>" +
            '<div class="actions"><button type="button" class="button primary" id="nmSend">' + UI.icon("check") + "<span>" + E(t("nm.send")) + "</span></button>" +
            '<span class="spacer"></span><button type="button" class="button" data-close>' + E(t("nm.later")) + "</button></div>",
        dlg => dlg.querySelector("#nmSend").addEventListener("click", () => {
            const r = Store.announceNoManager({ from: gap.from, to: gap.to, contact: dlg.querySelector("#nmContact").value });
            if (!Array.isArray(r)) { dlg.querySelector("#nmMsg").textContent = t("lv.err.forbidden"); return; }
            UI.closeSheet();
            UI.toast(E(t("nm.sent", { n: r.length })));
        }));
    }
    function paintAwayBar() {
        const z = root.querySelector("#lvAwayBar");
        if (!z) return;
        z.innerHTML = staffBarHtml() + relayBarHtml() + awayBarHtml();
        if (z.querySelector("#lvAwayEdit")) z.querySelector("#lvAwayEdit").addEventListener("click", openAway);
        if (z.querySelector("#lvAwayOff")) z.querySelector("#lvAwayOff").addEventListener("click", () => {
            if (!confirm(t("away.cancelConfirm"))) return;
            Store.clearAway(); paintAwayBar(); render();
        });
    }
    function openAway() {
        const cur = awayDates();
        UI.openSheet("<h2>" + E(t("away.title")) + '</h2><p class="info">' + E(t("away.intro")) + "</p>" +
            '<div class="grid-2"><label>' + E(t("leave.from")) + '<input type="date" id="awFrom" value="' + E(cur ? cur.from : "") + '"></label>' +
            "<label>" + E(t("away.to")) + '<input type="date" id="awTo" value="' + E(cur ? cur.to : "") + '"></label></div>' +
            '<label class="away-check"><input type="checkbox" id="awCal" checked> <span>' + E(t("away.cal")) + "<small>" + E(t("away.calInfo")) + "</small></span></label>" +
            '<label class="away-check"><input type="checkbox" id="awRep" checked> <span>' + E(t("away.rep")) + "<small>" + E(t("away.repInfo")) + "</small></span></label>" +
            '<div id="awRelay"></div>' +
            '<p class="banner warn">' + E(t("away.noHours")) + "</p>" +
            '<p id="awError" class="error"></p>' +
            '<div class="actions"><button type="button" class="button primary" id="awSave">' + UI.icon("check") + '<span id="awSaveLbl">' + E(t("common.save")) + "</span></button>" +
            '<button type="button" class="button" id="awSkip" hidden>' + E(t("away.relay.skip")) + "</button>" +
            '<span class="spacer"></span><button type="button" class="button" data-close>' + E(t("common.cancel")) + "</button></div>",
        dlg => {
            const q = x => dlg.querySelector(x);
            /* 4.7.52: when the dates leave no manager at all, a temporary manager is proposed (team lead, the freest first) with the actions handed over */
            const canRelay = Permissions.can("permissions.manage") && Permissions.can("leave.global.approve");
            const prev = Store.relaysBy(me());
            const paintRelay = () => {
                const z = q("#awRelay"), from = q("#awFrom").value, to = q("#awTo").value;
                const gap = canRelay && q("#awRep").checked && from && to && to >= from ? Store.uncoveredPeriod(me(), from, to) : null;
                const keep = q("#awWho") ? { who: q("#awWho").value, rights: [...dlg.querySelectorAll("[data-awr]")].filter(x => x.checked).map(x => x.dataset.awr) } : null;
                if (!gap) { z.innerHTML = ""; syncButtons(); return; }
                const cands = Store.relayCandidates(gap.from, gap.to), proposed = (cands.find(c => !c.busy) || {}).id || "";
                const was = prev.length && prev[0].from === gap.from && prev[0].to === gap.to ? prev[0].userId : "";
                const sel = keep ? keep.who : (was || proposed);
                const rights = keep ? keep.rights : (prev.length && was ? prev.map(x => x.permission) : Store.RELAY_DEFAULT);
                const par = { from: Utils.dateDmy(gap.from), to: Utils.dateDmy(gap.to), who: gap.away.join(", ") };
                z.innerHTML = '<div class="away-relay"><p class="banner warn">' + E(t(gap.away.length ? "away.relay.gap" : "away.relay.gapNone", par)) + "</p>" +
                    (cands.length ? "<b>" + E(t("away.relay.title")) + '</b><label>' + E(t("away.relay.who")) + '<select id="awWho"><option value="">—</option>' +
                        cands.map(c => '<option value="' + E(c.id) + '"' + (c.id === sel ? " selected" : "") + ">" + E(c.name) + (c.busy ? " — " + E(t("away.relay.busy", { n: c.busy })) : "") +
                            (c.id === proposed && !was ? " (" + E(t("away.relay.suggested")) + ")" : "") + "</option>").join("") + "</select></label>" +
                        '<p class="info">' + E(t("away.relay.period")) + " : " + E(par.from) + " → " + E(par.to) + "</p><b>" + E(t("away.relay.rights")) + "</b>" +
                        Store.RELAY_RIGHTS.filter(r => Permissions.can(r)).map(r => '<label class="away-check"><input type="checkbox" data-awr="' + r + '"' + (rights.indexOf(r) >= 0 ? " checked" : "") + "> <span>" + E(t("perm." + r)) + "</span></label>").join("") +
                        '<p class="info">' + E(t("away.relay.note")) + "</p>"
                        : '<p class="banner warn">' + E(t("away.relay.noOne", par)) + "</p>") + "</div>";
                if (q("#awWho")) q("#awWho").addEventListener("change", syncButtons);
                syncButtons();
            };
            const syncButtons = () => {
                const on = !!(q("#awWho") && q("#awWho").value);
                q("#awSaveLbl").textContent = t(on ? "away.relay.save" : "common.save");
                q("#awSkip").hidden = !on;
            };
            ["#awFrom", "#awTo"].forEach(x => { q(x).addEventListener("change", paintRelay); q(x).addEventListener("input", paintRelay); });
            q("#awRep").addEventListener("change", paintRelay);
            paintRelay();
            const save = withRelay => {
                const from = q("#awFrom").value, to = q("#awTo").value, cal = q("#awCal").checked, rep = q("#awRep").checked;
                if (!from || !to) { q("#awError").textContent = t("leave.errDates"); return; }
                if (to < from) { q("#awError").textContent = t("leave.errOrder"); return; }
                if (!cal && !rep) { q("#awError").textContent = t("away.errNone"); return; }
                if (cal && overlaps(me(), from, to, Store.profile().awayRequestId)) { q("#awError").textContent = t("leave.errOverlap"); return; }
                const relay = withRelay && q("#awWho") && q("#awWho").value ? { userId: q("#awWho").value, rights: [...dlg.querySelectorAll("[data-awr]")].filter(x => x.checked).map(x => x.dataset.awr) } : null;
                if (relay && !relay.rights.length) { q("#awError").textContent = t("away.relay.errRights"); return; }
                const r = Store.declareAway(from, to, { calendar: cal, replace: rep, comment: t("away.comment"), relay });
                if (r !== true) { q("#awError").textContent = t(r === "badDates" ? "pref.awayErr" : "lv.err.forbidden"); return; }
                UI.closeSheet();
                const d = Utils.localDate(from); st.year = d.getFullYear(); st.month = d.getMonth();
                paintAwayBar(); render();
                const gap = rep ? Store.noOneInCharge(from, to) : null;
                if (gap) openNoManager(gap);
            };
            q("#awSave").addEventListener("click", () => save(true));
            q("#awSkip").addEventListener("click", () => save(false));
        });
    }

    /* ---------- Render ---------- */

    /* Tabs by permission: own requests first (who requests leave), calendar, team balances.
       4.7: the queue (opinion or decision) lives in "To validate" → Leave (queueInto) */
    function tabsOf() {
        const declareOnly = !Permissions.can("leave.self.request") && Permissions.can("leave.self.declare");   /* 4.7.29: a manager declares his own absences, the calendar stays first */
        return (Permissions.can("leave.self.request") ? [["mine", t("cal.myTab")]] : [])
            .concat([["calendar", t("cal.title")]])
            /* 4.7.42: a team lead sees "My requests and balances" only when a manager grants "leave.self.view".
               4.7.51: the quality manager and the director no longer get it by default (they declare their absences, they do not clock hours); the same grant brings it back */
            .concat(declareOnly && Permissions.can("leave.self.view") ? [["mine", t("cal.myTab")]] : [])
            .concat(Permissions.canAny(["leave.global.view", "leave.team.view"]) ? [["balances", t("cal.balancesTab")]] : []);
    }

    /* 4.7: the leave queue drawn in another page's zone ("To validate" → Leave) */
    function queueInto(zone) {
        zone.innerHTML = queueHtml();
        UI.onTabs(zone, "status", k => {
            st.status = k;
            const table = zone.querySelector("#lvReqTable");
            table.innerHTML = queueTableHtml();
            wireRows(table);
            UI.fadeIn(table);
        });
        wireRows(zone);
        zone.querySelector("#lvExportAll").addEventListener("click", () => UI.askFormat(["pdf", "xlsx"], f => exportList(true, f)));
    }

    /* Header and tabs are drawn ONCE (init); data changes and tab clicks only
       redraw the body (#lvBody) — no flicker, the indicator slides. */
    function layout() {
        if (!tabsOf().some(x => x[0] === st.tab)) st.tab = tabsOf()[0][0];
        /* 3.0: "New request" for people who request leave, and for the managers (on behalf) */
        const canNew = Permissions.can("leave.self.request") || isAdmin();   /* 4.7.51: a team lead no longer gets a "+" (he signals his absence with the away button) */
        /* 4.1.4: the "+" sits at the end of the tab line (no line of its own) */
        root.innerHTML = UI.pageHeader(t("nav.leave"), t(seesTeam() ? "cal.subtitleAdmin" : "cal.subtitle")) +
            '<div class="tab-row lv-row">' + UI.tabs(tabsOf(), st.tab, "leave") +
            (awayOffer() ? '<button type="button" class="button away-btn" id="lvAway" title="' + E(t("away.button")) + '" aria-label="' + E(t("away.button")) + '">' + UI.icon("calendar") + "<span>" + E(t("away.button")) + "</span></button>" : "") +
            (canNew ? '<button type="button" class="button primary plus-only" id="lvNew" aria-label="' + E(t("leave.newRequest")) + '" title="' + E(t("leave.newRequest")) + '">' + UI.icon("plus") + '<span class="plus-label">' + E(t("leave.newRequest")) + "</span></button>" : "") +
            '</div><div id="lvAwayBar"></div><div id="lvBody"></div>';
        if (canNew) root.querySelector("#lvNew").addEventListener("click", openNewRequest);
        if (root.querySelector("#lvAway")) root.querySelector("#lvAway").addEventListener("click", openAway);
        paintAwayBar();
        UI.onTabs(root, "leave", k => { st.tab = k; st.msg = null; App.setSub("leave", k); render(); UI.fadeIn(root.querySelector("#lvBody")); });
        render();
    }

    function render() {
        if (!root) return;
        const zone = root.querySelector("#lvBody");
        if (!zone) return;
        zone.innerHTML = st.tab === "calendar" ? calendarHtml() : st.tab === "balances" ? balancesAdminHtml() : myRequestsHtml();
        wire();
    }

    /* A row, a calendar chip or its Review / Decide / Edit button opens the detail
       sheet, where the circuit actions are taken (reason and justification included) */
    function wireRows(scope) {
        scope.querySelectorAll("[data-req], tr[data-open]").forEach(el => el.addEventListener("click", ev => {
            if (ev.target.closest("button[data-cancel]")) return;
            const [owner, id] = (el.dataset.req || el.dataset.open).split("|");
            openDetail(owner, id);
        }));
    }

    function wire() {
        const q = s => root.querySelector(s);
        root.querySelectorAll("[data-view]").forEach(b => b.addEventListener("click", () => { st.view = b.dataset.view; render(); }));
        root.querySelectorAll("[data-move]").forEach(b => b.addEventListener("click", () => { move(+b.dataset.move); render(); }));
        if (q("#lvPerson")) q("#lvPerson").addEventListener("change", e => { st.person = e.target.value; render(); });
        if (q("#lvType")) q("#lvType").addEventListener("change", e => { st.type = e.target.value; render(); });
        if (q("#lvRejected")) q("#lvRejected").addEventListener("change", e => { st.showRejected = e.target.checked; render(); });
        wireRows(q("#lvBody"));
        /* cancelling keeps the request and its history (status "cancelled") */
        root.querySelectorAll("[data-cancel]").forEach(b => b.addEventListener("click", ev => {
            ev.stopPropagation();
            if (confirm(t("leave.confirmCancel"))) Store.cancelRequest(b.dataset.cancel);
        }));
        if (q("#lvCarryAsk")) q("#lvCarryAsk").addEventListener("click", () => {
            const ok = Store.requestCarryOver(q("#lvCarryDays").value, "");
            q("#lvCarryMsg").textContent = ok ? t("leave.carrySent") : t("lv.err.badDays");
        });
        root.querySelectorAll("[data-carry]").forEach(b => b.addEventListener("click", () => {
            const n = prompt(t("leave.carryPrompt", { name: nameOf(b.dataset.carry) }), "");
            if (n === null) return;
            const res = Store.carryOver(b.dataset.carry, String(n).replace(",", "."), "");
            if (res !== true) { q("#lvCarryResult").textContent = t("lv.err." + res); return; }
            render();
        }));
        UI.onTabs(root, "balTheme", k => { st.bal = k; render(); });
        PaySheet.attach(root, render);
        root.querySelectorAll("[data-pay]").forEach(b => b.addEventListener("click", () => {
            const [uid, kind] = b.dataset.pay.split("|");
            openPayDialog(uid, kind, render);
        }));
        if (q("#payInform")) q("#payInform").addEventListener("click", () => {
            if (!confirm(t("pay.inform.confirm", { n: informItems.filter(x => x.hours > 1 / 120).length }))) return;
            const n = Store.noticePayDue(informItems);
            q("#payInformMsg").textContent = t("pay.inform.done", { n });
        });
        root.querySelectorAll("[data-unpay]").forEach(b => b.addEventListener("click", () => { if (confirm(t("pay.confirmRemove"))) { Store.removePayment(b.dataset.unpay); render(); } }));
        if (q("#lvExport")) q("#lvExport").addEventListener("click", () => UI.askFormat(["pdf", "xlsx"], f => {
            const n = exportList(false, f);
            st.msg = { cls: n ? "success" : "error", text: n ? t("leave.exported", { n }) : t("leave.nothingToExport") };
            render();
        }));
        if (q("#lvTemplate")) {
            q("#lvTemplate").addEventListener("click", template);
            const file = q("#lvFile");
            q("#lvImport").addEventListener("click", () => { file.value = ""; file.click(); });
            file.addEventListener("change", () => {
                if (!file.files[0]) return;
                Utils.readText(file.files[0]).then(text => {
                    const r = importCsv(text);
                    const extra = (r.ignored ? " — " + t("leave.importIgnored", { n: r.ignored }) : "") +
                        (r.notApproved ? " — " + t("leave.importNotApproved", { n: r.notApproved }) : "");
                    /* kept in the state: the import redraws the page */
                    st.msg = { cls: r.imported ? "success" : "error", text: (r.imported ? t("leave.imported", { n: r.imported }) : t("leave.importNone")) + extra + "." };
                    render();
                });
            });
        }
    }

    function init() {
        root = document.getElementById("page-leave");
        layout();
    }

    /* Deep link (#leave/mine, #leave/balances) and URL sync */
    function setTab(k) {
        if (!tabsOf().some(x => x[0] === k) || k === st.tab) return;
        st.tab = k;
        if (root) layout();
    }

    return { init, render, payTabHtml, openPayCorrectDialog, boardHtml, yearsHtml, setTab, getTab: () => st.tab, importCsv, exportList, openNewRequest, openDetail, queueInto, payRowsHtml, openPayDialog };
})();
