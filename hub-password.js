/* Hub: „Schimbă parola” în toate cele 4 proiecte Firebase. Parolele nu sunt salvate nicăieri. */
(function () {
  "use strict";
  var P = [["Mașină", "AIzaSyAjeAsbobu56M2O7BIjLEut9hvLygmOftc"], ["Bursa", "AIzaSyBhcqKI-BuANUFoGnG15qCG6PmUIbbmido"],
    ["Facturi", "AIzaSyDMkckktsFv0I-plIeWdTkLppPB9Y7xbjE"], ["Mini-CRM", "AIzaSyAKYeAfRb6gR4iS7QLXiF35ip4WLkV7HFE"]];
  function call(method, key, body) {
    body.returnSecureToken = true;
    return fetch("https://identitytoolkit.googleapis.com/v1/accounts:" + method + "?key=" + key,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error((j.error && j.error.message) || "eroare"); return j; }); });
  }
  async function change(email, oldP, newP) {
    var tok = [], done = [], i;
    /* 1) verifică parola veche peste tot, înainte să schimbe ceva */
    for (i = 0; i < P.length; i++) {
      try { tok.push((await call("signInWithPassword", P[i][1], { email: email, password: oldP })).idToken); }
      catch (e) { throw new Error("Nu m-am putut conecta la " + P[i][0] + " cu parola veche (" + e.message + "). Nu am schimbat nimic."); }
    }
    /* 2) schimbă; dacă una eșuează, le pune la loc pe cele deja schimbate */
    for (i = 0; i < P.length; i++) {
      try { done.push((await call("update", P[i][1], { idToken: tok[i], password: newP })).idToken); }
      catch (e) {
        var stuck = [];
        for (var k = 0; k < done.length; k++) {
          try { await call("update", P[k][1], { idToken: done[k], password: oldP }); } catch (x) { stuck.push(P[k][0]); }
        }
        throw new Error("Eroare la " + P[i][0] + " (" + e.message + "). " + (stuck.length ? "Atenție, au rămas cu parola NOUĂ: " + stuck.join(", ") + "." : "Parola veche a rămas peste tot.") +
          " Dacă nu merge una dintre parole la " + P[i][0] + ", reseteaz-o din Firebase.");
      }
    }
  }
  function ui() {
    var dlg = document.getElementById("set"); if (!dlg) return;
    var box = document.createElement("form"); box.style.cssText = "display:flex;flex-direction:column;gap:8px;margin:16px 0";
    var css = "padding:12px;border-radius:12px;border:1px solid rgba(128,128,128,.4);background:transparent;color:inherit;font-size:16px";
    var inp = function (t, ph, ac) { return '<input type="' + t + '" placeholder="' + ph + '" aria-label="' + ph + '" autocomplete="' + ac + '" autocapitalize="off" required style="' + css + '">'; };
    box.innerHTML = '<div class="sub" style="margin:0">Schimbă parola (toate aplicațiile)</div>' + inp("email", "Email", "username") +
      inp("password", "Parola veche", "current-password") + inp("password", "Parola nouă (minim 6)", "new-password") +
      inp("password", "Repetă parola nouă", "new-password") + '<button type="submit" style="' + css + ';font-weight:700">Schimbă parola</button><div role="status"></div>';
    dlg.appendChild(box);
    var f = box.querySelectorAll("input"), btn = box.querySelector("button"), msg = box.querySelector("[role=status]");
    try { f[0].value = localStorage.getItem("hubEmail") || ""; } catch (e) {}
    box.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      var e = f[0].value.trim(), o = f[1].value, n = f[2].value;
      if (n.length < 6) { msg.textContent = "Parola nouă are minim 6 caractere."; return; }
      if (n !== f[3].value) { msg.textContent = "Parolele noi nu sunt identice."; return; }
      if (n === o) { msg.textContent = "Parola nouă e la fel ca cea veche."; return; }
      btn.disabled = true; msg.textContent = "Se schimbă… nu închide pagina.";
      try {
        await change(e, o, n);
        f[1].value = f[2].value = f[3].value = "";
        msg.textContent = "Gata, parola e schimbată în toate cele 4. Salveaz-o în Parole.";
        /* reconectează Hub-ul cu parola nouă */
        var H = window.HubAuth;
        if (H) { Promise.all(H._auths.map(function (a) { return a.signInWithEmailAndPassword(e, n); })).then(function () { return H.rtdbLogin(e, n); }).catch(function () {}); }
      } catch (x) { msg.textContent = x.message; }
      btn.disabled = false;
    });
  }
  if (typeof module !== "undefined") module.exports = change;
  else if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ui); else ui();
})();
