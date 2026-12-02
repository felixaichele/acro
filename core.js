// Gemeinsame Logik für Anmeldungen, 10er-Karten und Hinweise.
// Läuft im Browser (Demo-Modus) UND im Google Apps Script (echter Betrieb).
// store: { rows(table), append(table, obj), remove(table, fn), setting(key) }

var ACRO_TABLES = {
  Personen: ["id", "name", "token", "erstellt"],
  Anmeldungen: ["termin", "personId", "name", "erstellt"],
  Karten: ["personId", "name", "felder", "erstellt"],
  Checkins: ["personId", "name", "datum", "termin"],
  Hinweise: ["datum", "titel", "text", "art"],
  Kurstermine: ["datum", "plaetze"],
  Einstellungen: ["schluessel", "wert"]
};

function acroHandle(req, store, nowIso, newId) {
  var today = nowIso.slice(0, 10);
  function short(name) {
    var p = String(name).trim().split(/\s+/);
    return p.length > 1 ? p[0] + " " + p[p.length - 1].charAt(0).toUpperCase() + "." : p[0];
  }
  function person(token) {
    var p = store.rows("Personen").filter(function (r) { return r.token && r.token === token; })[0];
    if (!p) throw new Error("UNKNOWN_DEVICE");
    return p;
  }
  function checkPin(pin) {
    var real = String(store.setting("trainerPin") || "");
    if (!real || real === "BITTE-AENDERN") throw new Error("Bitte zuerst im Google Sheet (Blatt „Einstellungen“) eine eigene Trainer-PIN eintragen.");
    if (String(pin) !== real) throw new Error("Falsche PIN.");
  }
  function cardOf(pid) {
    var total = store.rows("Karten").filter(function (k) { return k.personId === pid; })
      .reduce(function (a, k) { return a + (parseInt(k.felder, 10) || 0); }, 0);
    var ch = store.rows("Checkins").filter(function (c) { return c.personId === pid; });
    return { left: Math.max(0, total - ch.length), total: total, history: ch.map(function (c) { return c.datum; }).sort().reverse() };
  }
  function courseDates() {
    return store.rows("Kurstermine").filter(function (k) { return k.datum >= today; })
      .sort(function (a, b) { return a.datum < b.datum ? -1 : 1; })
      .map(function (k) { return { datum: k.datum, plaetze: parseInt(k.plaetze, 10) || 12 }; });
  }
  function capacityFor(key) {
    var parts = key.split("|");
    if (parts[1] !== "sophie") return 0;
    var k = store.rows("Kurstermine").filter(function (r) { return r.datum === parts[0]; })[0];
    if (!k) throw new Error("Diesen Kurstermin gibt es nicht.");
    return parseInt(k.plaetze, 10) || 12;
  }
  function attendees(key) { return store.rows("Anmeldungen").filter(function (a) { return a.termin === key; }); }
  function notices() {
    return store.rows("Hinweise").slice().sort(function (a, b) { return a.datum < b.datum ? 1 : -1; }).slice(0, 15);
  }
  function cleanName(n) {
    n = String(n || "").replace(/\s+/g, " ").trim();
    if (n.length < 2 || n.length > 40) throw new Error("Bitte einen Namen mit 2–40 Zeichen eingeben.");
    return n;
  }

  switch (req.action) {
    case "register": {
      var name = cleanName(req.name);
      var p = { id: newId().slice(0, 8), name: name, token: newId(), erstellt: nowIso };
      store.append("Personen", p);
      return { id: p.id, token: p.token, name: p.name };
    }
    case "overview": {
      var me = person(req.token);
      var sessions = {};
      (req.keys || []).forEach(function (key) {
        var list = attendees(key);
        sessions[key] = { count: list.length, names: list.map(function (a) { return short(a.name); }),
          mine: list.some(function (a) { return a.personId === me.id; }) };
      });
      var course = courseDates().map(function (k) {
        var list = attendees(k.datum + "|sophie");
        return { datum: k.datum, plaetze: k.plaetze, count: list.length, mine: list.some(function (a) { return a.personId === me.id; }) };
      });
      return { me: { id: me.id, name: me.name }, card: cardOf(me.id), sessions: sessions, course: course, notices: notices() };
    }
    case "toggle": {
      var me2 = person(req.token), key = String(req.key || "");
      if (!/^\d{4}-\d{2}-\d{2}\|(training|sophie)$/.test(key)) throw new Error("Ungültiger Termin.");
      if (key.slice(0, 10) < today) throw new Error("Dieser Termin ist vorbei.");
      var mine = attendees(key).some(function (a) { return a.personId === me2.id; });
      if (mine) { store.remove("Anmeldungen", function (a) { return a.termin === key && a.personId === me2.id; }); return { joined: false }; }
      var cap = capacityFor(key);
      if (cap && attendees(key).length >= cap) throw new Error("Leider ausgebucht.");
      store.append("Anmeldungen", { termin: key, personId: me2.id, name: me2.name, erstellt: nowIso });
      return { joined: true };
    }
    case "rename": {
      var me3 = person(req.token), nn = cleanName(req.name);
      store.update("Personen", function (r) { return r.id === me3.id; }, { name: nn });
      return { name: nn };
    }

    // ----- Trainer:innen (PIN) -----
    case "adminOverview": {
      checkPin(req.pin);
      var checkins = store.rows("Checkins");
      var persons = store.rows("Personen").map(function (p) {
        var c = cardOf(p.id);
        return { id: p.id, name: p.name, left: c.left, total: c.total, last: c.history[0] || "" };
      }).sort(function (a, b) { return a.name.localeCompare(b.name, "de"); });
      var sess = {};
      (req.keys || []).forEach(function (key) {
        sess[key] = attendees(key).map(function (a) {
          return { personId: a.personId, name: a.name,
            stamped: checkins.some(function (c) { return c.personId === a.personId && c.termin === key.slice(0, 10); }) };
        });
      });
      var stampedBy = {};
      (req.keys || []).forEach(function (key) {
        stampedBy[key.slice(0, 10)] = checkins.filter(function (c) { return c.termin === key.slice(0, 10); }).map(function (c) { return c.personId; });
      });
      return { persons: persons, sessions: sess, stamped: stampedBy, course: courseDates().map(function (k) { return { datum: k.datum, plaetze: k.plaetze, count: attendees(k.datum + "|sophie").length }; }), notices: notices() };
    }
    case "addPerson": {
      checkPin(req.pin);
      var n2 = cleanName(req.name);
      var p2 = { id: newId().slice(0, 8), name: n2, token: "", erstellt: nowIso };
      store.append("Personen", p2);
      return { id: p2.id };
    }
    case "addCard": {
      checkPin(req.pin);
      var pp = store.rows("Personen").filter(function (r) { return r.id === req.personId; })[0];
      if (!pp) throw new Error("Person nicht gefunden.");
      store.append("Karten", { personId: pp.id, name: pp.name, felder: parseInt(req.felder, 10) || 10, erstellt: nowIso });
      return cardOf(pp.id);
    }
    case "checkin": {
      checkPin(req.pin);
      var pc = store.rows("Personen").filter(function (r) { return r.id === req.personId; })[0];
      if (!pc) throw new Error("Person nicht gefunden.");
      var day = String(req.datum || today).slice(0, 10);
      if (store.rows("Checkins").some(function (c) { return c.personId === pc.id && c.termin === day; })) throw new Error(pc.name + " ist für diesen Tag schon abgestempelt.");
      if (cardOf(pc.id).left < 1) throw new Error("Die 10er-Karte von " + pc.name + " ist leer.");
      store.append("Checkins", { personId: pc.id, name: pc.name, datum: today, termin: day });
      return cardOf(pc.id);
    }
    case "undoCheckin": {
      checkPin(req.pin);
      store.remove("Checkins", function (c) { return c.personId === req.personId && c.termin === String(req.datum).slice(0, 10); });
      return true;
    }
    case "addNotice": {
      checkPin(req.pin);
      if (!req.titel || !req.text) throw new Error("Titel und Text fehlen.");
      store.append("Hinweise", { datum: nowIso, titel: String(req.titel).slice(0, 80), text: String(req.text).slice(0, 600), art: req.art || "info" });
      return true;
    }
    case "deleteNotice": {
      checkPin(req.pin);
      store.remove("Hinweise", function (h) { return h.datum === req.datum; });
      return true;
    }
    case "addCourseDate": {
      checkPin(req.pin);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(req.datum)) throw new Error("Datum fehlt.");
      store.remove("Kurstermine", function (k) { return k.datum === req.datum; });
      store.append("Kurstermine", { datum: req.datum, plaetze: parseInt(req.plaetze, 10) || 12 });
      return true;
    }
    case "deleteCourseDate": {
      checkPin(req.pin);
      store.remove("Kurstermine", function (k) { return k.datum === req.datum; });
      return true;
    }
  }
  throw new Error("Unbekannte Aktion.");
}
