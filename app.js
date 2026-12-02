(function () {
  var C = window.ACRO, API = window.API, root = document.getElementById("app");
  var ME_KEY = "acro-me";
  var S = { tab: "training", data: null, busy: false, msg: null };
  if (API.demo) document.getElementById("demo-bar").hidden = false;

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function ymd(d) { var z = function (n) { return (n < 10 ? "0" : "") + n; }; return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()); }
  function fmt(iso, o) { return new Date(String(iso).slice(0, 10) + "T12:00:00").toLocaleDateString("de-DE", o || { weekday: "long", day: "numeric", month: "long" }); }
  function me() { try { return JSON.parse(localStorage.getItem(ME_KEY)); } catch (e) { return null; } }
  function setMe(v) { try { v ? localStorage.setItem(ME_KEY, JSON.stringify(v)) : localStorage.removeItem(ME_KEY); } catch (e) {} }
  var ICON = {
    training: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    kurse: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.8.7 3 2.4 3.5 5.2"/>',
    karte: '<path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z"/><path d="M14 7v10" stroke-dasharray="2 2"/>',
    hinweise: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>'
  };
  function svg(p, s, c) { return '<svg aria-hidden="true" width="' + (s || 24) + '" height="' + (s || 24) + '" viewBox="0 0 24 24" fill="none" stroke="' + (c || "currentColor") + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + p + "</svg>"; }
  function msg() { return S.msg ? '<p class="msg ' + S.msg.kind + '" role="status">' + esc(S.msg.text) + "</p>" : ""; }
  function flash(kind, text) { S.msg = { kind: kind, text: text }; render(); clearTimeout(flash.t); flash.t = setTimeout(function () { S.msg = null; render(); }, 3500); }

  // Nächste Trainings aus dem Wochenplan
  function sessions() {
    var now = new Date(), out = [];
    for (var w = 0; w < 2; w++) C.schedule.forEach(function (s) {
      var d = new Date(now), hm = s.time.split(":");
      d.setHours(+hm[0], +hm[1], 0, 0);
      d.setDate(d.getDate() + ((s.day - now.getDay() + 7) % 7) + 7 * w);
      if (d.getTime() + 3 * 3600e3 < now.getTime()) d.setDate(d.getDate() + 7);
      out.push({ d: d, s: s, key: ymd(d) + "|training" });
    });
    out.sort(function (a, b) { return a.d - b.d; });
    var seen = {};
    return out.filter(function (x) { if (seen[x.key]) return false; seen[x.key] = 1; return true; }).slice(0, 4);
  }

  // ---------- Erster Start: Name ----------
  function welcome() {
    root.innerHTML = '<main class="screen" style="padding-bottom:40px">' +
      '<div style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:12px"><img src="logo.png" alt="Logo Partnerakrobatik Sonthofen" width="150">' +
      '<h1 class="t">Willkommen!</h1><p style="color:var(--muted)">Sag uns einmal, wie du heißt – dann kannst du dich mit einem Tipp zu Trainings und Kursen anmelden. Kein Passwort, keine E-Mail.</p></div>' + msg() +
      '<form id="f" style="display:flex;flex-direction:column;gap:14px">' +
      '<label class="f">Dein Name<input name="name" autocomplete="name" required minlength="2" maxlength="40" placeholder="z. B. Lena Berger"></label>' +
      '<label style="display:flex;gap:10px;align-items:flex-start;font-size:15px;color:var(--muted)"><input type="checkbox" name="ok" required style="width:22px;height:22px;flex:none;margin-top:2px">Mein Vorname und der erste Buchstabe meines Nachnamens dürfen in den Teilnehmerlisten für andere sichtbar sein. (<a href="datenschutz.html">Datenschutz</a>)</label>' +
      '<button class="btn btn-primary" type="submit" id="go">Los geht’s</button></form>' +
      '<div class="box" style="background:var(--teal-light);border:none;color:var(--teal-dark);font-size:14px">Tipp: Als App installieren – im Browser auf <b>Teilen</b> → <b>Zum Home-Bildschirm</b>.</div>' +
      '<p style="text-align:center"><a href="index.html">← Zur Webseite</a></p></main>';
    var f = document.getElementById("f");
    f.onsubmit = async function (e) {
      e.preventDefault();
      var b = document.getElementById("go"); b.disabled = true; b.textContent = "Einen Moment …";
      try { setMe(await API.call("register", { name: f.name.value })); S.msg = null; await refresh(); }
      catch (err) { S.msg = { kind: "err", text: err.message }; welcome(); }
    };
  }

  // ---------- Daten laden ----------
  async function refresh() {
    var m = me(); if (!m) return welcome();
    try {
      S.data = await API.call("overview", { token: m.token, keys: sessions().map(function (x) { return x.key; }) });
    } catch (e) {
      if (e.message === "UNKNOWN_DEVICE") { setMe(null); S.msg = { kind: "err", text: "Dein Eintrag wurde nicht gefunden – bitte melde dich neu an." }; return welcome(); }
      S.msg = { kind: "err", text: "Keine Verbindung: " + e.message };
    }
    render();
  }

  // ---------- Ansichten ----------
  function training() {
    var D = S.data, list = sessions();
    var courseDays = {}; (D.course || []).forEach(function (k) { courseDays[k.datum] = 1; });
    var first = list[0], isToday = ymd(first.d) === ymd(new Date());
    return '<header style="display:flex;align-items:center;gap:10px"><img src="logo.png" alt="" width="44"><div><p style="font-size:14px;color:var(--soft)">Hallo,</p><p style="font-size:20px;font-weight:600">' + esc(D.me.name.split(" ")[0]) + "</p></div></header>" + msg() +
      (D.notices[0] ? '<a href="#hinweise" class="box" style="background:var(--orange-light);border:none;text-decoration:none;color:var(--ink);display:flex;gap:12px;align-items:center">' + svg('<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>', 22, "#6B3511") + '<span style="flex:1"><b>' + esc(D.notices[0].titel) + ":</b> " + esc(D.notices[0].text) + "</span></a>" : "") +
      list.map(function (x, i) {
        var info = D.sessions[x.key] || { count: 0, names: [], mine: false };
        var big = i === 0;
        var head = (big && isToday ? "HEUTE · " : "") + fmt(x.d.toISOString ? ymd(x.d) : x.d, { weekday: "long", day: "numeric", month: "long" }).toUpperCase();
        var sophie = courseDays[ymd(x.d)] ? '<a href="#kurse" class="chip warm" style="text-decoration:none">+ Kurs mit Sophie</a>' : "";
        var who = info.count ? info.count + (info.count === 1 ? " kommt: " : " kommen: ") + esc(info.names.join(", ")) : "Noch niemand angemeldet – sei die/der Erste!";
        var btn = '<button class="btn btn-sm ' + (info.mine ? "btn-orange" : big ? "" : "btn-primary") + '" data-toggle="' + esc(x.key) + '" style="flex:1;' + (!info.mine && big ? "border-color:#fff;color:#fff;background:transparent" : "") + '">' + (info.mine ? "✓ Ich bin dabei" : "Ich komme") + "</button>";
        var route = '<a class="btn btn-sm ' + (big ? "btn-light" : "btn-outline") + '" style="flex:1" href="' + esc(x.s.maps) + '" target="_blank" rel="noopener">' + svg('<path d="m3 11 18-8-8 18-2-8z"/>', 18) + " Route</a>";
        if (big) return '<section class="today" aria-label="Nächstes Training"><span class="k" style="color:var(--peach)">' + esc(head) + '</span><p style="font-size:44px;font-weight:600;line-height:1">' + esc(x.s.time) + ' Uhr</p><p style="font-size:17px;color:#E3EEF1"><b style="color:#fff">' + esc(x.s.place) + "</b> · " + esc(x.s.address) + "<br>" + esc(x.s.items[0]) + (x.s.day === 1 ? " + Anfängerkurs" : "") + "</p>" + (sophie ? "<div>" + sophie + "</div>" : "") + '<p style="font-size:15px;color:#D9E8EC">' + who + '</p><div style="display:flex;gap:10px">' + route + btn + "</div></section>" + '<h2 class="s">Danach</h2>';
        return '<div class="box" style="display:flex;flex-direction:column;gap:10px"><div class="item"><div class="when"><small>' + esc(fmt(ymd(x.d), { weekday: "short", day: "numeric", month: "numeric" })) + "</small><b>" + esc(x.s.time) + '</b></div><div style="flex:1;min-width:0"><p style="font-weight:600">' + esc(x.s.place) + '</p><p style="font-size:14px;color:var(--muted)">' + who + "</p></div></div>" + (sophie ? "<div>" + sophie + "</div>" : "") + '<div style="display:flex;gap:10px">' + route + btn + "</div></div>";
      }).join("");
  }

  function kurse() {
    var D = S.data;
    return '<header><p class="k" style="color:var(--orange-dark)">KURSE</p><h1 class="t">Kurs mit Sophie</h1><p style="color:var(--muted)">Dienstags 20:15 Uhr · alle 2 Wochen · Alte Turnhalle Sonthofen</p></header>' + msg() +
      '<div class="box"><p style="color:var(--muted)">' + esc(C.sophie.topic) + '</p><p style="font-weight:600;margin-top:6px">Preis: ' + esc(C.prices.sophieCourse) + "</p></div>" +
      '<h2 class="s">Termine</h2><div class="list">' +
      (D.course.length ? D.course.map(function (k) {
        var free = k.plaetze - k.count, full = !k.mine && free <= 0, key = k.datum + "|sophie";
        var status = k.mine ? '<span style="color:var(--ok);font-weight:500">Du bist angemeldet</span>' : full ? '<span style="color:var(--bad);font-weight:500">Ausgebucht</span>' : free + " von " + k.plaetze + " Plätzen frei";
        var btn = k.mine ? '<button class="btn btn-outline btn-sm" data-toggle="' + key + '">Abmelden</button>' : full ? '<button class="btn btn-sm" disabled style="border-color:#CFC8BA;color:var(--muted)">Voll</button>' : '<button class="btn btn-primary btn-sm" data-toggle="' + key + '">Anmelden</button>';
        return '<div class="box" style="display:flex;flex-direction:column;gap:12px"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><div><p style="font-weight:600;font-size:17px">' + esc(fmt(k.datum)) + '</p><p style="font-size:14px;color:var(--muted)">' + status + "</p></div>" + btn + '</div><div class="bar" aria-hidden="true"><i style="width:' + Math.min(100, Math.round(k.count / k.plaetze * 100)) + "%;" + (full ? "background:var(--orange)" : "") + '"></i></div></div>';
      }).join("") : '<p class="box">Gerade sind keine Termine eingetragen.</p>') + "</div>" +
      '<div class="box" style="background:var(--teal-light);border:none;color:var(--teal-dark)"><b>Anfängerkurs · montags 18:00</b><br><span style="font-size:14px">Blaichach · ' + esc(C.prices.beginnerCourse) + " · keine Anmeldung nötig.</span></div>";
  }

  function karte() {
    var c = S.data.card, shown = Math.min(10, c.left), stamps = "";
    for (var i = 1; i <= 10; i++) stamps += i <= 10 - shown ? '<span class="stamp on">' + svg('<path d="M20 6 9 17l-5-5"/>', 20, "#1F2A30") + "</span>" : '<span class="stamp off">' + i + "</span>";
    return '<header><p class="k" style="color:var(--orange-dark)">DEINE KARTE</p><h1 class="t">10er-Karte</h1></header>' +
      '<section class="today"><div style="display:flex;justify-content:space-between;align-items:center"><div><p style="font-size:14px;color:#D9E8EC">' + esc(S.data.me.name) + '</p><p style="font-size:26px;font-weight:600">' + (c.total ? (c.left ? "Noch " + c.left + " Trainings" : "Karte aufgebraucht") : "Noch keine Karte") + '</p></div><img src="logo.png" alt="" width="64"></div>' + (c.total ? '<div class="stamps">' + stamps + "</div>" : "") + "</section>" +
      '<p class="box" style="font-size:15px;color:var(--muted)">Die Karte führen unsere Trainer:innen: Beim Training stempeln sie dich ab, hier siehst du deinen Stand. Neue 10er-Karte: <b style="color:var(--ink)">' + esc(C.prices.punchCard) + "</b>, bar beim Training.</p>" +
      '<h2 class="s">Verlauf</h2><div class="box" style="padding:4px 16px">' +
      (c.history.slice(0, 10).map(function (d, i, a) { return '<div style="display:flex;justify-content:space-between;padding:12px 0;' + (i < a.length - 1 ? "border-bottom:1px solid #EFEAE0" : "") + '"><span>Training</span><span style="color:var(--soft)">' + esc(fmt(d, { weekday: "short", day: "numeric", month: "long" })) + "</span></div>"; }).join("") || '<p style="padding:12px 0;color:var(--muted)">Noch keine Trainings abgestempelt.</p>') + "</div>" +
      '<p style="text-align:center;font-size:13px;color:var(--soft)">Einzelnes Training: ' + esc(C.prices.training) + " · Anfängerkurs: " + esc(C.prices.beginnerCourse) + "</p>";
  }

  function hinweise() {
    var D = S.data;
    return '<header><p class="k" style="color:var(--orange-dark)">HINWEISE</p><h1 class="t">Neuigkeiten</h1></header>' + msg() + '<div class="list">' +
      (D.notices.length ? D.notices.map(function (n) { return '<div class="box"><p style="font-weight:600">' + esc(n.titel) + '</p><p style="color:var(--muted)">' + esc(n.text) + '</p><p style="font-size:13px;color:var(--soft);margin-top:4px">' + esc(fmt(n.datum, { day: "numeric", month: "long" })) + "</p></div>"; }).join("") : '<p class="box">Keine aktuellen Hinweise.</p>') + "</div>" +
      '<p style="font-size:13px;color:var(--soft)">Wichtige Änderungen kommen zusätzlich in die WhatsApp-Gruppe.</p>' +
      '<h2 class="s">Auf diesem Handy</h2><div class="box" style="display:flex;flex-direction:column;gap:12px"><p>Angemeldet als <b>' + esc(D.me.name) + '</b></p>' +
      '<form id="rn" style="display:flex;gap:8px"><label style="flex:1"><span class="sr">Neuer Name</span><input name="name" value="' + esc(D.me.name) + '" style="width:100%;font:inherit;font-size:16px;padding:10px 12px;border:1px solid #CFC8BA;border-radius:12px"></label><button class="btn btn-outline btn-sm">Ändern</button></form>' +
      '<button class="btn btn-sm" id="forget" style="color:var(--bad);border-color:var(--bad);align-self:flex-start">Dieses Handy abmelden</button>' +
      '<p style="font-size:13px;color:var(--soft)">Achtung: Danach erkennt die App dich nicht mehr. Deine 10er-Karte bleibt erhalten, muss dann aber von den Trainer:innen neu zugeordnet werden.</p></div>' +
      (API.demo ? '<button class="btn btn-sm" id="reset" style="color:var(--muted)">Demo zurücksetzen</button>' : "");
  }

  var VIEWS = { training: training, kurse: kurse, karte: karte, hinweise: hinweise };
  var LABEL = { training: "Training", kurse: "Kurse", karte: "10er-Karte", hinweise: "Hinweise" };

  function render() {
    if (!S.data) { root.innerHTML = '<main class="screen">' + (msg() || '<p style="text-align:center;color:var(--muted);padding-top:80px">Lädt …</p>') + "</main>"; return; }
    root.innerHTML = '<main class="screen">' + VIEWS[S.tab]() + '</main><nav class="tabs" aria-label="App-Navigation"><div>' +
      Object.keys(VIEWS).map(function (k) { return '<a class="tab" href="#' + k + '"' + (k === S.tab ? ' aria-current="page"' : "") + ' style="text-decoration:none">' + svg(ICON[k]) + LABEL[k] + "</a>"; }).join("") + "</div></nav>";
    bind();
  }

  function bind() {
    root.querySelectorAll("[data-toggle]").forEach(function (b) {
      b.onclick = async function () {
        if (S.busy) return; S.busy = true; b.disabled = true; b.textContent = "…";
        try { var r = await API.call("toggle", { token: me().token, key: b.dataset.toggle }); await refresh(); flash("ok", r.joined ? "Eingetragen – bis dann!" : "Ausgetragen."); }
        catch (e) { flash("err", e.message); } finally { S.busy = false; }
      };
    });
    var rn = document.getElementById("rn");
    if (rn) rn.onsubmit = async function (e) { e.preventDefault(); try { var r = await API.call("rename", { token: me().token, name: rn.name.value }); var m = me(); m.name = r.name; setMe(m); await refresh(); flash("ok", "Name geändert."); } catch (err) { flash("err", err.message); } };
    var fg = document.getElementById("forget");
    if (fg) fg.onclick = function () { if (fg.dataset.sure) { setMe(null); S.data = null; welcome(); } else { fg.dataset.sure = 1; fg.textContent = "Wirklich abmelden? Nochmal tippen"; } };
    var rs = document.getElementById("reset"); if (rs) rs.onclick = function () { API.resetDemo(); setMe(null); location.reload(); };
  }

  window.addEventListener("hashchange", function () { var t = location.hash.slice(1); if (VIEWS[t]) { S.tab = t; render(); } });
  window.addEventListener("focus", function () { if (S.data) refresh(); });
  var t0 = location.hash.slice(1); if (VIEWS[t0]) S.tab = t0;
  render(); refresh();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function () {});
})();
