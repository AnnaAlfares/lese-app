// Lese-App – Navigation und Zustand im Arbeitsspeicher.
// Kein localStorage, keine Cookies: Der Spielstand lebt nur, solange die Seite offen ist.

import { STUFEN, leseEinstellungen, modulAn } from './config.js';
import { aktiviereSprechknoepfe, sprichAnsage } from './audio.js';
import { modulAnsage, dateiStamm } from './aufnahmen.js';
import { zeigeCodeEingabe, zeigeAbschluss, sterneHtml, LAUTSPRECHER } from './codeeingabe.js';
import { setzeSpielstand } from './sterne.js';
import { modulRueckgabe, starteTastatur } from './tastatur.js';

// Einstellungen der Lehrkraft (aus der Adresse) und Spielstand (nur im Arbeitsspeicher)
export const einstellungen = leseEinstellungen();
export const zustand = {
  sterne: [0, 0, 0, 0, 0],  // je Stufe 0–7, kommt aus dem Bildercode (codeeingabe.js)
  zaehler: [0, 0, 0, 0, 0], // gelesene Einheiten bis zum nächsten Stern (sterne.js: zaehle)
};

// Eigene, einfache Symbole je Stufe (inline SVG, keine externen Dateien)
const SYMBOLE = {
  1: `<svg viewBox="0 0 100 100" fill="none" stroke="#7a4b12" stroke-width="7" stroke-linecap="round">
        <path d="M30 42c0-16 11-27 25-27s25 11 25 26c0 12-7 17-12 22s-5 12-11 15-13-1-13-8"/>
        <path d="M45 44c0-6 4-10 10-10s10 4 10 10c0 5-4 8-8 9"/></svg>`,
  2: `<svg viewBox="0 0 100 100"><text x="50" y="70" text-anchor="middle" font-size="62"
        font-family="system-ui, sans-serif" fill="#2f6b2f">Mm</text></svg>`,
  3: `<svg viewBox="0 0 100 100"><text x="22" y="48" text-anchor="middle" font-size="40"
        font-family="system-ui, sans-serif" fill="#1f4f86">m</text>
        <text x="78" y="48" text-anchor="middle" font-size="40" font-family="system-ui, sans-serif"
        fill="#c62828">a</text>
        <path d="M22 62 Q50 92 78 62" fill="none" stroke="#1f4f86" stroke-width="6" stroke-linecap="round"/></svg>`,
  4: `<svg viewBox="0 0 100 100"><path d="M58 8 L26 56 H48 L40 92 L76 40 H54 Z" fill="#7b4ea0"/></svg>`,
  5: `<svg viewBox="0 0 100 100" fill="none" stroke="#a33" stroke-width="6" stroke-linejoin="round">
        <path d="M50 28 C38 20 22 20 10 24 V80 C22 76 38 76 50 84 C62 76 78 76 90 80 V24 C78 20 62 20 50 28 Z"/>
        <path d="M50 28 V84"/></svg>`,
};

const PFEIL_ZURUECK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"
  stroke-linecap="round" stroke-linejoin="round"><path d="M15 4 L7 12 L15 20"/></svg>`;

const HAKEN = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"
  stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg>`;

const app = document.getElementById('app');

// Bildercode: beim Start eingeben, bei „Fertig“ den neuen Code zeigen, bei „Ende“ alles vergessen
function zeigeAnmeldung() {
  setzeSpielstand(zustand);
  zeigeCodeEingabe(app, { weiter: sterne => { setzeSpielstand(zustand, sterne); zeigeStart(); } });
}
function zeigeEnde() {
  zeigeAbschluss(app, zustand.sterne, { zurueck: zeigeStart, ende: zeigeAnmeldung });
}

function zeigeStart() {
  app.innerHTML = `
    <div class="kopf"><h1>Lese-App</h1>
      <button class="code-fertig" aria-label="Fertig">${HAKEN}<span>Fertig</span></button></div>
    <div class="kacheln">
      ${STUFEN.map(s => `
        <button class="kachel" data-stufe="${s.nr}" style="background:${s.farbe}">
          ${SYMBOLE[s.nr]}
          <span class="nr">${s.nr}</span>
          <span class="titel">${s.titel}</span>
          ${sterneHtml(zustand.sterne[s.nr - 1])}
        </button>`).join('')}
    </div>`;
}

function zeigeStufe(nr) {
  const stufe = STUFEN[nr - 1];
  // Von der Lehrkraft ausgeschaltete Module (aus=…) erscheinen gar nicht
  const module = stufe.module.filter(m => modulAn(einstellungen, m));
  app.innerHTML = `
    <div class="kopf">
      <button class="zurueck" aria-label="Zurück">${PFEIL_ZURUECK}</button>
      <h1>${stufe.nr} · ${stufe.titel}</h1>
    </div>
    ${module.length ? '' : `
      <div class="stufe-leer">
        <button class="lautsprecher stufe-leer-ton" data-sprich-ansage="stufe-leer" aria-label="Anhören">${LAUTSPRECHER}</button>
        <p class="stufe-leer-text">Hier gibt es gerade nichts zu üben.</p>
      </div>`}
    <div class="kacheln">
      ${module.map(m => `
        <button class="kachel aus" style="background:${stufe.farbe}" data-sprich-ansage="${modulAnsage(m)}"
          data-modul="${m}" data-in-stufe="${stufe.nr}">
          <span class="titel">${m}</span>
          <span class="bald">kommt bald</span>
        </button>`).join('')}
    </div>`;
  // Kacheln freischalten, deren Modul-Datei es schon gibt
  for (const k of app.querySelectorAll('[data-modul]')) {
    fetch(modulUrl(k.dataset.modul), { method: 'HEAD', cache: 'no-cache' })
      .then(r => { if (r.ok) { k.classList.remove('aus'); k.querySelector('.bald')?.remove(); } }, () => {});
  }
  return module.length;
}

// ---------------------------------------------------------------------------
// Module werden automatisch eingetragen: Datei js/module/<dateiStamm(name)>.js
// („Wort-Fang“ → wort-fang.js). Gibt es die Datei, wird die Kachel aktiv.
// Schnittstelle: starte(behaelter, { einstellungen, zustand, zurueck }) → optional Aufräum-Funktion
// oder { aufraeumen, tasten: { weiter, aufdecken, wahl } } (Digiboard-Tastatur, js/tastatur.js).
// Genaue Beschreibung: js/module/README.md
// ---------------------------------------------------------------------------
const modulUrl = name => new URL(`./module/${dateiStamm(name)}.js`, import.meta.url).href;
let beendeModul = null;
let modulTasten = null;  // Tasten des angezeigten Moduls (Leertaste, Enter, Ziffern)
let aktuelleStufe = null;
let aktivesModul = null; // Kennung des angezeigten Moduls (gegen verspätete zurueck()-Aufrufe)

async function zeigeModul(name, stufenNr) {
  let modul;
  try { modul = await import(modulUrl(name)); } catch { return; } // noch nicht gebaut
  aktuelleStufe = stufenNr;
  app.innerHTML = `
    <div class="kopf">
      <button class="zurueck" aria-label="Zurück">${PFEIL_ZURUECK}</button>
      <h1>${name}</h1>
    </div>
    <div class="modul"></div>`;
  const meinModul = {};
  aktivesModul = meinModul;
  // zurueck(): das Modul kehrt selbst zur Stufe zurück (wirkt nur, solange es noch angezeigt wird)
  const zurueck = () => { if (aktivesModul === meinModul) verlasseModul(); };
  const { aufraeumen, tasten } = modulRueckgabe(
    modul.starte(app.querySelector('.modul'), { einstellungen, zustand, zurueck }));
  if (aktivesModul === meinModul) { beendeModul = aufraeumen; modulTasten = tasten; }
  else aufraeumen?.(); // zurueck() wurde schon während starte() aufgerufen
}

/** Modul aufräumen und zur Stufe zurückkehren. */
function verlasseModul() {
  const aufraeumen = beendeModul;
  const nr = aktuelleStufe;
  beendeModul = null;
  modulTasten = null;
  aktuelleStufe = null;
  aktivesModul = null;
  try { aufraeumen?.(); } catch (fehler) { console.error(fehler); }
  zeigeStufe(nr);
}

app.addEventListener('click', e => {
  const modulKachel = e.target.closest('[data-modul]:not(.aus)');
  if (modulKachel) {
    zeigeModul(modulKachel.dataset.modul, Number(modulKachel.dataset.inStufe));
    return;
  }
  const kachel = e.target.closest('[data-stufe]');
  if (kachel) {
    const stufe = STUFEN[kachel.dataset.stufe - 1];
    const titel = sprichAnsage(`stufe-${stufe.nr}`); // Kinder können die Titel noch nicht lesen
    if (!zeigeStufe(stufe.nr)) {
      // alle Module dieser Stufe ausgeschaltet: nach dem Titel freundlich sagen, dass gerade nichts dran ist
      titel.then(() => { if (app.querySelector('.stufe-leer')) sprichAnsage('stufe-leer'); });
    }
    return;
  }
  if (e.target.closest('.code-fertig')) {
    zeigeEnde();
    return;
  }
  if (e.target.closest('.zurueck') && !e.target.closest('.code-abschluss')) {
    sprichAnsage('zurueck');
    if (aktuelleStufe) {
      verlasseModul();
    } else {
      zeigeStart();
    }
  }
});

// Digiboard-Tastatur: Leertaste/Enter/Ziffern gehen an das Modul, Escape = Zurück-Pfeil der Kopfzeile.
// Eingabefelder (z. B. Passwort) bleiben unberührt (js/tastatur.js).
starteTastatur(() => (aktivesModul ? modulTasten : null), {
  zurueck: () => {
    if (app.querySelector('.code-abschluss')) return false; // Abschluss mit Code: nur per Fingertipp
    const pfeil = app.querySelector(':scope > .kopf .zurueck');
    if (!pfeil) return false;
    pfeil.click();
    return true;
  },
});

aktiviereSprechknoepfe(app);
zeigeAnmeldung();
