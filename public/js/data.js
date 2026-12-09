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
  { text: 'Rücken Sie vor bis auf Los. Ziehen Sie 200 \uE000 ein.', a: 'goto', tile: 0 },
  { text: 'Bankirrtum zu Ihren Gunsten. Ziehen Sie 200 \uE000 ein.', a: 'cash', n: 200 },
  { text: 'Arztkosten. Zahlen Sie 50 \uE000.', a: 'cash', n: -50 },
  { text: 'Aus Lagerverkäufen erhalten Sie 50 \uE000.', a: 'cash', n: 50 },
  { text: 'Sie kommen aus dem Gefängnis frei. Diese Karte müssen Sie behalten, bis Sie sie benötigen oder verkaufen.', a: 'jailcard' },
  { text: 'Gehen Sie in das Gefängnis. Begeben Sie sich direkt dorthin. Gehen Sie nicht über Los. Ziehen Sie nicht 200 \uE000 ein.', a: 'jail' },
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
  { text: 'Rücken Sie vor bis auf Los. Ziehen Sie 200 \uE000 ein.', a: 'goto', tile: 0 },
  { text: 'Rücken Sie vor bis zur Schlossallee.', a: 'goto', tile: 39 },
  { text: 'Rücken Sie vor bis zum Opernplatz. Wenn Sie über Los kommen, ziehen Sie 200 \uE000 ein.', a: 'goto', tile: 24 },
  { text: 'Rücken Sie vor bis zur Seestraße. Wenn Sie über Los kommen, ziehen Sie 200 \uE000 ein.', a: 'goto', tile: 11 },
  { text: 'Rücken Sie vor bis zum nächsten Versorgungswerk. Ist es noch frei, können Sie es kaufen. Gehört es einem Mitspieler, würfeln Sie und zahlen Sie das Zehnfache der Augenzahl.', a: 'nearestUtil' },
  { text: 'Rücken Sie vor bis zum nächsten Bahnhof. Gehört er einem Mitspieler, zahlen Sie ihm das Doppelte der Miete. Ist er noch frei, können Sie ihn kaufen.', a: 'nearestRail' },
  { text: 'Rücken Sie vor bis zum nächsten Bahnhof. Gehört er einem Mitspieler, zahlen Sie ihm das Doppelte der Miete. Ist er noch frei, können Sie ihn kaufen.', a: 'nearestRail' },
  { text: 'Die Bank zahlt Ihnen eine Dividende von 50 \uE000.', a: 'cash', n: 50 },
  { text: 'Sie kommen aus dem Gefängnis frei. Diese Karte müssen Sie behalten, bis Sie sie benötigen oder verkaufen.', a: 'jailcard' },
  { text: 'Gehen Sie 3 Felder zurück.', a: 'back', n: 3 },
  { text: 'Gehen Sie in das Gefängnis. Begeben Sie sich direkt dorthin. Gehen Sie nicht über Los. Ziehen Sie nicht 200 \uE000 ein.', a: 'jail' },
  { text: 'Lassen Sie alle Ihre Häuser renovieren! Zahlen Sie an die Bank: 25 \uE000 je Haus, 100 \uE000 je Hotel.', a: 'repairs', house: 25, hotel: 100 },
  { text: 'Strafe für zu schnelles Fahren: 15 \uE000.', a: 'cash', n: -15 },
  { text: 'Machen Sie einen Ausflug zum Südbahnhof. Wenn Sie über Los kommen, ziehen Sie 200 \uE000 ein.', a: 'goto', tile: 5 },
  { text: 'Sie sind zum Vorstand gewählt worden. Zahlen Sie jedem Spieler 50 \uE000.', a: 'payEach', n: 50 },
  { text: 'Ihr Bausparvertrag wird fällig. Sie erhalten 150 \uE000.', a: 'cash', n: 150 },
];

export const CARDS = { chest: CHEST, chance: CHANCE };

// Spielfiguren – die ersten acht hat jeder, die übrigen gibt es im Shop (price in Talern)
export const TOKENS = [
  { id: 'car',    emoji: '🏎️', name: 'Rennwagen', color: '#ff4d5a', price: 0 },
  { id: 'hat',    emoji: '🎩', name: 'Zylinder',  color: '#3b82f6', price: 0 },
  { id: 'dog',    emoji: '🐕', name: 'Hund',      color: '#22c55e', price: 0 },
  { id: 'ship',   emoji: '🚢', name: 'Schiff',    color: '#facc15', price: 0 },
  { id: 'rocket', emoji: '🐧', name: 'Pinguin',   color: '#a855f7', price: 0 },
  { id: 'cat',    emoji: '🐈', name: 'Katze',     color: '#fb923c', price: 0 },
  { id: 'duck',   emoji: '🦆', name: 'Ente',      color: '#14b8a6', price: 0 },
  { id: 'boot',   emoji: '👢', name: 'Stiefel',   color: '#f472b6', price: 0 },
  { id: 'guitar', emoji: '🎸', name: 'Gitarre',   color: '#c2410c', price: 200 },
  { id: 'dino',   emoji: '🦖', name: 'Dino',      color: '#65a30d', price: 250 },
  { id: 'moto',   emoji: '🏍️', name: 'Motorrad',  color: '#dc2626', price: 250 },
  { id: 'panda',  emoji: '🐼', name: 'Panda',     color: '#64748b', price: 250 },
  { id: 'rakete', emoji: '🚀', name: 'Rakete',    color: '#6366f1', price: 300 },
  { id: 'heli',   emoji: '🚁', name: 'Hubschrauber', color: '#0ea5e9', price: 300 },
  { id: 'lion',   emoji: '🦁', name: 'Löwe',      color: '#d97706', price: 300 },
  { id: 'octo',   emoji: '🐙', name: 'Krake',     color: '#db2777', price: 300 },
  { id: 'unicorn', emoji: '🦄', name: 'Einhorn',  color: '#e879f9', price: 350 },
  { id: 'ufo',    emoji: '🛸', name: 'Ufo',       color: '#06b6d4', price: 350 },
  { id: 'dragon', emoji: '🐉', name: 'Drache',    color: '#059669', price: 450 },
  { id: 'crown',  emoji: '👑', name: 'Krone',     color: '#eab308', price: 600 },
];

// Oberflächen der Spielfiguren (CSS-Klasse skin-<id>)
export const SKINS = [
  { id: 'silver',   name: 'Silber',     price: 0,   desc: 'Die klassische Zinnfigur' },
  { id: 'bronze',   name: 'Bronze',     price: 150, desc: 'Warmer Kupferglanz' },
  { id: 'obsidian', name: 'Obsidian',   price: 200, desc: 'Tiefschwarz poliert' },
  { id: 'color',    name: 'Bunt',       price: 200, desc: 'In Originalfarben' },
  { id: 'rose',     name: 'Roségold',   price: 250, desc: 'Edel und zart' },
  { id: 'gold',     name: 'Gold',       price: 400, desc: 'Für echte Magnaten' },
  { id: 'sapphire', name: 'Saphir',     price: 350, desc: 'Funkelndes Blau' },
  { id: 'emerald',  name: 'Smaragd',    price: 350, desc: 'Sattes Grün' },
  { id: 'ruby',     name: 'Rubin',      price: 350, desc: 'Leuchtendes Rot' },
  { id: 'rainbow',  name: 'Regenbogen', price: 900, desc: 'Schimmert in allen Farben' },
];

// Nur für die eigene Ansicht: Brett, Tisch, Würfel
export const BOARDS = [
  { id: 'classic', name: 'Klassisch',    price: 0,   colors: ['#cfe6d1', '#fbf9f2', '#1c3f94'] },
  { id: 'retro',   name: 'Retro',        price: 300, colors: ['#ead9b5', '#f5ead0', '#7a3b12'] },
  { id: 'ocean',   name: 'Ozean',        price: 300, colors: ['#bfe3f2', '#e8f6fb', '#0b5f86'] },
  { id: 'candy',   name: 'Zuckerwatte',  price: 300, colors: ['#ffd6ea', '#fff0f7', '#c2187a'] },
  { id: 'night',   name: 'Nachtstadt',   price: 500, colors: ['#1d2140', '#11142b', '#ff4fd8'] },
  { id: 'gold',    name: 'Gold-Edition', price: 900, colors: ['#1a1a1a', '#0d0d0d', '#e8c25a'] },
];
export const TABLES = [
  { id: 'wood',   name: 'Eichenholz',  price: 0 },
  { id: 'felt',   name: 'Casino-Filz', price: 200 },
  { id: 'marble', name: 'Marmor',      price: 300 },
  { id: 'beach',  name: 'Strand',      price: 300 },
  { id: 'space',  name: 'Weltall',     price: 500 },
];
export const DICE = [
  { id: 'white', name: 'Klassisch',   price: 0 },
  { id: 'red',   name: 'Casino-Rot',  price: 150 },
  { id: 'black', name: 'Schwarz',     price: 150 },
  { id: 'wood',  name: 'Holz',        price: 200 },
  { id: 'neon',  name: 'Neon',        price: 300 },
  { id: 'ice',   name: 'Kristall',    price: 350 },
  { id: 'gold',  name: 'Gold',        price: 450 },
];
export const AVATARS = ['😀', '😎', '🤠', '🥳', '🤓', '😺', '🦊', '🐻', '🐼', '🐯', '🦁', '🐸', '🐵', '🐶', '🐰', '🐨', '🐷', '🦉', '🐙', '🦄', '👸', '🤴', '🧙', '🦸', '🧑‍🚀', '🕵️', '👩‍🍳', '🤖'];

export const BOT_NAMES = ['Robo-Rudi', 'Computer-Carla', 'Bot-Bruno', 'Pixel-Paula', 'Zahlen-Zoe', 'Mogul-Max', 'Chip-Charlie', 'Würfel-Wanda'];
export const MAX_PLAYERS = 8;

export const DEFAULT_OPTS = { cash: 1500, jackpot: true, rounds: 0, freeBuild: true };
export const BID_STEP = 10; // Versteigerung: mindestens 10 \uE000 und immer um mindestens 10 \uE000 erhöhen

// Spielgeld: Mogul-Dollar
export const fmt = (n) => Math.round(n).toLocaleString('de-DE') + ' \uE000';
