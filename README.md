# Partnerakrobatik Sonthofen

Webseite, Web-App und Trainer-Bereich für Partnerakrobatik (Acroyoga) in Sonthofen und Blaichach.

**Live:** https://felixaichele.github.io/acro/

| Seite | Datei | Für wen |
|---|---|---|
| Webseite | `index.html` | Alle – wird bei Google gefunden |
| Web-App | `app.html` | Alle Teilnehmenden (Name statt Login, Trainings, Kurse, 10er-Karte, Hinweise) |
| Trainer-Bereich | `admin.html` | Trainer:innen (PIN) |

Kein Build-Schritt, keine Installation: reines HTML, CSS und JavaScript. GitHub Pages veröffentlicht jede Änderung automatisch nach ca. 1 Minute.

## Inhalte ändern

Fast alles steht in **`config.js`**: Trainingszeiten, Hallen-Adressen, Preise, Kontakt-Links. Kurstermine und Hinweise pflegt ihr im Trainer-Bereich.

1. Auf GitHub `config.js` öffnen → Stift-Symbol (Edit)
2. Ändern → **Commit changes**
3. Nach ca. 1 Minute ist es online

Texte der Webseite stehen direkt in `index.html`. Platzhalter sind in `[ECKIGEN KLAMMERN]` – bitte alle ersetzen, auch in `impressum.html` und `datenschutz.html`.

## So funktioniert die App (ohne Login)

- Beim ersten Öffnen gibt man einmal seinen **Namen** ein. Das Handy merkt sich eine zufällige Kennung – kein Passwort, keine E-Mail.
- Danach: **„Ich komme“** bei jedem Training, **Anmelden** bei Sophies Kurs (mit Platzbegrenzung).
- Die **10er-Karte** führen die Trainer:innen im Trainer-Bereich (`admin.html`, mit PIN). Teilnehmende sehen in der App nur ihren eigenen Stand.
- Alle Daten liegen in einem **Google Sheet**. Die Trainer:innen können dort auch direkt Zeilen ändern oder löschen.

## Demo-Modus

Solange in `config.js` keine `scriptUrl` steht, läuft alles im Demo-Modus: gleiche Logik, aber gespeichert nur im eigenen Browser. Demo-PIN für den Trainer-Bereich: `1234`.

## Google Sheet einrichten

1. Neues Google Sheet anlegen (z. B. „Partnerakrobatik Sonthofen – Daten“).
2. **Erweiterungen → Apps Script** öffnen, den Inhalt von `google-apps-script.js` komplett einfügen, speichern.
3. Oben die Funktion **`setup`** auswählen → **Ausführen** → Zugriff erlauben. Danach gibt es die Blätter Personen, Anmeldungen, Karten, Checkins, Hinweise, Kurstermine und Einstellungen.
4. Im Blatt **Einstellungen** bei `trainerPin` eine eigene PIN eintragen (statt `BITTE-AENDERN`).
5. In Apps Script: **Bereitstellen → Neue Bereitstellung → Web-App**, „Ausführen als: Ich“, „Zugriff: Jeder“ → Bereitstellen. Die angezeigte **Web-App-URL** kopieren.
6. In `config.js` bei `scriptUrl` die Web-App-URL und bei `sheetUrl` den Link zur Tabelle eintragen → Commit.

Wenn `google-apps-script.js` geändert wurde: Code in Apps Script ersetzen → **Bereitstellen → Bereitstellungen verwalten → Bearbeiten → Version: Neu** (die URL bleibt gleich).

## Noch offen / nächste Schritte

- Push-Nachrichten aufs Handy
- Online-Bezahlung der 10er-Karte (PayPal / Stripe) – aktuell: bar bezahlen, Trainer:in schaltet frei
- Eigene Domain (z. B. `partnerakrobatik-sonthofen.de`): unter **Settings → Pages → Custom domain**
- Echte Fotos vom Training ergänzen

## Dateien

```
index.html          Webseite (SEO: Meta-Tags, strukturierte Daten, sitemap.xml, robots.txt)
app.html / app.js   Web-App
admin.html          Trainer-Bereich
core.js             Logik für Anmeldungen, Karten, Hinweise (Browser + Apps Script)
db.js               Verbindung zum Google Sheet bzw. Demo-Speicher
google-apps-script.js  Code für das Google Sheet (Apps Script)
config.js           Alle änderbaren Inhalte
styles.css          Farben, Schrift, Animationen
manifest.webmanifest, sw.js, icon-*.png   App-Installation aufs Handy
jost.woff2          Schrift (lokal, DSGVO-freundlich)
```
