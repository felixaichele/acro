# Partnerakrobatik Sonthofen

Webseite, Web-App und Trainer-Bereich für Partnerakrobatik (Acroyoga) in Sonthofen und Blaichach.

**Live:** https://felixaichele.github.io/acro/

| Seite | Datei | Für wen |
|---|---|---|
| Webseite | `index.html` | Alle – wird bei Google gefunden |
| Web-App | `app.html` | Mitglieder (Login, Wochenplan, Kurse, 10er-Karte, Hinweise) |
| Trainer-Bereich | `admin.html` | Trainer:innen und Admins |

Kein Build-Schritt, keine Installation: reines HTML, CSS und JavaScript. GitHub Pages veröffentlicht jede Änderung automatisch nach ca. 1 Minute.

## Inhalte ändern

Fast alles steht in **`config.js`**: Trainingszeiten, Hallen-Adressen, Preise, Termine für Sophies Kurs, Kontakt-Links und der aktuelle Hinweis.

1. Auf GitHub `config.js` öffnen → Stift-Symbol (Edit)
2. Ändern → **Commit changes**
3. Nach ca. 1 Minute ist es online

Texte der Webseite stehen direkt in `index.html`. Platzhalter sind in `[ECKIGEN KLAMMERN]` – bitte alle ersetzen, auch in `impressum.html` und `datenschutz.html`.

## Demo-Modus

Solange in `config.js` keine Supabase-Schlüssel stehen, laufen App und Trainer-Bereich im **Demo-Modus**: Jede Anmeldung klappt, die Daten sind Beispiele und werden nur im eigenen Browser gespeichert. Der Demo-Account ist Admin, damit man den Trainer-Bereich ausprobieren kann.

## Supabase einrichten (echter Login & Datenbank)

1. Kostenloses Konto auf https://supabase.com anlegen → **New project**, Region **Central EU (Frankfurt)**.
2. Im Projekt: **SQL Editor** → Inhalt von `supabase.sql` einfügen → **Run**.
3. **Authentication → URL Configuration**: Site URL `https://felixaichele.github.io/acro/app.html` eintragen und unter Redirect URLs `https://felixaichele.github.io/acro/**` hinzufügen.
4. **Project Settings → API**: `Project URL` und den `anon public` Key kopieren und in `config.js` bei `supabaseUrl` und `supabaseAnonKey` eintragen. (Der anon-Key darf öffentlich sein – die Zugriffsrechte regelt die Datenbank.)
5. In der App selbst registrieren, dann im SQL Editor ausführen:
   ```sql
   update public.profiles set role = 'admin' where email = 'deine@email.de';
   ```
6. Kurstermine trägst du ab jetzt im Trainer-Bereich ein (nicht mehr in `config.js`).

**Rollen:** `member` (Mitglied), `trainer` (darf Karten gutschreiben, Check-ins eintragen, Termine und Hinweise pflegen), `admin` (darf zusätzlich Rollen ändern und Konten sperren).

## Noch offen / nächste Schritte

- Push-Nachrichten aufs Handy (Web Push, z. B. über OneSignal oder eine Supabase Edge Function)
- Online-Bezahlung der 10er-Karte (PayPal / Stripe) – aktuell: bar bezahlen, Trainer:in schaltet frei
- Eigene Domain (z. B. `partnerakrobatik-sonthofen.de`): unter **Settings → Pages → Custom domain**
- Echte Fotos vom Training ergänzen

## Dateien

```
index.html          Webseite (SEO: Meta-Tags, strukturierte Daten, sitemap.xml, robots.txt)
app.html / app.js   Web-App
admin.html          Trainer-Bereich
db.js               Datenzugriff (Demo oder Supabase)
config.js           Alle änderbaren Inhalte
styles.css          Farben, Schrift, Animationen
supabase.sql        Datenbank-Struktur und Zugriffsrechte
manifest.webmanifest, sw.js, icon-*.png   App-Installation aufs Handy
jost.woff2          Schrift (lokal, DSGVO-freundlich)
```
