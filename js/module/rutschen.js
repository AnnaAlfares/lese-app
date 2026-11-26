// Modul „Rutschen“ (Stufe 3: Laute verbinden)
//
// Oben steht ein dehnbarer Konsonant, unten ein Vokal, dazwischen eine Rutsche.
// Das Kind zieht die Kugel mit dem Finger hinunter: Solange der Finger auf der Rutsche ist,
// klingt der Laut gedehnt weiter (/mmm/), beim Vokal geht er nahtlos in den Vokal über (/aaa/),
// unten wird daraus die Silbe („ma“). Danach liest das Kind die Silbe selbst und tippt weiter.
//
// Didaktik: Beim Zusammenziehen (Synthese) ist die Lücke zwischen den Lauten die größte Hürde
// („m … a“ statt „ma“). Dehnbare Laute lassen sich ohne Pause in den Vokal hineinziehen –
// deshalb hier nur Dauerlaute (m, l, s, f, n, r, w, h, sch …), keine Plosive (t, k, p).
// Der Laut klingt nur, solange der Finger rutscht; hält das Kind still, verstummt er (Entscheidung Anna).
//
// Teil 1 „Silben“: eine Rutsche, offene Silben Konsonant + Vokal.
// Teil 2 „Wörter“: zwei (oder drei) Rutschen hintereinander (Lo-la, Ma-ma, Sa-la-mi).
//
// Schnittstelle (siehe app.js): starte(behaelter, { einstellungen, zustand, zurueck }) → Aufräum-Funktion.
// Kopfzeile mit Zurück-Pfeil und Modulname baut app.js; das Modul zeichnet nur in den Behälter.

import { graphem } from '../config.js';
import { lesbareSilben, lesbareWoerter, zerlege, waehle } from '../woerter.js';
import { sprichSilbe, sprichWort, sprichAnsage, stoppe } from '../audio.js';
import { ladeLaut, halteLaut, weckeAudio } from '../haltelaut.js';
import { starteRunde as starteSterneRunde } from '../sterne.js';
import { lobe, fasseSterneZusammen } from '../belohnung.js';

const STUFE = 3; // Rutschen gehört zu Stufe 3 (Laute verbinden): zählt für deren Sterne

// STERNE (Entscheidung Anna): während der Übung still zählen (starteRunde aus sterne.js),
// am Rundenende ruhig zusammenfassen (fasseSterneZusammen; bei 0 neuen Sternen lobt die Funktion selbst).
// LOB zur Halbzeit: einmal mittendrin, nachdem die Silbe bzw. das Wort fertig vorgesprochen ist.
// Entscheidung Anna: bleibt an (nicht aufdringlich); false schaltet es ab.
const LOB_ZUR_HAELFTE = true;
const LOB_AB_AUFGABEN = 4; // in sehr kurzen Runden (z. B. nur „Mama“ bei Stand 4) kein Lob mittendrin

// VORLESEN (Einstellung der Lehrkraft, URL v=vor / v=nach, Entscheidung Anna):
//   'vor'  – wie bisher: Laut klingt beim Rutschen, danach spricht die App Silbe/Wort vor, dann liest das Kind.
//   'nach' – das Kind rutscht und liest zuerst selbst; Silbe/Wort spricht die App erst danach zur Kontrolle,
//            wenn „Aufdecken“ getippt wird (Digiboard: Enter). Erst dann erscheint der Weiter-Pfeil.
// OFFEN (Rückfrage an Anna): Soll im Modus 'nach' beim Rutschen der gedehnte Laut klingen?
//   true = ja (nur die Silbe/das Wort wird zurückgehalten), false = ganz stumm rutschen.
const LAUT_BEIM_RUTSCHEN_NACH = true;

// ---------------------------------------------------------------------------
// Auswahl des Lesestoffs (Wörter und Silben kommen aus woerter.js)
// ---------------------------------------------------------------------------
const RUNDE = { silben: 8, woerter: 5 };   // Aufgaben pro Runde
const ZWIELAUTE = new Set(['ei', 'au', 'eu']); // gleiten: werden einmal abgespielt statt geschleift
const OHNE_SCHWA = false;                     // true = keine Wörter mit unbetontem -e am Ende (Na-se, Ro-se)
const STILL_MS = 250;                         // so lange ohne Rutschen → Laut verstummt

const dehnbarerAnfang = id => { const g = graphem(id); return g?.typ === 'dauerlaut' && g.anfang; };
const dehnbarerVokal = id => graphem(id)?.typ === 'vokal'; // auch Zwielaute (Entscheidung Anna)
const istRutschsilbe = gr => gr.length === 2 && dehnbarerAnfang(gr[0].id) && dehnbarerVokal(gr[1].id);
// Silbe nur aus einem Vokal (O-ma, U-fo): „Vokal-Rutsche“, ein einziger Laut wird gehalten – nur in Wörtern
const istVokalsilbe = gr => gr.length === 1 && dehnbarerVokal(gr[0].id);

/** Offene Silben Dauerlaut + Vokal, die beim Buchstabenstand lesbar sind (ma, lo, fe …). */
export function rutschSilben(stand) {
  return lesbareSilben(stand)
    .filter(s => s.art === 'offen' && istRutschsilbe(s.grapheme))
    .map(s => ({ text: s.text, neu: s.neu, silben: [{ text: s.text, grapheme: s.grapheme }] }));
}

/** Wörter aus 2–3 solchen Silben (Mama, Lola, Sofa, Salami …); eine Silbe darf auch nur ein Vokal sein (Oma, Ufo). */
export function rutschWoerter(stand) {
  return lesbareWoerter(stand)
    .filter(w => w.silben.length >= 2 && w.silben.length <= 3)
    .map(w => ({ text: w.wort, neu: w.neu, silben: w.silben.map(s => ({ text: s, grapheme: zerlege(s) })) }))
    .filter(w => w.silben.every(s => istRutschsilbe(s.grapheme) || istVokalsilbe(s.grapheme)))
    .filter(w => !OHNE_SCHWA || w.silben.at(-1).grapheme.at(-1).id !== 'e');
}

/** n Aufgaben ziehen (neuester Buchstabe häufiger), notfalls mit Wiederholung, nie zweimal direkt hintereinander. */
function zieheRunde(liste, n) {
  const runde = [];
  while (runde.length < n) {
    const zug = waehle(liste, Math.min(liste.length, n - runde.length));
    if (zug.length > 1 && zug[0] === runde.at(-1)) zug.push(zug.shift());
    runde.push(...zug);
  }
  return runde;
}

// ---------------------------------------------------------------------------
// Rutsche zeichnen (SVG, eigene Gestaltung)
// ---------------------------------------------------------------------------
const BREITE = 360, HOEHE = 470;
const BAHN = 'M 80 150 C 80 300, 280 230, 280 340'; // von unter dem Konsonanten bis über den Vokal
const VOKAL_AB = 0.55;   // ab hier (Anteil der Bahn) klingt der Vokal
const PROBEN = 120;      // Punkte entlang der Bahn für die Fingerverfolgung
const FANGRADIUS = 90;   // so weit (in SVG-Einheiten) darf der Finger neben der Bahn sein
const SPRUNG = 0.25;     // so weit darf der Finger auf einmal vorrücken (gegen „Abkürzungen“)

// Punkte entlang der Bahn für die kleinen, blassen Vokale der Vokal-Rutsche („ooo“)
const HALTESPUR = [[150, 215], [200, 262], [250, 312]];

const svgRutsche = (silbe, farbe) => {
  const [k, v] = silbe.grapheme;
  if (!v) {
    // Vokal-Rutsche: oben der Vokal, die ganze Bahn lang klingt nur er; unten eine leere Landestelle
    return `
  <svg viewBox="0 0 ${BREITE} ${HOEHE}" class="rutsch-bild rutsch-nur-vokal" style="--farbe:${farbe}">
    <circle class="rutsch-leuchte rutsch-leuchte-k" cx="80" cy="64" r="62"/>
    <path class="rutsch-bahn-grund" d="${BAHN}"/>
    <path class="rutsch-bahn-weg" d="${BAHN}"/>
    ${HALTESPUR.map(([x, y]) => `<text class="rutsch-haltespur" x="${x}" y="${y}">${k.text.toLowerCase()}</text>`).join('')}
    <ellipse class="rutsch-landung" cx="280" cy="400" rx="70" ry="22"/>
    <text class="rutsch-laut rutsch-laut-k" x="80" y="96">${k.text}</text>
    <circle class="rutsch-kugel" cx="80" cy="150" r="34"/>
  </svg>`;
  }
  return `
  <svg viewBox="0 0 ${BREITE} ${HOEHE}" class="rutsch-bild" style="--farbe:${farbe}">
    <circle class="rutsch-leuchte rutsch-leuchte-k" cx="80" cy="64" r="62"/>
    <circle class="rutsch-leuchte rutsch-leuchte-v" cx="280" cy="405" r="62"/>
    <path class="rutsch-bahn-grund" d="${BAHN}"/>
    <path class="rutsch-bahn-weg" d="${BAHN}"/>
    <text class="rutsch-laut rutsch-laut-k" x="80" y="96">${k.text}</text>
    <text class="rutsch-laut rutsch-laut-v" x="280" y="442">${v.text}</text>
    <circle class="rutsch-kugel" cx="80" cy="150" r="34"/>
  </svg>`;
};

const PFEIL_WEITER = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"
  stroke-linecap="round" stroke-linejoin="round"><path d="M4 12 H19 M13 5 L20 12 L13 19"/></svg>`;
const AUFDECKEN = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"
  stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/>
  <circle cx="12" cy="12" r="3"/></svg>`;
const NOCHMAL = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"
  stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/></svg>`;
const LAUTSPRECHER = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"
  stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/>
  <path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>`;
const FERTIG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"
  stroke-linecap="round" stroke-linejoin="round"><path d="M4 13 L10 19 L20 6"/></svg>`;

/** Kleines Symbol: eine bzw. zwei Rutschen (für die Auswahl Silben/Wörter). */
const symbol = (anzahl, text) => `
  <svg viewBox="0 0 ${anzahl * 120} 130" class="rutsch-symbol">
    ${Array.from({ length: anzahl }, (_, i) => `
      <path d="M ${i * 120 + 25} 30 C ${i * 120 + 25} 80, ${i * 120 + 95} 60, ${i * 120 + 95} 105"
        fill="none" stroke="${i % 2 ? 'var(--silbe-rot)' : 'var(--silbe-blau)'}" stroke-width="16" stroke-linecap="round"/>`).join('')}
  </svg><span class="rutsch-symbol-text">${text}</span>`;

// ---------------------------------------------------------------------------
// Modul
// ---------------------------------------------------------------------------
let cssGeladen = false;
function ladeCss() {
  if (cssGeladen) return;
  cssGeladen = true;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = new URL('../../css/rutschen.css', import.meta.url).href;
  document.head.append(link);
}

export function starte(wurzel, { einstellungen, zustand, zurueck } = {}) {
  ladeCss();
  const stand = einstellungen.stand;
  const hilfen = einstellungen.hilfen;
  const vorrat = { silben: rutschSilben(stand), woerter: rutschWoerter(stand) };
  const farbe = i => (hilfen.farben ? (i % 2 ? 'var(--silbe-rot)' : 'var(--silbe-blau)') : 'var(--text)');

  const erstVorsprechen = einstellungen.vorlesen !== 'nach'; // 'vor' (Standard) oder 'nach'
  let anleitungGehoert = false;
  // Digiboard-Tastatur: jede Ansicht trägt hier ihre Tasten ein (tastatur.js schlägt bei jedem Druck nach)
  let tasten = {};
  let aufraeumen = () => {};
  let beendet = false; // nach dem Verlassen keine verspäteten Töne/Änderungen mehr

  // --- Auswahl: Silben oder Wörter -----------------------------------------
  function zeigeAuswahl() {
    aufraeumen();
    wurzel.innerHTML = `
      <div class="rutsch-modul">
        <div class="kacheln">
          <button class="kachel rutsch-teil" data-teil="silben"
            ${vorrat.silben.length ? '' : 'disabled'}>${symbol(1, 'ma')}</button>
          <button class="kachel rutsch-teil" data-teil="woerter"
            ${vorrat.woerter.length ? '' : 'disabled'}>${symbol(2, 'Ma-ma')}</button>
        </div>
        ${vorrat.silben.length ? '' : `<p class="rutsch-hinweis">Für dieses Spiel braucht es mindestens einen
          dehnbaren Konsonanten (z. B. M) und einen Vokal. Buchstabenstand im Lehrkraft-Bereich erhöhen.</p>`}
      </div>`;
    for (const k of wurzel.querySelectorAll('[data-teil]')) {
      k.onclick = () => { weckeAudio(); starteRunde(k.dataset.teil); };
    }
    const knoepfe = [...wurzel.querySelectorAll('[data-teil]')];
    tasten = {
      wahl(n) { const k = knoepfe[n - 1]; if (!k || k.disabled) return false; k.click(); },
    };
  }

  // --- Eine Runde -----------------------------------------------------------
  function starteRunde(teil) {
    const aufgaben = zieheRunde(vorrat[teil], Math.min(RUNDE[teil], vorrat[teil].length * 3));
    // Laute der ganzen Runde vorab laden, damit der Ton sofort beim Rutschen kommt
    for (const a of aufgaben) for (const s of a.silben) for (const g of s.grapheme) ladeLaut(g.id);
    let nr = 0;
    const sterneRunde = zustand ? starteSterneRunde(zustand, STUFE) : null; // zählt still mit
    if (!anleitungGehoert) { anleitungGehoert = true; sprichAnsage('rutschen-anleitung'); }
    zeigeAufgabe();

    function zeigeAufgabe() {
      aufraeumen();
      const aufgabe = aufgaben[nr];
      const n = aufgabe.silben.length;
      // Fortschritt der Runde als Punkte (keine Sterne – Sterne gibt es nur für die Stufe, siehe sterne.js)
      const punkte = aufgaben.map((_, i) => `<span class="rutsch-punkt${i < nr ? ' rutsch-voll' : ''}"></span>`).join('');
      wurzel.innerHTML = `
        <div class="rutsch-modul${erstVorsprechen ? '' : ' rutsch-nach'}" style="--anzahl:${n}">
          <div class="rutsch-leiste"><div class="rutsch-punkte">${punkte}</div></div>
          <div class="rutsch-bahnen">
            ${aufgabe.silben.map((s, i) => `<div class="rutsch-feld${i === 0 ? ' rutsch-dran' : ''}">${svgRutsche(s, farbe(i))}</div>`).join('')}
          </div>
          <div class="rutsch-ergebnis">
            <button class="rutsch-nochmal" aria-label="Noch einmal rutschen">${NOCHMAL}</button>
            <div class="rutsch-lesewort${hilfen.boegen ? ' rutsch-mit-boegen' : ''}">
              ${aufgabe.silben.map((s, i) => `<span class="rutsch-silbe" style="color:${farbe(i)}">${s.text}</span>`).join('')}
            </div>
            <button class="lautsprecher rutsch-vorlesen" aria-label="Vorlesen"
              ${n === 1 ? `data-sprich-silbe="${aufgabe.text}"` : `data-sprich-wort="${aufgabe.text}"`}>${LAUTSPRECHER}</button>
            ${erstVorsprechen ? '' : `<button class="rutsch-aufdecken" aria-label="Aufdecken">${AUFDECKEN}</button>`}
            <button class="rutsch-weiter" aria-label="Weiter">${PFEIL_WEITER}</button>
          </div>
        </div>`;
      const el = wurzel.querySelector('.rutsch-modul');
      el.querySelector('.rutsch-nochmal').onclick = () => zeigeAufgabe();
      const weiterKnopf = el.querySelector('.rutsch-weiter');
      weiterKnopf.onclick = () => {
        nr += 1;
        if (nr < aufgaben.length) zeigeAufgabe(); else zeigeEnde();
      };
      // Modus 'nach': erst selbst lesen, dann aufdecken (vorsprechen), dann weiter
      let aufgedeckt = false;
      const sprichAufgabe = () => (n === 1 ? sprichSilbe(aufgabe.text) : sprichWort(aufgabe.text));
      async function deckeAuf() {
        if (aufgedeckt) { sprichAufgabe(); return; }
        aufgedeckt = true;
        el.classList.add('rutsch-aufgedeckt');
        await sprichAufgabe();
        if (nochAktuell() && istHaelfte()) lobe(wurzel); // LOB zur Halbzeit erst nach dem Vorsprechen
      }
      el.querySelector('.rutsch-aufdecken')?.addEventListener('click', deckeAuf);
      const geschafft = () => el.classList.contains('rutsch-geschafft');
      const weiterSichtbar = () => geschafft() && (erstVorsprechen || aufgedeckt);
      tasten = {
        weiter() { if (!weiterSichtbar()) return false; weiterKnopf.click(); },
        // Enter: im Modus 'nach' aufdecken; sonst (oder danach) Silbe/Wort noch einmal vorsprechen
        aufdecken() {
          if (!geschafft()) return false;
          if (erstVorsprechen) sprichAufgabe(); else deckeAuf();
        },
      };

      const rutschen = [...el.querySelectorAll('.rutsch-feld')];
      const mitLaut = erstVorsprechen || LAUT_BEIM_RUTSCHEN_NACH;
      const steuerungen = rutschen.map((r, i) => macheRutschbar(r, aufgabe.silben[i], () => fertig(i), { mitLaut }));
      aufraeumen = () => steuerungen.forEach(s => s.abbrechen());

      // gilt diese Aufgabe noch? (Kind hat inzwischen „nochmal“ getippt oder das Modul verlassen)
      const nochAktuell = () => !beendet && el.isConnected;
      const istHaelfte = () => LOB_ZUR_HAELFTE && aufgaben.length >= LOB_AB_AUFGABEN
        && nr + 1 === Math.ceil(aufgaben.length / 2);

      async function fertig(i) {
        rutschen[i].classList.replace('rutsch-dran', 'rutsch-gerutscht');
        if (erstVorsprechen) await sprichSilbe(aufgabe.silben[i].text);
        if (!nochAktuell()) return;
        if (i + 1 < n) { rutschen[i + 1].classList.add('rutsch-dran'); return; }
        if (erstVorsprechen && n > 1) await sprichWort(aufgabe.text);
        if (!nochAktuell()) return;
        // Jetzt liest das Kind selbst: Silbe/Wort groß zeigen, dann „weiter“
        el.classList.add('rutsch-geschafft');
        // STERNE: Eine Einheit ist gelesen (Silbe bzw. Wort, selbst gerutscht) → still zählen
        sterneRunde?.zaehle();
        if (erstVorsprechen && istHaelfte()) lobe(wurzel); // LOB zur Halbzeit ('nach': erst nach dem Aufdecken)
        else if (nr === 0) sprichAnsage('rutschen-jetzt-du');
      }
    }

    function zeigeEnde() {
      aufraeumen();
      wurzel.innerHTML = `
        <div class="rutsch-modul">
          <div class="rutsch-ende">
            <div class="rutsch-ende-sterne"></div>
            <div class="rutsch-knoepfe">
              <button class="rutsch-nochmal-runde" aria-label="Noch eine Runde">${NOCHMAL}</button>
              <button class="rutsch-zur-auswahl" aria-label="Silben oder Wörter wählen">${symbol(1, '')}${symbol(2, '')}</button>
              ${zurueck ? `<button class="rutsch-fertig" aria-label="Fertig">${FERTIG}</button>` : ''}
            </div>
          </div>
        </div>`;
      // Rundenende: neue Sterne ruhig zusammenfassen (0 neue → die Funktion lobt selbst)
      fasseSterneZusammen(wurzel.querySelector('.rutsch-ende-sterne'), sterneRunde?.neu ?? 0);
      wurzel.querySelector('.rutsch-nochmal-runde').onclick = () => starteRunde(teil);
      wurzel.querySelector('.rutsch-zur-auswahl').onclick = zeigeAuswahl;
      wurzel.querySelector('.rutsch-fertig')?.addEventListener('click', () => { schliessen(); zurueck(); });
      tasten = {
        weiter() { wurzel.querySelector('.rutsch-nochmal-runde').click(); }, // Leertaste: noch eine Runde
      };
    }
  }

  function schliessen() {
    beendet = true;
    aufraeumen();
    stoppe();
  }

  zeigeAuswahl();
  return {
    aufraeumen: schliessen, // app.js ruft das beim Verlassen auf
    // Leertaste = weiter, Enter = aufdecken/vorsprechen, 1/2 = Silben/Wörter wählen (je nach Ansicht)
    tasten: {
      // ohne passende Funktion: false = Taste nicht benutzt; sonst deren Rückgabe (undefined = behandelt)
      weiter: () => (tasten.weiter ? tasten.weiter() : false),
      aufdecken: () => (tasten.aufdecken ? tasten.aufdecken() : false),
      wahl: n => (tasten.wahl ? tasten.wahl(n) : false),
    },
  };
}

// ---------------------------------------------------------------------------
// Fingerverfolgung entlang der Bahn und gehaltener Laut
// ---------------------------------------------------------------------------
function macheRutschbar(rutsche, silbe, beiFertig, { mitLaut = true } = {}) {
  const svg = rutsche.querySelector('svg');
  const weg = svg.querySelector('.rutsch-bahn-weg');
  const kugel = svg.querySelector('.rutsch-kugel');
  const laenge = weg.getTotalLength();
  const punkte = Array.from({ length: PROBEN + 1 }, (_, i) => weg.getPointAtLength(laenge * i / PROBEN));
  // oben: Konsonant (bzw. Vokal bei der Vokal-Rutsche), unten: Vokal (bzw. nichts)
  const [oben, unten = null] = silbe.grapheme.map(g => g.id);

  let anteil = 0;          // wie weit die Kugel ist (0 … 1)
  let finger = null;       // pointerId des rutschenden Fingers
  let klang = null;        // { id, halt } – der gerade gehaltene Laut
  let fertig = false;
  let stillZeit = null;    // Zeitgeber: verstummen, wenn der Finger stillhält

  weg.style.strokeDasharray = `${laenge}`;
  const zeichne = () => {
    const p = punkte[Math.round(anteil * PROBEN)];
    kugel.setAttribute('cx', p.x);
    kugel.setAttribute('cy', p.y);
    weg.style.strokeDashoffset = `${laenge * (1 - anteil)}`;
  };
  zeichne();

  const lautHier = () => (anteil < VOKAL_AB || unten === null ? oben : unten);
  function klinge(id) {
    if (klang?.id === id) return;
    klang?.halt.stop();
    // ohne Laut (Modus 'nach', falls so eingestellt): nur das Leuchten, kein Ton
    klang = id ? { id, halt: mitLaut ? halteLaut(id, { schleife: !ZWIELAUTE.has(id) }) : { stop() {} } } : null;
    svg.classList.toggle('rutsch-klingt-k', id !== null && id === oben);
    svg.classList.toggle('rutsch-klingt-v', id !== null && id === unten);
  }

  const imSvg = e => {
    const m = svg.getScreenCTM().inverse();
    return new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
  };
  // nächster Punkt auf der Bahn – nur ab der aktuellen Stelle ein Stück nach vorn
  function rutsche_zu(e) {
    const q = imSvg(e);
    const von = Math.round(anteil * PROBEN), bis = Math.min(PROBEN, Math.round((anteil + SPRUNG) * PROBEN));
    let best = -1, abstand = Infinity;
    for (let i = Math.max(0, von - 4); i <= bis; i++) {
      const d = Math.hypot(punkte[i].x - q.x, punkte[i].y - q.y);
      if (d < abstand) { abstand = d; best = i; }
    }
    if (abstand > FANGRADIUS) return false;
    anteil = Math.max(anteil, best / PROBEN);
    return true;
  }

  function los(e) {
    if (fertig || finger !== null || !rutsche.classList.contains('rutsch-dran')) return;
    weckeAudio();
    if (!rutsche_zu(e)) return;
    finger = e.pointerId;
    svg.setPointerCapture(e.pointerId);
    svg.classList.add('rutsch-aktiv');
    zeichne();
    // noch kein Ton: er kommt erst, wenn der Finger wirklich rutscht
  }
  function bewege(e) {
    if (e.pointerId !== finger) return;
    const vorher = anteil;
    rutsche_zu(e);
    if (anteil === vorher) return; // Finger bewegt sich nicht vorwärts → zählt als Stillhalten
    zeichne();
    if (anteil >= 0.97) { anteil = 1; zeichne(); ende(); fertig = true; svg.classList.add('rutsch-gerutscht'); beiFertig(); return; }
    klinge(lautHier());
    clearTimeout(stillZeit);
    stillZeit = setTimeout(() => klinge(null), STILL_MS);
  }
  function ende(e) {
    if (e && e.pointerId !== finger) return;
    finger = null;
    clearTimeout(stillZeit);
    svg.classList.remove('rutsch-aktiv');
    klinge(null);
  }

  svg.addEventListener('pointerdown', los);
  svg.addEventListener('pointermove', bewege);
  svg.addEventListener('pointerup', ende);
  svg.addEventListener('pointercancel', ende);
  svg.addEventListener('lostpointercapture', ende);

  return {
    abbrechen() { clearTimeout(stillZeit); klinge(null); stoppe(); },
  };
}
