// Lehrkraft-Bereich: Einstellungen wählen und als Link weitergeben.
// Der Zustand steht nur in der Adresse dieser Seite (history.replaceState) – kein Speichern.

import { BUCHSTABEN, HILFEN, SCHRIFTEN, STUFEN, dateiStamm, leseEinstellungen, einstellungenAlsParameter, position, wendeSchriftAn }
  from './config.js';
import { pruefePasswort } from './passwort.js';
import { lesbareWoerter, lesbareSilben, sichtwoerter } from './woerter.js';
import { setzeTempo, sprichMitStimme, stimmeBereit } from './audio.js';

const e = leseEinstellungen();
const $ = id => document.getElementById(id);

// Passwort-Sperre: Einstellungen erst nach richtigem Passwort zeigen (nur für diese geöffnete Seite)
$('passwort').focus();
$('sperre-form').addEventListener('submit', async ev => {
  ev.preventDefault();
  const feld = $('passwort');
  if (await pruefePasswort(feld.value)) {
    feld.value = '';
    $('sperre').remove();
    $('einstellungen').hidden = false;
  } else {
    $('sperre-meldung').textContent = 'Das Passwort stimmt nicht. Bitte noch einmal eingeben.';
    feld.select();
  }
});

// Buchstaben-Knöpfe
$('buchstaben').innerHTML = BUCHSTABEN
  .map((b, i) => `<button data-stand="${i + 1}" aria-label="Stand ${i + 1}: ${b.anzeige}">${b.anzeige}</button>`)
  .join('');
$('buchstaben').addEventListener('click', ev => {
  const knopf = ev.target.closest('[data-stand]');
  if (!knopf) return;
  e.stand = Number(knopf.dataset.stand);
  aktualisiere();
});

// Module an/aus, nach Stufe gruppiert (Häkchen = an)
$('module').innerHTML = STUFEN.map(st => `
  <div class="lk-module-stufe">
    <span class="lk-module-titel">${st.nr} · ${st.titel}</span>
    <div class="schalter">${st.module.map(m => `<button data-modul-aus="${dateiStamm(m)}">${m}</button>`).join('')}</div>
  </div>`).join('');
$('module').addEventListener('click', ev => {
  const knopf = ev.target.closest('[data-modul-aus]');
  if (!knopf) return;
  const stamm = knopf.dataset.modulAus;
  const aus = new Set(e.modulAus);
  if (aus.has(stamm)) aus.delete(stamm); else aus.add(stamm);
  // Reihenfolge wie in der Lernleiter, damit der Link immer gleich aussieht
  e.modulAus = STUFEN.flatMap(st => st.module).map(dateiStamm).filter(x => aus.has(x));
  aktualisiere();
});

// Hilfen
$('hilfen').innerHTML = HILFEN.map(h => `<button data-hilfe="${h.id}">${h.titel}</button>`).join('');
$('hilfen').addEventListener('click', ev => {
  const knopf = ev.target.closest('[data-hilfe]');
  if (!knopf) return;
  e.hilfen[knopf.dataset.hilfe] = !e.hilfen[knopf.dataset.hilfe];
  aktualisiere();
});

// Zeitmodus
$('zeitmodus').addEventListener('click', () => { e.zeitmodus = !e.zeitmodus; aktualisiere(); });

// Plosive im Leseapparat
$('plosive').addEventListener('click', () => { e.plosive = !e.plosive; aktualisiere(); });

// Großbuchstabe am Silbenanfang im Leseapparat
$('gross-anfang').addEventListener('click', () => { e.grossAnfang = !e.grossAnfang; aktualisiere(); });

// Wörter mit ie
$('ie').addEventListener('click', () => { e.ieErlaubt = !e.ieErlaubt; aktualisiere(); });

// Silbenteppich: bei jedem Durchgang neu mischen
$('teppich-mischen').addEventListener('click', () => { e.teppichNeuMischen = !e.teppichNeuMischen; aktualisiere(); });

// Vorlesen vorher / nachher (Rutschen, Leseapparat)
$('vorlesen').addEventListener('click', ev => {
  const knopf = ev.target.closest('[data-vorlesen]');
  if (!knopf) return;
  e.vorlesen = knopf.dataset.vorlesen;
  aktualisiere();
});

// Monsternamen: Teil festlegen (0 = Kind wählt)
$('monster-teil').addEventListener('click', ev => {
  const knopf = ev.target.closest('[data-monster-teil]');
  if (!knopf) return;
  e.monsterTeil = Number(knopf.dataset.monsterTeil);
  aktualisiere();
});

// Schrift
$('schriften').innerHTML = SCHRIFTEN
  .map(s => `<button data-schrift="${s.id}" title="${s.hinweis}">${s.titel}</button>`).join('');
$('schriften').addEventListener('click', ev => {
  const knopf = ev.target.closest('button[data-schrift]');
  if (!knopf) return;
  e.schrift = knopf.dataset.schrift;
  aktualisiere();
});

// Sprechtempo
$('tempo').value = e.tempo;
$('tempo').addEventListener('input', () => { e.tempo = Number($('tempo').value); aktualisiere(); });
$('tempo-probe').addEventListener('click', () => sprichMitStimme('Mama und Oma lesen.'));
stimmeBereit.then(da => {
  $('stimme-hinweis').textContent = da
    ? ''
    : 'Auf diesem Gerät gibt es keine deutsche Gerätestimme. Es erklingen nur eigene Aufnahmen.';
});

// Link kopieren
$('kopieren').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('link').value);
    $('kopiert').textContent = 'kopiert';
  } catch {
    $('link').select(); // Ersatz: Text markieren, dann von Hand kopieren
    $('kopiert').textContent = 'Link ist markiert – bitte kopieren';
  }
});

function aktualisiere() {
  const n = e.stand;
  for (const knopf of $('buchstaben').children) {
    const s = Number(knopf.dataset.stand);
    knopf.classList.toggle('eingefuehrt', s <= n);
    knopf.classList.toggle('neuester', s === n);
  }
  for (const knopf of $('module').querySelectorAll('[data-modul-aus]')) {
    knopf.setAttribute('aria-pressed', !e.modulAus.includes(knopf.dataset.modulAus));
  }
  for (const knopf of $('hilfen').children) {
    knopf.setAttribute('aria-pressed', e.hilfen[knopf.dataset.hilfe]);
  }
  $('zeitmodus').setAttribute('aria-pressed', e.zeitmodus);
  $('plosive').setAttribute('aria-pressed', e.plosive);
  $('gross-anfang').setAttribute('aria-pressed', e.grossAnfang);
  $('ie').setAttribute('aria-pressed', e.ieErlaubt);
  $('teppich-mischen').setAttribute('aria-pressed', e.teppichNeuMischen);
  for (const knopf of $('vorlesen').children) knopf.setAttribute('aria-pressed', knopf.dataset.vorlesen === e.vorlesen);
  for (const knopf of $('monster-teil').children) {
    knopf.setAttribute('aria-pressed', Number(knopf.dataset.monsterTeil) === e.monsterTeil);
  }
  for (const knopf of $('schriften').children) knopf.setAttribute('aria-pressed', knopf.dataset.schrift === e.schrift);
  wendeSchriftAn(e.schrift);
  const ieStand = position('ie');
  $('ie-hinweis').textContent = e.ieErlaubt && n < ieStand
    ? `wirkt erst ab Stand ${ieStand} (${BUCHSTABEN[ieStand - 1].anzeige})` : '';
  $('tempo-wert').textContent = `${e.tempo} %`;
  setzeTempo(e.tempo);

  // Vorschau: was ist mit diesem Stand lesbar?
  const optionen = { ieErlaubt: e.ieErlaubt };
  const woerter = lesbareWoerter(n, optionen);
  const silben = lesbareSilben(n, optionen);
  const neue = woerter.filter(w => w.neu).length;
  const sicht = sichtwoerter(n, optionen).filter(x => x.lesbar);
  const beispiele = woerter.slice(0, 14)
    .map(w => w.neu ? `<span class="neu">${w.wort}</span>` : w.wort).join(', ');
  $('vorschau').innerHTML = `Stand ${n} von ${BUCHSTABEN.length}, zuletzt <b>${BUCHSTABEN[n - 1].anzeige}</b>: `
    + `${woerter.length} Wörter (${neue} mit dem neuen Buchstaben), ${silben.length} Silben.`
    + (woerter.length ? `<br><span class="leise">${beispiele}${woerter.length > 14 ? ' …' : ''}</span>` : '')
    + (sicht.length ? `<br><span class="leise">Sichtwörter: ${sicht.map(x => x.ganzwort ? `${x.wort} (als Ganzwort)` : x.wort).join(', ')}</span>` : '');

  // Adresse dieser Seite und Link für die iPads
  const parameter = einstellungenAlsParameter(e);
  history.replaceState(null, '', `?${parameter}`);
  const link = new URL(`index.html?${parameter}`, location.href).href;
  $('link').value = link;
  $('oeffnen').href = link;
  $('kopiert').textContent = '';
}

aktualisiere();
