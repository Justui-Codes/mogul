// Spieldaten: Brett, Karten, Spielfiguren. Wird von Server UND Browser benutzt.

export const APP_NAME = 'Mogul';

export const GROUPS = {
  brown:     { name: 'Braun',      color: '#8a5a3b', house: 50 },
  lightblue: { name: 'Hellblau',   color: '#8ed6f5', house: 50 },
  pink:      { name: 'Pink',       color: '#e45aa3', house: 100 },
  orange:    { name: 'Orange',     color: '#f59a2f', house: 100 },
  red:       { name: 'Rot',        color: '#e5383b', house: 150 },
  yellow:    { name: 'Gelb',       color: '#f6d433', house: 150 },
  green:     { name: 'Grün',       color: '#2faa5f', house: 200 },
  darkblue:  { name: 'Dunkelblau', color: '#2d52b8', house: 200 },
  rail:      { name: 'Bahnhöfe',   color: '#3a3f4b', house: 0 },
  util:      { name: 'Werke',      color: '#9aa3b2', house: 0 },
};

const SHY = '­';
function label(name) {
  if (name.includes(' ') || name.length < 8) return name;
  return name.replace(/(straße|platz|allee|bahnhof|werk|steuer|feld)$/i, SHY + '$1');
}

const P = (name, group, price, rent) => ({ type: 'prop', name, label: label(name), group, price, rent, house: GROUPS[group].house });
const R = (name) => ({ type: 'rail', name, label: label(name), group: 'rail', price: 200, rent: [25, 50, 100, 200] });
const U = (name, icon) => ({ type: 'util', name, label: label(name), group: 'util', price: 150, icon });
const S = (type, name, extra = {}) => ({ type, name, label: label(name), ...extra });

export const TILES = [
  S('go', 'Los'),
  P('Badstraße', 'brown', 60, [2, 10, 30, 90, 160, 250]),
  S('chest', 'Gemeinschaftsfeld', { label: 'Gemein\u00ADschafts\u00ADfeld' }),
  P('Turmstraße', 'brown', 60, [4, 20, 60, 180, 320, 450]),
  S('tax', 'Einkommensteuer', { amount: 200, label: 'Ein\u00ADkommen\u00ADsteuer' }),
  R('Südbahnhof'),
  P('Chausseestraße', 'lightblue', 100, [6, 30, 90, 270, 400, 550]),
  S('chance', 'Ereignisfeld', { label: 'Ereignis\u00ADfeld' }),
  P('Elisenstraße', 'lightblue', 100, [6, 30, 90, 270, 400, 550]),
  P('Poststraße', 'lightblue', 120, [8, 40, 100, 300, 450, 600]),
  S('jail', 'Gefängnis'),
  P('Seestraße', 'pink', 140, [10, 50, 150, 450, 625, 750]),
  { ...U('Elektrizitätswerk', '💡'), label: 'Elektri\u00ADzitäts\u00ADwerk' },
  P('Hafenstraße', 'pink', 140, [10, 50, 150, 450, 625, 750]),
  P('Neue Straße', 'pink', 160, [12, 60, 180, 500, 700, 900]),
  R('Westbahnhof'),
  P('Münchner Straße', 'orange', 180, [14, 70, 200, 550, 750, 950]),
  S('chest', 'Gemeinschaftsfeld', { label: 'Gemein\u00ADschafts\u00ADfeld' }),
  P('Wiener Straße', 'orange', 180, [14, 70, 200, 550, 750, 950]),
  P('Berliner Straße', 'orange', 200, [16, 80, 220, 600, 800, 1000]),
  S('parking', 'Frei Parken'),
  P('Theaterstraße', 'red', 220, [18, 90, 250, 700, 875, 1050]),
  S('chance', 'Ereignisfeld', { label: 'Ereignis\u00ADfeld' }),
  P('Museumstraße', 'red', 220, [18, 90, 250, 700, 875, 1050]),
  P('Opernplatz', 'red', 240, [20, 100, 300, 750, 925, 1100]),
  R('Nordbahnhof'),
  P('Lessingstraße', 'yellow', 260, [22, 110, 330, 800, 975, 1150]),
  P('Schillerstraße', 'yellow', 260, [22, 110, 330, 800, 975, 1150]),
  U('Wasserwerk', '🚰'),
  P('Goethestraße', 'yellow', 280, [24, 120, 360, 850, 1025, 1200]),
  S('gotojail', 'Gehen Sie in das Gefängnis'),
  P('Rathausplatz', 'green', 300, [26, 130, 390, 900, 1100, 1275]),
  P('Hauptstraße', 'green', 300, [26, 130, 390, 900, 1100, 1275]),
  S('chest', 'Gemeinschaftsfeld', { label: 'Gemein\u00ADschafts\u00ADfeld' }),
  P('Bahnhofstraße', 'green', 320, [28, 150, 450, 1000, 1200, 1400]),
  R('Hauptbahnhof'),
  S('chance', 'Ereignisfeld', { label: 'Ereignis\u00ADfeld' }),
  P('Parkstraße', 'darkblue', 350, [35, 175, 500, 1100, 1300, 1500]),
  S('tax', 'Zusatzsteuer', { amount: 100, label: 'Zusatz\u00ADsteuer' }),
  P('Schlossallee', 'darkblue', 400, [50, 200, 600, 1400, 1700, 2000]),
].map((t, i) => ({ id: i, ...t }));

export const OWNABLE = TILES.filter(t => t.type === 'prop' || t.type === 'rail' || t.type === 'util').map(t => t.id);

export const GROUP_TILES = {};
for (const t of TILES) if (t.group) (GROUP_TILES[t.group] ||= []).push(t.id);

export const JAIL_TILE = 10;
export const JAIL_FINE = 50;
export const MAX_HOUSES = 32;
export const MAX_HOTELS = 12;

// a = Aktion: cash | goto | nearestRail | nearestUtil | back | jail | jailcard | collect | payEach | repairs
export const CHEST = [
  { text: 'Rücken Sie vor bis auf Los. Ziehen Sie das Los-Geld ein.', a: 'goto', tile: 0 },
  { text: 'Bankirrtum zu Ihren Gunsten. Ziehen Sie das Los-Geld ein.', a: 'cash', n: 200 },
  { text: 'Arztkosten. Zahlen Sie 50 \uE000.', a: 'cash', n: -50 },
  { text: 'Aus Lagerverkäufen erhalten Sie 50 \uE000.', a: 'cash', n: 50 },
  { text: 'Sie kommen aus dem Gefängnis frei. Diese Karte müssen Sie behalten, bis Sie sie benötigen oder verkaufen.', a: 'jailcard' },
  { text: 'Gehen Sie in das Gefängnis. Begeben Sie sich direkt dorthin. Gehen Sie nicht über Los. Ziehen Sie kein Los-Geld ein.', a: 'jail' },
  { text: 'Urlaubsgeld! Sie erhalten 100 \uE000.', a: 'cash', n: 100 },
  { text: 'Einkommensteuerrückerstattung. Ziehen Sie 20 \uE000 ein.', a: 'cash', n: 20 },
  { text: 'Es ist Ihr Geburtstag. Ziehen Sie von jedem Spieler 10 \uE000 ein.', a: 'collect', n: 10 },
  { text: 'Ihre Lebensversicherung wird fällig. Sie erhalten 100 \uE000.', a: 'cash', n: 100 },
  { text: 'Zahlen Sie an das Krankenhaus 100 \uE000.', a: 'cash', n: -100 },
  { text: 'Zahlen Sie Schulgeld: 50 \uE000.', a: 'cash', n: -50 },
  { text: 'Sie erhalten auf Vorzugsaktien 7 % Dividende: 25 \uE000.', a: 'cash', n: 25 },
  { text: 'Sie werden zu Straßenausbesserungsarbeiten herangezogen. Zahlen Sie für Ihre Häuser und Hotels: 40 \uE000 je Haus, 115 \uE000 je Hotel an die Bank.', a: 'repairs', house: 40, hotel: 115 },
  { text: 'Sie haben in einem Kreuzworträtsel-Wettbewerb gewonnen. Ziehen Sie 10 \uE000 ein.', a: 'cash', n: 10 },
  { text: 'Sie erben 100 \uE000.', a: 'cash', n: 100 },
];

export const CHANCE = [
  { text: 'Rücken Sie vor bis auf Los. Ziehen Sie das Los-Geld ein.', a: 'goto', tile: 0 },
  { text: 'Rücken Sie vor bis zur Schlossallee.', a: 'goto', tile: 39 },
  { text: 'Rücken Sie vor bis zum Opernplatz. Wenn Sie über Los kommen, ziehen Sie das Los-Geld ein.', a: 'goto', tile: 24 },
  { text: 'Rücken Sie vor bis zur Seestraße. Wenn Sie über Los kommen, ziehen Sie das Los-Geld ein.', a: 'goto', tile: 11 },
  { text: 'Rücken Sie vor bis zum nächsten Versorgungswerk. Ist es noch frei, können Sie es kaufen. Gehört es einem Mitspieler, würfeln Sie und zahlen Sie das Zehnfache der Augenzahl.', a: 'nearestUtil' },
  { text: 'Rücken Sie vor bis zum nächsten Bahnhof. Gehört er einem Mitspieler, zahlen Sie ihm das Doppelte der Miete. Ist er noch frei, können Sie ihn kaufen.', a: 'nearestRail' },
  { text: 'Rücken Sie vor bis zum nächsten Bahnhof. Gehört er einem Mitspieler, zahlen Sie ihm das Doppelte der Miete. Ist er noch frei, können Sie ihn kaufen.', a: 'nearestRail' },
  { text: 'Die Bank zahlt Ihnen eine Dividende von 50 \uE000.', a: 'cash', n: 50 },
  { text: 'Sie kommen aus dem Gefängnis frei. Diese Karte müssen Sie behalten, bis Sie sie benötigen oder verkaufen.', a: 'jailcard' },
  { text: 'Gehen Sie 3 Felder zurück.', a: 'back', n: 3 },
  { text: 'Gehen Sie in das Gefängnis. Begeben Sie sich direkt dorthin. Gehen Sie nicht über Los. Ziehen Sie kein Los-Geld ein.', a: 'jail' },
  { text: 'Lassen Sie alle Ihre Häuser renovieren! Zahlen Sie an die Bank: 25 \uE000 je Haus, 100 \uE000 je Hotel.', a: 'repairs', house: 25, hotel: 100 },
  { text: 'Strafe für zu schnelles Fahren: 15 \uE000.', a: 'cash', n: -15 },
  { text: 'Machen Sie einen Ausflug zum Südbahnhof. Wenn Sie über Los kommen, ziehen Sie das Los-Geld ein.', a: 'goto', tile: 5 },
  { text: 'Sie sind zum Vorstand gewählt worden. Zahlen Sie jedem Spieler 50 \uE000.', a: 'payEach', n: 50 },
  { text: 'Ihr Bausparvertrag wird fällig. Sie erhalten 150 \uE000.', a: 'cash', n: 150 },
];

// Sonderkarten (in der Lobby einschaltbar): mischen sich unter Gemeinschafts- und Ereigniskarten
export const SPECIAL = [
  { icon: '🚀', title: 'Turbo-Boost', text: 'Turbo-Boost! Du darfst sofort noch einmal würfeln.', a: 'again' },
  { icon: '🍀', title: 'Jackpot-Knacker', text: 'Jackpot-Knacker! Du bekommst die Hälfte des Topfes von Frei Parken (mindestens 100 \uE000).', a: 'halfPot' },
  { icon: '🦹', title: 'Taschendieb', text: 'Taschendieb! Nimm jedem Gegner 10 % seines Bargelds ab – höchstens 100 \uE000 pro Person.', a: 'steal' },
  { icon: '🏹', title: 'Robin Hood', text: 'Robin Hood! Der reichste Gegner zahlt dir 150 \uE000.', a: 'robin', n: 150 },
  { icon: '🔀', title: 'Platztausch', text: 'Platztausch! Du tauschst den Platz mit dem Gegner, der am meisten besitzt.', a: 'swap' },
  { icon: '🛡️', title: 'Mietschutz', text: 'Mietschutz-Schild! Die nächste Miete, die du zahlen müsstest, entfällt.', a: 'shield' },
  { icon: '⚡', title: 'Mietverdoppler', text: 'Mietverdoppler! Die nächste Miete, die du kassierst, zählt doppelt.', a: 'boost' },
  { icon: '🏗️', title: 'Bauamt-Bonus', text: 'Bauamt-Bonus! Du bekommst ein Gratis-Haus auf deiner besten Straße. Kannst du nirgends bauen, gibt es 100 \uE000.', a: 'freeHouse' },
  { icon: '🌀', title: 'Teleporter', text: 'Teleporter! Du springst zur teuersten freien Straße und darfst sie kaufen.', a: 'teleport' },
  { icon: '📉', title: 'Börsencrash', text: 'Börsencrash! Alle Spieler zahlen 10 % ihres Bargelds in den Topf.', a: 'crash' },
  { icon: '🧊', title: 'Eiszeit', text: 'Eiszeit! Der reichste Gegner muss ins Gefängnis.', a: 'freeze' },
];

export const CARDS = { chest: CHEST, chance: CHANCE, special: SPECIAL };

// Spielfiguren – die ersten acht hat jeder, die übrigen gibt es im Shop (price in Talern)
// Geheime Figuren: nur mit Echtgeld (Stripe), im Shop nur als „?“ zu sehen
export const SECRET = 1e9;
export const TOKENS = [
  { id: 'car',    emoji: '🏎️', name: 'Rennwagen', color: '#ff4d5a', price: 0 },
  { id: 'hat',    emoji: '🎩', name: 'Zylinder',  color: '#3b82f6', price: 0 },
  { id: 'dog',    emoji: '🐕', name: 'Hund',      color: '#22c55e', price: 0 },
  { id: 'ship',   emoji: '🚢', name: 'Schiff',    color: '#facc15', price: 0 },
  { id: 'rocket', emoji: '🐧', name: 'Pinguin',   color: '#a855f7', price: 0 },
  { id: 'cat',    emoji: '🐈', name: 'Katze',     color: '#fb923c', price: 0 },
  { id: 'duck',   emoji: '🦆', name: 'Ente',      color: '#14b8a6', price: 0 },
  { id: 'boot',   emoji: '👢', name: 'Stiefel',   color: '#f472b6', price: 0 },
  { id: 'bee',     emoji: '🐝', name: 'Biene',      color: '#eab308', price: 1200 },
  { id: 'guitar', emoji: '🎸', name: 'Gitarre',   color: '#c2410c', price: 800 },
  { id: 'dino',   emoji: '🦖', name: 'Dino',      color: '#65a30d', price: 1000 },
  { id: 'moto',   emoji: '🏍️', name: 'Motorrad',  color: '#dc2626', price: 1000 },
  { id: 'panda',  emoji: '🐼', name: 'Panda',     color: '#64748b', price: 1000 },
  { id: 'rakete', emoji: '🚀', name: 'Rakete',    color: '#6366f1', price: 1200 },
  { id: 'heli',   emoji: '🚁', name: 'Hubschrauber', color: '#0ea5e9', price: 1200 },
  { id: 'lion',   emoji: '🦁', name: 'Löwe',      color: '#d97706', price: 1200 },
  { id: 'octo',   emoji: '🐙', name: 'Krake',     color: '#db2777', price: 1200 },
  { id: 'wolf',    emoji: '🐺', name: 'Wolf',       color: '#475569', price: 1500 },
  { id: 'unicorn', emoji: '🦄', name: 'Einhorn',  color: '#e879f9', price: 1500 },
  { id: 'ufo',    emoji: '🛸', name: 'Ufo',       color: '#06b6d4', price: 1500 },
  { id: 'flamingo', emoji: '🦩', name: 'Flamingo', color: '#f9a8d4', price: 1800 },
  { id: 'eagle',   emoji: '🦅', name: 'Adler',      color: '#92400e', price: 2000 },
  { id: 'pumpkin', emoji: '🎃', name: 'Kürbis',     color: '#f97316', price: 2000 },
  { id: 'dragon', emoji: '🐉', name: 'Drache',    color: '#059669', price: 2500 },
  { id: 'shark',   emoji: '🦈', name: 'Hai',        color: '#0369a1', price: 2500 },
  { id: 'sail',    emoji: '⛵', name: 'Segelboot',  color: '#38bdf8', price: 2500 },
  { id: 'alien',   emoji: '👽', name: 'Alien',      color: '#84cc16', price: 3000 },
  { id: 'robot',   emoji: '🤖', name: 'Roboter',    color: '#94a3b8', price: 3000 },
  { id: 'train',   emoji: '🚂', name: 'Lokomotive', color: '#b91c1c', price: 3000 },
  { id: 'ghost',   emoji: '👻', name: 'Gespenst',   color: '#e2e8f0', price: 3500 },
  { id: 'crown',  emoji: '👑', name: 'Krone',     color: '#eab308', price: 4000 },
  { id: 'plane',   emoji: '✈️', name: 'Privatjet',  color: '#1d4ed8', price: 6000 },
  { id: 'castle',  emoji: '🏰', name: 'Schloss',    color: '#a16207', price: 10000 },
  { id: 'yacht',   emoji: '🛥️', name: 'Luxusyacht', color: '#0891b2', price: 25000 },
  { id: 'trophy',  emoji: '🏆', name: 'Pokal',      color: '#ca8a04', price: 35000 },
  { id: 'gem',     emoji: '💎', name: 'Diamant',    color: '#22d3ee', price: 50000 },
  { id: 'money',   emoji: '💰', name: 'Geldsack',   color: '#16a34a', price: 75000 },
  { id: 'bank',    emoji: '🏦', name: 'Die Bank',   color: '#facc15', price: 100000 },
  { id: 'xtree',   emoji: '🎄', name: 'Weihnachtsbaum', color: '#16a34a', price: SECRET, eur: 199, secret: true, desc: 'Funkelnde Lichterkette, leuchtender Stern und Schneegestöber' },
  { id: 'snowman', emoji: '⛄', name: 'Reicher Schneemann', color: '#38bdf8', price: SECRET + 1, eur: 299, secret: true, desc: 'Mit Zylinder, Goldglanz und eigenem Schneesturm' },
  { id: 'santa',   emoji: '🎅', name: 'Weihnachtsmann', color: '#dc2626', price: SECRET + 2, eur: 999, secret: true, desc: 'Polarlicht-Aura, kreisende Geschenke und Sternenregen – die seltenste Figur in Mogul' },
];

// Oberflächen der Spielfiguren (CSS-Klasse skin-<id>)
export const SKINS = [
  { id: 'silver',   name: 'Silber',     price: 0,      desc: 'Die klassische Zinnfigur' },
  { id: 'bronze',   name: 'Bronze',     price: 600,    desc: 'Warmer Kupferglanz' },
  { id: 'obsidian', name: 'Obsidian',   price: 800,    desc: 'Tiefschwarz poliert' },
  { id: 'color',    name: 'Bunt',       price: 800,    desc: 'In Originalfarben' },
  { id: 'rose',     name: 'Roségold',   price: 1000,   desc: 'Edel und zart' },
  { id: 'sapphire', name: 'Saphir',     price: 1400,   desc: 'Funkelndes Blau' },
  { id: 'emerald',  name: 'Smaragd',    price: 1400,   desc: 'Sattes Grün' },
  { id: 'ruby',     name: 'Rubin',      price: 1400,   desc: 'Leuchtendes Rot' },
  { id: 'amethyst', name: 'Amethyst',   price: 1400,   desc: 'Geheimnisvolles Violett' },
  { id: 'gold',     name: 'Gold',       price: 1600,   desc: 'Für echte Magnaten' },
  { id: 'platinum', name: 'Platin',     price: 3000,   desc: 'Kühler, heller Hochglanz' },
  { id: 'rainbow',  name: 'Regenbogen', price: 4000,   desc: 'Schimmert in allen Farben' },
  { id: 'neon',     name: 'Neon-Glühen', price: 8000,  desc: 'Leuchtet grell auf dem Brett' },
  { id: 'lava',     name: 'Lava',       price: 12000,  desc: 'Glüht wie flüssiges Gestein' },
  { id: 'galaxy',   name: 'Galaxie',    price: 20000,  desc: 'Ein Universum in deiner Figur' },
  { id: 'holo',     name: 'Hologramm',  price: 35000,  desc: 'Flackert in Zukunftsfarben' },
  { id: 'diamond',  name: 'Diamant',    price: 60000,  desc: 'Funkelt bei jeder Bewegung' },
  { id: 'aura',     name: 'Mogul-Aura', price: 100000, desc: 'Königsviolett & Gold, Strahlenkranz und schwebende Krone – das Seltenste im ganzen Shop' },
];

// Nur für die eigene Ansicht: Brett, Tisch, Würfel
export const BOARDS = [
  { id: 'classic', name: 'Klassisch',    price: 0,     colors: ['#cfe6d1', '#fbf9f2', '#1c3f94'] },
  { id: 'retro',   name: 'Retro',        price: 1200,  colors: ['#ead9b5', '#f5ead0', '#7a3b12'] },
  { id: 'ocean',   name: 'Ozean',        price: 1200,  colors: ['#bfe3f2', '#e8f6fb', '#0b5f86'] },
  { id: 'candy',   name: 'Zuckerwatte',  price: 1200,  colors: ['#ffd6ea', '#fff0f7', '#c2187a'] },
  { id: 'forest',  name: 'Wald',         price: 1500,  colors: ['#cfe3c0', '#e9f2df', '#2f5d1e'] },
  { id: 'desert',  name: 'Wüste',        price: 1500,  colors: ['#f1d9a8', '#f8ead0', '#9a4f12'] },
  { id: 'night',   name: 'Nachtstadt',   price: 2000,  colors: ['#1d2140', '#11142b', '#ff4fd8'] },
  { id: 'arctic',  name: 'Arktis',       price: 2500,  colors: ['#e6f4fb', '#f7fcff', '#2b6c99'] },
  { id: 'gold',    name: 'Gold-Edition', price: 3600,  colors: ['#1a1a1a', '#0d0d0d', '#e8c25a'] },
  { id: 'volcano', name: 'Vulkan',       price: 6000,  colors: ['#2a1210', '#1a0a08', '#ff5a1f'] },
  { id: 'cyber',   name: 'Cyberpunk',    price: 10000, colors: ['#0d0b1e', '#07061a', '#00f0ff'] },
  { id: 'royal',   name: 'Königlich',    price: 25000, colors: ['#3b0f4f', '#25092f', '#f5c84c'] },
  { id: 'diamond', name: 'Diamant',      price: 60000, colors: ['#e9f7ff', '#ffffff', '#38bdf8'] },
];
export const TABLES = [
  { id: 'wood',   name: 'Eichenholz',  price: 0 },
  { id: 'felt',   name: 'Casino-Filz', price: 800 },
  { id: 'grass',  name: 'Rasen',       price: 1000 },
  { id: 'marble', name: 'Marmor',      price: 1200 },
  { id: 'beach',  name: 'Strand',      price: 1200 },
  { id: 'space',  name: 'Weltall',     price: 2000 },
  { id: 'ice',    name: 'Eisfläche',   price: 2500 },
  { id: 'lava',   name: 'Lavastrom',   price: 8000 },
  { id: 'clouds', name: 'Über den Wolken', price: 12000 },
  { id: 'aurora', name: 'Polarlicht',  price: 25000 },
  { id: 'vault',  name: 'Goldtresor',  price: 40000 },
];
export const DICE = [
  { id: 'white',    name: 'Klassisch',   price: 0 },
  { id: 'mint',     name: 'Minze',       price: 600 },
  { id: 'red',      name: 'Casino-Rot',  price: 750 },
  { id: 'black',    name: 'Schwarz',     price: 750 },
  { id: 'wood',     name: 'Holz',        price: 1000 },
  { id: 'candy',    name: 'Zuckerstange', price: 1200 },
  { id: 'neon',     name: 'Neon',        price: 1500 },
  { id: 'ice',      name: 'Kristall',    price: 1800 },
  { id: 'marble',   name: 'Marmor',      price: 2000 },
  { id: 'gold',     name: 'Gold',        price: 2500 },
  { id: 'carbon',   name: 'Carbon',      price: 3000 },
  { id: 'emerald',  name: 'Smaragd',     price: 4000 },
  { id: 'sapphire', name: 'Saphir',      price: 4000 },
  { id: 'ruby',     name: 'Rubin',       price: 4000 },
  { id: 'pixel',    name: 'Pixel',       price: 5000, desc: 'Eckige Augen, Retro-Look' },
  { id: 'toxic',    name: 'Giftgrün',    price: 6000, desc: 'Leuchtet radioaktiv' },
  { id: 'lava',     name: 'Lava',        price: 8000, desc: 'Glüht beim Rollen' },
  { id: 'galaxy',   name: 'Galaxie',     price: 15000, desc: 'Sterne in jedem Würfel' },
  { id: 'rainbow',  name: 'Regenbogen',  price: 20000, desc: 'Wechselt ständig die Farbe' },
  { id: 'plasma',   name: 'Plasma',      price: 30000, desc: 'Pulsierende Energie' },
  { id: 'holo',     name: 'Hologramm',   price: 45000, desc: 'Schillert in allen Farben' },
  { id: 'diamond',  name: 'Diamant',     price: 75000, desc: 'Funkelt wie ein echter Stein' },
  { id: 'mogul',    name: 'Mogul-Imperial', price: 100000, desc: 'Schwarzgold mit Glanz – der ultimative Flex' },
];
// Seltenheit nach Preis
// Sticker für Chat und Nachrichten – gegen Echtgeld, mit Vorschau im Shop
export const STICKERS = [
  { id: 'logo', name: 'Mogul-Logo', price: SECRET, eur: 299, desc: 'Unser offizielles Logo als Sticker – für den Spiel-Chat und deine Nachrichten' },
  { id: 'crown', name: 'Goldene Krone', price: SECRET + 1, eur: 99, desc: 'Die Krone für echte Moguln: Gold, Edelsteine und Glanz – für den Spiel-Chat und deine Nachrichten' },
];
export const RARITY = [
  { id: 'free', name: 'Standard', min: 0 }, { id: 'common', name: 'Gewöhnlich', min: 1 }, { id: 'rare', name: 'Selten', min: 1500 },
  { id: 'epic', name: 'Episch', min: 5000 }, { id: 'legend', name: 'Legendär', min: 20000 }, { id: 'myth', name: 'Mythisch', min: 60000 },
  { id: 'secret', name: '❓ Geheim', min: 1e9 },
];
export const rarityOf = (price) => RARITY.filter((r) => price >= r.min).pop();
// Profilbilder in Gruppen (die ersten 28 sind die alten – Reihenfolge nicht ändern)
const AV_OLD = ['😀', '😎', '🤠', '🥳', '🤓', '😺', '🦊', '🐻', '🐼', '🐯', '🦁', '🐸', '🐵', '🐶', '🐰', '🐨', '🐷', '🦉', '🐙', '🦄', '👸', '🤴', '🧙', '🦸', '🧑‍🚀', '🕵️', '👩‍🍳', '🤖'];
export const AVATAR_GROUPS = [
  ['😀 Gesichter', ['😀', '😎', '🤠', '🥳', '🤓', '😺', '😂', '😇', '🥰', '😜', '🤩', '😏', '🤯', '🥶', '🥵', '😴', '🤑', '🤗', '😈', '👻', '💀', '🤡', '👽', '🎃', '💩']],
  ['🐾 Tiere', ['🦊', '🐻', '🐼', '🐯', '🦁', '🐸', '🐵', '🐶', '🐰', '🐨', '🐷', '🦉', '🐙', '🐱', '🐭', '🐹', '🐮', '🐔', '🐧', '🐦', '🦅', '🦆', '🐺', '🐗', '🐴', '🦓', '🦒', '🐘', '🦏', '🦛', '🐊', '🐢', '🦎', '🐍', '🦖', '🐳', '🐬', '🦈', '🐠', '🦀', '🦞', '🐝', '🦋', '🐞', '🦔', '🦦', '🦥', '🦘', '🦩', '🦚', '🦜', '🐿️']],
  ['🧙 Fantasie & Berufe', ['🦄', '👸', '🤴', '🧙', '🦸', '🦹', '🧛', '🧜', '🧚', '🧞', '🧟', '🥷', '🧑‍🚀', '🕵️', '👩‍🍳', '👨‍🚒', '👮', '👷', '🧑‍⚕️', '🧑‍🎤', '🧑‍🎨', '🧑‍🔬', '🧑‍💻', '🧑‍✈️', '🤶', '🎅', '🤖', '👾', '🐉']],
  ['⚽ Sport & Hobby', ['⚽', '🏀', '🏈', '⚾', '🎾', '🏐', '🏓', '🥊', '⛳', '🏆', '🥇', '🎮', '🎸', '🎹', '🥁', '🎤', '🎧', '🎨', '🎯', '🎲', '♟️', '🛹', '🚴', '🏄', '⛷️', '🏎️', '🚀', '🛸']],
  ['🍕 Essen', ['🍕', '🍔', '🍟', '🌭', '🌮', '🍣', '🍩', '🍪', '🎂', '🧁', '🍦', '🍫', '🍿', '🥨', '🥐', '🍓', '🍉', '🍌', '🍍', '🥑', '🌶️', '🥥', '🍒', '🧋']],
  ['🌈 Natur & Dinge', ['🌈', '⭐', '🌙', '☀️', '⚡', '🔥', '❄️', '🌊', '🌵', '🌴', '🌻', '🌸', '🍀', '🍄', '💎', '👑', '💰', '🎁', '🎈', '🧸', '💡', '🔮', '🗽', '🏰', '🌋', '🪐']],
];
export const AVATARS = [...new Set([...AV_OLD, ...AVATAR_GROUPS.flatMap((g) => g[1])])];

export const BOT_NAMES = ['Robo-Rudi', 'Computer-Carla', 'Bot-Bruno', 'Pixel-Paula', 'Zahlen-Zoe', 'Mogul-Max', 'Chip-Charlie', 'Würfel-Wanda', 'Glücks-Gustav'];
export const MAX_PLAYERS = 9;

export const DEFAULT_OPTS = { cash: 1500, jackpot: true, rounds: 0, freeBuild: true, teams: 0, special: false };
export const BID_STEP = 10; // Versteigerung: mindestens 10 \uE000 und immer um mindestens 10 \uE000 erhöhen

// Spielgeld: Mogul-Dollar
export const fmt = (n) => Math.round(n).toLocaleString('de-DE') + ' \uE000';
// Würfel der Computer-Gegner (zur Abwechslung verschieden)
export const BOT_DICE = ['red', 'black', 'wood', 'mint', 'neon', 'ice', 'gold', 'candy'];
