/* Conectare comună pentru Hub și aplicații (Firebase Authentication, email + parolă).
   Se încarcă din fiecare aplicație și din hub. Pornește oprită: nu schimbă nimic până nu pui ENABLED = true. */
(function () {
  "use strict";
  var HA = window.HubAuth = {
    ENABLED: true,   /* 1) pune true după ce ai creat utilizatorul în cele 4 proiecte Firebase */
    STRICT: false,    /* 2) pune true după ce ești conectat peste tot: dispare „Continuă fără conectare” */
    KEYS: { crm: "AIzaSyAKYeAfRb6gR4iS7QLXiF35ip4WLkV7HFE" },   /* cheia „Web API Key” din proiectul Mini-CRM */
    _auths: []
  };
  var store = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; };

  /* ---------- fereastra de conectare ---------- */
  function styles() {
    if (document.getElementById("hubauth-css")) return;
    var s = document.createElement("style"); s.id = "hubauth-css";
    s.textContent = "#hubauth{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(10,12,16,.94);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);font-family:-apple-system,'SF Pro Display',system-ui,sans-serif;color:#f1f3f6}" +
      "#hubauth form{width:min(360px,100%);display:flex;flex-direction:column;gap:12px}#hubauth h2{margin:0;font-size:26px;letter-spacing:-.6px}#hubauth p{margin:0;font-size:14px;color:#9aa3b2}" +
      "#hubauth input{padding:14px;border-radius:14px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.07);color:#f1f3f6;font-size:16px;font-family:inherit}" +
      "#hubauth button{padding:14px;border-radius:99px;border:0;font-size:16px;font-weight:700;font-family:inherit;cursor:pointer}#hubauth .ok{background:#c6f432;color:#10150a}#hubauth .sk{background:rgba(255,255,255,.08);color:#f1f3f6;font-weight:600;font-size:14px}#hubauth .er{color:#ff9a9a;min-height:1.3em}";
    (document.head || document.documentElement).appendChild(s);
  }
  HA.hide = function () { var e = document.getElementById("hubauth"); if (e) e.remove(); };
  HA.show = function (label, submit, skip) {
    function build() {
      styles(); HA.hide();
      var d = document.createElement("div"); d.id = "hubauth"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true");
      d.innerHTML = '<form><h2>Conectare</h2><p>' + (label || "") + ' · introdu o singură dată emailul și parola. Rămâi conectat pe acest dispozitiv.</p>' +
        '<input id="ha_e" type="email" autocomplete="username" placeholder="Email" aria-label="Email" autocapitalize="off">' +
        '<input id="ha_p" type="password" autocomplete="current-password" placeholder="Parolă" aria-label="Parolă">' +
        '<p class="er" id="ha_m" role="status"></p><button class="ok" type="submit">Conectează</button>' +
        (skip && !HA.STRICT ? '<button class="sk" type="button" id="ha_s">Continuă fără conectare</button>' : "") + '</form>';
      document.body.appendChild(d);
      var em = document.getElementById("ha_e"); em.value = store("hubEmail") || "";
      var f = d.querySelector("form");
      f.addEventListener("submit", function (ev) {
        ev.preventDefault(); var e = em.value.trim(), p = document.getElementById("ha_p").value, m = document.getElementById("ha_m"), b = f.querySelector(".ok");
        if (!e || !p) { m.textContent = "Completează emailul și parola."; return; }
        b.disabled = true; m.textContent = "Se conectează…";
        Promise.resolve().then(function () { return submit(e, p); }).then(function () { store("hubEmail", e); HA.hide(); })
          .catch(function (err) { b.disabled = false; var c = (err && err.code) || ""; m.textContent = /wrong-password|invalid-credential|user-not-found|invalid-login|INVALID_PASSWORD|EMAIL_NOT_FOUND|INVALID_LOGIN/.test(c + (err && err.message || "")) ? "Email sau parolă greșite." : /too-many/.test(c) ? "Prea multe încercări. Încearcă peste câteva minute." : /network/.test(c) ? "Fără conexiune la internet." : "Nu m-am putut conecta."; });
      });
      var s = document.getElementById("ha_s"); if (s) s.addEventListener("click", function () { HA.hide(); if (skip) skip(); });
    }
    if (document.body) build(); else document.addEventListener("DOMContentLoaded", build);
  };

  /* ---------- aplicații Firestore (Bursa, Mașină, Facturi) ---------- */
  HA.reg = function (auth) { if (auth && HA._auths.indexOf(auth) < 0) HA._auths.push(auth); };
  HA.gate = function (auth, cb, label) {
    var done = false, go = function () { if (!done) { done = true; HA.hide(); cb(); } };
    if (!HA.ENABLED || !auth || !auth.onAuthStateChanged) { go(); return; }
    HA.reg(auth);
    auth.onAuthStateChanged(function (u) {
      if (u) go(); else if (!done) HA.show(label, function (e, p) { return auth.signInWithEmailAndPassword(e, p); }, go);
    });
  };
  HA.signInAll = function (e, p) {
    return Promise.all(HA._auths.map(function (a) { return a.currentUser ? null : a.signInWithEmailAndPassword(e, p); }));
  };

  /* ---------- hubul: mai multe proiecte, o singură conectare ---------- */
  HA.gateGroup = function (auths, cb, label) {
    if (!HA.ENABLED || !auths.length) { cb(); return; }
    var done = false, seen = 0, go = function () { if (!done) { done = true; HA.hide(); cb(); } };
    auths.forEach(function (a) {
      HA.reg(a); var first = true;
      a.onAuthStateChanged(function () {
        if (first) { first = false; seen++; }
        if (auths.every(function (x) { return x.currentUser; })) go();
        else if (seen >= auths.length && !done) HA.show(label, function (e, p) { return HA.loginEverything(auths, e, p); }, go);
      });
    });
  };
  HA.loginEverything = function (auths, e, p) {
    return Promise.all(auths.map(function (a) { return a.currentUser ? null : a.signInWithEmailAndPassword(e, p); }))
      .then(function () { return HA.rtdbLogin(e, p); })
      .then(function () { if (HA.afterLogin) HA.afterLogin(e, p); });
  };

  /* ---------- Mini-CRM (Realtime Database, prin REST) ---------- */
  var RT = "hubAuthRtdb";
  HA.hasRtdb = function () { try { return !!JSON.parse(store(RT) || "null"); } catch (e) { return false; } };
  HA.rtdbLogin = function (e, p) {
    var key = HA.KEYS.crm; if (!key || /^PUNE_/.test(key)) return Promise.resolve();
    return fetch("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=" + key, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: e, password: p, returnSecureToken: true }) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) { var er = new Error((j.error && j.error.message) || "auth"); er.code = (j.error && j.error.message) || ""; throw er; } return j; }); })
      .then(function (j) { store(RT, JSON.stringify({ rt: j.refreshToken, it: j.idToken, exp: Date.now() + (+j.expiresIn || 3600) * 1000 })); });
  };
  HA.rtdbToken = function () {
    var o; try { o = JSON.parse(store(RT) || "null"); } catch (e) { o = null; }
    if (!o) return Promise.resolve(null);
    if (o.exp - 60000 > Date.now()) return Promise.resolve(o.it);
    var key = HA.KEYS.crm;
    return fetch("https://securetoken.googleapis.com/v1/token?key=" + key, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "grant_type=refresh_token&refresh_token=" + encodeURIComponent(o.rt) })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (!j.id_token) return null; store(RT, JSON.stringify({ rt: j.refresh_token || o.rt, it: j.id_token, exp: Date.now() + (+j.expires_in || 3600) * 1000 })); return j.id_token; })
      .catch(function () { return null; });
  };
  HA.patchFetch = function () {
    if (window.__hubFetch || !window.fetch) return; window.__hubFetch = true;
    var of = window.fetch.bind(window);
    window.fetch = function (u, o) {
      try {
        var url = typeof u === "string" ? u : (u && u.url);
        if (HA.ENABLED && url && url.indexOf("firebasedatabase.app") > -1 && url.indexOf("auth=") < 0 && typeof u === "string")
          return HA.rtdbToken().then(function (t) { return of(t ? u + (u.indexOf("?") > -1 ? "&" : "?") + "auth=" + encodeURIComponent(t) : u, o); });
      } catch (e) {}
      return of(u, o);
    };
  };
  HA.gateRest = function (label) {
    if (!HA.ENABLED || HA.hasRtdb()) return;
    HA.show(label, function (e, p) { return HA.rtdbLogin(e, p).then(function () { location.reload(); }); }, function () {});
  };
})();
