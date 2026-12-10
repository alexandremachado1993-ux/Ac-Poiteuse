/* =============================================================
   page-profile.js — "Profile" and "Security" sections of My account
   - identity card (4.7.44), name, hire date (used for the leave
     balance), language, contact;
   - account: "local to this device" today; the connection to the
     internal server / CONGER PAYER will be shown here later
     (see auth.js);
   - 4.7.46 "Sign-in and access": ONE card, ONE current-password field, a
     selector [password | PIN | fingerprint / face] showing one form at a
     time; then my data. (Sign out is in the profile menu.)
   Every field is saved as soon as it changes.
   ============================================================= */

const ProfilePage = (() => {
    "use strict";

    const E = Utils.escape;
    const t = I18n.t;
    let root = null;

    const passwordField = UI.passwordField;

    /* 4.7.44: iPhone / iPad say "Face ID / Touch ID", the others "fingerprint / face" */
    const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

    /* profileZone: "Profile" section; securityZone: "Security" section (both given by the Settings page; one zone when only one is given) */
    function init(profileZone, securityZone) {
        const sec = securityZone || profileZone;
        root = profileZone.closest(".ac-page") || profileZone;
        const p = Store.profile();
        const profileHtml =
            /* 4.7.44: identity card on top of My account (it replaces the former "Account" card) */
            '<div class="ac-id"><div class="person">' + UI.avatar(p.name, "large") + '<div><strong style="font-size:1.1rem">' + E(p.name) + "</strong><br>" +
            '<span class="muted">' + E(p.jobTitle || t("role." + p.role)) + "</span></div></div>" +
            '<p><span class="tag">' + E(t("profile.accountLocal")) + '</span> <span class="tag' + (p.role === "quality" || p.role === "director" ? " edited" : "") + '">' +
            E(t("role." + p.role)) + "</span>" +
            Store.sections().filter(s => p.allSections || p.sectionIds.indexOf(s.id) >= 0).map(s => ' <span class="tag">' + E(s.name) + "</span>").join("") +
            "</p>" +
            '<p class="info">' + E(t("profile.accountInfo")) + "</p></div>" +
            '<div class="card"><h2>' + E(t("profile.title")) + "</h2>" +
            '<div class="grid-2"><label>' + E(t("profile.name")) + '<input type="text" id="pfName" maxlength="120" value="' + E(p.name) + '"></label>' +
            /* the hire date drives the leave balance: managed by "employees.manage" only (2.8) */
            "<label>" + E(t("profile.hireDate")) + '<input type="date" id="pfHire" value="' + E(p.hireDate) + '"' +
            (Permissions.can("employees.manage") ? "" : ' disabled title="' + E(t("profile.hireDateManaged")) + '"') + "></label></div>" +
            (Permissions.can("employees.manage") ? "" : '<p class="info">' + E(t("profile.hireDateManaged")) + "</p>") +
            '<p class="info">' + E(t("profile.hireInfo")) + "</p>" +
            "<label>" + E(t("profile.language")) + '<select id="pfLanguage">' + I18n.optionsHtml(I18n.language()) + "</select></label>" +
            '<p class="error" id="pfError"></p></div>' +

            /* 4.3: contact for the forgotten password (code by e-mail / SMS once the server exists) */
            '<div class="card"><h2>' + E(t("profile.contact")) + '</h2><div class="grid-2">' +
            "<label>" + E(t("profile.email")) + '<input type="email" id="pfEmail" maxlength="120" autocomplete="email" value="' + E(p.email) + '"></label>' +
            "<label>" + E(t("profile.phone")) + '<input type="tel" id="pfPhone" maxlength="20" autocomplete="tel" value="' + E(p.phone) + '"></label></div>' +
            '<p class="info">' + E(t("profile.contactInfo")) + '</p><p id="pfContactMsg"></p></div>';
        const securityHtml =
            /* 4.7.46: password, PIN and fingerprint / face in one card (accessCard) */
            '<div class="card" id="pfAccess"></div>' +

            /* 3.0: my data — export (Backup tab) and request to delete the account */
            '<div class="card"><h2>' + E(t("profile.myData")) + "</h2>" + '<p class="info">' + E(t("profile.myDataInfo")) + "</p>" +
            '<div class="actions"><a class="button" href="#settings/backup">' + UI.icon("download") + E(t("profile.exportMine")) + "</a>" +
            '<button type="button" class="button danger" id="pfDeletion">' + E(t("profile.askDeletion")) + '</button><span id="pfDelMsg" class="success"></span></div></div>';
        if (sec === profileZone) profileZone.innerHTML = profileHtml + securityHtml;
        else { profileZone.innerHTML = profileHtml; sec.innerHTML = securityHtml; }

        root.querySelector("#pfName").addEventListener("change", e => {
            const v = e.target.value.trim();
            if (!v) { e.target.value = Store.profile().name; root.querySelector("#pfError").textContent = t("login.errName"); return; }
            if (!Store.updateProfile({ name: v })) {
                e.target.value = Store.profile().name;
                root.querySelector("#pfError").textContent = t("admin.errName");
                return;
            }
            root.querySelector("#pfError").textContent = "";
            App.buildNav();   /* name shown in the menu */
        });
        [["#pfEmail", "email", "profile.errEmail"], ["#pfPhone", "phone", "profile.errPhone"]].forEach(([sel, k, err]) =>
            root.querySelector(sel).addEventListener("change", e => {
                const m = root.querySelector("#pfContactMsg");
                const o = {}; o[k] = e.target.value.trim();
                const ok = Store.updateProfile(o);
                m.className = ok ? "success" : "error";
                m.textContent = t(ok ? "pref.saved" : err);
                if (!ok) e.target.value = Store.profile()[k];
            }));
        root.querySelector("#pfHire").addEventListener("change", e => Store.updateProfile({ hireDate: e.target.value }));
        root.querySelector("#pfLanguage").addEventListener("change", e => {
            Store.updateProfile({ language: e.target.value });
            I18n.setLanguage(e.target.value);
        });
        accessCard(root.querySelector("#pfAccess"));
        root.querySelector("#pfDeletion").addEventListener("click", () => {
            if (!confirm(t("profile.askDeletionConfirm"))) return;
            if (Store.requestDeletion("")) root.querySelector("#pfDelMsg").textContent = t("profile.deletionAsked");
        });
    }

    /* 3.3: PIN code and fingerprint / face — the current password is asked for every change.
       Forms shared by the first sign-in presentation (quickCard) and by Security (accessCard). */
    function quickForms(st, bio) {
        const pinField = (id, key) => "<label>" + E(t(key)) + '<input type="password" id="' + id + '" inputmode="numeric" pattern="[0-9]*" maxlength="' +
            QuickUnlock.PIN_LENGTH + '" autocomplete="off"></label>';
        return {
            pin: '<div class="grid-2">' + pinField("pfPin", "quick.newPin") + pinField("pfPinConfirm", "quick.confirmPin") + "</div>" +
                '<div class="actions"><button type="button" class="button primary" id="pfPinSave">' + E(t(st.pin ? "quick.pinChange" : "quick.pinSave")) + "</button>" +
                (st.pin ? '<button type="button" class="button" id="pfPinRemove">' + E(t("quick.pinRemove")) + "</button>" : "") + "</div>",
            bio: bio ? '<div class="actions"><button type="button" class="button primary" id="pfBioOn">' + UI.icon("user") + E(t(st.bio ? "quick.bioRedo" : "quick.bioOn")) + "</button>" +
                (st.bio ? '<button type="button" class="button" id="pfBioOff">' + E(t("quick.bioOff")) + "</button>" : "") + "</div>"
                : '<p class="info">' + E(t("quick.bioUnavailable")) + "</p>"
        };
    }
    /* redraw(): rebuilds the card (returns a promise); the buttons of the form on screen are wired here */
    function wireQuick(card, passwordSel, redraw, onChange) {
        const q = x => card.querySelector(x);
        const say = (ok, key) => { q("#pfQuickMsg").className = ok ? "success" : "error"; q("#pfQuickMsg").textContent = t(key, { n: Auth.MIN_LENGTH }); };
        const after = key => redraw().then(() => { say(true, key); if (onChange) onChange(); });
        const on = (sel, fn) => { const b = q(sel); if (b) b.addEventListener("click", fn); };
        on("#pfPinSave", async () => {
            const err = await QuickUnlock.setPin(q(passwordSel).value, q("#pfPin").value, q("#pfPinConfirm").value);
            if (err) say(false, err); else after("quick.pinSaved");
        });
        on("#pfPinRemove", () => { QuickUnlock.remove("pin"); after("quick.removed"); });
        on("#pfBioOn", async () => {
            const r = await QuickUnlock.enrolBio(q(passwordSel).value);
            if (r === "ok") after("quick.bioSaved"); else say(false, r);
        });
        on("#pfBioOff", () => { QuickUnlock.remove("bio"); after("quick.removed"); });
        return { say, on };
    }

    /* 4.7.45: drawn by the first sign-in presentation (onChange: called after each saved or removed code) */
    async function quickCard(card, onChange) {
        const st = QuickUnlock.state(Store.currentUserId());
        const f = quickForms(st, await QuickUnlock.bioAvailable());
        const status = on => UI.badge(t(on ? "quick.on" : "quick.off"), on ? "success" : "neutral");
        card.innerHTML = "<h2>" + E(t("quick.title")) + '</h2><p class="info">' + E(t("quick.info", { n: QuickUnlock.MAX_FAILS })) + "</p>" +
            UI.usernameField(Store.profile().name) + passwordField("pfQuickPassword", "profile.currentPassword", "current-password") +
            "<h3>" + E(t("quick.pin")) + " " + status(st.pin) + "</h3>" + f.pin +
            "<h3>" + E(t(isApple() ? "quick.bioApple" : "quick.bio")) + " " + status(st.bio) + "</h3>" + f.bio + '<p id="pfQuickMsg"></p>';
        wireQuick(card, "#pfQuickPassword", () => quickCard(card, onChange), onChange);
    }

    /* 4.7.46: Security — ONE current-password field, a selector, one form at a time; a green dot marks a method already on */
    async function accessCard(card, mode) {
        mode = mode || "password";
        const st = QuickUnlock.state(Store.currentUserId());
        const f = quickForms(st, await QuickUnlock.bioAvailable());
        const forms = {
            password: '<div class="grid-2">' + passwordField("pfNew", "login.password", "new-password") + passwordField("pfConfirm", "login.confirm", "new-password") + "</div>" +
                '<p class="info">' + E(t("login.rule", { n: Auth.MIN_LENGTH })) + '</p><div class="actions"><button type="button" class="button primary" id="pfChange">' +
                E(t("profile.changePassword")) + "</button></div>",
            pin: '<p class="info">' + E(t("quick.info", { n: QuickUnlock.MAX_FAILS })) + "</p>" + f.pin,
            bio: f.bio
        };
        card.innerHTML = "<h2>" + E(t("profile.access")) + "</h2>" + UI.usernameField(Store.profile().name) +
            passwordField("pfCurrent", "profile.currentPassword", "current-password") +
            UI.tabs([["password", t("login.password")], ["pin", t("quick.pin")], ["bio", t(isApple() ? "quick.bioApple" : "quick.bio")]], mode, "pfAccess") +
            '<div id="pfAccessBody"></div><p id="pfQuickMsg"></p>';
        [["pin", st.pin], ["bio", st.bio]].forEach(([k, on]) => { if (on) { const b = card.querySelector('[data-tab="' + k + '"]'); b.classList.add("is-on"); b.title = t("quick.on"); } });
        const body = card.querySelector("#pfAccessBody");
        const show = k => {
            mode = k;
            body.innerHTML = forms[k];
            card.querySelector("#pfQuickMsg").textContent = "";
            const { say, on } = wireQuick(card, "#pfCurrent", () => accessCard(card, mode));
            on("#pfChange", async () => {
                const next = card.querySelector("#pfNew").value;
                const err = Auth.checkNewPassword(next, card.querySelector("#pfConfirm").value);
                if (err) { say(false, err); return; }
                const r = await Auth.changePassword(card.querySelector("#pfCurrent").value, next);
                say(r === "ok", r === "ok" ? "profile.passwordChanged" : "profile.wrongCurrent");
                if (r === "ok") ["#pfCurrent", "#pfNew", "#pfConfirm"].forEach(id => { card.querySelector(id).value = ""; });
            });
        };
        UI.onTabs(card, "pfAccess", show);
        show(mode);
    }

    return { init, quickCard };
})();
