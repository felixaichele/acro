(function () {
  var C = window.ACRO, DB = window.DB, root = document.getElementById("app");
  var state = { tab: "heute", me: null, msg: null, going: false };
  if (DB.demo) document.getElementById("demo-bar").hidden = false;

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fmtDate(iso, opts) { return new Date(String(iso).slice(0, 10) + "T12:00:00").toLocaleDateString("de-DE", opts || { weekday: "short", day: "numeric", month: "long" }); }
  var ICON = {
    heute: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    kurse: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.8.7 3 2.4 3.5 5.2"/>',
    karte: '<path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z"/><path d="M14 7v10" stroke-dasharray="2 2"/>',
    hinweise: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>'
  };
  function svg(p, size, color) { return '<svg aria-hidden="true" width="' + (size || 24) + '" height="' + (size || 24) + '" viewBox="0 0 24 24" fill="none" stroke="' + (color || "currentColor") + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + p + "</svg>"; }
  function msgHtml() { return state.msg ? '<p class="msg ' + state.msg.kind + '" role="status">' + esc(state.msg.text) + "</p>" : ""; }
  function flash(kind, text) { state.msg = { kind: kind, text: text }; render(); setTimeout(function () { state.msg = null; render(); }, 3500); }

  // ---------- Login ----------
  function loginView(mode) {
    root.innerHTML =
      '<main class="screen" style="padding-bottom:40px">' +
      '<div style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:12px">' +
      '<img src="logo.png" alt="Logo Partnerakrobatik Sonthofen" width="140">' +
      '<h1 class="t">' + (mode === "signup" ? "Konto erstellen" : "Willkommen zurück") + "</h1>" +
      '<p style="color:var(--muted)">Kurse buchen, 10er-Karte nutzen, Ausfälle sofort erfahren.</p></div>' +
      msgHtml() +
      (DB.demo ? '<p class="msg" style="background:var(--orange-light);color:var(--orange-dark)"><b>Demo:</b> beliebige E-Mail eingeben (z. B. test@test.de), Passwort leer lassen, auf „Anmelden“ tippen.</p>' : "") +
      '<form id="f" style="display:flex;flex-direction:column;gap:14px">' +
      (mode === "signup" ? '<label class="f">Name<input name="name" autocomplete="name" required></label>' : "") +
      '<label class="f">E-Mail<input name="email" type="email" autocomplete="email" required placeholder="du@beispiel.de"></label>' +
      '<label class="f">Passwort<input name="pw" type="password" autocomplete="' + (mode === "signup" ? "new-password" : "current-password") + '"' + (DB.demo ? "" : ' minlength="8" required') + "></label>" +
      '<button class="btn btn-primary" type="submit">' + (mode === "signup" ? "Registrieren" : "Anmelden") + "</button>" +
      (mode === "signup" ? "" : '<button class="btn btn-outline" type="button" id="magic">Login-Link per E-Mail</button>') +
      "</form>" +
      '<p style="text-align:center;color:var(--muted)">' + (mode === "signup" ? 'Schon ein Konto? <a href="#" id="sw">Anmelden</a>' : 'Neu hier? <a href="#" id="sw" style="font-weight:600">Konto erstellen</a>') + "</p>" +
      '<div class="box" style="background:var(--teal-light);border:none;color:var(--teal-dark);font-size:14px">Als App installieren: im Browser auf <b>Teilen</b> → <b>Zum Home-Bildschirm</b> tippen.</div>' +
      '<p style="text-align:center"><a href="index.html">← Zur Webseite</a></p></main>';
    var f = document.getElementById("f");
    f.onsubmit = async function (e) {
      e.preventDefault();
      try {
        if (mode === "signup") {
          var r = await DB.signUp(f.email.value, f.pw.value, f.name.value);
          if (r === "confirm") { state.msg = { kind: "ok", text: "Fast geschafft: Bitte bestätige deine E-Mail-Adresse." }; return loginView("login"); }
        } else await DB.signIn(f.email.value, f.pw.value);
        start();
      } catch (err) { state.msg = { kind: "err", text: err.message }; loginView(mode); }
    };
    var mg = document.getElementById("magic");
    if (mg) mg.onclick = async function () {
      if (!f.email.value) { f.email.focus(); return; }
      try { var r = await DB.magicLink(f.email.value); if (r === "sent") { state.msg = { kind: "ok", text: "Link verschickt – schau in dein Postfach." }; loginView(mode); } else start(); }
      catch (err) { state.msg = { kind: "err", text: err.message }; loginView(mode); }
    };
    document.getElementById("sw").onclick = function (e) { e.preventDefault(); state.msg = null; loginView(mode === "signup" ? "login" : "signup"); };
  }

  // ---------- Screens ----------
  function nextSessions() {
    var now = new Date(), out = [];
    for (var w = 0; w < 2; w++) C.schedule.forEach(function (s) {
      var d = new Date(now); var hm = s.time.split(":");
      d.setHours(+hm[0], +hm[1], 0, 0);
      d.setDate(d.getDate() + ((s.day - now.getDay() + 7) % 7) + 7 * w);
      if (d.getTime() + 3 * 3600e3 < now.getTime()) d.setDate(d.getDate() + 7);
      out.push({ d: d, s: s });
    });
    out.sort(function (a, b) { return a.d - b.d; });
    return out.filter(function (x, i, arr) { return arr.findIndex(function (y) { return y.d.getTime() === x.d.getTime(); }) === i; }).slice(0, 4);
  }

  async function heute() {
    var list = nextSessions(), first = list[0], notes = await DB.notices();
    var isToday = first.d.toDateString() === new Date().toDateString();
    var name = (state.me && state.me.name) || "";
    var staff = state.me && (state.me.role === "trainer" || state.me.role === "admin");
    return '<header style="display:flex;justify-content:space-between;align-items:center;gap:12px">' +
      '<div style="display:flex;gap:10px;align-items:center"><img src="logo.png" alt="" width="44"><div><p style="font-size:14px;color:var(--soft)">Hallo,</p><p style="font-size:20px;font-weight:600">' + esc(name.split(" ")[0]) + "</p></div></div>" +
      (staff ? '<a class="btn btn-outline btn-sm" href="admin.html">Trainer-Bereich</a>' : "") + "</header>" +
      '<section class="today" aria-label="Nächstes Training">' +
      '<div style="display:flex;justify-content:space-between;align-items:center"><span class="k" style="color:var(--peach)">' + (isToday ? "HEUTE · " : "") + esc(first.s.dayName.toUpperCase()) + "</span>" +
      '<span class="pill" style="background:var(--ok-bg);color:var(--ok)">Findet statt</span></div>' +
      '<p style="font-size:44px;font-weight:600;line-height:1">' + esc(first.s.time) + " Uhr</p>" +
      '<p style="font-size:17px;color:#E3EEF1"><b style="color:#fff">' + esc(first.s.place) + "</b> · " + esc(first.s.address) + "<br>" + esc(first.s.items.join(" + ")) + "</p>" +
      '<div style="display:flex;gap:10px"><a class="btn btn-light btn-sm" style="flex:1" href="' + esc(first.s.maps) + '" target="_blank" rel="noopener">' + svg('<path d="m3 11 18-8-8 18-2-8z"/>', 18) + " Route</a>" +
      '<button class="btn btn-sm ' + (state.going ? "btn-orange" : "") + '" id="going" style="flex:1;' + (state.going ? "" : "border-color:#fff;color:#fff;background:transparent") + '">' + (state.going ? "✓ Ich bin dabei" : "Ich komme") + "</button></div></section>" +
      (notes[0] ? '<a href="#hinweise" class="box" style="background:var(--orange-light);border:none;text-decoration:none;color:var(--ink);display:flex;gap:12px;align-items:center">' + svg('<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>', 22, "#6B3511") + '<span style="flex:1"><b>' + esc(notes[0].title) + ":</b> " + esc(notes[0].body) + "</span></a>" : "") +
      '<h2 class="s">Die nächsten Termine</h2><div class="list">' +
      list.map(function (x, i) {
        return '<div class="box item" style="' + (i === 0 ? "border:2px solid var(--teal)" : "") + '"><div class="when"><small>' + esc(fmtDate(x.d.toISOString(), { weekday: "short", day: "numeric", month: "numeric" })) + "</small><b>" + esc(x.s.time) + "</b></div>" +
          '<div style="flex:1;min-width:0"><p style="font-weight:600">' + esc(x.s.place) + '</p><p style="font-size:14px;color:var(--muted)">' + esc(x.s.items.join(" · ")) + "</p></div></div>";
      }).join("") + "</div>";
  }

  async function kurse() {
    var dates = await DB.courseDates();
    return '<header><p class="k" style="color:var(--orange-dark)">KURSE</p><h1 class="t">Kurs mit Sophie</h1>' +
      '<p style="color:var(--muted)">Dienstags 20:15 Uhr · alle 2 Wochen · Alte Turnhalle Sonthofen</p></header>' + msgHtml() +
      '<div class="box"><p style="color:var(--muted)">' + esc(C.sophie.topic) + '</p><p style="font-weight:600;margin-top:6px">Preis: ' + esc(C.prices.sophieCourse) + "</p></div>" +
      '<h2 class="s">Termine</h2><div class="list">' +
      (dates.length ? dates.map(function (d) {
        var free = d.capacity - d.taken, full = !d.booked && free <= 0;
        var status = d.booked ? '<span style="color:var(--ok);font-weight:500">Du bist angemeldet</span>' : full ? '<span style="color:var(--bad);font-weight:500">Ausgebucht</span>' : free + " von " + d.capacity + " Plätzen frei";
        var btn = d.booked ? '<button class="btn btn-outline btn-sm" data-unbook="' + esc(d.id) + '">Abmelden</button>' : full ? '<button class="btn btn-sm" disabled style="border-color:#CFC8BA;color:var(--muted)">Ausgebucht</button>' : '<button class="btn btn-primary btn-sm" data-book="' + esc(d.id) + '">Anmelden</button>';
        return '<div class="box" style="display:flex;flex-direction:column;gap:12px"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><div><p style="font-weight:600;font-size:17px">' + esc(fmtDate(d.starts_on)) + '</p><p style="font-size:14px;color:var(--muted)">' + status + "</p></div>" + btn + "</div>" +
          '<div class="bar" aria-hidden="true"><i style="width:' + Math.min(100, Math.round(d.taken / d.capacity * 100)) + "%;" + (full ? "background:var(--orange)" : "") + '"></i></div></div>';
      }).join("") : '<p class="box">Gerade sind keine Termine eingetragen.</p>') + "</div>" +
      '<div class="box" style="background:var(--teal-light);border:none;color:var(--teal-dark)"><b>Anfängerkurs · montags 18:00</b><br><span style="font-size:14px">Blaichach · ' + esc(C.prices.beginnerCourse) + " · keine Anmeldung nötig.</span></div>";
  }

  async function karte() {
    var c = await DB.card();
    var leftNow = c.left;
    var shownLeft = leftNow > 10 ? 10 : leftNow, usedShown = 10 - shownLeft;
    var stamps = ""; for (var i = 1; i <= 10; i++) stamps += i <= usedShown ? '<span class="stamp on">' + svg('<path d="M20 6 9 17l-5-5"/>', 20, "#1F2A30") + "</span>" : '<span class="stamp off">' + i + "</span>";
    var checkedToday = (c.history || []).some(function (d) { return String(d).slice(0, 10) === new Date().toISOString().slice(0, 10); });
    return '<header><p class="k" style="color:var(--orange-dark)">DEINE KARTE</p><h1 class="t">Digitale 10er-Karte</h1></header>' +
      '<section class="today"><div style="display:flex;justify-content:space-between;align-items:center"><div><p style="font-size:14px;color:#D9E8EC">Freies Training</p><p style="font-size:26px;font-weight:600">' + (leftNow > 0 ? "Noch " + leftNow + " frei" : "Keine Felder frei") + '</p></div><img src="logo.png" alt="" width="64"></div><div class="stamps">' + stamps + "</div></section>" +
      msgHtml() +
      (leftNow > 0 && !checkedToday ? '<button class="btn btn-primary" id="checkin">Heute einchecken</button>' : checkedToday ? '<p class="msg ok">✓ Heute eingecheckt</p>' : "") +
      '<h2 class="s">Verlauf</h2><div class="box" style="padding:4px 16px">' +
      ((c.history || []).slice(0, 8).map(function (d, i, a) { return '<div style="display:flex;justify-content:space-between;padding:12px 0;' + (i < a.length - 1 ? "border-bottom:1px solid #EFEAE0" : "") + '"><span>Training</span><span style="color:var(--soft)">' + esc(fmtDate(d)) + "</span></div>"; }).join("") || '<p style="padding:12px 0;color:var(--muted)">Noch keine Check-ins.</p>') + "</div>" +
      '<p class="box" style="text-align:center">Neue 10er-Karte: <b>' + esc(C.prices.punchCard) + "</b> – bar beim Training bezahlen, wir schalten sie frei.</p>" +
      '<p style="text-align:center;font-size:13px;color:var(--soft)">Einzelnes Training: ' + esc(C.prices.training) + " · Anfängerkurs: " + esc(C.prices.beginnerCourse) + "</p>";
  }

  var PREFS = [["ausfall", "Ausfälle", "Wenn ein Training kurzfristig ausfällt"], ["ferien", "Ferien & Feiertage", "Geänderte Zeiten und Hallen"], ["kurs", "Kurs-Erinnerung", "Am Vortag von Sophies Kurs"], ["neu", "Neue Kurse & Workshops", "Sobald neue Termine online sind"]];
  function prefs() { try { return JSON.parse(localStorage.getItem("acro-prefs")) || { ausfall: true, ferien: true, kurs: true, neu: false }; } catch (e) { return {}; } }

  async function hinweise() {
    var notes = await DB.notices(), p = prefs();
    return '<header><p class="k" style="color:var(--orange-dark)">HINWEISE</p><h1 class="t">Benachrichtigungen</h1></header><div class="list">' +
      (notes.length ? notes.map(function (n) {
        return '<div class="box"><p style="font-weight:600">' + esc(n.title) + '</p><p style="color:var(--muted)">' + esc(n.body) + '</p><p style="font-size:13px;color:var(--soft);margin-top:4px">' + esc(fmtDate(n.created_at, { day: "numeric", month: "long" })) + "</p></div>";
      }).join("") : '<p class="box">Keine aktuellen Hinweise.</p>') + "</div>" +
      '<h2 class="s">Was möchtest du erhalten?</h2><div class="box" style="padding:4px 16px">' +
      PREFS.map(function (x, i) {
        return '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 0;' + (i < 3 ? "border-bottom:1px solid #EFEAE0" : "") + '"><div><p style="font-weight:500">' + x[1] + '</p><p style="font-size:13px;color:var(--soft)">' + x[2] + '</p></div><button class="switch" role="switch" aria-label="' + x[1] + '" aria-checked="' + (!!p[x[0]]) + '" data-pref="' + x[0] + '"><span></span></button></div>';
      }).join("") + "</div>" +
      '<p style="font-size:13px;color:var(--soft)">Push-Nachrichten aufs Handy folgen in einer späteren Version. Bis dahin siehst du alle Hinweise hier und in der WhatsApp-Gruppe.</p>' +
      '<button class="btn btn-outline btn-sm" id="logout">Abmelden</button>' + (DB.demo ? ' <button class="btn btn-sm" id="reset" style="color:var(--muted)">Demo zurücksetzen</button>' : "");
  }

  var VIEWS = { heute: heute, kurse: kurse, karte: karte, hinweise: hinweise };
  var LABEL = { heute: "Heute", kurse: "Kurse", karte: "10er-Karte", hinweise: "Hinweise" };

  async function render() {
    if (!state.me) return;
    var html;
    try { html = await VIEWS[state.tab](); } catch (e) { html = '<p class="msg err">Fehler: ' + esc(e.message) + "</p>"; }
    root.innerHTML = '<main class="screen">' + html + '</main><nav class="tabs" aria-label="App-Navigation"><div>' +
      Object.keys(VIEWS).map(function (k) { return '<a class="tab" href="#' + k + '"' + (k === state.tab ? ' aria-current="page"' : "") + ' style="text-decoration:none">' + svg(ICON[k]) + LABEL[k] + "</a>"; }).join("") + "</div></nav>";
    bind();
  }

  function bind() {
    var g = document.getElementById("going"); if (g) g.onclick = function () { state.going = !state.going; render(); };
    root.querySelectorAll("[data-book]").forEach(function (b) { b.onclick = async function () { try { await DB.book(b.dataset.book); flash("ok", "Du bist angemeldet!"); } catch (e) { flash("err", e.message); } }; });
    root.querySelectorAll("[data-unbook]").forEach(function (b) { b.onclick = async function () { try { await DB.unbook(b.dataset.unbook); flash("ok", "Abgemeldet."); } catch (e) { flash("err", e.message); } }; });
    var ci = document.getElementById("checkin"); if (ci) ci.onclick = async function () { try { await DB.checkIn(); flash("ok", "Eingecheckt – viel Spaß beim Training!"); } catch (e) { flash("err", e.message); } };
    root.querySelectorAll("[data-pref]").forEach(function (b) { b.onclick = function () { var p = prefs(); p[b.dataset.pref] = !p[b.dataset.pref]; try { localStorage.setItem("acro-prefs", JSON.stringify(p)); } catch (e) {} render(); }; });
    var lo = document.getElementById("logout"); if (lo) lo.onclick = async function () { await DB.signOut(); state.me = null; loginView("login"); };
    var rs = document.getElementById("reset"); if (rs) rs.onclick = function () { DB.resetDemo(); location.reload(); };
  }

  window.addEventListener("hashchange", function () { var t = location.hash.slice(1); if (VIEWS[t]) { state.tab = t; render(); } });

  async function start() {
    try {
      var s = await DB.session();
      if (!s) return loginView("login");
      state.me = await DB.profile();
      if (state.me && state.me.blocked) { await DB.signOut(); state.me = null; state.msg = { kind: "err", text: "Dein Konto ist gesperrt. Bitte sprich uns beim Training an." }; return loginView("login"); }
      var t = location.hash.slice(1); if (VIEWS[t]) state.tab = t;
      render();
    } catch (e) { root.innerHTML = '<p class="msg err" style="margin:40px 20px">Verbindung fehlgeschlagen: ' + esc(e.message) + "</p>"; }
  }
  start();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function () {});
})();
