// ============================================================
//  EINSTELLUNGEN – diese Datei könnt ihr direkt auf GitHub bearbeiten
//  (Datei öffnen → Stift-Symbol → ändern → "Commit changes").
//  Nach ca. 1 Minute ist die Änderung online.
// ============================================================

window.ACRO = {
  // --- Google Sheet (Datenbank) -------------------------------
  // Web-App-URL des Google Apps Script. Leer = Demo-Modus (nur im eigenen Browser).
  scriptUrl: "",
  // Link zur Tabelle – erscheint im Trainer-Bereich
  sheetUrl: "",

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

  // --- Kurs mit Sophie ------------------------------------------
  // Die Termine pflegt ihr im Trainer-Bereich bzw. im Blatt „Kurstermine“.
  // Die Daten hier gelten nur für den Demo-Modus und die Webseite.
  sophie: {
    topic: "[THEMA / LEVEL des Kurses]",
    capacity: 12,
    dates: ["2026-12-08", "2026-12-22", "2027-01-05"]
  },

  // --- Hinweis für den Demo-Modus (echte Hinweise kommen aus dem Trainer-Bereich)
  notice: "Weihnachtsferien: [Regelung eintragen]"
};
