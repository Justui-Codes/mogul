// Update-Menü: Was ist neu? Erscheint nach einem Update automatisch einmal.
import { h, openModal, closeModal } from './dom.js';
import { ls } from './net.js';
import { sfx } from './sfx.js';

export const VERSION = '1.9.6';
export const UPDATES = [
  {
    v: '1.9.6', name: '', icon: '🔋', date: 'Dezember 2026',
    intro: 'Kleine Ergänzungen.',
    items: [
      ['🛏️', 'Raum-Status im Warteraum', 'Admins sehen schon im Warteraum, ob der Raum wachgehalten wird, und können es dort einstellen.'],
      ['🔋', 'Akku sparen im Spielmenü', 'Der Schalter „Akku sparen“ ist jetzt auch im Menü während des Spiels – nicht nur in den Einstellungen.'],
    ],
  },
  {
    v: '1.9.5', name: '', icon: '🛏️', date: 'Dezember 2026',
    intro: 'Räume bleiben länger wach.',
    items: [
      ['🛏️', 'Raum wachhalten', 'Admins können im Spielmenü einstellen, bis wann ein Raum bestehen bleibt – z. B. bis heute Abend – auch wenn niemand mehr online ist. Oder unbegrenzt.'],
      ['♾️', 'Admin im Raum', 'Sitzt ein Admin mit am Tisch, läuft der Raum nicht mehr ab, solange das Spiel nicht beendet ist.'],
    ],
  },
  {
    v: '1.9.4', name: '', icon: '👑', date: 'Dezember 2026',
    intro: 'Ein neuer besonderer Sticker.',
    items: [
      ['👑', 'Neuer Sticker: Goldene Krone', 'Gold, Edelsteine und Glanz – für den Spiel-Chat und deine Nachrichten. Zu finden im Shop unter „Sticker“ für 0,99 €, du kannst ihn auch verschenken.'],
      ['🏷️', 'Mogul-Logo-Sticker', 'Der Mogul-Logo-Sticker kostet jetzt 2,99 €. Wer ihn schon besitzt, behält ihn natürlich.'],
    ],
  },
  {
    v: '1.9.3', name: '', icon: '🔧', date: 'Dezember 2026',
    intro: 'Kleine Korrekturen zum Akku-Update.',
    items: [
      ['🏷️', 'Sticker bleiben sichtbar', 'Mit dem Ruhezustand konnten Sticker bei offenem Fenster unsichtbar bleiben – jetzt erscheinen sie immer.'],
      ['📱', 'Bildschirm-Sperre', 'Auch wenn Computer-Gegner oder andere Spieler weiterziehen, darf sich der Bildschirm nach 4 Minuten ohne deine Eingabe ausschalten.'],
    ],
  },
  {
    v: '1.9.2', name: '', icon: '🔋', date: 'Dezember 2026',
    intro: 'Mogul schont jetzt deinen Akku.',
    items: [
      ['🔋', 'Viel weniger Stromverbrauch', 'Der Glanz auf dem Logo und der pulsierende Würfel-Knopf haben ständig neu gezeichnet – das ist behoben. Der Stadtverkehr auf dem Brett läuft sparsamer, und die Unschärfe hinter Fenstern und Leisten ist weg.'],
      ['😴', 'Ruhe, wenn niemand hinschaut', 'Nach etwa 20 Sekunden ohne Eingabe, bei offenem Fenster oder wenn die App im Hintergrund ist, pausieren Schnee, Lichter, Stadtverkehr und Logo-Glanz. Beim nächsten Tippen geht es sofort weiter.'],
      ['📱', 'Bildschirm darf ausgehen', 'Der Bildschirm bleibt im Spiel nur noch wach, solange du spielst – nach 4 Minuten ohne Eingabe darf er sich ausschalten.'],
      ['⚙️', 'Neu: „Akku sparen“', 'In den Einstellungen gibt es den Schalter „Akku sparen“, der alle Deko-Bewegungen dauerhaft anhält. Gespielt wird ganz normal.'],
    ],
  },
  {
    v: '1.9.1', name: '', icon: '🎄', date: 'Dezember 2026',
    intro: 'Auch das App-Bild feiert mit.',
    items: [
      ['🏠', 'Weihnachtliches App-Bild', 'Bis zum 6. Januar trägt das Mogul-Logo Schnee auf dem Dach, eine Lichterkette und eine Schneedecke. Danach kommt automatisch wieder das normale Bild.'],
    ],
  },
  {
    v: '1.9.0', name: 'Weihnachts-Update', icon: '🎅', date: 'Dezember 2026',
    intro: 'Frohe Weihnachten! Mogul ist eingeschneit – und es gibt jeden Tag neue Aufgaben für Taler.',
    items: [
      ['❄️', 'Wintermodus', 'Alles voller Schnee: Schneehauben auf den Knöpfen und Fenstern, ein verschneites Brett, Tannenbäume mit blinkenden Lichtern und eine Lichterkette oben am Bildschirm. Läuft bis zum 6. Januar von selbst und lässt sich in den Einstellungen ausschalten.'],
      ['🎯', 'Tagesquests', 'Jeden Tag drei neue Aufgaben – zum Beispiel Straßen kaufen, Miete kassieren oder Pasch würfeln. Jede geschaffte Quest bringt Taler, alle drei zusammen noch 25 Taler extra. Zu finden im Menü.'],
      ['🔨', 'Auktion repariert', 'Beim Versteigern war der Mindestpreis im Eingabefeld nicht zu lesen – jetzt sieht man die Zahl.'],
    ],
  },
  {
    v: '1.8.3', name: '', icon: '❄️', date: 'Dezember 2026',
    intro: 'Kleine Korrektur.',
    items: [
      ['❄️', 'Schnee hinter den Knöpfen', 'Der Schnee des Weihnachtsthemas fällt jetzt wirklich hinter Knöpfen, Fenstern und dem Brett.'],
    ],
  },
  {
    v: '1.8.2', name: '', icon: '🛠', date: 'Dezember 2026',
    intro: 'Kleine Korrekturen.',
    items: [
      ['👻', 'Pleite-Figuren verschwinden', 'Mit ausgeschalteten Figuren-Effekten blieben Figuren von pleitegegangenen Spielern auf dem Brett stehen – jetzt verschwinden sie wieder.'],
      ['❄️', 'Weihnachtsthema', 'Der Schnee fällt jetzt hinter den Knöpfen, und wer das Thema aus- und wieder einschaltet, bekommt nach dem 6. Januar trotzdem wieder das normale Mogul.'],
    ],
  },
  {
    v: '1.8.1', name: '', icon: '❄️', date: 'Dezember 2026',
    intro: 'Frohe Weihnachten! Zwei Ideen aus der Community.',
    items: [
      ['❄️', 'Weihnachtsthema', 'Vom 1. Dezember bis 6. Januar schneit es in Mogul, auf dem Brett leuchtet eine Lichterkette, das Logo ist verschneit und im Hauptmenü schweben Geschenke und Glocken. Ein- und ausschalten kannst du es in den Einstellungen.'],
      ['✨', 'Figuren-Effekte ausschalten', 'Neu in den Einstellungen (Hauptmenü → ⚙️ Einstellungen oder im Spielmenü): „Effekte bei den Figuren“. Ausgeschaltet bleiben die Figuren schlicht – ohne Auren, Funken, Spuren und Animationen.'],
      ['🎈', 'Figuren besser verteilt', 'Die Figuren im Hintergrund des Hauptmenüs verteilen sich jetzt gleichmäßig über den ganzen Bildschirm.'],
    ],
  },
  {
    v: '1.8.0', name: 'Auktions-Update', icon: '🔨', date: 'Dezember 2026',
    intro: 'Drei Ideen aus der Community – und das Logo sieht jetzt aus wie die App.',
    items: [
      ['🔨', 'Eigene Straßen versteigern', 'Tippe auf eine deiner Straßen und wähle „Versteigern“. Du legst den Mindestpreis fest, alle anderen bieten live 30 Sekunden lang. Ein Gebot in den letzten 10 Sekunden verlängert um 10 Sekunden. Der Höchstbietende bekommt die Straße, du das Geld.'],
      ['💰', '400 über Los', 'Wer über Los zieht oder darauf landet, bekommt jetzt 400 statt 200. Wer es klassisch mag, stellt im Warteraum „Los-Geld: 200 klassisch“ ein.'],
      ['🏠', 'Logo wie die App', 'Das Mogul-Logo sieht jetzt aus wie das App-Icon – mit rauchendem Schornstein und drehender €-Münze. Du findest es im Hauptmenü, im Warteraum und in der Brettmitte.'],
      ['🎈', 'Lebendiges Hauptmenü', 'Im Hintergrund schweben jetzt viel mehr Figuren – von der Bank bis zum Ufo.'],
      ['🔍', 'Brett bleibt ruhig', 'Das Brett wird beim Würfeln nicht mehr automatisch vergrößert, damit Knöpfe wie Geld schicken immer erreichbar sind. Wer es mag, schaltet es im Menü wieder ein.'],
    ],
  },
  {
    v: '1.7.1', name: '', icon: '👀', date: 'Dezember 2026',
    intro: 'Ein neues Logo und mehr Durchblick beim Zuschauen.',
    items: [
      ['👑', 'Neues Logo', 'Mogul hat ein neues, besonderes Logo: ein geschliffener Smaragd mit Goldrand im Lorbeerkranz, ein goldenes 3D-„M“ aus zwei Hochhäusern, eine Krone mit Edelsteinen und ein rotes Banner. Es funkelt, leuchtet und dreht Lichtstrahlen.'],
      ['🏠', 'Überall zu sehen', 'Das Logo siehst du jetzt im Hauptmenü, im Warteraum und in der Mitte des Spielbretts. Als Sticker für den Chat gibt es es weiter im Shop.'],
      ['👀', 'Wer schaut zu?', 'Schaut jemand deinem Spiel zu, siehst du oben einen Hinweis mit dem Namen – tippe darauf für die ganze Liste. Neue Zuschauer werden kurz angekündigt.'],
      ['🛠', 'Der Admin schaut dir zu', 'Schaut ein Admin zu, steht dort „Der Admin schaut dir zu“. Admins können laufende Online-Spiele jetzt im Admin-Menü öffnen.'],
    ],
  },
  {
    v: '1.7.0', name: 'Geschenke-Update', icon: '🎁', date: 'Dezember 2026',
    intro: 'Mogul hat ein eigenes Logo – und ihr könnt euch jetzt gegenseitig etwas schenken.',
    items: [
      ['🪙', 'Unser Logo', 'In der Mitte des Spielbretts glänzt jetzt das neue Mogul-Logo: eine goldene Münze mit Zylinder, Häuser-M und rotem Banner.'],
      ['🏷️', 'Logo-Sticker', 'Das Logo gibt es als animierten Sticker für 0,99 € im Shop (neuer Reiter „Sticker“). Die Vorschau siehst du vorher. Gekauft schickst du ihn mit dem 🏷️-Knopf im Spiel-Chat und in Nachrichten.'],
      ['🎁', 'Verschenken', 'Im Shop gibt es den Knopf „🎁 Verschenken“: Such etwas aus, wähle einen Freund – es wird neu gekauft und landet direkt bei ihm. Du musst es selbst nicht haben, und deine eigenen Sachen behältst du. Was dein Freund schon hat, kannst du ihm nicht schenken.'],
      ['✍️', 'Wer ist im Chat?', 'In den Nachrichten siehst du jetzt, ob dein Freund gerade im Chat mit dir ist (👀) oder schreibt (✍️ schreibt …). Ein Vorschlag aus der Community – danke!'],
      ['💶', 'Auch Echtgeld-Sachen', 'Auch Sticker und geheime Figuren kann man verschenken – was drin ist, sieht nur der Beschenkte.'],
    ],
  },
  {
    v: '1.6.1', name: '', icon: '❓', date: 'Dezember 2026',
    intro: 'Die geheimen Figuren sind jetzt noch besonderer.',
    items: [
      ['🧊', 'Echte 3D-Figuren', 'Die drei geheimen Figuren sind jetzt eigens gezeichnete 3D-Figuren mit Licht und Schatten. Sie drehen sich leicht hin und her und haben viele bewegliche Kleinigkeiten. Was genau, verraten wir natürlich nicht … ❓'],
    ],
  },
  {
    v: '1.6.0', name: 'Geheim-Update', icon: '❓', date: 'Dezember 2026',
    intro: 'Im Shop sind drei geheime Figuren aufgetaucht …',
    items: [
      ['❓', 'Drei geheime Figuren', 'Ganz unten bei den Spielfiguren: drei streng geheime, besonders aufwendig animierte Figuren. Was sie sind, siehst du erst, wenn du eine besitzt!'],
      ['💶', 'Nur mit Echtgeld', 'Die geheimen Figuren gibt es nicht für Taler, sondern für 1,99 €, 2,99 € und 9,99 € – einmalig, kein Abo, sicher bezahlt über Stripe. Damit unterstützt du Mogul. 💛'],
    ],
  },
  {
    v: '1.5.3', name: '', icon: '⚔️', date: 'Dezember 2026',
    intro: 'Neu in der Teamspiel-Schnellwahl: 3v3.',
    items: [
      ['⚔️', '3v3', 'Zwei Teams mit je drei Spielern – mit einem Tipp eingestellt und mit Computergegnern aufgefüllt.'],
    ],
  },
  {
    v: '1.5.2', name: '', icon: '⚔️', date: 'Dezember 2026',
    intro: 'Teamschlachten mit drei Teams: 2v2v2 und 3v3v3.',
    items: [
      ['⚔️', 'Teamspiel-Schnellwahl', 'Beim Spielstart (am iPad und online) gibt es jetzt die Knöpfe 2v2, 2v2v2 und 3v3v3: Teams werden eingestellt, fehlende Plätze mit Computergegnern aufgefüllt und alle gleichmäßig verteilt – echte Spieler kommen dabei möglichst in verschiedene Teams.'],
      ['👥', 'Bis zu 9 Spieler', 'Für 3v3v3 passen jetzt 9 Spieler in eine Partie – auch auf dem Brett und in der Spielerliste ist Platz für alle.'],
    ],
  },
  {
    v: '1.5.1', name: '', icon: '🐢', date: 'Dezember 2026',
    intro: 'Die neuen Figuren-Bewegungen sind jetzt ruhiger und sauberer.',
    items: [
      ['🐢', 'Gemütlicheres Tempo', 'Figuren laufen wieder deutlich langsamer und gut sichtbar – auch im Schnellmodus und wenn mehrere Züge hintereinander kommen.'],
      ['🧹', 'Kein Flackern mehr', 'Wilde Drehungen (Zylinder, Diamant, Gitarre, Ufo …) sind durch sanftes Schaukeln ersetzt, der Roboter läuft nicht mehr ruckartig.'],
    ],
  },
  {
    v: '1.5.0', name: 'Turbo-Update', icon: '⚡', date: 'Dezember 2026',
    intro: 'Neu: der Schnellmodus für eine Partie zwischendurch – und jede Figur bewegt sich jetzt auf ihre eigene Art.',
    items: [
      ['⚡', 'Schnellmodus (10–15 Minuten)', 'Unter „Spieldauer“ wählbar: Alle starten mit 2 geschenkten Straßen, Los bringt 400 und alles läuft flotter. Oben tickt die Uhr – nach 12 Minuten wird die Runde fertig gespielt und das größte Vermögen gewinnt.'],
      ['🏃', 'Flüssige Bewegung', 'Figuren ziehen jetzt in einem durchgehenden Weg über das Brett, ohne kurzes Stocken auf jedem Feld.'],
      ['🎭', 'Jede Figur bewegt sich anders', 'Der Zylinder wird geworfen und dreht sich, der Pinguin watschelt, die Katze schleicht und springt, der Dino stampft, die Krake schlängelt sich, das Gespenst schwebt halb durchsichtig, der Diamant dreht sich im Flug, das Motorrad fährt auf dem Hinterrad – und so weiter für alle Figuren.'],
      ['🐾', 'Eigene Spuren', 'Jede Figur hinterlässt ihre eigene Spur: Pfoten, Noten, Blasen, Federn, Funken, Blüten …'],
    ],
  },
  {
    v: '1.4.2', name: '', icon: '🏦', date: 'Dezember 2026',
    intro: 'Die Figur „Die Bank“ ist jetzt deutlich ruhiger.',
    items: [
      ['🪙', 'Ruhigere Bank-Aura', 'Der Münzkranz dreht sich ganz langsam und leuchtet sanfter. Nur ab und zu steigt noch eine Münze auf, und wenn die Bank nicht am Zug ist, steht alles still.'],
    ],
  },
  {
    v: '1.4.1', name: '', icon: '✨', date: 'Dezember 2026',
    intro: 'Feinschliff: flüssigere Animationen und eine aufgeräumtere Oberfläche.',
    items: [
      ['🦘', 'Figuren hüpfen echter', 'Jeder Sprung ist jetzt ein richtiger Bogen: Die Figur neigt sich in Laufrichtung, staucht sich beim Landen und wirbelt am Ziel etwas Staub auf.'],
      ['🎚️', 'Schalter statt Knöpfe', 'Im Spielmenü gibt es für An/Aus jetzt richtige Schalter, die sanft umgleiten.'],
      ['🪟', 'Einheitliche Fenster', '„Neues Spiel“ und die anderen Seiten haben jetzt denselben Stil wie alle Fenster. Kürzere Texte, nichts bricht mehr unschön um, und „Los geht’s!“ bleibt immer unten sichtbar.'],
      ['✨', 'Weichere Übergänge', 'Fenster, Menüs, Knöpfe und die Aktionsleiste blenden flüssiger ein, Menüpunkte erscheinen nacheinander. Auf älteren iPads läuft alles ruckelfreier.'],
      ['♿', 'Weniger Bewegung', 'Wer in den iPad-Einstellungen „Bewegung reduzieren“ eingeschaltet hat, bekommt automatisch eine ruhige Version ohne Animationen.'],
    ],
  },
  {
    v: '1.4.0', name: 'Stadt-Update', icon: '🏙️', date: 'Dezember 2026',
    intro: 'Eure Vorschläge sind drin: Das Brett ist jetzt eine lebendige Stadt – mit echten Häusern, mehr Details und Nachrichten, die du nicht mehr verpasst.',
    items: [
      ['🏡', 'Echte Häuser & Hotels', 'Häuser haben jetzt Ziegeldach, Schornstein, Fensterläden und einen kleinen Vorgarten. Hotels sind mehrstöckige Gebäude mit Leuchtschild, Eingang und Fahne.'],
      ['🏙️', 'Lebendige Stadt', 'In der Brettmitte gibt es eine Ringstraße mit fahrenden Autos, Fußgänger, einen Park mit Teich und einen Platz mit Brunnen. Ab und zu fliegt ein Vogelschwarm übers Brett. Abschaltbar im Menü unter „Stadtleben“.'],
      ['💎', 'Mehr Details', 'Bahnhöfe, Steuer-Diamant, Ring, Glühbirne und Gemeinschaftstruhe sind plastischer gezeichnet, die Figuren haben mehr Tiefe und einen dickeren Sockel.'],
      ['💬', 'Nachrichten-Hinweis', 'Schreibt dir ein Freund oder jemand im Spiel-Chat, erscheint oben rechts eine kleine Karte. Antippen öffnet die Nachricht direkt.'],
      ['⏳', 'Updates nach der Partie', 'Neue Versionen werden erst installiert, wenn deine laufende Partie vorbei ist – nie mitten im Spiel.'],
    ],
  },
  {
    v: '1.3.5', name: '', icon: '⚡', date: 'Dezember 2026',
    intro: 'Zwei Ideen aus euren Vorschlägen: flüssigeres Handeln und schnelleres Bauen.',
    items: [
      ['🤝', 'Handeln ohne Pause', 'Während ein Handelsangebot offen ist, läuft das Spiel jetzt weiter. Mit „Später“ legst du ein Angebot beiseite und schaust es dir an, wann du willst.'],
      ['↔️', 'Gegenangebote', 'Gefällt dir ein Angebot nicht ganz? Mit „Gegenangebot“ änderst du Geld und Straßen und schickst es direkt zurück.'],
      ['⚡', 'Schneller bauen', 'Häuser erscheinen sofort, das Geld wird direkt abgebucht und das Bau-Menü aktualisiert sich ohne Wartezeit.'],
    ],
  },
  {
    v: '1.3.4', name: '', icon: '🤝', date: 'Dezember 2026',
    intro: 'Im Teammodus zählen die Straßen jetzt auch beim Handeln zusammen.',
    items: [
      ['🤝', 'Mit Team-Straßen handeln', 'Beim Handeln kannst du jetzt auch die Straßen deiner Teamkollegen anbieten oder verlangen – zum Beispiel kann Robin auch Tonis Straßen tauschen.'],
      ['🏘️', 'Gemeinsame Farbgruppen', 'Hat ein Teamkollege 2 Straßen einer Farbe und der andere die dritte, gehört dem Team die ganze Gruppe – und jeder im Team darf dort Häuser bauen.'],
      ['🚫', 'Kein Handel im Team', 'Untereinander müsst ihr nicht mehr handeln, eure Straßen gehören euch ja gemeinsam. Geld schicken geht weiterhin.'],
    ],
  },
  {
    v: '1.3.3', name: '', icon: '👥', date: 'Dezember 2026',
    intro: 'Im Teammodus gehören die Straßen jetzt dem ganzen Team.',
    items: [
      ['🏘️', 'Team-Straßen', 'Alle Straßen deines Teams kannst du jetzt selbst bebauen, Häuser verkaufen und Hypotheken aufnehmen oder auslösen – egal, wer sie gekauft hat. Bezahlt und kassiert wird mit deinem eigenen Geld.'],
      ['🏗️', 'Bau-Menü fürs Team', 'Im Bau-Menü siehst du alle Team-Straßen. Bei Straßen von Teamkollegen steht der Name dabei. Die Miete bekommt weiterhin, wer die Straße gekauft hat.'],
    ],
  },
  {
    v: '1.3.2', name: '', icon: '🃏', date: 'Dezember 2026',
    intro: 'Ein Fehler bei den Gemeinschaftskarten ist behoben.',
    items: [
      ['🃏', 'Gemeinschaftskarten repariert', 'Der Stapel in der Mitte war zu groß, und eine gezogene Gemeinschaftskarte erschien winzig in der Ecke. Jetzt sind beide Stapel gleich groß und die Karte erscheint wieder groß in der Mitte.'],
    ],
  },
  {
    v: '1.3.1', name: '', icon: '🧹', date: 'Dezember 2026',
    intro: 'Aufgeräumt: Der Startbildschirm zeigt jetzt nur noch das Wichtigste – losspielen.',
    items: [
      ['🎯', 'Drei große Knöpfe', 'Raum erstellen, Raum beitreten oder an diesem iPad spielen – mehr braucht der Startbildschirm nicht.'],
      ['☰', 'Alles andere im Menü', 'Freunde, Nachrichten, Shop, Truhe, Abstimmungen, Rangliste, Statistik und Vorschläge findest du oben rechts unter „Menü“. Eine Zahl am Menü zeigt, wenn dort etwas Neues wartet.'],
    ],
  },
  {
    v: '1.3.0', name: 'Community Update', icon: '🤝', date: 'Dezember 2026',
    intro: 'Dieses Update kommt von euch: Eure Vorschläge sind drin – dazu Teams, Sonderkarten, Zuschauen bei Freunden und Abstimmungen, bei denen ihr mitentscheidet.',
    items: [
      ['👥', 'Teammodus', 'Beim Erstellen eines Spiels unter „Modus“ 2, 3 oder 4 Teams wählen. Bei Teamkollegen zahlst du keine Miete, Farbgruppen zählen fürs ganze Team und mit „Teamhilfe“ schickst du Geld. Kleinere Teams bekommen mehr Startgeld, damit es fair bleibt.'],
      ['⭐', 'Sonderkarten', 'In der Lobby einschaltbar: Auf Gemeinschafts- und Ereignisfeldern tauchen manchmal goldene Sonderkarten auf – Turbo-Boost, Mietschutz, Mietverdoppler, Bauamt-Bonus, Teleporter, Robin Hood, Börsencrash und mehr.'],
      ['👀', 'Zuschauermodus', 'Spielt ein Freund gerade? In der Freundesliste auf „Zuschauen“ tippen und live mitverfolgen – ohne das Spiel zu stören.'],
      ['🗳️', 'Abstimmungen', 'Im Hauptmenü unter „Abstimmungen“ entscheidet ihr mit, wie es mit Mogul weitergeht. Neue Umfragen kommen sofort als Hinweis an.'],
      ['🏡', 'Häuser in 3D', 'Euer Vorschlag: Häuser und Hotels sind jetzt kleine 3D-Gebäude mit Dach, Schornstein, beleuchteten Fenstern und Schatten.'],
      ['🏎️', 'Figuren fahren, fliegen & hüpfen', 'Euer Vorschlag: Autos, Motorräder und die Lok fahren übers Brett, Schiffe schaukeln über die Felder, Flieger und Fabelwesen heben ab – alle anderen hüpfen. Dazu ein dickerer Sockel mit mehr Tiefe.'],
      ['👑', 'Imperial-Würfel neu', 'Abgerundete Ecken, echte 3D-Tiefe, Gold-Augen auf Obsidian und eine Krone auf der Eins – und beim Würfeln sehen sie endlich aus wie richtige Würfel.'],
      ['🚚', 'Bald ein neues Zuhause', 'Mogul zieht bald auf einen eigenen Server. Dein Konto kommt mit – du meldest dich danach einfach mit E-Mail und Passwort an.'],
    ],
  },
  {
    v: '1.2.6', name: 'Plauderpost', icon: '💬', date: 'Dezember 2026',
    intro: 'Schreib deinen Freunden direkt aus dem Hauptmenü – und finde heraus, ob du noch ein Armer Schlucker bist.',
    items: [
      ['💬', 'Nachrichten an Freunde', 'Im Hauptmenü unter „Nachrichten an Freunde“ (oder über 💬 in der Freundesliste) kannst du Freunden schreiben. Neue Nachrichten kommen sofort an – mit Zähler.'],
      ['🏷️', 'Neue Rang-Namen', 'Level 1 ist jetzt „Armer Schlucker“, dann geht es über Pfandflaschen-Profi und Taschengeld-Tycoon bis zum Mogul – und darüber hinaus: Goldbad-Schwimmer, Mond-Makler, Besitzer von allem …'],
      ['👑', 'Mogul-Aura neu', 'Die Aura hat jetzt ihr eigenes Design: Königsviolett und Gold, violett-goldener Strahlenkranz und eine schwebende Krone über der Figur.'],
    ],
  },
  {
    v: '1.2.5', name: 'Schutzschild', icon: '🛡', date: 'Dezember 2026',
    intro: 'Ein kleines Sicherheits-Update hinter den Kulissen.',
    items: [
      ['🛡', 'Admin-Rechte geschützt', 'Nur noch der Besitzer kann Admin-Rechte vergeben – und alte Sicherungen bringen keine mehr mit.'],
    ],
  },
  {
    v: '1.2.4', name: 'Schatzsuche', icon: '🎁', date: 'Dezember 2026',
    intro: 'Eine Truhe, die jeden Tag neu gefüllt wird – und mythische Gegenstände, die endlich so aussehen, wie sie kosten.',
    items: [
      ['🎁', 'Tägliche Truhe (Beta)', 'Einmal am Tag gratis öffnen: Taler, Shop-Gegenstände oder mit sehr viel Glück etwas Mythisches. Zu finden auf dem Startbildschirm und im Shop.'],
      ['📊', 'Alle Chancen offen', 'Unter „Wahrscheinlichkeiten anzeigen“ steht für jeden Gewinn die genaue Chance – mythisch ist 1 zu 1.000.000. Gezogen wird fair auf dem Server.'],
      ['💎', 'Mythisch = episch', 'Geldsack mit Geldregen, Die Bank mit kreisender Münzkrone, Diamant mit Prismen-Halo und Funkeln, Diamant-Brett mit wanderndem Lichtreflex, Diamant- und Imperial-Würfel mit Glanzblitz.'],
      ['🌌', 'Neue Shop-Karten', 'Mythische Gegenstände haben jetzt doppelt breite Karten mit drehendem Holo-Rahmen und Sternenhimmel.'],
    ],
  },
  {
    v: '1.2.3', name: 'Goldrausch', icon: '👑', date: 'Dezember 2026',
    intro: 'Die Mogul-Aura ist jetzt das, was sie für 100.000 Taler sein muss: unübersehbar.',
    items: [
      ['👑', 'Neue Mogul-Aura', 'Rotierender Strahlenkranz, kreisende Funken, aufsteigender Goldstaub und ein leuchtender Goldsockel – auf dem Brett sieht jeder sofort, wer sie hat.'],
      ['✨', 'Eigene Shop-Karte', 'Im Shop hat die Aura jetzt eine doppelt breite Gold-Karte mit Lichtschimmer und „Einzigartig“-Krone.'],
      ['🔧', 'Vorschläge umsetzen lassen', 'Der Server prüft jetzt die Verbindung zu GitHub und sagt genau, was fehlt, falls die Übergabe nicht klappt.'],
    ],
  },
  {
    v: '1.2.2', name: 'Handelsblatt', icon: '🤝', date: 'Dezember 2026',
    intro: 'Jeder sieht jetzt genau, wer mit wem was getauscht hat – und Updates installieren sich von allein.',
    items: [
      ['🤝', 'Handel für alle sichtbar', 'Nach einem Handel erscheint für alle eine große Karte: wer wem welche Straßen und wie viel Geld gegeben hat. Die getauschten Felder leuchten auf dem Brett auf.'],
      ['👀', 'Angebote mitverfolgen', 'Läuft gerade ein Angebot, sehen alle anderen oben, wer wem was anbietet – mit „Angebot ansehen“. Auch Ablehnungen werden angezeigt.'],
      ['🔄', 'Automatische Updates', 'Neue Versionen installieren sich jetzt selbst – auch mitten im Spiel, sobald gerade nichts passiert. Das Spiel geht danach genau dort weiter.'],
    ],
  },
  {
    v: '1.2.1', name: 'Plauderecke', icon: '💬', date: 'Dezember 2026',
    intro: 'Quatschen im Warteraum, spielen mit der Tastatur – und Taler sind ab sofort richtig wertvoll.',
    items: [
      ['💬', 'Chat im Warteraum', 'Direkt unter den Spielern gibt es jetzt einen Chat mit Schnell-Antworten – solange ihr auf den Start wartet.'],
      ['🪙', 'Taler sind seltener', 'Pro Partie gibt es jetzt höchstens 50 Taler. Wer gewinnt, bekommt am meisten – so wird jeder Shop-Kauf zu etwas Besonderem.'],
      ['⌨️', 'Mit Tastatur spielen', 'Leertaste = würfeln, Enter = bestätigen (kaufen, Zug beenden, OK), Esc = schließen, K/V = kaufen/versteigern, 1–4 = bieten, B = bauen, H = handeln … Alle Tasten mit „?“ oder im Menü.'],
      ['📱', 'Home-Bildschirm-App repariert', 'Als App gestartet wurde unten das Brett abgeschnitten und Konfetti blieb hängen – beides ist behoben.'],
    ],
  },
  {
    v: '1.2.0', name: 'Fotofinish', icon: '📸',
    intro: 'Eure Vorschläge sind da! Wer hat am meisten Miete kassiert, wer war am häufigsten im Gefängnis? Jetzt seht ihr es schwarz auf weiß.',
    items: [
      ['📊', 'Statistik am Spielende', 'Große Tabelle mit allem, was passiert ist: Miete kassiert und gezahlt, Häuser, Hotels, Pasche, Gefängnis, Jackpot, höchstes Bargeld und mehr.'],
      ['📈', 'Vermögenskurve', 'Ein Diagramm zeigt, wie sich das Vermögen jedes Spielers Runde für Runde entwickelt hat – mit allen Aufholjagden.'],
      ['🏅', 'Auszeichnungen', 'Mietkönig, Baulöwe, Pasch-Profi, Pechvogel, Knastbruder, Dagobert … Jeder bekommt am Ende seine Ehrung.'],
      ['📊', 'Statistik auch mitten im Spiel', 'Im Spielmenü unter „Spiel-Statistik“ siehst du jederzeit den aktuellen Stand.'],
      ['😎', 'Über 180 Profilbilder', 'Gesichter, Tiere, Fantasie & Berufe, Sport, Essen und Natur – übersichtlich sortiert.'],
      ['📲', 'Als App installieren', 'Neuer Knopf auf dem Startbildschirm mit Anleitung: eigenes Symbol, Vollbild und automatische Updates.'],
    ],
    thanks: 'Danke an Fabi für alle drei Vorschläge! 💡',
  },
  {
    v: '1.10', name: 'Würfelfieber', icon: '🎲',
    intro: 'Würfel, Glanz und ganz viel Flex: Der Shop ist riesig geworden – und jeder würfelt jetzt mit seinen eigenen Würfeln.',
    items: [
      ['🎲', 'Eigene Würfel für jeden', 'Wer würfelt, würfelt mit seinen Würfeln – Robin mit Neon, Emil mit Casino-Rot. Alle am Tisch sehen es. Im Spieler-Menü steht, welche Würfel jemand hat.'],
      ['🛒', 'Riesiger Shop', 'Über 100 Gegenstände: 38 Figuren, 18 Oberflächen, 13 Bretter, 11 Tische und 23 Würfel – mit Filtern, Sammel-Fortschritt und Seltenheiten.'],
      ['💎', 'Legendäre & mythische Gegenstände', 'Neue Spezial-Items bis 100.000 Taler: Mogul-Imperial-Würfel, Mogul-Aura, Die Bank, Diamant-Brett, Goldtresor und viele mehr – mit Leuchten und Animationen.'],
      ['🏆', 'Rangliste', 'Wer ist der größte Mogul? Bestenlisten für Siege, Level, Reichtum, Sammlerwert, höchste Miete und längste Siegesserie.'],
      ['💸', 'Neue Preise', 'Alles ist deutlich wertvoller geworden. Was du schon gekauft hast, bleibt natürlich deins.'],
      ['💀', 'Automatische Pleite', 'Wer eine Schuld selbst mit allen Häusern und Straßen nicht mehr bezahlen kann, geht sofort pleite.'],
    ],
  },
  {
    v: '1.9', name: 'Spieleabend', icon: '👥',
    items: [
      ['👥', 'Bis zu 8 Spieler', ''], ['💡', 'Verbesserungen vorschlagen – mit Antworten', ''], ['🤝', 'Neues Handels- und Versteigerungsmenü', ''], ['🛡️', 'Konten und Räume überstehen Updates', ''],
    ],
  },
];
export const hasNew = () => ls.get('mogul.seenVersion') !== VERSION;

export function openUpdates() {
  sfx.pop();
  ls.set('mogul.seenVersion', VERSION);
  const [cur, ...old] = UPDATES;
  openModal('updates', (card) => {
    card.innerHTML = '';
    card.append(
      h('div', { class: 'upd-head' }, h('span', { class: 'upd-ver' }, `UPDATE ${cur.v}`), h('h2', {}, `${cur.icon} ${cur.name || 'Kleines Update'}`), h('p', { class: 'sub' }, cur.intro)),
      h('div', { class: 'upd-list' }, cur.items.map(([ic, t, d]) => h('div', { class: 'upd-item' }, h('span', { class: 'ic' }, ic), h('div', {}, h('b', {}, t), d ? h('small', {}, d) : null)))),
      cur.thanks ? h('p', { class: 'sub', style: 'text-align:center;margin:0 0 6px' }, cur.thanks) : null,
      h('details', { class: 'upd-old' }, h('summary', {}, '📜 Frühere Updates'),
        old.map((u) => h('div', {}, h('b', {}, `${u.icon} ${u.v}${u.name ? ' – ' + u.name : ''}`), h('ul', {}, u.items.map(([ic, t]) => h('li', {}, `${ic} ${t}`)))))),
      h('div', { class: 'row-actions' }, h('button', { class: 'btn good', onclick: () => closeModal('updates') }, 'Los geht’s! 🎲')));
  }, { mw: 560 });
}
