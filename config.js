// ============================================================
//  EINSTELLUNGEN – diese Datei könnt ihr direkt auf GitHub bearbeiten
//  (Datei öffnen → Stift-Symbol → ändern → "Commit changes").
//  Nach ca. 1 Minute ist die Änderung online.
// ============================================================

window.ACRO = {
  // --- Supabase (Login & Datenbank) --------------------------
  // Leer lassen = Demo-Modus mit Beispieldaten (im Browser gespeichert).
  // Anleitung: siehe README.md, Abschnitt "Supabase einrichten".
  supabaseUrl: "",
  supabaseAnonKey: "",

  // --- Kontakt -----------------------------------------------
  email: "[EMAIL]",
  whatsapp: "#",   // Einladungslink zur WhatsApp-Gruppe
  instagram: "#",  // z. B. https://instagram.com/...

  // --- Preise ------------------------------------------------
  prices: {
    training: "5 €",        // freies Training
    beginnerCourse: "10 €", // Anfängerkurs montags
    sophieCourse: "[PREIS]",
    punchCard: "[PREIS]"     // 10er-Karte
  },

  // --- Wochenplan (0 = Sonntag, 1 = Montag, 2 = Dienstag …) ---
  schedule: [
    {
      day: 1, dayName: "Montag", time: "18:00",
      place: "Blaichach", address: "[HALLE, STRASSE, PLZ Blaichach]",
      maps: "https://www.google.com/maps/search/?api=1&query=Blaichach",
      items: ["Offenes Training", "Anfängerkurs"]
    },
    {
      day: 2, dayName: "Dienstag", time: "20:15",
      place: "Alte Turnhalle Sonthofen", address: "[STRASSE, 87527 Sonthofen]",
      maps: "https://www.google.com/maps/search/?api=1&query=Alte+Turnhalle+Sonthofen",
      items: ["Offenes Training", "Kurs mit Sophie (alle 2 Wochen)"]
    }
  ],

  // --- Kurs mit Sophie: Termine (JJJJ-MM-TT) -----------------
  sophie: {
    topic: "[THEMA / LEVEL des Kurses]",
    capacity: 12,
    dates: ["2026-12-08", "2026-12-22", "2027-01-05"]
  },

  // --- Aktueller Hinweis (leer lassen = kein Hinweis) ---------
  notice: "Weihnachtsferien: [Regelung eintragen]"
};
