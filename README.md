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
| **Neues Spiel an diesem iPad** | Hot-Seat: 2–6 Spieler reichen das iPad herum. Mit Computergegnern mischbar. Der Spielstand wird automatisch gespeichert („Spiel fortsetzen“). |
| **Online-Raum** | Einer erstellt einen Raum und bekommt einen **4-Buchstaben-Code** (oder teilt den Einladungslink). Die anderen geben den Code auf ihrem eigenen Gerät ein. Alle Züge laufen über den Server – er ist die einzige Instanz, die Würfel und Karten kennt, niemand kann schummeln. |

Online-Details:

* Bis zu **6 Spieler**, jederzeit mit **Computergegnern** auffüllbar (laufen auf dem Server).
* **Wiederverbinden**: Wer die App schließt oder das WLAN verliert, kommt über „Zurück in Raum“ wieder ins Spiel
  (das Geheimnis dafür liegt nur im Browser des Spielers).
* Wer offline geht, blockiert niemanden dauerhaft: der Gastgeber kann den Platz durch einen Computergegner ersetzen.
* Räume werden in `data/rooms.json` gespeichert und überleben einen Server-Neustart.

## Profile, Taler & Shop

* Beim ersten Start legst du ein **Profil** an (Name, Bild, Lieblingsfigur). Auf einem Gerät können **mehrere Profile**
  angelegt werden – beim Spiel am gleichen iPad wählt jeder Platz sein eigenes Profil (Tipp auf das Bild).
* Jedes Profil hat eine **Statistik** (Spiele, Siege, Siegquote, gekaufte Straßen, gebaute Häuser/Hotels, kassierte Miete,
  höchste Miete, größtes Vermögen, Pasch, Gefängnis, …), ein **Level** mit Titel und einen Verlauf der letzten Spiele.
* Nach jeder Partie gibt es **Taler** und **XP** – fürs Mitspielen, die Platzierung, gekaufte Straßen, Gebäude und Miete.
  Level-Aufstiege bringen Bonus-Taler.
* Im **Shop** gibt es neue **Spielfiguren**, **Oberflächen** für die Figur (Gold, Bronze, Saphir, Regenbogen …),
  **Spielbretter**, **Tische** und **Würfel**. Figur und Oberfläche sehen auch die Mitspieler, Brett/Tisch/Würfel nur du.
* Profile liegen **auf dem Gerät** (im Browser-Speicher). Wer die Website-Daten löscht, löscht auch die Profile.

## Freunde & Einladungen (Online)

* Jedes Profil hat einen **6-stelligen Freundescode**. Unter „Freunde“ gibst du den Code eines Freundes ein –
  er bekommt eine Freundschaftsanfrage.
* In der Freundesliste siehst du, wer **online** ist, im **Warteraum** wartet oder gerade **spielt**.
  Ist ein Freund in einem offenen Warteraum, kannst du direkt **beitreten**.
* Im Warteraum erscheinen deine Online-Freunde – ein Tipp schickt eine **Einladung**, die beim Freund als Fenster aufgeht.
* Mitspieler im Warteraum oder im Spiel kannst du mit „➕ Freund“ direkt hinzufügen.

## Optionen (Warteraum / Einrichtung)

* **Startkapital**: 1.000 / 1.500 / 2.500 €
* **Spieldauer**: bis zur Pleite oder nach 20 / 40 Runden (dann gewinnt das größte Vermögen)
* **Frei Parken**: klassisch oder **Jackpot** (Steuern & Strafen landen in der Mitte)
* Name und Spielfigur sind jederzeit änderbar (im Warteraum).

## Regeln im Überblick (wie im Original)

* 40 Felder mit den klassischen deutschen Straßen, Preisen und Mieten, 1.500 € Startkapital.
* **Wer beginnt?** Jeder würfelt, die höchste Augenzahl beginnt (bei Gleichstand wird neu gewürfelt).
* 2 Würfel, **Pasch = nochmal würfeln**, dreimal Pasch → Gefängnis. Über Los: 200 €.
* Gefängnis: 50 € zahlen, Freikarte nutzen oder Pasch würfeln (nach 3 Versuchen werden 50 € fällig).
* Freie Straßen kaufen – wer ablehnt, löst eine **Versteigerung** aus (alle bieten mit, Gebote ab 1 €).
* Komplette Farbgruppe → **doppelte Miete** auf unbebauten Straßen; gleichmäßig bauen (32 Häuser, 12 Hotels).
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

* **Build-Befehl:** keiner nötig
* **Start-Befehl:** `node server.js`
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
server.js            Node-Server (Räume, SSE-Stream, Aktionen, Bots, Persistenz) – keine Abhängigkeiten
public/
  index.html         App-Hülle
  manifest.webmanifest, sw.js, icons/   PWA (installierbar, Offline-Cache)
  css/style.css      Design & Animationen
  js/engine.js       Spielregeln (läuft im Browser UND auf dem Server)
  js/data.js         Felder, Karten, Figuren
  js/bot.js          Computergegner
  js/profile.js      Profile, Statistik, Taler/XP, Shop-Inventar, Freundesliste (im Browser gespeichert)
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
