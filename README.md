# 🎲 Mogul – das Immobilien-Brettspiel für iPad

Mogul ist ein Monopoly-artiges Brettspiel als **installierbare Web-App (PWA)**.
Es läuft im Safari auf dem iPad, lässt sich **zum Home-Bildschirm hinzufügen** (Vollbild, wie eine echte App)
und kann **zusammen gespielt werden – über einen eigenen Server, nicht per Peer-to-Peer**.

> Hinweis zum Namen: „Monopoly“ ist eine Marke von Hasbro. Deshalb heißt das Spiel hier *Mogul*,
> hat eigene Spielfiguren (Emoji) und eigene Grafiken. Die Regeln folgen dem bekannten Spielprinzip.

## Schnellstart

Du brauchst nur [Node.js](https://nodejs.org) ≥ 18. Keine Abhängigkeiten, kein Build-Schritt.

```bash
node server.js
```

Der Server gibt beim Start die Adressen aus, z. B.:

```
🎲 Mogul läuft auf Port 3000
   Lokal:   http://localhost:3000
   Im WLAN: http://192.168.1.23:3000   ← diese Adresse am iPad öffnen
```

Öffne die WLAN-Adresse auf dem iPad (Safari). Alle Mitspieler im selben WLAN können sich verbinden.

## Auf den Home-Bildschirm legen (iPad)

1. Die Seite in **Safari** öffnen.
2. Auf das **Teilen-Symbol** tippen (Quadrat mit Pfeil nach oben).
3. **„Zum Home-Bildschirm“** wählen → **Hinzufügen**.

Danach startet Mogul im Vollbild ohne Safari-Leiste, im Quer- oder Hochformat.

> **Wichtig – HTTPS:** Der Offline-Cache (Service Worker) wird von Safari nur über **HTTPS** oder `localhost`
> aktiviert. Im reinen WLAN über `http://192.168.…` funktioniert das Spielen und auch das Hinzufügen zum
> Home-Bildschirm, aber ohne Offline-Cache. Für die volle App-Erfahrung (und Spielen von unterwegs) den Server
> mit HTTPS betreiben – siehe „Veröffentlichen“.

## Spielmodi

| Modus | Beschreibung |
|---|---|
| **Neues Spiel an diesem iPad** | Hot-Seat: 2–8 Spieler reichen das iPad herum. Mit Computergegnern mischbar. Der Spielstand wird automatisch gespeichert („Spiel fortsetzen“). |
| **Online-Raum** | Einer erstellt einen Raum und bekommt einen **4-Buchstaben-Code** (oder teilt den Einladungslink). Die anderen geben den Code auf ihrem eigenen Gerät ein. Alle Züge laufen über den Server – er ist die einzige Instanz, die Würfel und Karten kennt, niemand kann schummeln. |

Online-Details:

* Bis zu **6 Spieler**, jederzeit mit **Computergegnern** auffüllbar (laufen auf dem Server).
* **Wiederverbinden**: Wer die App schließt oder das WLAN verliert, kommt über „Zurück in Raum“ wieder ins Spiel
  (das Geheimnis dafür liegt nur im Browser des Spielers).
* Wer offline geht, blockiert niemanden dauerhaft: der Gastgeber kann den Platz durch einen Computergegner ersetzen.
* Räume werden in `data/rooms.json` gespeichert und überleben einen Server-Neustart.

## Konten, Taler & Shop

* Beim ersten Start meldest du dich mit **E-Mail und Passwort** an oder legst ein Konto an (Name, Bild, Lieblingsfigur).
  Konten liegen **auf dem Server** – du kannst dich auf jedem Gerät anmelden. Ein altes Geräte-Profil (vor den Konten)
  kann beim Registrieren übernommen werden.
* Auf einem iPad können **mehrere Konten** angemeldet sein – beim Spiel am gleichen iPad wählt jeder Platz sein Konto
  (Tipp auf das Bild). Ohne Konto geht ein Spiel am gleichen iPad auch („ohne Konto spielen“), dann ohne Taler.
* Jedes Konto hat eine **Statistik** (Spiele, Siege, Siegquote, gekaufte Straßen, gebaute Häuser/Hotels, kassierte Miete,
  höchste Miete, größtes Vermögen, Pasch, Gefängnis, …), ein **Level** mit Titel und einen Verlauf der letzten Spiele.
* Nach jeder Partie gibt es **Taler** und **XP** – fürs Mitspielen, die Platzierung, gekaufte Straßen, Gebäude und Miete.
  Level-Aufstiege bringen Bonus-Taler.
* Im **Shop** gibt es neue **Spielfiguren**, **Oberflächen** für die Figur (Gold, Bronze, Saphir, Regenbogen …),
  **Spielbretter**, **Tische** und **Würfel**. Figur und Oberfläche sehen auch die Mitspieler, Brett/Tisch/Würfel nur du.
* Änderungen wirken sofort auf dem Gerät (auch offline) und werden an den Server geschickt, sobald er erreichbar ist.
  Der Server prüft alles noch einmal (z. B. Belohnungen nur einmal pro Spiel, Obergrenzen).
* **Passwort vergessen?** Der Admin setzt im Admin-Menü ein neues. Es werden keine E-Mails verschickt.

## Admin

* Das **erste Konto**, das auf einem Server angelegt wird, ist **Admin**. Zusätzlich sind alle Adressen in der
  Umgebungsvariable `ADMIN_EMAILS` (kommagetrennt) Admins. Admins können weitere Konten zu Admins machen.
* Im **Admin-Menü** (🛠 oben auf dem Startbildschirm): alle Konten mit E-Mail, Level, Talern, Spielen und „zuletzt aktiv“,
  Suche und Sortierung. Pro Konto: **Taler geben/abziehen/setzen**, Level ändern, **alles freischalten**, Fortschritt
  zurücksetzen, umbenennen, **Notiz** (z. B. wer das ist), neues Passwort setzen, überall abmelden, löschen.
  Dazu „Allen Taler geben“ und eine **Sicherung** aller Konten als JSON (ohne Passwörter).
* Geschenkte Taler erscheinen beim Spieler sofort (mit Konfetti), wenn er gerade online ist.

## Freunde & Einladungen (Online)

* Jedes Konto hat einen **6-stelligen Freundescode**. Unter „Freunde“ gibst du den Code eines Freundes ein –
  er bekommt eine Freundschaftsanfrage.
* In der Freundesliste siehst du, wer **online** ist, im **Warteraum** wartet oder gerade **spielt**.
  Ist ein Freund in einem offenen Warteraum, kannst du direkt **beitreten**.
* Im Warteraum erscheinen deine Online-Freunde – ein Tipp schickt eine **Einladung**, die beim Freund als Fenster aufgeht.
* Mitspieler im Warteraum oder im Spiel kannst du mit „➕ Freund“ direkt hinzufügen.
* Freundschaftsanfragen bleiben auf dem Server gespeichert, bis sie beantwortet sind.
* **Chat**: In Online-Räumen gibt es unten rechts einen 💬-Knopf – im Warteraum und während des Spiels,
  mit Schnellantworten (👍, 😂, GG! …). Neue Nachrichten erscheinen kurz als Hinweis und mit Zähler am Knopf.

## Optionen (Warteraum / Einrichtung)

* Gespielt wird mit **Mogul-Dollar** – Zeichen: ein M mit zwei Querstrichen (eigene Schrift `public/fonts/mogul-money.woff`, Zeichen U+E000).
* **Startkapital**: 1.000 / 1.500 / 2.500 M
* **Spieldauer**: bis zur Pleite oder nach 20 / 40 Runden (dann gewinnt das größte Vermögen)
* **Frei Parken**: **Topf** (Standard) – Einkommensteuer, Zusatzsteuer, Kautionen und Strafen landen in der Mitte,
  wer auf Frei Parken kommt, bekommt alles. Oder „Nichts“ (Originalregel).
* **Häuser bauen**: **Frei** (Standard) – auf jeder eigenen Straße, jederzeit, ohne Häuser-Limit der Bank und ohne
  gleichmäßiges Bauen (bis zum Hotel). Oder **Klassisch** (ganze Farbgruppe, gleichmäßig, 32 Häuser / 12 Hotels).
* Name und Spielfigur sind jederzeit änderbar (im Warteraum).

## Regeln im Überblick (wie im Original)

* 40 Felder mit den klassischen deutschen Straßen, Preisen und Mieten, 1.500 M Startkapital.
* **Wer beginnt?** Jeder würfelt, die höchste Augenzahl beginnt (bei Gleichstand wird neu gewürfelt).
* 2 Würfel, **Pasch = nochmal würfeln**, dreimal Pasch → Gefängnis. Über Los: 200 M.
* Gefängnis: 50 M zahlen, Freikarte nutzen oder Pasch würfeln (nach 3 Versuchen werden 50 M fällig).
* Freie Straßen kaufen – wer ablehnt, löst eine **Versteigerung** aus (alle bieten mit, Gebote ab 10 M und immer mindestens 10 M mehr).
* Komplette Farbgruppe → **doppelte Miete** auf unbebauten Straßen. Bauen: siehe Option „Häuser bauen“.
* **Hypotheken**: halber Kaufpreis, Rückzahlung +10 %. Wer verpfändete Straßen durch Handel oder Pleite übernimmt,
  zahlt sofort **10 % Zinsen** an die Bank.
* **Handeln** mit Geld, Straßen und Freikarten (bebaute Farbgruppen erst nach Verkauf der Häuser).
* Ereignis- und Gemeinschaftskarten im Stil der Originalkarten (16 je Stapel).
* **Pleite** gegenüber einem Spieler: Er erbt alles. Pleite gegenüber der Bank: Die Bank **versteigert** den Besitz.
* Kleine Abweichung: Bei „Es ist Ihr Geburtstag“ zahlen Mitspieler höchstens ihr Bargeld, ohne dadurch pleitezugehen.

## Veröffentlichen (damit es auch außerhalb deines WLANs geht)

Mogul ist ein einzelner Node-Prozess ohne Datenbank. Jeder Anbieter, der einen Node-/Docker-Dienst mit
**dauerhaft laufendem Prozess und HTTPS** anbietet, passt. Wichtig: Der Dienst muss **lang gehaltene
HTTP-Verbindungen** (Server-Sent Events) erlauben – das ist bei den üblichen Anbietern der Fall.
Reine „Serverless“-/Static-Hosting-Dienste (z. B. GitHub Pages) reichen nicht, weil der Spiel-Server fehlt.

Umgebungsvariablen:

| Variable | Standard | Bedeutung |
|---|---|---|
| `PORT` | `3000` | Port des Servers |
| `DATA_DIR` | `./data` | Ordner für `rooms.json` und `people.json` (Räume & Freundescodes überleben Neustarts) |

### Mit Docker

```bash
docker build -t mogul .
docker run -d -p 3000:3000 -v mogul-data:/app/data --name mogul mogul
```

### Auf Render / Railway / Fly.io / eigenem Server

* **Build-Befehl:** `npm install` (lädt den Postgres-Treiber)
* **Start-Befehl:** `node server.js`
* **Konten dauerhaft speichern:** eine Postgres-Datenbank anlegen und ihre Adresse als Umgebungsvariable
  `DATABASE_URL` eintragen (bei Render: „Internal Database URL“ der Datenbank). Ohne `DATABASE_URL` liegen die Konten
  in `DATA_DIR/accounts.json` – auf kostenlosen Servern ohne Volume gehen sie dann beim Neustart verloren.
* Der Anbieter setzt `PORT` meist selbst. Für dauerhaft gespeicherte Räume ein Volume auf `DATA_DIR` legen
  (ohne Volume funktioniert alles, Räume gehen dann nur beim Neustart verloren).
* HTTPS übernimmt der Anbieter bzw. ein vorgeschalteter Proxy (Caddy, nginx, Cloudflare Tunnel …).
  Hinter nginx für den Stream-Endpunkt Pufferung ausschalten: `proxy_buffering off;` (der Server sendet auch den
  Header `X-Accel-Buffering: no`).

### Zuhause: Raspberry Pi / alter Laptop

`node server.js` laufen lassen (z. B. mit `systemd` oder `pm2`), im WLAN aufrufen.
Für Zugriff von außen eignet sich ein **Cloudflare Tunnel** oder **Tailscale** – beides liefert HTTPS bzw. ein
privates Netz ohne Portfreigabe im Router.

## Projektstruktur

```
server.js            Node-Server (Räume, SSE-Stream, Aktionen, Bots, Chat, Freunde, Persistenz)
accounts.js          Konten: Anmeldung (scrypt), Sitzungen, Fortschritt, Admin – Postgres oder JSON-Datei
public/
  index.html         App-Hülle
  manifest.webmanifest, sw.js, icons/   PWA (installierbar, Offline-Cache)
  css/style.css      Design & Animationen
  js/engine.js       Spielregeln (läuft im Browser UND auf dem Server)
  js/data.js         Felder, Karten, Figuren
  js/bot.js          Computergegner
  js/progress.js     Level, Shop, Belohnungen – dieselben Regeln im Browser und auf dem Server
  js/profile.js      Konten auf dem Gerät: Anmelden, Abgleich mit dem Server (auch offline)
  js/chat.js         Chat im Online-Raum
  js/art.js          Zeichnungen: 3D-Häuser & Hotels, Feld-Symbole
  js/board.js, fx.js, sfx.js, game.js, app.js, net.js, dom.js, ui.js   Darstellung, Effekte, Sound, Ablauf
test/sim.js          Simulation ganzer Bot-Partien mit Regel-Prüfungen
tools/make-icons.cjs Erzeugt die App-Icons (benötigt Playwright)
```

## Tests

```bash
npm test          # 150 Partien Computer gegen Computer, prüft Spielregeln & Geldflüsse
node test/sim.js 500   # beliebige Anzahl
```

## Tipps

* **Ton**: Effekte und optionale Musik lassen sich oben rechts im Spiel an-/ausschalten
  (iOS erlaubt Ton erst nach der ersten Berührung – das passiert automatisch beim Start).
* **Display bleibt an**: Während einer Partie hält die App den Bildschirm wach (Wake-Lock, wo unterstützt).
* **Neue Version einspielen**: Server aktualisieren und die App einmal schließen/neu öffnen. Bei Änderungen an
  Dateien in `public/` die Zahl in `CACHE` in `public/sw.js` (`mogul-v1` → `mogul-v2`) erhöhen, damit Geräte den
  Cache erneuern.

## Eigener Server zu Hause (Proxmox)

In der Proxmox-Oberfläche links den Server anklicken → **Shell** → diesen Befehl einfügen:

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/Justui-Codes/mogul/main/scripts/proxmox-install.sh)"
```

Das Skript legt einen kleinen Debian-Container `mogul` an, installiert Node.js und das Spiel als Dienst
(startet automatisch mit) und holt sich **alle 5 Minuten neue Updates von GitHub**. Konten liegen dort
dauerhaft in `/opt/mogul-data`. Ein zweiter Aufruf aktualisiert nur.

**Konten umziehen:** Auf dem alten Server im Admin-Menü **📦 Umzug → Exportieren**, auf dem neuen Server
als erstes Konto registrieren (wird Admin) und **📦 Umzug → Importieren**. Alle melden sich danach mit
ihrer E-Mail und ihrem Passwort an.

Ohne Proxmox (normaler Debian/Ubuntu-Server) funktioniert derselbe Befehl – dann wird Mogul direkt auf dem
Server installiert.

### Ohne Portfreigabe ins Internet (Tailscale Funnel)

Bei Glasfaser/DS-Lite gibt es oft keine Portfreigabe. Tailscale Funnel gibt Mogul trotzdem eine feste
`https://…ts.net`-Adresse, die alle öffnen können (auch ohne Tailscale):

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/Justui-Codes/mogul/main/scripts/tailscale-funnel.sh)"
```

Beim ersten Mal erscheint ein Link zur Tailscale-Anmeldung und evtl. einer zum Freischalten von Funnel.

### Von Render wegziehen

1. Auf Render als Besitzer anmelden → Admin → **📦 Umzug → Exportieren** (Datei gut aufbewahren, sie enthält alle Konten).
2. Neuen Server installieren (siehe oben) und **im Heimnetz** unter `http://IP:3000` sofort als Erstes
   mit deiner E-Mail registrieren – das erste Konto wird Besitzer.
3. Admin → **📦 Umzug → Importieren**. Dein altes Konto wird mit deinem neuen zusammengeführt.
4. `tailscale-funnel.sh` ausführen – es zeigt die neue Adresse.
5. In Render unter **Environment** `MOVED_TO=https://…ts.net` setzen. Die alte Adresse zeigt dann
   „Mogul ist umgezogen“ und leitet weiter. (Mit `/?bleiben` kommst du weiterhin ins alte Spiel.)
6. Wenn alles läuft: Render-Dienst und Datenbank löschen – dann fallen keine Kosten an.

## Vorschläge automatisch umsetzen lassen

1. Spieler schicken Vorschläge über **💡 Verbesserung vorschlagen**.
2. Der Admin öffnet die Vorschlagsliste und tippt auf **✅ Umsetzen lassen**. Der Server legt dann im GitHub-Projekt eine Aufgabe (Issue, Label `vorschlag`) an – nur mit Kategorie und Text, ohne Namen oder E-Mail.
3. Ein geplanter Claude-Lauf (täglich) setzt freigegebene Aufgaben um, testet mit `node test/sim.js`, trägt das Ergebnis in `vorschlaege-erledigt.json` ein und veröffentlicht das Update.
4. Beim Start liest der Server `vorschlaege-erledigt.json`, hakt die Vorschläge ab und schickt dem Spieler die Antwort.

Einmalig nötig: Bei Render unter *Environment* die Variable `GITHUB_TOKEN` setzen (GitHub → Settings → Developer settings → Fine-grained tokens, nur Repository `mogul`, Recht **Issues: Read and write**).
