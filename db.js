// Datenzugriff für App und Trainer-Bereich.
// Ohne Supabase-Schlüssel in config.js läuft alles im Demo-Modus (Daten nur in diesem Browser).
(function () {
  var C = window.ACRO || {};
  var DEMO = !(C.supabaseUrl && C.supabaseAnonKey);
  var KEY = "acro-demo-v1";
  var sb = null;

  function today() { var d = new Date(); return d.toISOString().slice(0, 10); }

  // ---------------- Demo-Speicher ----------------
  function seed() {
    var dates = (C.sophie && C.sophie.dates) || [];
    return {
      me: null,
      members: [
        { id: "demo", name: "Demo-Nutzer:in", email: "demo@beispiel.de", role: "admin", blocked: false },
        { id: "m1", name: "Lena Beispiel", email: "lena@beispiel.de", role: "member", blocked: false },
        { id: "m2", name: "Sophie [Nachname]", email: "sophie@beispiel.de", role: "trainer", blocked: false },
        { id: "m3", name: "Max Muster", email: "max@beispiel.de", role: "member", blocked: false },
        { id: "m4", name: "Anna Probe", email: "anna@beispiel.de", role: "member", blocked: false },
        { id: "m5", name: "Tom Test", email: "tom@beispiel.de", role: "member", blocked: true }
      ],
      courseDates: dates.map(function (d, i) { return { id: "c" + i, starts_on: d, capacity: (C.sophie && C.sophie.capacity) || 12 }; }),
      bookings: [{ course: "c0", user: "m1" }, { course: "c0", user: "m3" }],
      cards: [{ user: "demo", total: 10 }, { user: "m1", total: 10 }, { user: "m3", total: 10 }, { user: "m4", total: 10 }],
      checkins: [
        { user: "demo", day: "2026-11-24" }, { user: "demo", day: "2026-11-30" },
        { user: "m1", day: "2026-11-23" }, { user: "m1", day: "2026-11-24" }, { user: "m1", day: "2026-11-30" },
        { user: "m3", day: "2026-11-30" }
      ].concat(Array.apply(null, Array(9)).map(function () { return { user: "m3", day: "2026-11-01" }; })),
      notices: C.notice ? [{ id: 1, title: "Hinweis", body: C.notice, kind: "info", created_at: new Date().toISOString() }] : []
    };
  }
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || seed(); } catch (e) { return seed(); } }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  function left(s, uid) {
    var total = s.cards.filter(function (c) { return c.user === uid; }).reduce(function (a, c) { return a + c.total; }, 0);
    var used = s.checkins.filter(function (c) { return c.user === uid; }).length;
    return Math.max(0, total - used);
  }

  // ---------------- Supabase ----------------
  async function client() {
    if (sb) return sb;
    var mod = await import("https://esm.sh/@supabase/supabase-js@2");
    sb = mod.createClient(C.supabaseUrl, C.supabaseAnonKey);
    return sb;
  }
  function check(res) { if (res.error) throw new Error(res.error.message); return res.data; }

  var api = {
    demo: DEMO,

    async session() {
      if (DEMO) { var s = load(); return s.me ? { id: s.me } : null; }
      var c = await client(); var r = await c.auth.getSession();
      return r.data.session ? { id: r.data.session.user.id, email: r.data.session.user.email } : null;
    },
    async signIn(email, password) {
      if (DEMO) { var s = load(); s.me = "demo"; save(s); return; }
      var c = await client(); check(await c.auth.signInWithPassword({ email: email, password: password }));
    },
    async signUp(email, password, name) {
      if (DEMO) { var s = load(); s.me = "demo"; save(s); return "ok"; }
      var c = await client();
      check(await c.auth.signUp({ email: email, password: password, options: { data: { name: name }, emailRedirectTo: location.href.split("#")[0] } }));
      return "confirm";
    },
    async magicLink(email) {
      if (DEMO) { var s = load(); s.me = "demo"; save(s); return "ok"; }
      var c = await client();
      check(await c.auth.signInWithOtp({ email: email, options: { emailRedirectTo: location.href.split("#")[0] } }));
      return "sent";
    },
    async signOut() {
      if (DEMO) { var s = load(); s.me = null; save(s); return; }
      var c = await client(); await c.auth.signOut();
    },
    async profile() {
      if (DEMO) { var s = load(); return s.members.find(function (m) { return m.id === s.me; }); }
      var c = await client(); var u = (await c.auth.getUser()).data.user;
      return check(await c.from("profiles").select("*").eq("id", u.id).single());
    },

    // Kurs mit Sophie
    async courseDates() {
      if (DEMO) {
        var s = load();
        return s.courseDates.filter(function (d) { return d.starts_on >= today(); }).map(function (d) {
          var b = s.bookings.filter(function (x) { return x.course === d.id; });
          return { id: d.id, starts_on: d.starts_on, capacity: d.capacity, taken: b.length,
            booked: b.some(function (x) { return x.user === s.me; }) };
        });
      }
      var c = await client();
      return check(await c.rpc("course_overview"));
    },
    async book(id) {
      if (DEMO) { var s = load(); s.bookings.push({ course: id, user: s.me }); save(s); return; }
      var c = await client(); var u = (await c.auth.getUser()).data.user;
      check(await c.from("bookings").insert({ course_date_id: id, user_id: u.id }));
    },
    async unbook(id) {
      if (DEMO) { var s = load(); s.bookings = s.bookings.filter(function (x) { return !(x.course === id && x.user === s.me); }); save(s); return; }
      var c = await client(); var u = (await c.auth.getUser()).data.user;
      check(await c.from("bookings").delete().eq("course_date_id", id).eq("user_id", u.id));
    },

    // 10er-Karte
    async card() {
      if (DEMO) {
        var s = load();
        return { left: left(s, s.me), history: s.checkins.filter(function (c) { return c.user === s.me; }).map(function (c) { return c.day; }).reverse() };
      }
      var c = await client();
      return check(await c.rpc("my_card"));
    },
    async checkIn() {
      if (DEMO) {
        var s = load();
        if (left(s, s.me) < 1) throw new Error("Keine Felder mehr frei.");
        if (s.checkins.some(function (c) { return c.user === s.me && c.day === today(); })) throw new Error("Du bist heute schon eingecheckt.");
        s.checkins.push({ user: s.me, day: today() }); save(s); return;
      }
      var c = await client(); check(await c.rpc("self_checkin"));
    },

    // Hinweise
    async notices() {
      if (DEMO) { return load().notices.slice().reverse(); }
      var c = await client();
      return check(await c.from("notices").select("*").order("created_at", { ascending: false }).limit(20));
    },

    // ---------- Trainer-Bereich ----------
    async members() {
      if (DEMO) {
        var s = load();
        return s.members.map(function (m) {
          var ch = s.checkins.filter(function (c) { return c.user === m.id; }).map(function (c) { return c.day; }).sort();
          return Object.assign({}, m, { left: left(s, m.id), last: ch.length ? ch[ch.length - 1] : null });
        });
      }
      var c = await client(); return check(await c.rpc("admin_members"));
    },
    async setRole(id, role) {
      if (DEMO) { var s = load(); s.members.forEach(function (m) { if (m.id === id) m.role = role; }); save(s); return; }
      var c = await client(); check(await c.from("profiles").update({ role: role }).eq("id", id));
    },
    async setBlocked(id, blocked) {
      if (DEMO) { var s = load(); s.members.forEach(function (m) { if (m.id === id) m.blocked = blocked; }); save(s); return; }
      var c = await client(); check(await c.from("profiles").update({ blocked: blocked }).eq("id", id));
    },
    async addCard(id) {
      if (DEMO) { var s = load(); s.cards.push({ user: id, total: 10 }); save(s); return; }
      var c = await client(); check(await c.from("punch_cards").insert({ user_id: id, total: 10 }));
    },
    async adminCheckIn(id) {
      if (DEMO) { var s = load(); if (left(s, id) < 1) throw new Error("Karte ist leer."); s.checkins.push({ user: id, day: today() }); save(s); return; }
      var c = await client(); check(await c.from("checkins").insert({ user_id: id }));
    },
    async allCourseDates() {
      if (DEMO) { return api.courseDates(); }
      var c = await client(); return check(await c.rpc("course_overview"));
    },
    async addCourseDate(day, capacity) {
      if (DEMO) { var s = load(); s.courseDates.push({ id: "c" + Date.now(), starts_on: day, capacity: capacity }); save(s); return; }
      var c = await client(); check(await c.from("course_dates").insert({ starts_on: day, capacity: capacity }));
    },
    async deleteCourseDate(id) {
      if (DEMO) { var s = load(); s.courseDates = s.courseDates.filter(function (d) { return d.id !== id; }); save(s); return; }
      var c = await client(); check(await c.from("course_dates").delete().eq("id", id));
    },
    async sendNotice(title, body, kind) {
      if (DEMO) { var s = load(); s.notices.push({ id: Date.now(), title: title, body: body, kind: kind, created_at: new Date().toISOString() }); save(s); return; }
      var c = await client(); check(await c.from("notices").insert({ title: title, body: body, kind: kind }));
    },
    resetDemo() { localStorage.removeItem(KEY); }
  };
  window.DB = api;
})();
