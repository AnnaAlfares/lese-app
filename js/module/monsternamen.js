// Modul „Monsternamen“ (Stufe 3: Laute verbinden).
// Aus 2–3 Silben entsteht ein Fantasiename („Lo-mu-fi“). Das Kind liest ihn selbst, dann tippt es
// „Aufdecken“: Das Monster erscheint und der Name wird vorgesprochen (Selbstkontrolle).
//
// Didaktik: Fantasiewörter (Pseudowörter) lassen sich nicht aus dem Wortschatz erraten – das Kind muss
// wirklich Laut für Laut bzw. Silbe für Silbe erlesen (Rekodieren). Hinweis aus den VF-Methoden
// (Leibniz Universität Hannover, S. 48): DaZ-Kinder sollten nicht zusätzlich zum deutschen Wortschatz
// mit Pseudowörtern arbeiten – die Lehrkraft entscheidet, für wen das Modul passt (Modul an/aus).
//
// Bausteine:
//   1. Silben festhalten (Schloss unter der Silbe, Digiboard: Ziffern 1–3): nur die anderen Silben
//      wechseln – Lo-ma, Lo-mi, Lo-mu. So wird das Muster sichtbar (Analogielesen).
//   2. Erst lesen, dann aufdecken (Enter): Monster erscheint, Name wird vorgesprochen.
//   3. Gleicher Name = gleiches Monster: Das Aussehen folgt fest aus den Silben
//        1. Silbe: Konsonant → Körperform, Vokal → Farbe
//        2. Silbe: Konsonant → Augen,      Vokal → Mund
//        3. Silbe: Konsonant → Kopfschmuck, Vokal → Muster
//        Schlusslaut (geschlossene letzte Silbe, „Lo-mun“) → Schwanz
//      Alle „Lo…“-Monster haben also denselben Körper in derselben Farbe.
//   4. Sperrliste (js/sperrliste.js): echte Wörter, Vornamen, Figuren und unpassende Wörter erscheinen nie.
//
// Steigerung (Entscheidung Anna):
//   1  zwei offene Silben                     Lo-mu
//   2  zwei Silben, letzte geschlossen        Lo-mun   (Schlusslaut m n l s f sch)
//   3  drei offene Silben                     Lo-mu-fi
//   4  drei Silben, letzte geschlossen        Lo-mu-fis
// Die Lehrkraft legt den Teil fest (einstellungen.monsterTeil, URL-Parameter mn=1–4); ohne Festlegung
// (mn fehlt bzw. 0) wählt das Kind auf dem Startbild des Moduls.
// Silben nur aus dem Buchstabenstand (woerter.js), Konsonant + Vokal; nicht dehnbare Laute (t, k, p …)
// erst mit dem Lehrkraft-Schalter einstellungen.plosive (wie im Leseapparat).
//
// Vorlesen (einstellungen.vorlesen, Entscheidung Anna):
//   'nach'  Das Kind liest zuerst selbst. „Aufdecken“ spricht zur Kontrolle Silbe für Silbe
//           (eigene Silben-Aufnahmen, sonst Gerätestimme) und danach den ganzen Namen.
//   'vor'   Wie 'nach', aber die App spricht beim neuen Namen zuerst die Silben einzeln vor
//           („Lo“ – „mu“ – „fi“); das Zusammenziehen zum ganzen Namen bleibt beim Kind.
//
// Sterne: Jeder aufgedeckte Name zählt still als eine Einheit für Stufe 3, aber nur einmal je Name und
// nur, wenn er mindestens MINDEST_LESEZEIT_MS zu sehen war (nicht „durchtippen“).
//
// Schnittstelle: starte(behaelter, { einstellungen, zustand, zurueck }) → { aufraeumen, tasten }
// Tasten: Leertaste = neuer Name, Enter = aufdecken, 1–3 = Silbe festhalten / loslassen.

import { BUCHSTABEN, GEWICHT_NEUER_BUCHSTABE, graphem, position } from '../config.js';
import { lesbareSilben } from '../woerter.js';
import { sperrGrund } from '../sperrliste.js';
import { sprichSilbe, sprichWort, stoppe } from '../audio.js';
import { starteRunde } from '../sterne.js';
import { lobe, fasseSterneZusammen } from '../belohnung.js';

const STUFE = 3;                    // Laute verbinden
const NAMEN_JE_RUNDE = 10;          // wie im Leseapparat: 10 gelesene Einheiten = 1 Stern
const LOB_ZUR_HALBZEIT = true;
const MINDEST_LESEZEIT_MS = 1500;   // so lange muss ein Name zu sehen sein, bevor Aufdecken zählt
// Schlusslaute für geschlossene Silben: dehnbar und ohne Besonderheit am Silbenende
// (kein r – nach Vokal vokalisiert; kein h – Dehnungs-h; CLAUDE.md Regel 3: m, n, l, f, s, sch)
const SCHLUSSLAUTE = ['m', 'n', 'l', 's', 'f', 'sch'];

export const TEILE = Object.freeze([
  { nr: 1, silben: [2], geschlossen: false, beispiel: ['Lo', 'mu'] },
  { nr: 2, silben: [2], geschlossen: true,  beispiel: ['Lo', 'mun'] },
  { nr: 3, silben: [3], geschlossen: false, beispiel: ['Lo', 'mu', 'fi'] },
  { nr: 4, silben: [3], geschlossen: true,  beispiel: ['Lo', 'mu', 'fis'] },
]);

// ---------------------------------------------------------------------------
// Silben und Namen
// ---------------------------------------------------------------------------

/**
 * Vorrat für einen Buchstabenstand: offene Silben Konsonant + Vokal und Schlusslaute.
 * Ohne plosive nur Dauerlaute am Silbenanfang (m, l, s, f, n, r, w, h, sch, j).
 */
export function silbenVorrat(stand, plosive = false) {
  const offen = lesbareSilben(stand)
    .filter(s => s.art === 'offen' && s.grapheme.length === 2)
    .filter(s => plosive || graphem(s.grapheme[0].id)?.typ === 'dauerlaut')
    .map(s => ({ text: s.text, k: s.grapheme[0].id, v: s.grapheme[1].id, schluss: null, neu: s.neu }));
  const schluss = SCHLUSSLAUTE.filter(id => position(id) <= stand);
  return { offen, schluss, neuId: BUCHSTABEN[stand - 1]?.id };
}

/** Zufällig gewichtet: Silben mit dem neuesten Buchstaben kommen GEWICHT_NEUER_BUCHSTABE-mal so oft. */
function zieheGewichtet(liste, gewicht = s => (s.neu ? GEWICHT_NEUER_BUCHSTABE : 1)) {
  const summe = liste.reduce((a, s) => a + gewicht(s), 0);
  let r = Math.random() * summe;
  for (const s of liste) { r -= gewicht(s); if (r < 0) return s; }
  return liste[liste.length - 1];
}

export const silbeText = s => s.text + (s.schluss ?? '');
export const nameAus = silben => {
  const t = silben.map(silbeText).join('');
  return t[0].toUpperCase() + t.slice(1);
};

/**
 * Erzeugt einen neuen Namen.
 * @param vorrat   aus silbenVorrat()
 * @param teil     Eintrag aus TEILE
 * @param gehalten Array: festgehaltene Silbe je Stelle oder null; seine Länge bestimmt die Silbenzahl, falls gesetzt
 * @param vorher   bisheriger Name (soll sich ändern)
 * @param schonDa  Namen, die in dieser Runde schon vorkamen (werden möglichst vermieden)
 * @returns {object[]|null} Silben oder null, wenn kein erlaubter neuer Name zu finden ist
 */
export function erzeugeName(vorrat, teil, gehalten = [], vorher = null, schonDa = null) {
  if (!vorrat.offen.length) return null;
  const mitSchluss = teil.geschlossen && vorrat.schluss.length > 0;
  for (let versuch = 0; versuch < 400; versuch++) {
    const anzahl = gehalten.length || teil.silben[Math.floor(Math.random() * teil.silben.length)];
    const silben = [];
    for (let i = 0; i < anzahl; i++) {
      if (gehalten[i]) { silben.push(gehalten[i]); continue; }
      const s = { ...zieheGewichtet(vorrat.offen) };
      if (mitSchluss && i === anzahl - 1) {
        s.schluss = zieheGewichtet(vorrat.schluss.map(id => ({ id, neu: id === vorrat.neuId }))).id;
      }
      silben.push(s);
    }
    if (silben.some((s, i) => i > 0 && silbeText(s) === silbeText(silben[i - 1]))) continue; // kein „Lolo“
    const name = nameAus(silben);
    if (vorher && name === vorher) continue;
    if (schonDa?.has(name) && versuch < 300) continue; // Wiederholung nur, wenn es kaum anders geht
    if (sperrGrund(name)) continue;
    return silben;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Aussehen: fest aus den Silben abgeleitet (eigene, schlichte Gestaltung aus einfachen Formen)
// ---------------------------------------------------------------------------
// Rang eines Konsonanten bzw. Vokals in der Buchstabenreihenfolge → Merkmal (Rest bei Division).
// So bekommen die zuerst eingeführten Laute sicher verschiedene Merkmale.
const KONSONANTEN = BUCHSTABEN.filter(b => b.typ !== 'vokal' && b.anfang).map(b => b.id);
const VOKALE = BUCHSTABEN.filter(b => b.typ === 'vokal').map(b => b.id);
const rangK = id => Math.max(0, KONSONANTEN.indexOf(id));
const rangV = id => Math.max(0, VOKALE.indexOf(id));

// Freundliche, helle Farben je Vokal der 1. Silbe (o, e, a, i, u, ei, au, ie, ö, ü, eu, ä)
const FARBEN = ['#7cc4e8', '#f6a5c0', '#9bd88a', '#f7d26b', '#c4a3e8', '#f5a56b',
  '#7fd6c2', '#ef9a9a', '#a8b8f0', '#d6e36b', '#e8b98f', '#b5d0e0'];

/** Dunklere Variante einer Farbe (für Umriss, Füße, Muster). */
function dunkler(hex, anteil = 0.42) {
  const n = parseInt(hex.slice(1), 16);
  const kanal = v => Math.round(v * (1 - anteil)).toString(16).padStart(2, '0');
  return `#${kanal(n >> 16)}${kanal((n >> 8) & 255)}${kanal(n & 255)}`;
}
function heller(hex, anteil = 0.5) {
  const n = parseInt(hex.slice(1), 16);
  const kanal = v => Math.round(v + (255 - v) * anteil).toString(16).padStart(2, '0');
  return `#${kanal(n >> 16)}${kanal((n >> 8) & 255)}${kanal(n & 255)}`;
}

// Körperformen (viewBox 0 0 240 260, Mitte x = 120). oben = höchster Punkt (für den Kopfschmuck).
const KOERPER = [
  { name: 'Kugel',   oben: 60, form: '<circle cx="120" cy="142" r="80"/>' },
  { name: 'Ei',      oben: 46, form: '<ellipse cx="120" cy="136" rx="70" ry="88"/>' },
  { name: 'breit',   oben: 82, form: '<ellipse cx="120" cy="152" rx="96" ry="70"/>' },
  { name: 'Birne',   oben: 56, form: '<path d="M120 56C160 56 162 100 174 130C196 180 176 222 120 222C64 222 44 180 66 130C78 100 80 56 120 56Z"/>' },
  { name: 'Kasten',  oben: 66, form: '<rect x="46" y="66" width="148" height="154" rx="42"/>' },
  { name: 'Tropfen', oben: 48, form: '<path d="M120 48C150 80 196 122 196 166C196 206 162 222 120 222C78 222 44 206 44 166C44 122 90 80 120 48Z"/>' },
  { name: 'Glocke',  oben: 58, form: '<path d="M120 58C166 58 176 100 178 150C180 190 202 204 202 214Q202 222 192 222H48Q38 222 38 214C38 204 60 190 62 150C64 100 74 58 120 58Z"/>' },
  { name: 'Wolke',   oben: 52, form: '<circle cx="120" cy="104" r="52"/><circle cx="74" cy="132" r="42"/><circle cx="166" cy="132" r="42"/><circle cx="80" cy="182" r="40"/><circle cx="160" cy="182" r="40"/><circle cx="120" cy="170" r="54"/>' },
  { name: 'Bohne',   oben: 64, form: '<path d="M72 80C112 50 182 62 190 122C198 182 172 222 118 220C60 218 36 190 42 142C46 112 52 94 72 80Z"/>' },
  { name: 'Berg',    oben: 52, form: '<path d="M120 52C138 52 204 190 196 208C190 222 50 222 44 208C36 190 102 52 120 52Z"/>' },
];

const weiss = (cx, cy, r, d) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff" stroke="${d}" stroke-width="4"/>`;
const pupille = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#2b2b2b"/><circle cx="${cx - r * 0.35}" cy="${cy - r * 0.4}" r="${Math.max(2, r * 0.3)}" fill="#fff"/>`;
const auge = (cx, cy, r, d) => weiss(cx, cy, r, d) + pupille(cx + 1, cy + 2, r * 0.5);

// Augen (Konsonant der 2. Silbe); Mitte bei y ≈ 112
const AUGEN = [
  d => auge(96, 112, 17, d) + auge(144, 112, 17, d),
  d => auge(120, 110, 27, d),
  d => auge(88, 116, 13, d) + auge(120, 100, 13, d) + auge(152, 116, 13, d),
  d => [96, 144].map(x => weiss(x, 112, 16, d) + pupille(x, 118, 7)
    + `<path d="M${x - 17} 112A17 17 0 0 1 ${x + 17} 112Z" fill="${d}"/>`).join(''),
  d => `<path d="M100 96L88 50M140 96L152 50" stroke="${d}" stroke-width="6" stroke-linecap="round"/>`
    + auge(88, 48, 15, d) + auge(152, 48, 15, d),
  d => auge(94, 110, 20, d) + auge(148, 116, 12, d),
  d => [98, 142].map(x => `<ellipse cx="${x}" cy="110" rx="12" ry="19" fill="#fff" stroke="${d}" stroke-width="4"/>`
    + pupille(x, 115, 7)).join(''),
  d => `<path d="M82 116Q96 98 110 116M130 116Q144 98 158 116" fill="none" stroke="#2b2b2b" stroke-width="6" stroke-linecap="round"/>`,
];

// Mund (Vokal der 2. Silbe); Mitte bei y ≈ 152
const STRICH = 'fill="none" stroke="#2b2b2b" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"';
const MUENDER = [
  () => `<path d="M96 146Q120 172 144 146" ${STRICH}/>`,
  () => '<ellipse cx="120" cy="154" rx="12" ry="15" fill="#2b2b2b"/>',
  () => '<path d="M92 142Q120 186 148 142Z" fill="#2b2b2b"/><path d="M106 162Q120 172 134 162Q120 156 106 162Z" fill="#ef7f93"/>',
  () => `<path d="M94 146Q120 170 146 146" ${STRICH}/><path d="M112 154L114 166L124 166L126 155" fill="#fff" stroke="#2b2b2b" stroke-width="3" stroke-linejoin="round"/>`,
  () => `<path d="M96 148H144" ${STRICH}/><rect x="108" y="148" width="11" height="13" rx="2" fill="#fff" stroke="#2b2b2b" stroke-width="3"/><rect x="121" y="148" width="11" height="13" rx="2" fill="#fff" stroke="#2b2b2b" stroke-width="3"/>`,
  () => `<path d="M90 152Q97 144 104 152T118 152T132 152T146 152" ${STRICH}/>`,
  () => `<path d="M96 146Q120 170 144 146" ${STRICH}/><path d="M112 156Q113 172 121 172Q129 172 129 156" fill="#ef7f93" stroke="#2b2b2b" stroke-width="3"/>`,
  () => `<path d="M104 152Q126 164 144 142" ${STRICH}/>`,
];

// Kopfschmuck (Konsonant der 3. Silbe), steht hinter dem Körper; o = oberster Punkt des Körpers
const KOPF = [
  (o, d, f) => `<path d="M86 ${o + 30}L76 ${o - 22}L106 ${o + 14}ZM154 ${o + 30}L164 ${o - 22}L134 ${o + 14}Z" fill="${heller(f, 0.6)}" stroke="${d}" stroke-width="5" stroke-linejoin="round"/>`,
  (o, d, f) => `<path d="M104 ${o + 12}Q96 ${o - 18} 84 ${o - 30}M136 ${o + 12}Q144 ${o - 18} 156 ${o - 30}" fill="none" stroke="${d}" stroke-width="5" stroke-linecap="round"/><circle cx="84" cy="${o - 32}" r="10" fill="${f}" stroke="${d}" stroke-width="4"/><circle cx="156" cy="${o - 32}" r="10" fill="${f}" stroke="${d}" stroke-width="4"/>`,
  (o, d, f) => `<circle cx="70" cy="${o + 42}" r="24" fill="${f}" stroke="${d}" stroke-width="5"/><circle cx="170" cy="${o + 42}" r="24" fill="${f}" stroke="${d}" stroke-width="5"/>`,
  (o, d, f) => `<path d="M74 ${o + 60}L56 ${o - 4}L104 ${o + 26}ZM166 ${o + 60}L184 ${o - 4}L136 ${o + 26}Z" fill="${f}" stroke="${d}" stroke-width="5" stroke-linejoin="round"/>`,
  (o, d) => `<path d="M120 ${o + 10}Q112 ${o - 24} 96 ${o - 26}M120 ${o + 10}Q120 ${o - 30} 124 ${o - 36}M120 ${o + 10}Q130 ${o - 22} 146 ${o - 24}" fill="none" stroke="${d}" stroke-width="6" stroke-linecap="round"/>`,
  (o, d, f) => `<path d="M88 ${o + 24}L96 ${o - 6}L108 ${o + 10}L120 ${o - 14}L132 ${o + 10}L144 ${o - 6}L152 ${o + 24}Z" fill="${heller(f, 0.55)}" stroke="${d}" stroke-width="5" stroke-linejoin="round"/>`,
  (o, d) => `<path d="M120 ${o + 8}V${o - 22}" stroke="${d}" stroke-width="6" stroke-linecap="round"/><path d="M120 ${o - 20}Q128 ${o - 46} 154 ${o - 40}Q146 ${o - 16} 120 ${o - 20}Z" fill="#8fcf6e" stroke="#4f8a3a" stroke-width="4" stroke-linejoin="round"/>`,
  (o, d, f) => `<path d="M108 ${o + 16}L120 ${o - 38}L132 ${o + 16}Z" fill="${heller(f, 0.65)}" stroke="${d}" stroke-width="5" stroke-linejoin="round"/>`,
];

// Muster auf dem Bauch (Vokal der 3. Silbe), unterhalb des Gesichts, auf den Körper zugeschnitten
const MUSTER = [
  d => [[70, 186, 9], [100, 204, 7], [150, 196, 10], [176, 170, 7], [64, 154, 6], [126, 210, 6]]
    .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${d}" opacity="0.45"/>`).join(''),
  d => [180, 198, 216].map(y => `<rect x="20" y="${y}" width="200" height="8" fill="${d}" opacity="0.35"/>`).join(''),
  (d, f) => `<ellipse cx="120" cy="196" rx="44" ry="26" fill="${heller(f, 0.6)}"/>`,
  d => [40, 70, 100, 130, 160, 190].map(x => `<path d="M${x} 230L${x + 30} 172" stroke="${d}" stroke-width="7" opacity="0.3"/>`).join(''),
  d => `<ellipse cx="78" cy="192" rx="22" ry="16" fill="${d}" opacity="0.35"/><ellipse cx="164" cy="180" rx="18" ry="24" fill="${d}" opacity="0.35"/>`,
  d => Array.from({ length: 14 }, (_, i) => `<circle cx="${52 + (i * 37) % 140}" cy="${172 + (i * 23) % 46}" r="3.5" fill="${d}" opacity="0.55"/>`).join(''),
  d => `<path d="M30 194Q50 178 70 194T110 194T150 194T190 194T230 194" fill="none" stroke="${d}" stroke-width="7" opacity="0.4"/>`,
  (d, f) => `<ellipse cx="120" cy="196" rx="40" ry="24" fill="${heller(f, 0.6)}"/><circle cx="120" cy="198" r="4" fill="${d}"/>`,
];

// Schwanz bzw. Flügel (Schlusslaut m, n, l, s, f, sch), steht hinter dem Körper
const SCHWAENZE = [
  (d, f) => `<path d="M178 196Q214 196 214 172Q214 154 198 156Q186 158 192 170" fill="none" stroke="${d}" stroke-width="12" stroke-linecap="round"/><path d="M178 196Q214 196 214 172Q214 154 198 156Q186 158 192 170" fill="none" stroke="${f}" stroke-width="5" stroke-linecap="round"/>`,
  (d, f) => `<path d="M176 182L226 162L214 186L232 200L180 206Z" fill="${f}" stroke="${d}" stroke-width="5" stroke-linejoin="round"/>`,
  (d, f) => `<circle cx="200" cy="200" r="20" fill="${heller(f, 0.5)}" stroke="${d}" stroke-width="5"/>`,
  (d, f) => `<path d="M176 200Q222 210 222 150" fill="none" stroke="${d}" stroke-width="7" stroke-linecap="round"/><circle cx="222" cy="146" r="10" fill="${f}" stroke="${d}" stroke-width="4"/>`,
  (d, f) => `<path d="M176 196L208 178Q218 196 206 206Q222 214 214 230L176 212Z" fill="${f}" stroke="${d}" stroke-width="5" stroke-linejoin="round"/>`,
  (d, f) => `<path d="M58 140Q14 118 18 158Q30 168 58 164ZM182 140Q226 118 222 158Q210 168 182 164Z" fill="${heller(f, 0.55)}" stroke="${d}" stroke-width="5" stroke-linejoin="round"/>`,
];

/**
 * Merkmale eines Monsters aus seinen Silben (gleiche Silben = gleiche Merkmale).
 * @returns {{koerper, farbe, augen, mund, kopf, muster, schwanz}} Indizes in die Listen oben (null = fehlt)
 */
export function merkmale(silben) {
  const [s1, s2, s3] = silben;
  const letzte = silben[silben.length - 1];
  return {
    koerper: rangK(s1.k) % KOERPER.length,
    farbe: rangV(s1.v) % FARBEN.length,
    augen: s2 ? rangK(s2.k) % AUGEN.length : 0,
    mund: s2 ? rangV(s2.v) % MUENDER.length : 0,
    kopf: s3 ? rangK(s3.k) % KOPF.length : null,
    muster: s3 ? rangV(s3.v) % MUSTER.length : null,
    schwanz: letzte.schluss ? SCHLUSSLAUTE.indexOf(letzte.schluss) % SCHWAENZE.length : null,
  };
}

let svgNummer = 0;
/** Monster als SVG-Text. */
export function monsterSvg(silben, klasse = 'mn-monster') {
  const m = merkmale(silben);
  const k = KOERPER[m.koerper];
  const f = FARBEN[m.farbe];
  const d = dunkler(f);
  const id = `mn-clip-${++svgNummer}`;
  return `<svg class="${klasse}" viewBox="0 0 240 262" aria-hidden="true">
    <defs><clipPath id="${id}">${k.form}</clipPath></defs>
    ${m.schwanz !== null ? SCHWAENZE[m.schwanz](d, f) : ''}
    ${m.kopf !== null ? KOPF[m.kopf](k.oben, d, f) : ''}
    <ellipse cx="88" cy="226" rx="24" ry="13" fill="${d}"/><ellipse cx="152" cy="226" rx="24" ry="13" fill="${d}"/>
    <g fill="${d}" stroke="${d}" stroke-width="10" stroke-linejoin="round">${k.form}</g>
    <g fill="${f}">${k.form}</g>
    ${m.muster !== null ? `<g clip-path="url(#${id})">${MUSTER[m.muster](d, f)}</g>` : ''}
    <ellipse cx="78" cy="146" rx="11" ry="7" fill="#ef7f93" opacity="0.35"/>
    <ellipse cx="162" cy="146" rx="11" ry="7" fill="#ef7f93" opacity="0.35"/>
    ${AUGEN[m.augen](d)}
    ${MUENDER[m.mund]()}
  </svg>`;
}

// Versteck vor dem Aufdecken: eine schlichte Kiste mit Fragezeichen
const VERSTECK = `<svg class="mn-versteck" viewBox="0 0 240 262" aria-hidden="true">
  <rect x="40" y="96" width="160" height="128" rx="18" fill="#efe6d2" stroke="#c9bb98" stroke-width="6"/>
  <path d="M30 96L120 70L210 96Z" fill="#e3d6b8" stroke="#c9bb98" stroke-width="6" stroke-linejoin="round"/>
  <text x="120" y="190" text-anchor="middle" font-size="84" font-weight="700" fill="#b3a47e"
    font-family="system-ui, sans-serif">?</text></svg>`;

// ---------------------------------------------------------------------------
// Symbole (eigene, schlichte Zeichen)
// ---------------------------------------------------------------------------
const SVG = inhalt => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"
  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inhalt}</svg>`;
const ICON = {
  auge: SVG('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  neu: SVG('<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/>'),
  ohr: SVG('<path d="M7 9a5 5 0 0 1 10 0c0 3-3 4-3 7a3 3 0 0 1-6 0"/><path d="M10 9.5a2 2 0 0 1 4 0"/>'),
  zu: SVG('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  auf: SVG('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>'),
  haken: SVG('<path d="M4 12.5l5 5L20 6.5"/>'),
  nochmal: SVG('<path d="M4 12a8 8 0 1 0 2.3-5.6"/><path d="M4 4v5h5"/>'),
  auswahl: SVG('<rect x="3" y="4" width="7" height="7" rx="1.5"/><rect x="14" y="4" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),
};
const KRONE = `<svg class="mn-krone" viewBox="0 0 40 24" aria-hidden="true"><path d="M3 21 L6 5 L14 13 L20 2 L26 13 L34 5 L37 21 Z"
  fill="#f2b705" stroke="#a87b00" stroke-width="2" stroke-linejoin="round"/></svg>`;

// ---------------------------------------------------------------------------
// Modul
// ---------------------------------------------------------------------------
export function starte(behaelter, { einstellungen, zustand, zurueck } = {}) {
  ladeCss();
  const vorrat = silbenVorrat(einstellungen.stand, einstellungen.plosive === true);
  const hilfen = einstellungen.hilfen ?? {};
  const vorSprechen = einstellungen.vorlesen === 'vor';
  zustand.monsternamen ??= { teil: 1 };
  const merk = zustand.monsternamen;
  // Teil von der Lehrkraft festgelegt (mn=1–4)? Dann keine Auswahl, sonst wählt das Kind.
  const festerTeil = TEILE[(einstellungen.monsterTeil ?? 0) - 1] ?? null;

  const wurzel = document.createElement('div');
  wurzel.className = 'mn-modul';
  behaelter.replaceChildren(wurzel);

  if (vorrat.offen.length < 2) {
    wurzel.innerHTML = `<div class="mn-hinweis">Für Monsternamen braucht es mindestens einen Konsonanten
      (Dehnlaut) und zwei Vokale. Bitte im Lehrkraft-Bereich den Buchstabenstand erhöhen.</div>`;
    return { aufraeumen() {} };
  }

  const s = {
    ansicht: 'auswahl',    // 'auswahl' | 'lesen' | 'ende'
    teil: festerTeil ?? TEILE[merk.teil - 1] ?? TEILE[0],
    silben: [],
    gehalten: [],          // festgehaltene Silbe je Stelle oder null
    aufgedeckt: false,
    gezaehlt: false,
    gezeigtAb: 0,          // Zeitpunkt, ab dem der Name gelesen werden kann
    anzahl: 0,
    galerie: [],           // aufgedeckte Namen der Runde (für das Rundenende)
    runde: null,
    token: 0,
    zeitgeber: 0,
    beendet: false,
  };

  const warte = ms => new Promise(r => { s.zeitgeber = setTimeout(r, ms); });
  function abbrechen() {
    s.token++;
    clearTimeout(s.zeitgeber);
    stoppe();
    wurzel.querySelectorAll('.mn-dran').forEach(el => el.classList.remove('mn-dran'));
  }

  // ---------- Auswahl: die vier Teile (nur ohne Festlegung durch die Lehrkraft) ----------
  function zeigeAuswahl() {
    abbrechen();
    s.ansicht = 'auswahl';
    const moeglich = t => !t.geschlossen || vorrat.schluss.length > 0;
    wurzel.innerHTML = `<div class="mn-auswahl">
      ${TEILE.map(t => {
        // Beispiel auf der Kachel: der kürzeste von mehreren Namen, damit er auch in breiten Schriften passt
        const probe = Array.from({ length: 12 }, () => erzeugeName(vorrat, t)).filter(Boolean)
          .sort((x, y) => nameAus(x).length - nameAus(y).length)[0] ?? null;
        return `<button class="kachel mn-teil" data-teil="${t.nr}" ${moeglich(t) && probe ? '' : 'disabled'}
          aria-label="${t.beispiel.join('-')}">
          ${probe ? monsterSvg(probe, 'mn-teil-bild') : ''}
          <span class="mn-teil-text">${(probe ? probe.map((x, i) => (i === 0 ? nameAus([x]) : silbeText(x))) : t.beispiel)
            .map(x => `<span>${x}</span>`).join('')}</span>
          <span class="mn-teil-nr">${t.nr}</span></button>`;
      }).join('')}</div>`;
    wurzel.querySelector(`.mn-teil[data-teil="${s.teil.nr}"]:not(:disabled)`)?.classList.add('mn-zuletzt');
  }

  function waehleTeil(nr) {
    const t = TEILE[nr - 1];
    const knopf = wurzel.querySelector(`.mn-teil[data-teil="${nr}"]`);
    if (!t || !knopf || knopf.disabled) return false;
    s.teil = t;
    merk.teil = nr;
    starteNeueRunde();
    return true;
  }

  // ---------- Lesen ----------
  function starteNeueRunde() {
    abbrechen();
    s.ansicht = 'lesen';
    s.runde = starteRunde(zustand, STUFE);
    s.anzahl = 0;
    s.galerie = [];
    s.gehalten = [];
    wurzel.innerHTML = `
      <div class="mn-name" role="group" aria-label="Monstername"></div>
      <div class="mn-unten">
        <div class="mn-links">
          <button class="mn-neu" aria-label="Neuer Name">${ICON.neu}</button>
          <button class="mn-ohr" aria-label="Silben anhören" ${vorSprechen ? '' : 'hidden'}>${ICON.ohr}</button>
          <button class="lautsprecher mn-anleitung" data-sprich-ansage="monsternamen-anleitung"
            aria-label="Anleitung anhören">?</button>
        </div>
        <button class="mn-buehne" aria-label="Monster"></button>
        <div class="mn-rechts">
          <button class="mn-aufdecken" aria-label="Aufdecken">${ICON.auge}</button>
          <div class="mn-punkte" aria-label="Fortschritt"></div>
        </div>
      </div>`;
    zeichnePunkte();
    neuerName({ start: true });
  }

  function zeichnePunkte() {
    const punkte = wurzel.querySelector('.mn-punkte');
    if (!punkte) return;
    punkte.innerHTML = Array.from({ length: NAMEN_JE_RUNDE },
      (_, i) => `<span class="mn-punkt${i < s.anzahl ? ' mn-voll' : ''}"></span>`).join('');
  }

  /** Name mit Silbenbögen/-farben und Silbenkönig; darunter je Silbe ein Schloss zum Festhalten. */
  function zeichneName() {
    const feld = wurzel.querySelector('.mn-name');
    const koenig = hilfen.koenig;
    feld.classList.toggle('mn-mit-boegen', !!hilfen.boegen);
    feld.classList.toggle('mn-mit-farben', !!hilfen.farben);
    // Je Silbe eine Spalte: oben die Silbe, darunter ihr Schloss. Die Spalten stoßen aneinander,
    // damit der Name als ein Wort zu sehen bleibt.
    feld.innerHTML = `<div class="mn-wort">${s.silben.map((silbe, i) => {
      const k = i === 0 ? silbe.k[0].toUpperCase() + silbe.k.slice(1) : silbe.k;
      const v = koenig ? `<span class="mn-vokal">${KRONE}${silbe.v}</span>` : silbe.v;
      const fest = !!s.gehalten[i];
      return `<div class="mn-spalte${fest ? ' mn-fest' : ''}">
        <span class="mn-silbe" data-i="${i}">${k}${v}${silbe.schluss ?? ''}</span>
        <button class="mn-schloss" data-i="${i}" aria-pressed="${fest}"
          aria-label="Silbe ${i + 1} festhalten">${fest ? ICON.zu : ICON.auf}<span>${i + 1}</span></button>
      </div>`;
    }).join('')}</div>`;
    passeEin(feld);
  }

  function zeichneBuehne() {
    const buehne = wurzel.querySelector('.mn-buehne');
    buehne.classList.toggle('mn-offen', s.aufgedeckt);
    buehne.innerHTML = s.aufgedeckt ? monsterSvg(s.silben) : VERSTECK;
    buehne.setAttribute('aria-label', s.aufgedeckt ? `Monster ${nameAus(s.silben)}` : 'Versteck');
    wurzel.querySelector('.mn-aufdecken').classList.toggle('mn-schon', s.aufgedeckt);
  }

  function neuerName({ start = false } = {}) {
    if (s.ansicht !== 'lesen') return;
    // Alle Silben festgehalten: nichts zu wechseln – die Schlösser wackeln kurz als Hinweis
    if (s.silben.length && s.gehalten.length && s.silben.every((_, i) => s.gehalten[i])) {
      wurzel.querySelectorAll('.mn-schloss').forEach(el => {
        el.classList.remove('mn-wackel'); void el.offsetWidth; el.classList.add('mn-wackel');
      });
      return;
    }
    abbrechen();
    const gehalten = s.gehalten.some(Boolean) ? s.silben.map((x, i) => s.gehalten[i] ?? null) : [];
    const neu = erzeugeName(vorrat, s.teil, gehalten, s.silben.length ? nameAus(s.silben) : null,
      new Set(s.galerie.map(nameAus)));
    if (!neu) return; // kein anderer erlaubter Name mit dieser Silbe – bleibt stehen
    s.silben = neu;
    s.gehalten = s.silben.map((x, i) => s.gehalten[i] ?? null);
    s.aufgedeckt = false;
    s.gezaehlt = false;
    s.gezeigtAb = performance.now();
    zeichneName();
    zeichneBuehne();
    // 'vor': Silben einzeln vorsprechen (nicht beim Start – da wird gerade der Modulname angesagt)
    if (vorSprechen && !start) silbenVorsprechen();
  }

  async function silbenVorsprechen() {
    abbrechen();
    const token = s.token;
    const felder = [...wurzel.querySelectorAll('.mn-silbe')];
    await warte(300);
    for (let i = 0; i < s.silben.length; i++) {
      if (token !== s.token) return;
      felder[i]?.classList.add('mn-dran');
      await sprichSilbe(silbeText(s.silben[i]));
      felder[i]?.classList.remove('mn-dran');
      if (token !== s.token) return;
      await warte(350);
    }
    if (token === s.token) s.gezeigtAb = performance.now(); // jetzt liest das Kind den ganzen Namen
  }

  async function aufdecken() {
    if (s.ansicht !== 'lesen') return;
    abbrechen();
    const token = s.token;
    const name = nameAus(s.silben);
    let halbzeit = false;
    let rundeVoll = false;
    if (!s.aufgedeckt) {
      s.aufgedeckt = true;
      zeichneBuehne();
      // zählt still, einmal je Name und nur, wenn der Name lange genug zu sehen war
      if (!s.gezaehlt && performance.now() - s.gezeigtAb >= MINDEST_LESEZEIT_MS) {
        s.gezaehlt = true;
        s.runde.zaehle();
        s.anzahl++;
        s.galerie.push(s.silben);
        zeichnePunkte();
        halbzeit = LOB_ZUR_HALBZEIT && s.anzahl === Math.ceil(NAMEN_JE_RUNDE / 2);
        rundeVoll = s.anzahl >= NAMEN_JE_RUNDE;
      }
    }
    await warte(350); // das Monster erscheint, dann Silbe für Silbe und der ganze Name
    if (token !== s.token) return;
    const felder = [...wurzel.querySelectorAll('.mn-silbe')];
    for (let i = 0; i < s.silben.length; i++) {
      felder[i]?.classList.add('mn-dran');
      await sprichSilbe(silbeText(s.silben[i]));
      felder[i]?.classList.remove('mn-dran');
      if (token !== s.token) return;
      await warte(250);
      if (token !== s.token) return;
    }
    await warte(250);
    if (token !== s.token) return;
    await sprichWort(name);
    if (token !== s.token) return;
    if (rundeVoll) { await warte(700); if (token === s.token) zeigeEnde(); return; }
    if (halbzeit) lobe(wurzel);
  }

  function halte(n) {
    if (s.ansicht !== 'lesen' || n < 1 || n > s.silben.length) return false;
    s.gehalten[n - 1] = s.gehalten[n - 1] ? null : s.silben[n - 1];
    zeichneName();
    return true;
  }

  // ---------- Rundenende ----------
  function zeigeEnde() {
    abbrechen();
    s.ansicht = 'ende';
    wurzel.innerHTML = `<div class="mn-ende">
      <div class="mn-galerie">${s.galerie.map(silben => `
        <button class="mn-galerie-monster" data-name="${nameAus(silben)}" aria-label="${nameAus(silben)}">
          ${monsterSvg(silben, 'mn-galerie-bild')}
          <span class="mn-galerie-name">${silben.map((x, i) => (i ? '<wbr>' : '') + (i === 0 ? nameAus([x]) : silbeText(x))).join('')}</span>
        </button>`).join('')}</div>
      <div class="mn-ende-sterne"></div>
      <div class="mn-ende-knoepfe">
        <button class="mn-nochmal" aria-label="Noch eine Runde">${ICON.nochmal}</button>
        ${festerTeil ? '' : `<button class="mn-zur-auswahl" aria-label="Zur Auswahl">${ICON.auswahl}</button>`}
        <button class="mn-fertig" aria-label="Fertig">${ICON.haken}</button>
      </div></div>`;
    fasseSterneZusammen(wurzel.querySelector('.mn-ende-sterne'), s.runde.neu);
  }

  // ---------- Ereignisse ----------
  wurzel.addEventListener('click', e => {
    const t = e.target;
    const teil = t.closest('.mn-teil');
    if (teil) { waehleTeil(Number(teil.dataset.teil)); return; }
    if (t.closest('.mn-neu')) { neuerName(); return; }
    if (t.closest('.mn-aufdecken')) { aufdecken(); return; }
    if (t.closest('.mn-buehne')) { aufdecken(); return; }   // Versteck antippen = aufdecken, Monster = Name hören
    if (t.closest('.mn-ohr')) { silbenVorsprechen(); return; }
    const schloss = t.closest('.mn-schloss');
    if (schloss) { halte(Number(schloss.dataset.i) + 1); return; }
    const silbe = t.closest('.mn-silbe');
    // Einzelne Silbe hören: bei 'vor' immer, sonst erst nach dem Aufdecken (vorher würde es das Lesen abnehmen)
    if (silbe && (vorSprechen || s.aufgedeckt)) {
      abbrechen();
      sprichSilbe(silbeText(s.silben[Number(silbe.dataset.i)]));
      return;
    }
    const monster = t.closest('.mn-galerie-monster');
    if (monster) { stoppe(); sprichWort(monster.dataset.name); return; }
    if (t.closest('.mn-nochmal')) { starteNeueRunde(); return; }
    if (t.closest('.mn-zur-auswahl')) { zeigeAuswahl(); return; }
    if (t.closest('.mn-fertig')) { zurueck?.(); }
  });

  const beiGroesse = () => { if (s.ansicht === 'lesen') passeEin(wurzel.querySelector('.mn-name')); };
  window.addEventListener('resize', beiGroesse);

  if (festerTeil) starteNeueRunde(); else zeigeAuswahl();

  return {
    aufraeumen() {
      s.beendet = true;
      abbrechen();
      window.removeEventListener('resize', beiGroesse);
    },
    tasten: {
      weiter() {                               // Leertaste: neuer Name (Auswahl: zuletzt gewählter Teil)
        if (s.ansicht === 'auswahl') return waehleTeil(s.teil.nr);
        if (s.ansicht === 'ende') { starteNeueRunde(); return true; }
        neuerName();
        return true;
      },
      aufdecken() {                            // Enter: aufdecken bzw. Namen noch einmal hören
        if (s.ansicht === 'auswahl') return waehleTeil(s.teil.nr);
        if (s.ansicht === 'ende') { starteNeueRunde(); return true; }
        aufdecken();
        return true;
      },
      wahl(n) {                                // 1–3: Teil wählen bzw. Silbe festhalten
        if (s.ansicht === 'auswahl') return waehleTeil(n);
        return halte(n);
      },
    },
  };
}

/**
 * Breite Schriften (Grundschrift) und lange Namen („Schaumeisch“): Schrift des Namens so weit
 * verkleinern, dass er in die Zeile passt – nie unter 48 px. Gemessen erst, wenn die Schriften geladen sind.
 */
const MIN_NAME_PX = 48;
function passeEin(feld) {
  const messe = () => {
    const wort = feld?.querySelector('.mn-wort');
    if (!wort || !feld.isConnected) return;
    wort.style.fontSize = '';
    const platz = feld.clientWidth * 0.96;
    if (!platz) return;
    let groesse = parseFloat(getComputedStyle(wort).fontSize);
    while (wort.scrollWidth > platz && groesse > MIN_NAME_PX) {
      groesse -= 4;
      wort.style.fontSize = `${groesse}px`;
    }
  };
  messe();
  document.fonts?.ready.then(messe);
}

function ladeCss() {
  const href = new URL('../../css/monsternamen.css', import.meta.url).href;
  if (document.querySelector(`link[href="${href}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  document.head.append(link);
}

export const _intern = { KOERPER, AUGEN, MUENDER, KOPF, MUSTER, SCHWAENZE, FARBEN, SCHLUSSLAUTE };
