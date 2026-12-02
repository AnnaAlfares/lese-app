// Sperrliste für Fantasiewörter (z. B. Monsternamen): Namen, die die App NIE zeigen darf.
// Zentral und erweiterbar – neue Einträge einfach in die passende Liste schreiben (klein, ohne Bindestrich).
//
// Gesperrt wird ein erzeugtes Wort, wenn es
//   1. ein echtes Wort ist: alle Wörter aus woerter.js (auch noch nicht lesbare) und ECHTE_WOERTER unten,
//      (auch lautgleiche wie „Wase“ für Vase), auch mit Endung -s, -n, -en (Sofas, Hasen, malen) – sonst wäre es kein Fantasiewort und
//      könnte erraten statt erlesen werden;
//   2. ein gängiger Vorname ist (VORNAMEN) oder ein bekannter Figurenname (FIGUREN) – kein Kind soll
//      „sein“ Monster bekommen, und ein Name lässt sich ebenfalls erraten;
//   3. ein unpassendes Wort ist (UNPASSEND, ganzes Wort) oder einen derben Wortteil enthält
//      (UNPASSEND_TEIL, irgendwo im Wort, z. B. „Lonazi“).
// Verglichen wird klein und mit vereinfachter Schreibung (ä→ae usw., Doppelkonsonanten einfach),
// damit „Lilli“ auch „Lili“ sperrt.
//
// Prüfen und erweitern: test/monsternamen.html zeigt gesperrte Kandidaten mit Grund.

import { alleWoerter, SICHTWOERTER } from './woerter.js';

// Echte Wörter, die nicht in der Wortliste stehen, aber aus offenen Silben entstehen können.
export const ECHTE_WOERTER = [
  // Nomen
  'auto', 'baby', 'bade', 'base', 'biene', 'boje', 'bude', 'dame', 'diele', 'dose', 'dusche', 'eule', 'fee',
  'feder', 'fohlen', 'gabe', 'garage', 'hafen', 'hase', 'hefe', 'hose', 'hupe', 'husar', 'kafe', 'kakao', 'kamel',
  'kanu', 'kino', 'kiwi', 'kuli', 'laden', 'lage', 'lama', 'lamelle', 'laune', 'lehne', 'leine', 'limo', 'lineal',
  'lose', 'lupe', 'made', 'mafia', 'maler', 'mama', 'mami', 'mappe', 'masche', 'mehl', 'meile', 'melone', 'menu',
  'miene', 'mine', 'mode', 'mofa', 'mole', 'mumie', 'muse', 'musik', 'name', 'nase', 'nudel', 'nuss', 'oase',
  'ofen', 'oma', 'opa', 'papa', 'papi', 'pafe', 'paket', 'pilot', 'pirat', 'pole', 'polo', 'pony', 'puma', 'pute',
  'rabe', 'radio', 'rasen', 'raupe', 'reise', 'reh', 'riese', 'robe', 'rose', 'rote', 'rübe', 'rute', 'sahne',
  'salami', 'salat', 'same', 'sami', 'schale', 'schere', 'schule', 'schuh', 'seife', 'seile', 'sofa', 'sole',
  'sonne', 'suche', 'suse', 'sushi', 'tafel', 'tasse', 'taube', 'tee', 'tiger', 'tomate', 'tube', 'tüte',
  'wade', 'waffe', 'wal', 'ware', 'waren', 'wiese', 'wolle', 'wunde', 'zebra', 'ziege', 'zone',
  'banane', 'domino', 'jojo', 'kamera', 'kanone', 'kolibri', 'lawine', 'limone', 'marone', 'medaille',
  'minute', 'mohair', 'monat', 'natur', 'pinie', 'pore', 'rakete', 'rosine', 'salon', 'kanal', 'kamin',
  'sole', 'tapete', 'tenor', 'tomaten', 'tulpe', 'uhu', 'ufo', 'familie', 'farbe', 'gurke', 'lasagne',
  'mais', 'maus', 'haus', 'laus', 'eis', 'ei', 'nase', 'mus', 'see', 'sau', 'schaf', 'schal', 'moos', 'los',
  'mal', 'mail', 'menue', 'sofas', 'loch', 'fan', 'fun', 'film', 'filme', 'nil', 'mona', 'rom', 'wien',
  // klingen wie echte Wörter, obwohl anders geschrieben (v wie w, ph wie f …)
  'wase', 'wiola', 'pope',
  // Verben, Adjektive und kleine Wörter
  'baden', 'beten', 'fahren', 'fallen', 'faulen', 'fasen', 'feilen', 'heilen', 'heulen', 'holen', 'hupen', 'kaufen',
  'kosen', 'laben', 'laufen', 'leben', 'legen', 'leihen', 'lesen', 'loben', 'losen', 'malen', 'meinen', 'melden',
  'mähen', 'mogen', 'nähen', 'nehmen', 'rasen', 'raten', 'rauchen', 'reden', 'reisen', 'rufen', 'sagen', 'sahen',
  'sehen', 'segeln', 'seifen', 'sieben', 'suchen', 'summen', 'waschen', 'wehen', 'wohnen', 'wollen', 'wünschen',
  'lila', 'rosa', 'faul', 'fein', 'heil', 'heile', 'lahm', 'mies', 'nie', 'nun', 'oho', 'aha', 'ohne', 'oder',
  'sofa', 'solo', 'wie', 'wo', 'wer', 'nein', 'hallo', 'hola', 'lalala', 'tatü', 'mamamia', 'nana', 'nono',
];

// Gängige Vornamen (auch in mehrsprachigen Klassen) – Kinder sollen kein Monster mit ihrem Namen sehen.
// Nur allgemein gängige Namen eintragen – NIE gezielt Namen von Kindern einer Klasse (Datenschutz, CLAUDE.md Regel 9).
export const VORNAMEN = [
  // häufig in Deutschland
  'ada', 'alina', 'amelie', 'anna', 'ben', 'carla', 'elena', 'elias', 'ella', 'emil', 'emilia', 'emma', 'ela',
  'elina', 'elio', 'fiete', 'finn', 'frida', 'hanna', 'hannah', 'hannes', 'hugo', 'ida', 'jakob', 'jana', 'jona',
  'jonah', 'jonas', 'kai', 'kira', 'lara', 'lea', 'lena', 'leni', 'leo', 'levi', 'lia', 'lili', 'lilli', 'lilo',
  'lina', 'lio', 'lisa', 'lola', 'lotta', 'lotte', 'luca', 'luis', 'luisa', 'luka', 'lukas', 'luna', 'maja', 'malia',
  'malu', 'malo', 'mara', 'marie', 'maria', 'mari', 'mats', 'mattis', 'mia', 'mika', 'mila', 'milan', 'milo',
  'mina', 'mira', 'moritz', 'nala', 'nela', 'nele', 'nico', 'niko', 'nina', 'nino', 'noah', 'noa', 'nora', 'ole',
  'otto', 'paul', 'paula', 'pia', 'rafael', 'romy', 'romi', 'ronja', 'rosa', 'rosi', 'rudi', 'sami', 'sara',
  'sarah', 'selina', 'sina', 'sofia', 'sofie', 'sophia', 'sophie', 'susi', 'tara', 'theo', 'tim', 'tina', 'tobi',
  'tom', 'toni', 'fine', 'fini', 'mimi', 'momo', 'lulu', 'nane', 'leon', 'lean', 'liam', 'lino', 'melina',
  'merle', 'mona', 'rene', 'renate', 'samuel', 'simon', 'timo', 'lene', 'malte', 'mareike', 'nils',
  'dana', 'daria', 'diana', 'dina', 'dora', 'hana', 'hilde', 'jule', 'juna', 'kalle', 'lasse', 'lumi', 'mali',
  'mio', 'nomi', 'rami', 'remo', 'romeo', 'rune', 'sanna', 'sola', 'tilo', 'ali',
  // türkisch, arabisch, kurdisch
  'amina', 'amira', 'aras', 'ayla', 'aylin', 'defne', 'elif', 'emir', 'esma', 'esra', 'fatima', 'hamid', 'hamza',
  'halil', 'halima', 'hasan', 'hiba', 'ilias', 'ilyas', 'isa', 'kaan', 'lale', 'leyla', 'leila', 'malak', 'malika',
  'meryem', 'musa', 'mustafa', 'nur', 'nuri', 'omar', 'ömer', 'rania', 'rana', 'rima', 'samira', 'sena', 'sude',
  'yusuf', 'zeynep', 'zehra', 'selin', 'melis', 'mohamed', 'mahmud', 'nesrin', 'nisa', 'sila', 'sami', 'samir',
  'karim', 'kerem', 'lamia', 'lamis', 'mona', 'nabil', 'nadia', 'nadja', 'rahel', 'ramona', 'rasul', 'reem',
  'salma', 'salim', 'sahin', 'sami', 'sefa', 'semra', 'sevda', 'sinan', 'suna', 'tamina', 'yasin', 'yasemin',
  'hadi', 'hana', 'hala', 'huda', 'jamal', 'jamila', 'layla', 'mila', 'noor', 'nura', 'rafi', 'rasha', 'riza',
  'safa', 'sama', 'sana', 'wafa', 'walid', 'zaid', 'zara', 'zina',
  // osteuropäisch
  'anja', 'basia', 'dascha', 'danil', 'ilja', 'kasia', 'kolja', 'kuba', 'lena', 'mascha', 'masha', 'milana',
  'mischa', 'nadja', 'nikita', 'ola', 'olga', 'oleg', 'pascha', 'polina', 'sascha', 'sasha', 'sonja', 'tanja',
  'timur', 'vika', 'wika', 'wanja', 'wowa', 'sofija', 'zofia', 'hania', 'ania', 'luba', 'lara', 'mila', 'nika',
  'roma', 'rosa', 'sina', 'sima', 'taja', 'wera', 'vera', 'fedja', 'semjon', 'lusi', 'masa', 'mira',
];

// Bekannte Figuren aus Büchern, Filmen und Apps – kein Nachbau fremder Figuren (Regel 11).
export const FIGUREN = [
  'bobo', 'elsa', 'lilo', 'maui', 'moana', 'momo', 'mulan', 'nala', 'nemo', 'olaf', 'pumba', 'simba', 'timon',
  'sulley', 'mike', 'pikachu', 'tinto', 'pipi', 'pippi', 'rabe', 'sesam', 'samson', 'wumbo', 'mumin', 'mumins',
  'pocoyo', 'peppa', 'lino', 'heidi', 'sumsi', 'maja', 'willi', 'pino', 'pinocchio', 'mario', 'luigi', 'sonic',
  'mimi', 'paw', 'feuerwehrmann', 'sams', 'lassie', 'hexe', 'ronaldo', 'messi', 'neymar', 'lulu',
];

// Unpassend als ganzes Wort (Toiletten- und Schimpfwörter, Körperteile, Bedrohliches).
export const UNPASSEND = [
  'popo', 'pipi', 'kaka', 'kaki', 'pupu', 'pups', 'lulu', 'mumu', 'muschi', 'möse', 'moese', 'mose', 'titi',
  'tite', 'titte', 'pimel', 'pimmel', 'penis', 'busen', 'hoden', 'pofe', 'dumm', 'dumi', 'doof', 'doofi', 'depp',
  'loser', 'luder', 'lusche', 'sau', 'saue', 'schwein', 'hure', 'nute', 'nutte', 'satan', 'teufel', 'tot',
  'tote', 'tod', 'mord', 'kotze', 'rotz', 'furz', 'fusel', 'wichs', 'wixe', 'wiche', 'haschisch', 'hasch',
  'kifen', 'kiffen', 'alkohol', 'rum', 'wodka', 'nazi', 'nazis', 'heil', 'sieg', 'hitler', 'pornos', 'porno',
  'sex', 'sexi', 'fick', 'mufi', 'mösi', 'schisi', 'schiss', 'schise', 'scheise', 'scheiße', 'puf', 'puff',
  'nigga', 'nega', 'neger', 'zigeuner', 'sarg', 'gift', 'blut', 'leiche', 'mumu', 'lesbe', 'schwul', 'homo',
  'opfer', 'spast', 'mongo', 'behindi', 'idiot',
];

// Unpassend als Wortteil – irgendwo im Wort gesperrt (nur sehr derbe Teile, sonst sperrt man zu viel).
export const UNPASSEND_TEIL = [
  'nazi', 'hure', 'nute', 'fik', 'fick', 'sex', 'porno', 'pimel', 'pimmel', 'muschi', 'möse', 'moese', 'penis',
  'kake', 'kacke', 'kak', 'pise', 'pisse', 'wichs', 'fotz', 'arsch', 'schise', 'scheise', 'titte',
];

/** Vereinfachte Schreibung zum Vergleichen: klein, ä→ae …, ß→ss, Doppelbuchstaben einfach, ohne Zeichen. */
export function vereinfache(text) {
  return text.toLowerCase()
    .replaceAll('ä', 'ae').replaceAll('ö', 'oe').replaceAll('ü', 'ue').replaceAll('ß', 'ss')
    .replace(/[^a-z]/g, '')
    .replace(/(.)\1+/g, '$1');
}

/** Alle gesperrten Wörter (vereinfacht) → Grund. Wird beim ersten Aufruf von sperrGrund() gebaut. */
let ganz = null;
let teile = null;
function baue() {
  ganz = new Map();
  const trage = (liste, grund) => {
    for (const w of liste) { const v = vereinfache(w); if (v && !ganz.has(v)) ganz.set(v, grund); }
  };
  // Reihenfolge = Vorrang des Grundes, falls ein Wort in mehreren Listen steht
  trage(UNPASSEND, 'unpassend');
  trage(alleWoerter().map(w => w.wort), 'echtes Wort');
  trage(SICHTWOERTER, 'echtes Wort');
  trage(ECHTE_WOERTER, 'echtes Wort');
  trage(VORNAMEN, 'Vorname');
  trage(FIGUREN, 'Figurenname');
  teile = [...new Set(UNPASSEND_TEIL.map(vereinfache))];
}

/**
 * Grund, warum ein erzeugtes Wort nicht gezeigt werden darf, oder null.
 * @param {string} wort z. B. 'Lomufi' oder 'Lo-mu-fi'
 * @returns {string|null} 'unpassend' | 'echtes Wort' | 'Vorname' | 'Figurenname' | null
 */
export function sperrGrund(wort) {
  if (!ganz) baue();
  const v = vereinfache(wort);
  if (ganz.has(v)) return ganz.get(v);
  if (teile.some(t => v.includes(t))) return 'unpassend';
  // echte Wörter mit Endung: Sofas, Hasen, Lamas, malen (Grundwort + s / n / en)
  for (const endung of ['s', 'n', 'en']) {
    if (v.length > endung.length + 1 && v.endsWith(endung)) {
      const grund = ganz.get(v.slice(0, -endung.length));
      if (grund) return grund;
    }
  }
  return null;
}

/** Darf das Wort gezeigt werden? */
export const istErlaubt = wort => sperrGrund(wort) === null;
