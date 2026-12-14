"use strict";
/* ==== src-familie/f10-kern.js ==== */
/* SIMA TODO Familie – Kern (0.3.3, Wunsch J. Sinn 13.12.2026 09:16: „für meine Frau die App zusätzlich in HTML … privat und Familie …
   dass unsere To-Dos abgeglichen werden“, Entscheidung E24). Eigenständige Web-App fürs iPhone (Home-Bildschirm), offline, ohne Firmendaten:
   nur private und Familien-To-Dos. Der Abgleich nutzt unverändert 63-familie.js (todo.txt) und 64-einkauf.js aus SIMA TODO – dieser Kern
   stellt dafür dieselben Namen bereit (S, ACT, h, show, meldung, geaendert, jetztSpeichern, todoGet, todoPut, …).
   Warum / wo steht das: Art. 2 Abs. 2 lit. c DSGVO (familiäre Tätigkeit, keine Firmendaten); SIMA-Standard A1 (offline), B1/B2 (Speichern,
   nie still überschreiben), F1 (Fehler sichtbar), EN ISO 9241-110:2020 (Aufgabenangemessenheit, wenige Bedienschritte). */

const APP_NAME = 'SIMA TODO Familie'; const APP_VERSION = '0.3.3'; const APP_DATUM = '13.12.2026';
const S = { d: null, ansicht: 'offen', fam: null };
const ACT = {};
const ANSICHTEN = {};
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const neuId = p => (p || '') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const heuteIso = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const deDatum = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? `${m[3]}.${m[2]}.${m[1]}` : ''; };
const tageBis = iso => { if (!iso) return null; const a = new Date(heuteIso() + 'T12:00:00'), b = new Date(iso + 'T12:00:00'); return Math.round((b - a) / 864e5); };
const ich = () => (S.d && S.d.ich) || '';
const plattform = () => 'browser';
/* Android-Wege von 63-familie.js gibt es hier nicht */
const abAndroidLesen = () => { throw new Error('nicht verfügbar'); };
const abAndroidSchreiben = () => { throw new Error('nicht verfügbar'); };

/* ---- Speicher: IndexedDB „sima-todo-familie“, ein Schlüssel-Wert-Speicher (nur auf diesem Gerät) ---- */
let dbP = null;
function db() {
  if (!dbP) dbP = new Promise((ok, nein) => { const r = indexedDB.open('sima-todo-familie', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error); });
  return dbP;
}
const kv = (art, f) => db().then(d => new Promise((ok, nein) => { const t = d.transaction('kv', art); const r = f(t.objectStore('kv')); t.oncomplete = () => ok(r && r.result); t.onerror = () => nein(t.error); }));
const todoGet = k => kv('readonly', s => s.get(k));
const todoPut = (k, v) => kv('readwrite', s => s.put(v, k));
function datenHeilen(d) {
  d = d && typeof d === 'object' ? d : {};
  d.format = 'sima-todo-familie'; d.formatVersion = 1; d.todos = Array.isArray(d.todos) ? d.todos : []; d.ich = d.ich || '';
  d.einstellungen = Object.assign({ neuAls: 'familie', graphClientId: '', graphLink: '', graphKonto: 'consumers' }, d.einstellungen || {});
  for (const t of d.todos) { t.privat = true; t.personen = t.personen || []; t.bilder = []; if (!t.id) t.id = neuId('t'); }
  return d;
}
async function laden() { S.d = datenHeilen(await todoGet('daten').catch(() => null)); }
let speichernUhr = null;
async function jetztSpeichern() { clearTimeout(speichernUhr); await todoPut('daten', S.d); }
function geaendert() { clearTimeout(speichernUhr); speichernUhr = setTimeout(() => jetztSpeichern().catch(e => meldung('Speichern fehlgeschlagen: ' + e.message, 'fehler')), 300); if (typeof familieBald === 'function') familieBald(); }

/* ---- Meldungen und Dialoge (gleiche Bedienung wie SIMA TODO) ---- */
function meldung(text, art) {
  const box = document.getElementById('toast'); if (!box) return;
  const d = document.createElement('div'); d.className = 'sima-toast' + (art ? ' sima-toast--' + art : ''); d.setAttribute('role', 'status'); d.textContent = text;
  box.appendChild(d); setTimeout(() => d.remove(), art === 'fehler' ? 7000 : 3500);
}
window.addEventListener('error', e => meldung('Unerwarteter Fehler: ' + (e.message || 'unbekannt'), 'fehler'));
window.addEventListener('unhandledrejection', e => meldung('Unerwarteter Fehler: ' + ((e.reason && e.reason.message) || e.reason || 'unbekannt'), 'fehler'));
function formDlg(titel, html, knoepfe) {
  return new Promise(ok => {
    const d = document.createElement('dialog'); d.className = 'sima-dialog todo-dialog';
    d.innerHTML = `<form method="dialog" class="sima-formular"><div class="sima-dialog__kopf"><h2>${h(titel)}</h2></div><div class="sima-dialog__inhalt">${html}</div>
      <div class="sima-dialog__knoepfe">${knoepfe.map((k, i) => `<button type="${i === knoepfe.length - 1 ? 'submit' : 'button'}" class="sima-knopf ${k[2] || ''}" data-i="${i}">${h(k[0])}</button>`).join('')}</div></form>`;
    const fertig = i => { const fd = {}; for (const el of d.querySelectorAll('[name]')) { if (el.type === 'radio') { if (el.checked) fd[el.name] = el.value; } else fd[el.name] = el.type === 'checkbox' ? el.checked : el.value; } d.close(); d.remove(); ok({ knopf: i === null ? null : knoepfe[i][1], f: fd }); };
    d.addEventListener('click', e => {
      const b = e.target.closest('.sima-dialog__knoepfe button[data-i]'); if (!b || !d.contains(b)) return; e.preventDefault(); const i = +b.dataset.i;
      if (knoepfe[i][1] && knoepfe[i][1] !== 'loeschen') { let gut = true; for (const el of d.querySelectorAll('[data-pflicht]')) { const leer = !String(el.value || '').trim(); el.toggleAttribute('data-fehlt', leer); if (leer) gut = false; } if (!gut) { meldung('Bitte die mit * markierten Felder ausfüllen.', 'warn'); return; } }
      fertig(i);
    });
    d.addEventListener('cancel', e => { e.preventDefault(); fertig(null); });
    document.body.appendChild(d); d.showModal();
  });
}
async function confirmDlg(titel, text) { const r = await formDlg(titel, `<p>${h(text)}</p>`, [['Abbrechen', null, 'sima-knopf--zweit'], ['OK', 'ok']]); return r.knopf === 'ok'; }

/* ---- Klicks: data-act → ACT[name](element) (wie SIMA TODO) ---- */
document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (!el || !ACT[el.dataset.act]) return; if (el.tagName !== 'INPUT') e.preventDefault(); ACT[el.dataset.act](el, e); });
function show(v) { if (v) S.ansicht = v; const a = ANSICHTEN[S.ansicht] || ANSICHTEN.offen; const m = document.getElementById('view'); if (m) m.innerHTML = a(); document.querySelectorAll('[data-act=zeige]').forEach(b => b.setAttribute('aria-current', b.dataset.v === S.ansicht ? 'page' : 'false')); }
ACT.zeige = el => show(el.dataset.v);

/* ---- Wiederholung: Folge-To-Do beim Abhaken (wie SIMA TODO 47-wiederkehr.js, ohne Termin-Hinweise) ---- */
const WIEDERHOLUNG = { '': 'keine', taeglich: 'täglich (Werktage)', woechentlich: 'wöchentlich', monatlich: 'monatlich', quartal: 'vierteljährlich', jaehrlich: 'jährlich' };
function naechsteFrist(iso, art) {
  const d = new Date((iso || heuteIso()) + 'T12:00:00'); if (isNaN(d)) return '';
  const monate = n => { const tag = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(tag, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); };
  if (art === 'taeglich') { do d.setDate(d.getDate() + 1); while (d.getDay() === 0 || d.getDay() === 6); }
  else if (art === 'woechentlich') d.setDate(d.getDate() + 7); else if (art === 'monatlich') monate(1); else if (art === 'quartal') monate(3); else if (art === 'jaehrlich') monate(12); else return '';
  return heuteIso(d);
}
function nachErledigt(t) {
  if (!t.wiederholung || t.folgeId) return;
  const n = { ...t, id: neuId('t'), status: 'offen', frist: naechsteFrist(t.frist || heuteIso(), t.wiederholung), angelegt: heuteIso() };
  delete n.erledigtAm; delete n.erledigtVon; delete n.fid; delete n.famRaus; delete n.folgeId;
  t.folgeId = n.id; S.d.todos.push(n);
}

/* ==== src/63-familie.js ==== */
/* SIMA TODO – Familien-Liste über todo.txt (0.3.1, Wunsch J. Sinn 12.12.2026 21:54, Entscheidung E21: privates OneDrive).
   Zweck: Jürgen arbeitet in SIMA TODO, seine Frau am iPhone mit einer todo.txt-App (z. B. SwiftoDo über die Dateien-App) – beide sehen
   dieselbe Liste, Abhaken wirkt in beide Richtungen. Schnittstelle ist eine Textdatei im offenen Format todo.txt
   (https://github.com/todotxt/todo.txt): eine Aufgabe je Zeile, „x“ = erledigt, „(A)“ = wichtig, due:JJJJ-MM-TT = Frist, rec:1w = Wiederholung,
   @Name = Person, +Familie = Kennung, id:… = Schlüssel dieser App (andere Apps behalten unbekannte Tags).
   Abgrenzung: Familien-To-Dos sind private To-Dos (nur auf den eigenen Geräten, nie im Team-Abgleich, nie im Firmenordner); die Datei ist
   NICHT mit dem Firmenpasswort verschlüsselt, weil die iPhone-App sie lesen muss – sie liegt im privaten OneDrive des Anwenders.
   Abgleich je Zeile mit Basisstand (Dreiwegevergleich): nur eine Seite geändert → diese gilt; beide geändert → Datei gilt, eigene Fassung
   bleibt in der Notiz; in der Datei entfernt (gelöscht oder nach done.txt archiviert) → hier als erledigt, nie still gelöscht.
   Warum / wo steht das: Art. 2 Abs. 2 lit. c DSGVO (ausschließlich persönliche/familiäre Tätigkeit) und Art. 5 Abs. 1 lit. b (Zweckbindung:
   Firmen- und Familiendaten getrennt); SIMA-Standard A1 (offline), B1 (Kontrolllesen), B2 (nie still überschreiben). */

const FAM = { INTERVALL: 60000, NACH_AENDERUNG: 4000, ERLEDIGT_TAGE: 30, KENNUNG: '+Familie' };
const FAM_REC = { taeglich: '1d', woechentlich: '1w', monatlich: '1m', quartal: '3m', jaehrlich: '1y' };
const FAM_REC_ZURUECK = Object.fromEntries(Object.entries(FAM_REC).map(([k, v]) => [v, k]));

async function famGeraet() {
  if (!S.fam) S.fam = Object.assign({ weg: '', datei: '', uri: '', basis: {}, zuletzt: '', letzterFehler: '', geschrieben: '' }, (await todoGet('familie').catch(() => null)) || {});
  if (!S.fam.basis) S.fam.basis = {}; return S.fam;
}
async function famGeraetSpeichern() { const { laeuft, ...rest } = S.fam; await todoPut('familie', rest); }

/* ---- todo.txt lesen und schreiben ---- */
const DATUM = /^\d{4}-\d{2}-\d{2}$/;
function famZeileLesen(z) {
  let w = String(z).trim().split(/\s+/); if (!w[0]) return null;
  const e = { fid: '', erledigt: false, erledigtAm: '', prio: '', angelegt: '', frist: '', rec: '', personen: [], extra: [], text: '', einkauf: false };
  if (w[0] === 'x') { e.erledigt = true; w.shift(); if (DATUM.test(w[0] || '')) { e.erledigtAm = w.shift(); if (DATUM.test(w[0] || '')) e.angelegt = w.shift(); } }
  else { if (/^\([A-Z]\)$/.test(w[0])) e.prio = w.shift()[1]; if (DATUM.test(w[0] || '')) e.angelegt = w.shift(); }
  const text = [];
  for (const x of w) {
    let m;
    if ((m = /^id:([a-z0-9]{4,20})$/i.exec(x))) e.fid = m[1];
    else if ((m = /^due:(\d{4}-\d{2}-\d{2})$/.exec(x))) e.frist = m[1];
    else if ((m = /^rec:\+?(\d+[dwmy])$/.exec(x))) e.rec = m[1];
    else if ((m = /^pri:([A-Z])$/.exec(x))) e.prio = e.prio || m[1];   // erledigte Zeilen tragen die Priorität als pri:
    else if (x.toLowerCase() === FAM.KENNUNG.toLowerCase()) continue;
    else if (x.toLowerCase() === '+einkauf') e.einkauf = true;   // 0.3.2: Artikel der Einkaufsliste (64-einkauf.js)
    else if (/^@\S+$/.test(x)) e.personen.push(x.slice(1).replace(/_/g, ' '));
    else if (/^[a-z]+:[^\s:/]+$/i.test(x) && !/^https?:/i.test(x)) e.extra.push(x);   // fremde Tags (t:, h:, …) unverändert behalten
    else text.push(x);
  }
  e.text = text.join(' '); return e.text || e.fid ? e : null;
}
/* Vergleichsform: nur was beide Seiten darstellen können */
const famKanon = e => JSON.stringify([e.erledigt ? 1 : 0, e.prio ? 'A' : '', e.frist || '', String(e.text || '').replace(/\s+/g, ' ').trim(), (e.personen || []).slice().sort(), e.rec || '', (e.extra || []).slice().sort()]);
function famAusTodo(t) {
  return { fid: t.fid, erledigt: t.status === 'erledigt', erledigtAm: t.erledigtAm || '', prio: t.dringend ? 'A' : '', angelegt: t.angelegt || '', frist: t.frist || '',
    rec: FAM_REC[t.wiederholung] || '', personen: t.personen || [], extra: t.famExtra || [], text: t.text, einkauf: !!t.einkauf };
}
function famZeileSchreiben(e) {
  const kopf = e.erledigt ? ['x', e.erledigtAm || heuteIso(), ...(e.angelegt ? [e.angelegt] : [])] : [...(e.prio ? ['(' + e.prio + ')'] : []), ...(e.angelegt ? [e.angelegt] : [])];
  const teile = [...kopf, String(e.text).replace(/\s+/g, ' ').trim(), ...e.personen.map(p => '@' + p.replace(/\s+/g, '_')), FAM.KENNUNG, ...(e.einkauf ? ['+Einkauf'] : []),
    ...(e.frist ? ['due:' + e.frist] : []), ...(e.rec ? ['rec:' + e.rec] : []), ...(e.erledigt && e.prio ? ['pri:' + e.prio] : []), ...e.extra, 'id:' + e.fid];
  return teile.join(' ');
}
function famAufTodo(t, e) {
  t.text = e.text; t.dringend = !!e.prio; t.frist = e.frist; t.personen = e.personen.slice(); t.famExtra = e.extra.slice();
  t.wiederholung = FAM_REC_ZURUECK[e.rec] || (e.rec ? t.wiederholung : '');
  if (e.einkauf && !t.einkauf) t.einkauf = { liste: 'Einkauf', kategorie: '' };
  if (e.erledigt && t.status !== 'erledigt') { t.status = 'erledigt'; t.erledigtAm = e.erledigtAm || heuteIso(); t.erledigtVon = 'Familie (todo.txt)'; }
  else if (!e.erledigt && t.status === 'erledigt') { t.status = 'offen'; delete t.erledigtAm; delete t.erledigtVon; }
}
const famNeueId = () => 'f' + Math.random().toString(36).slice(2, 9);

/* ---- Abgleich: Datei lesen → je Schlüssel vergleichen → Datei schreiben (nur bei Änderung) ---- */
function famAbgleichRechnen(text) {
  const f = S.fam; const erg = { neu: 0, geaendert: 0, erledigt: 0, konflikte: 0, entfernt: 0 };
  const datei = new Map(); const ohneId = [];
  for (const z of String(text || '').split(/\r?\n/)) { const e = famZeileLesen(z); if (!e) continue; if (e.fid && !datei.has(e.fid)) datei.set(e.fid, e); else ohneId.push(e); }
  const lokal = new Map(S.d.todos.filter(t => t.familie && t.fid).map(t => [t.fid, t]));
  for (const t of S.d.todos) if (t.familie && !t.fid) { t.fid = famNeueId(); lokal.set(t.fid, t); }
  for (const t of lokal.values()) if (t.famRaus && t.status !== 'erledigt') delete t.famRaus;   // wieder geöffnet → wieder geteilt
  /* Zeilen ohne id: – erst einem gleichen hier vorhandenen Familien-To-Do zuordnen, dessen Schlüssel nicht in der Datei steht (0.3.3:
     z. B. noch nicht zurückgespeicherte Datei oder App, die Tags verwirft), sonst neu (neue Zeile der iPhone-App) */
  for (const e of ohneId) {
    const k = famKanon(e); const t = [...lokal.values()].find(x => !datei.has(x.fid) && famKanon(famAusTodo(x)) === k);
    e.fid = t ? t.fid : famNeueId(); datei.set(e.fid, e);
  }
  for (const fid of new Set([...Object.keys(f.basis), ...lokal.keys(), ...datei.keys()])) {
    const t = lokal.get(fid), e = datei.get(fid), b = f.basis[fid];
    const kL = t ? famKanon(famAusTodo(t)) : null, kF = e ? famKanon(e) : null;
    if (t && e) {
      if (kL === kF) { delete t.famRaus; continue; }
      if (kL === b) { famAufTodo(t, e); erg.geaendert++; }
      else if (kF !== b) { t.notiz = ((t.notiz ? t.notiz + '\n' : '') + `Konflikt ${deDatum(heuteIso())}: eigene Fassung „${t.text}“ – Fassung der Familien-Liste übernommen.`).trim(); famAufTodo(t, e); erg.konflikte++; }
      delete t.famRaus;
    } else if (t && !e) {
      if (b !== undefined && kL === b && !t.famRaus) {   // in der Datei entfernt (gelöscht oder archiviert) → hier erledigt, nicht mehr geteilt
        if (t.status !== 'erledigt') { t.status = 'erledigt'; t.erledigtAm = heuteIso(); t.erledigtVon = 'Familie (todo.txt)'; erg.erledigt++; }
        t.famRaus = true; delete f.basis[fid];
      }
    } else if (!t && e) {
      if (b !== undefined && kF === b) { datei.delete(fid); erg.entfernt++; }   // hier gelöscht, in der Datei unverändert → dort entfernen
      else { const n = { id: neuId('t'), text: '', kunde: '', privat: true, familie: true, fid, projekt: '', personen: [], zugeteilt: '', dringend: false, frist: '', status: 'offen',
        angelegt: e.angelegt || heuteIso(), angelegtVon: ich(), bilder: [] }; famAufTodo(n, e); S.d.todos.push(n); lokal.set(fid, n); erg.neu++; }
    } else delete f.basis[fid];
  }
  /* Inhalt der Datei: alle geteilten Familien-To-Dos; erledigte nur 30 Tage (danach nur noch hier) */
  const zeilen = [];
  for (const t of lokal.values()) {
    if (t.famRaus || !S.d.todos.includes(t)) continue;
    if (t.status === 'erledigt' && t.erledigtAm && (Date.now() - new Date(t.erledigtAm + 'T12:00:00')) / 864e5 > FAM.ERLEDIGT_TAGE) { t.famRaus = true; delete f.basis[t.fid]; continue; }
    const e = famAusTodo(t); zeilen.push(e); f.basis[t.fid] = famKanon(e);
  }
  for (const k of Object.keys(f.basis)) if (!lokal.has(k) || lokal.get(k).famRaus || !S.d.todos.includes(lokal.get(k))) delete f.basis[k];
  zeilen.sort((a, b) => (a.erledigt - b.erledigt) || String(a.frist || '9').localeCompare(String(b.frist || '9')) || String(a.angelegt).localeCompare(String(b.angelegt)));
  return { text: zeilen.map(famZeileSchreiben).join('\n') + (zeilen.length ? '\n' : ''), erg };
}

/* ---- Wege: PC (Datei über die Windows-Hülle), Tablet (Datei über die OneDrive-App), Test ---- */
function famWeg() {
  if (window.__FAMILIE_TEST__) return window.__FAMILIE_TEST__;   // nur Prüfumgebung (test/v031_test.py)
  /* 0.3.3: SIMA TODO Familie (iPhone-Web-App) über Microsoft Graph (src-familie/f30-graph.js) */
  if (S.fam.weg === 'graph' && window.SimaGraph && window.SimaGraph.bereit()) return { name: 'OneDrive (Microsoft-Anmeldung)', lesen: () => window.SimaGraph.lesen(), schreiben: t => window.SimaGraph.schreiben(t) };
  if (S.fam.weg === 'datei' && window.SimaFamilie) return { name: 'privates OneDrive (Windows)', lesen: () => window.SimaFamilie.lesen(), schreiben: t => window.SimaFamilie.schreiben(t) };
  if (S.fam.weg === 'android' && S.fam.uri && window.Android && typeof window.Android.cloudLesenBeginn === 'function') return { name: 'OneDrive-App',
    lesen: async () => new TextDecoder().decode(abAndroidLesen(S.fam.uri)), schreiben: async t => abAndroidSchreiben(S.fam.uri, new TextEncoder().encode(t)) };
  return null;
}
async function familieAbgleichen(still) {
  await famGeraet(); const weg = famWeg();
  if (!weg) { if (!still) meldung('Familien-Liste ist auf diesem Gerät nicht verbunden (Einstellungen → Familien-Liste).', 'warn'); return null; }
  if (S.fam.laeuft) return S.fam.laeuft;
  S.fam.laeuft = (async () => {
    try {
      const alt = String(await weg.lesen() || '').replace(/\r\n/g, '\n');
      const basisVorher = JSON.stringify(S.fam.basis);
      const { text, erg } = famAbgleichRechnen(alt);
      /* Schreiben gescheitert (z. B. Datei inzwischen geändert) → Basis zurück, sonst gälten nicht geschriebene Zeilen als „in der Datei entfernt“ */
      if (text !== alt) { try { await weg.schreiben(text); } catch (e) { S.fam.basis = JSON.parse(basisVorher); throw e; } erg.geschrieben = true; }
      S.fam.zuletzt = new Date().toISOString(); S.fam.letzterFehler = ''; await famGeraetSpeichern();
      if (erg.neu || erg.geaendert || erg.erledigt || erg.konflikte || erg.entfernt) { geaendert(); show(); } else await jetztSpeichern();
      if (erg.konflikte) meldung(`Familien-Liste: ${erg.konflikte} Konflikt(e) – die Fassung der Liste gilt, Ihre steht in der Notiz.`, 'warn');
      else if (!still) meldung(`Familien-Liste abgeglichen: ${erg.neu} neu, ${erg.geaendert} geändert, ${erg.erledigt} erledigt.`);
      return erg;
    } catch (e) { S.fam.letzterFehler = e.message; await famGeraetSpeichern().catch(() => { }); if (!still) meldung('Familien-Liste: ' + e.message, 'fehler'); return null; }
    finally { S.fam.laeuft = null; const el = document.getElementById('famStatus'); if (el) el.innerHTML = famStatusHtml(); }
  })();
  return S.fam.laeuft;
}
let famUhr = null;
function familieBald() { if (!S.fam || (!S.fam.weg && !window.__FAMILIE_TEST__)) return; clearTimeout(famUhr); famUhr = setTimeout(() => familieAbgleichen(true), FAM.NACH_AENDERUNG); }
async function familieStart() {
  await famGeraet();
  if (S.fam.weg === 'datei' && window.SimaFamilie) { const d = await window.SimaFamilie.datei().catch(() => ''); S.fam.datei = d || ''; if (!d) S.fam.weg = ''; }
  if (!famWeg()) return;
  setTimeout(() => familieAbgleichen(true), 3500);
  setInterval(() => { if (document.visibilityState !== 'hidden') familieAbgleichen(true); }, FAM.INTERVALL);
}

/* ---- Einstellungen ---- */
/* Anleitung erst beim Aufklappen einsetzen (Einstellungsseite bleibt schnell, Standard K2) */
const FAM_ANLEITUNG = `<ol>
      <li>Im <b>privaten</b> OneDrive (nicht im Firmen-OneDrive) einen Ordner „Familie“ anlegen und mit Ihrer Frau teilen (Bearbeiten erlaubt).</li>
      <li>Hier „Neue todo.txt anlegen“ und die Datei in diesen Ordner legen (Windows: OneDrive – Persönlich; Tablet: OneDrive-App mit dem privaten Konto).</li>
      <li>iPhone: OneDrive-App mit ihrem Konto → „Geteilt“ → Ordner „Familie“ → „Verknüpfung zu Meine Dateien hinzufügen“. Dann eine todo.txt-App, z. B. <b>SwiftoDo</b>, über die Dateien-App auf diese todo.txt zeigen lassen.</li>
      <li>Fertig: Was sie dort einträgt oder abhakt, erscheint hier in der Gruppe „Privat“ mit 👪; was Sie mit „familie:“ anlegen, sieht sie dort.</li></ol>
      <p class="sima-klein">Format todo.txt: eine Aufgabe je Zeile, „x“ = erledigt, „(A)“ = wichtig, due: = Frist, rec: = Wiederholung, @Name = Person. Die Datei ist bewusst nicht verschlüsselt, damit das iPhone sie lesen kann – darum nur Familiäres hineinschreiben, keine Kundendaten.</p>`;
document.addEventListener('toggle', e => { const d = e.target; if (d.id === 'famHilfe' && d.open && d.children.length < 2) d.insertAdjacentHTML('beforeend', FAM_ANLEITUNG); }, true);
function famStatusHtml() {
  const f = S.fam || {}; const w = S.fam ? famWeg() : null;
  if (!w) return '<span class="sima-marke">nicht verbunden</span>';
  const z = f.zuletzt ? new Date(f.zuletzt) : null;
  return `<span class="sima-marke ${f.letzterFehler ? 'sima-marke--rot' : 'sima-marke--gruen'}">${f.laeuft ? 'gleicht ab …' : z ? 'abgeglichen ' + h(deDatum(f.zuletzt.slice(0, 10))) + ' ' + String(z.getHours()).padStart(2, '0') + ':' + String(z.getMinutes()).padStart(2, '0') : 'noch nicht abgeglichen'}</span> über ${h(w.name)}${f.letzterFehler ? `<br><span class="sima-klein">Zuletzt: ${h(f.letzterFehler)}</span>` : ''}`;
}
function famEinstellungenHtml() {
  const f = S.fam || {}; const p = plattform(); const n = S.d.todos.filter(t => t.familie && t.status !== 'erledigt').length;
  const knoepfe = p === 'desktop' && window.SimaFamilie ? `<p>Datei: ${f.datei ? '<b>' + h(f.datei) + '</b>' : '<i>noch nicht gewählt</i>'}</p>
      <div class="sima-reihe"><button class="sima-knopf" data-act="famOeffnen">Bestehende todo.txt verbinden</button><button class="sima-knopf sima-knopf--zweit" data-act="famNeu">Neue todo.txt anlegen</button>${f.weg ? '<button class="sima-knopf sima-knopf--zweit" data-act="famJetzt">Jetzt abgleichen</button><button class="sima-knopf sima-knopf--zweit" data-act="famAus">Trennen</button>' : ''}</div>`
    : p === 'android' && window.Android && typeof window.Android.cloudOeffnen === 'function' ? `<p>Datei: ${f.uri ? '<b>' + h(f.datei || 'todo.txt') + '</b>' : '<i>noch nicht verbunden</i>'}</p>
      <div class="sima-reihe"><button class="sima-knopf" data-act="famOeffnen">Bestehende todo.txt verbinden</button><button class="sima-knopf sima-knopf--zweit" data-act="famNeu">Neue todo.txt anlegen</button>${f.weg ? '<button class="sima-knopf sima-knopf--zweit" data-act="famJetzt">Jetzt abgleichen</button><button class="sima-knopf sima-knopf--zweit" data-act="famAus">Trennen</button>' : ''}</div>`
    : '<p>Die Familien-Liste läuft in der Windows-App und in der Android-App (Datei im privaten OneDrive). Im Browser nicht verfügbar.</p>';
  return `<div class="sima-karte" id="famKarte"><h2>Familien-Liste (todo.txt)</h2>
    <p id="famStatus">${famStatusHtml()}</p><p class="sima-klein">${n} offene Familien-To-Dos · neue mit „familie:“ in der Schnelleingabe oder Häkchen „Familie“ im To-Do.</p>
    ${knoepfe}
    <details class="sima-hilfe" id="famHilfe"><summary>ⓘ So richten Sie es ein (einmalig)</summary></details>
    <p class="sima-warum"><b>Warum?</b> Gemeinsame Familien-To-Dos ohne zweites Programm am PC und ohne Firmenkonto für die Familie. <b>Wo steht das?</b> Art. 2 Abs. 2 lit. c DSGVO (familiäre Tätigkeit), Art. 5 Abs. 1 lit. b DSGVO (Firmen- und Familiendaten getrennt); Format todo.txt (github.com/todotxt/todo.txt); Entscheidung E21.</p></div>`;
}
async function famVerbinden(art) {
  await famGeraet();
  if (plattform() === 'desktop' && window.SimaFamilie) {
    try { const d = await window.SimaFamilie.waehlen(art); if (!d) return; S.fam.weg = 'datei'; S.fam.datei = d; S.fam.basis = {}; }
    catch (e) { meldung(e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), 'fehler'); return; }
    await famGeraetSpeichern(); show(); familieAbgleichen(false);
  } else if (window.Android) { S.famWartet = true; if (art === 'oeffnen') window.Android.cloudOeffnen(); else window.Android.cloudZielWaehlen('todo.txt'); }
}
/* Antwort der Android-Hülle (onCloudErgebnis in 85-abgleich.js leitet weiter, solange S.famWartet gesetzt ist) */
async function famCloudErgebnis(o) {
  S.famWartet = false;
  if (!o || !o.ok) { if (o && o.error !== 'abgebrochen') meldung('Datei: ' + o.error, 'fehler'); return; }
  if (!/\.txt$/i.test(o.name || '')) { meldung('Die Familien-Liste muss eine .txt-Datei sein (z. B. todo.txt).', 'warn'); return; }
  if (/\.simatodo-abgleich$/i.test(o.name)) { meldung('Das ist eine Datei des Team-Abgleichs.', 'warn'); return; }
  S.fam.weg = 'android'; S.fam.uri = o.uri; S.fam.datei = o.name; S.fam.basis = {};
  await famGeraetSpeichern(); show(); familieAbgleichen(false);
}
ACT.famOeffnen = () => famVerbinden('oeffnen');
ACT.famNeu = () => famVerbinden('neu');
ACT.famJetzt = () => familieAbgleichen(false);
ACT.famAus = async () => {
  if (!(await confirmDlg('Familien-Liste trennen', 'Dieses Gerät gleicht danach nicht mehr mit der todo.txt ab. Die To-Dos hier und die Datei bleiben erhalten.'))) return;
  S.fam.weg = ''; S.fam.uri = ''; S.fam.basis = {}; if (window.SimaFamilie) await window.SimaFamilie.vergessen(); await famGeraetSpeichern(); show();
};

/* ==== src/64-einkauf.js ==== */
/* SIMA TODO – Einkaufsliste einfügen (0.3.2, Wunsch J. Sinn 13.12.2026 06:31/08:24, Entscheidung E23).
   Die App „Die Einkaufsliste“ (Markus Liebschner) hat keine Datei-Schnittstelle; ihre Einträge lassen sich nur von Hand als Text teilen
   (Momentaufnahme). Dieser Text wird hier eingefügt – im Dialog „Liste einfügen“ oder einfach in die Schnelleingabe (mehrzeilig erkannt).
   Format der App (Muster J. Sinn 13.12.2026): erste Zeile = Listenname, Abschnitte „[Kategorie]“, je Zeile ein Artikel. Andere Listen
   (Aufzählung „- “, „• “, „☐ “, WhatsApp) gehen ebenso; abgehakte Zeilen („✓“, „☑“, „[x]“) werden übersprungen.
   Ergebnis: je Artikel ein Familien-To-Do (privat, 👪, über die Familien-Liste auch am iPhone sichtbar) mit Kennung 🛒 und Kategorie.
   Abgleich mit der Momentaufnahme: schon offener gleicher Artikel → nicht doppelt; Artikel dieser Liste, die im neuen Text fehlen →
   auf Wunsch als gekauft abhaken (die Momentaufnahme zeigt den aktuellen Stand der Liste). Nichts wird gelöscht.
   Warum / wo steht das: SIMA-Standard B2 (nie still überschreiben), B5 (Import mit Vorschau), H3 (keine Doppelpflege);
   Art. 2 Abs. 2 lit. c DSGVO (familiäre Tätigkeit). */

const EK_ERLEDIGT = /^(✓|✔|☑|\[x\]|x\s)/i;
const ekNorm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
function einkaufLesen(text) {
  const zeilen = String(text || '').replace(/\r/g, '').split('\n').map(z => z.trim());
  const erg = { liste: '', artikel: [], abgehakt: 0 };
  const hatKategorien = zeilen.some(z => /^\[.+\]$/.test(z));
  let kat = ''; let erste = true; const gesehen = new Set();
  zeilen.forEach((z, i) => {
    if (!z) return;
    const k = /^\[(.+)\]$/.exec(z); if (k) { kat = k[1].trim(); erste = false; return; }
    /* Listenname: erste Zeile vor einer Leerzeile bzw. vor dem ersten Abschnitt (Format „Die Einkaufsliste“) */
    if (erste && hatKategorien && (zeilen[i + 1] === '' || /^\[.+\]$/.test(zeilen[i + 1] || ''))) { erg.liste = z; erste = false; return; }
    erste = false;
    if (EK_ERLEDIGT.test(z)) { erg.abgehakt++; return; }
    let t = z.replace(/^([-*•·▪●–]|☐|\[ \]|\d+[.)])\s+/, '').trim();
    /* „Die Einkaufsliste“ stellt eine Menge voran; bei Mehl ist es die Type („630 Dinkelmehl Type“ → „Dinkelmehl Type 630“) */
    t = t.replace(/^(\d{3,4})\s+(.*\btype)$/i, '$2 $1');
    if (!t || gesehen.has(ekNorm(t))) return;
    gesehen.add(ekNorm(t)); erg.artikel.push({ text: t, kategorie: kat });
  });
  erg.liste = erg.liste || 'Einkauf'; return erg;
}
/* Vergleich mit dem Bestand: neu · schon offen · aus der Liste verschwunden (gekauft?) */
function einkaufPlanen(erg) {
  const offen = S.d.todos.filter(t => t.familie && t.status !== 'erledigt');
  const offenText = new Set(offen.map(t => ekNorm(t.text)));
  const neu = erg.artikel.filter(a => !offenText.has(ekNorm(a.text)));
  const vorhanden = erg.artikel.length - neu.length;
  const imText = new Set(erg.artikel.map(a => ekNorm(a.text)));
  const weg = offen.filter(t => t.einkauf && t.einkauf.liste === erg.liste && !imText.has(ekNorm(t.text)));
  return { neu, vorhanden, weg };
}
function einkaufUebernehmen(erg, plan, gekauftAbhaken) {
  for (const a of plan.neu) S.d.todos.push({ id: neuId('t'), text: a.text, kunde: '', privat: true, familie: true, einkauf: { liste: erg.liste, kategorie: a.kategorie },
    projekt: '', personen: [], zugeteilt: '', dringend: false, frist: '', status: 'offen', angelegt: heuteIso(), angelegtVon: ich(), bilder: [], quelle: 'Einkaufsliste' });
  if (gekauftAbhaken) for (const t of plan.weg) { t.status = 'erledigt'; t.erledigtAm = heuteIso(); t.erledigtVon = 'Einkaufsliste (nicht mehr auf der Liste)'; }
  geaendert(); if (typeof familieBald === 'function') familieBald(); show();
}
async function einkaufDialog(vorgabe) {
  const r = await formDlg('Liste einfügen', `<p>In der Einkaufsliste <b>Liste teilen → Einträge als Text teilen → Kopieren</b>, dann hier einfügen. Jede Zeile wird ein Familien-To-Do 🛒.</p>
    <label class="sima-feld">Text der Liste <span class="sima-pflicht">*</span><textarea class="sima-eingabe" name="text" rows="9" data-pflicht spellcheck="false" placeholder="Supermarkt&#10;&#10;[Obst - Gemüse]&#10;Äpfel&#10;Bananen">${h(vorgabe || '')}</textarea></label>
    <p class="sima-warum"><b>Warum?</b> Die Einkaufsliste hat keine Schnittstelle; ein Text ist der einzige Weg heraus. <b>Wo steht das?</b> SIMA-Standard B2, B5; Entscheidung E23.</p>`,
  [['Abbrechen', null, 'sima-knopf--zweit'], ['Weiter', 'ok']]);
  if (r.knopf !== 'ok') return;
  const erg = einkaufLesen(r.f.text); if (!erg.artikel.length) { meldung('Keine Artikel im Text gefunden.', 'warn'); return; }
  const plan = einkaufPlanen(erg);
  const kats = [...new Set(erg.artikel.map(a => a.kategorie).filter(Boolean))];
  const v = await formDlg('Vorschau: ' + erg.liste, `<p><b>${plan.neu.length}</b> neu · ${plan.vorhanden} schon offen (nicht doppelt)${erg.abgehakt ? ` · ${erg.abgehakt} abgehakt übersprungen` : ''}${kats.length ? ` · ${kats.length} Kategorien` : ''}</p>
    ${plan.neu.length ? `<ul class="todo-ek-liste">${plan.neu.slice(0, 40).map(a => `<li>🛒 ${h(a.text)}${a.kategorie ? ` <small>${h(a.kategorie)}</small>` : ''}</li>`).join('')}${plan.neu.length > 40 ? `<li>… + ${plan.neu.length - 40}</li>` : ''}</ul>` : ''}
    ${plan.weg.length ? `<label class="sima-feld"><span><input type="checkbox" name="gekauft" checked> ${plan.weg.length} Artikel der Liste „${h(erg.liste)}“ stehen nicht mehr darauf – als gekauft abhaken</span><span class="sima-feld__hinweis">${h(plan.weg.slice(0, 8).map(t => t.text).join(', '))}${plan.weg.length > 8 ? ' …' : ''}</span></label>` : ''}`,
  [['Abbrechen', null, 'sima-knopf--zweit'], ['Übernehmen', 'ok']]);
  if (v.knopf !== 'ok') return;
  einkaufUebernehmen(erg, plan, !!v.f.gekauft);
  meldung(`Einkaufsliste „${erg.liste}“: ${plan.neu.length} neu${v.f.gekauft && plan.weg.length ? `, ${plan.weg.length} als gekauft abgehakt` : ''}.`);
}
ACT.einkaufEinfuegen = () => einkaufDialog('');
/* Mehrzeiliger Text in die Schnelleingabe eingefügt → Dialog „Liste einfügen“ (ein Eingabefeld würde die Zeilen zusammenziehen) */
document.addEventListener('paste', e => {
  if (!e.target || e.target.id !== 'schnellText') return;
  const t = (e.clipboardData || window.clipboardData).getData('text') || '';
  if (t.split(/\r?\n/).filter(z => z.trim()).length < 2) return;
  e.preventDefault(); einkaufDialog(t);
});

/* ==== src-familie/f20-ui.js ==== */
/* SIMA TODO Familie – Oberfläche (0.3.3): Schnelleingabe, Listen Familie/Privat, Einkauf, Erledigt, Bearbeiten, Einstellungen.
   Familien-To-Dos gehen über die todo.txt an SIMA TODO (Jürgen) bzw. jede todo.txt-App; private bleiben nur auf diesem iPhone.
   Warum / wo steht das: EN ISO 9241-110:2020 (Aufgabenangemessenheit: eine Zeile genügt); Art. 5 Abs. 1 lit. c DSGVO (nur nötige Angaben). */

/* ---- Schnelleingabe: „familie:“/„privat:“/„einkauf:“ vorn, „!“ = wichtig, „@Name“ = Person, „bis morgen/Freitag/24.12.“ = Frist ---- */
const TAGE = ['sonntag', 'montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag'];
function fristAus(w) {
  const x = w.toLowerCase(); const d = new Date(heuteIso() + 'T12:00:00');
  if (x === 'heute') return heuteIso(d); if (x === 'morgen') { d.setDate(d.getDate() + 1); return heuteIso(d); } if (x === 'übermorgen') { d.setDate(d.getDate() + 2); return heuteIso(d); }
  const t = TAGE.indexOf(x.replace(/^(am|nächsten?)\s*/, '')); if (t >= 0) { do d.setDate(d.getDate() + 1); while (d.getDay() !== t); return heuteIso(d); }
  const m = /^(\d{1,2})\.(\d{1,2})\.?(\d{2,4})?$/.exec(x); if (m) { let j = m[3] ? +m[3] : d.getFullYear(); if (j < 100) j += 2000; const iso = `${j}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`; return !m[3] && iso < heuteIso() ? `${j + 1}${iso.slice(4)}` : iso; }
  return '';
}
function eingabeLesen(roh) {
  let t = ' ' + roh.trim() + ' '; const r = { art: S.d.einstellungen.neuAls, dringend: false, frist: '', personen: [], einkauf: false };
  const vorn = /^\s*(familie|privat|einkauf):\s*/i.exec(t); if (vorn) { const k = vorn[1].toLowerCase(); if (k === 'einkauf') { r.einkauf = true; r.art = 'familie'; } else r.art = k; t = t.slice(vorn[0].length); }
  t = t.replace(/\s!(?=\s)/g, () => { r.dringend = true; return ' '; });
  t = t.replace(/\s@([\wÄÖÜäöüß-]+)/g, (m, p) => { r.personen.push(p); return ' '; });
  t = t.replace(/\sbis\s+(heute|morgen|übermorgen|(?:am\s+|nächsten?\s+)?(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)|\d{1,2}\.\d{1,2}\.?(?:\d{2,4})?)(?=\s)/i, (m, w) => { r.frist = fristAus(w); return ' '; });
  r.text = t.replace(/\s+/g, ' ').trim(); return r;
}
ACT.anlegen = () => {
  const inp = document.getElementById('neuText'); const roh = inp ? inp.value.trim() : '';
  if (!roh) { meldung('Bitte zuerst die Aufgabe eingeben, z. B. „Geschenk für Oma bis Freitag“.', 'warn'); return; }
  const r = eingabeLesen(roh); if (!r.text) return;
  S.d.todos.push({ id: neuId('t'), text: r.text, privat: true, familie: r.art !== 'privat', ...(r.einkauf ? { einkauf: { liste: 'Einkauf', kategorie: '' } } : {}),
    personen: r.personen, dringend: r.dringend, frist: r.frist, status: 'offen', angelegt: heuteIso(), angelegtVon: ich(), bilder: [] });
  geaendert(); show(); meldung(r.art === 'privat' ? 'Privat angelegt (nur auf diesem Gerät).' : 'Für die Familie angelegt' + (S.fam && S.fam.weg ? ' – wird abgeglichen.' : ' (gemeinsame Liste unter Einstellungen verbinden).'));
};
ACT.neuAls = el => { S.d.einstellungen.neuAls = el.dataset.k; geaendert(); show(); };

/* ---- Zeilen ---- */
function zeile(t) {
  const n = t.frist ? tageBis(t.frist) : null; const fk = n === null ? '' : n < 0 ? 'rot' : n <= 1 ? 'gelb' : '';
  return `<div class="fam-zeile ${t.status === 'erledigt' ? 'fam-zeile--erl' : ''}"><button class="fam-haken" data-act="haken" data-id="${t.id}" aria-pressed="${t.status === 'erledigt'}" aria-label="${t.status === 'erledigt' ? 'wieder öffnen' : 'abhaken'}">${t.status === 'erledigt' ? '✓' : '○'}</button>
    <button class="fam-text" data-act="bearbeiten" data-id="${t.id}"><b>${t.dringend ? '! ' : ''}${h(t.text)}</b><small>${t.familie ? '👪 Familie' : '🔒 Privat'}${t.einkauf ? ' · 🛒 ' + h(t.einkauf.kategorie || 'Einkauf') : ''}${t.frist ? ` · <span class="fam-frist" data-art="${fk}">bis ${h(deDatum(t.frist).slice(0, 6))}</span>` : ''}${t.personen && t.personen.length ? ' · @' + h(t.personen.join(', @')) : ''}${t.wiederholung ? ' · ↻ ' + h(WIEDERHOLUNG[t.wiederholung] || '') : ''}</small></button></div>`;
}
const nachFrist = (a, b) => String(a.frist || '9').localeCompare(String(b.frist || '9')) || (b.dringend - a.dringend);
function gruppe(titel, ts) { return ts.length ? `<h2 class="fam-gruppe">${h(titel)} <span class="sima-marke">${ts.length}</span></h2>${ts.sort(nachFrist).map(zeile).join('')}` : ''; }
function kopfHtml() {
  const a = S.d.einstellungen.neuAls;
  return `<div class="fam-neu"><input class="sima-eingabe" id="neuText" placeholder="z. B. Geschenk für Oma bis Freitag @Jürgen" autocomplete="off" spellcheck="true" lang="de-AT" aria-label="Neue Aufgabe">
    <button class="sima-knopf" data-act="anlegen">+ Neu</button></div>
    <div class="sima-chips"><button class="sima-chip" data-act="neuAls" data-k="familie" aria-pressed="${a !== 'privat'}">👪 neu für die Familie</button><button class="sima-chip" data-act="neuAls" data-k="privat" aria-pressed="${a === 'privat'}">🔒 neu privat</button></div>`;
}
ANSICHTEN.offen = () => {
  const offen = S.d.todos.filter(t => t.status !== 'erledigt' && !t.einkauf);
  return kopfHtml() + `<p class="fam-status" id="famStatus">${famStatusHtml()}</p>` + (gruppe('Überfällig', offen.filter(t => t.frist && tageBis(t.frist) < 0)) +
    gruppe('👪 Familie', offen.filter(t => t.familie && !(t.frist && tageBis(t.frist) < 0))) + gruppe('🔒 Privat', offen.filter(t => !t.familie && !(t.frist && tageBis(t.frist) < 0))) || '<div class="sima-leer">Keine offenen Aufgaben. Oben eine Zeile eingeben.</div>');
};
ANSICHTEN.einkauf = () => {
  const ek = S.d.todos.filter(t => t.einkauf && t.status !== 'erledigt'); const kats = [...new Set(ek.map(t => t.einkauf.kategorie || 'Einkauf'))].sort();
  return `<div class="fam-neu"><input class="sima-eingabe" id="neuText" placeholder="z. B. einkauf: Milch" value="einkauf: " autocomplete="off" aria-label="Neuer Einkaufsartikel"><button class="sima-knopf" data-act="anlegen">+ Neu</button></div>
    <div class="sima-reihe"><button class="sima-knopf sima-knopf--zweit sima-knopf--klein" data-act="einkaufEinfuegen">🛒 Liste einfügen</button></div>
    ${kats.map(k => gruppe('🛒 ' + k, ek.filter(t => (t.einkauf.kategorie || 'Einkauf') === k))).join('') || '<div class="sima-leer">Einkaufsliste leer.</div>'}`;
};
ANSICHTEN.erledigt = () => { const e = S.d.todos.filter(t => t.status === 'erledigt').sort((a, b) => String(b.erledigtAm || '').localeCompare(String(a.erledigtAm || ''))).slice(0, 100); return e.length ? `<h2 class="fam-gruppe">Erledigt (letzte 100)</h2>${e.map(zeile).join('')}` : '<div class="sima-leer">Noch nichts erledigt.</div>'; };
ACT.haken = el => {
  const t = S.d.todos.find(x => x.id === el.dataset.id); if (!t) return;
  if (t.status === 'erledigt') { t.status = 'offen'; delete t.erledigtAm; delete t.erledigtVon; } else { t.status = 'erledigt'; t.erledigtAm = heuteIso(); t.erledigtVon = ich(); nachErledigt(t); }
  geaendert(); show();
};
ACT.bearbeiten = async el => {
  const t = S.d.todos.find(x => x.id === el.dataset.id); if (!t) return;
  const r = await formDlg('Aufgabe bearbeiten', `<label class="sima-feld">Aufgabe <span class="sima-pflicht">*</span><input class="sima-eingabe" name="text" data-pflicht value="${h(t.text)}" spellcheck="true" lang="de-AT"></label>
    <div class="sima-chips"><label class="todo-wahl"><input type="radio" name="art" value="familie" ${t.familie ? 'checked' : ''}> 👪 Familie (wird geteilt)</label><label class="todo-wahl"><input type="radio" name="art" value="privat" ${t.familie ? '' : 'checked'}> 🔒 Privat (nur hier)</label></div>
    <label class="sima-feld">Frist<input class="sima-eingabe" type="date" name="frist" value="${h(t.frist || '')}"></label>
    <label class="sima-feld"><span><input type="checkbox" name="dringend" ${t.dringend ? 'checked' : ''}> ! wichtig</span></label>
    <label class="sima-feld">Personen (mit Komma)<input class="sima-eingabe" name="personen" value="${h((t.personen || []).join(', '))}"></label>
    <label class="sima-feld">Wiederholung<select class="sima-eingabe" name="wiederholung">${Object.entries(WIEDERHOLUNG).map(([k, v]) => `<option value="${k}" ${k === (t.wiederholung || '') ? 'selected' : ''}>${h(v)}</option>`).join('')}</select></label>
    <label class="sima-feld"><span><input type="checkbox" name="einkauf" ${t.einkauf ? 'checked' : ''}> 🛒 Einkaufsartikel</span></label>
    <label class="sima-feld">Kategorie (Einkauf)<input class="sima-eingabe" name="kategorie" value="${h(t.einkauf ? t.einkauf.kategorie : '')}"></label>
    <label class="sima-feld">Notiz<textarea class="sima-eingabe" name="notiz" rows="3" spellcheck="true" lang="de-AT">${h(t.notiz || '')}</textarea></label>`,
  [['Löschen', 'loeschen', 'sima-knopf--zweit'], ['Abbrechen', null, 'sima-knopf--zweit'], ['Speichern', 'ok']]);
  if (r.knopf === 'loeschen') { if (await confirmDlg('Löschen', `„${t.text}“ löschen? Eine Familien-Aufgabe verschwindet beim nächsten Abgleich auch aus der gemeinsamen Liste.`)) { S.d.todos = S.d.todos.filter(x => x !== t); geaendert(); show(); } return; }
  if (r.knopf !== 'ok') return;
  t.text = r.f.text.trim(); t.familie = r.f.art !== 'privat'; t.frist = r.f.frist || ''; t.dringend = !!r.f.dringend; t.wiederholung = r.f.wiederholung || ''; t.notiz = r.f.notiz || '';
  t.personen = r.f.personen.split(',').map(x => x.trim()).filter(Boolean);
  if (r.f.einkauf) t.einkauf = { liste: (t.einkauf && t.einkauf.liste) || 'Einkauf', kategorie: r.f.kategorie.trim() }; else delete t.einkauf;
  if (t.familie) delete t.famRaus; geaendert(); show();
};
ACT.einkaufEinfuegen = () => einkaufDialog('');
ACT.famJetzt = () => familieAbgleichen(false);

/* ---- Einstellungen ---- */
ANSICHTEN.einstellungen = () => {
  const e = S.d.einstellungen;
  return `<div class="sima-karte"><h2>Ich</h2><label class="sima-feld">Mein Name <span class="sima-pflicht">*</span><input class="sima-eingabe" id="einstIch" value="${h(ich())}" placeholder="z. B. Maria" data-pflicht></label>
      <p class="sima-klein">Steht bei „erledigt von“. <b>Warum Pflicht?</b> Damit beide sehen, wer abgehakt hat.</p></div>
    <div class="sima-karte"><h2>Gemeinsame Liste (OneDrive)</h2><p id="famStatus">${famStatusHtml()}</p>${grStatusHtml()}
      <label class="sima-feld">Anwendungs-ID (von Jürgen)<input class="sima-eingabe" id="einstClient" value="${h(e.graphClientId)}" placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" spellcheck="false" autocomplete="off"></label>
      <label class="sima-feld">Freigabelink der todo.txt (von Jürgen)<input class="sima-eingabe" id="einstLink" value="${h(e.graphLink)}" placeholder="https://1drv.ms/t/…" spellcheck="false" autocomplete="off"></label>
      <div class="sima-reihe"><button class="sima-knopf" data-act="grAnmelden">Mit Microsoft anmelden</button><button class="sima-knopf sima-knopf--zweit" data-act="famJetzt">Jetzt abgleichen</button><button class="sima-knopf sima-knopf--zweit" data-act="grAbmelden">Abmelden</button></div>
      <details class="sima-hilfe" ${S.notOffen ? 'open' : ''}><summary>Notlösung ohne Anmeldung</summary><p>todo.txt aus der Dateien-App laden, danach über „Speichern“ in OneDrive zurücklegen (ersetzen).</p>
        <div class="sima-reihe"><label class="sima-knopf sima-knopf--zweit">todo.txt laden<input type="file" accept=".txt,text/plain" id="famDateiLaden" hidden></label><button class="sima-knopf sima-knopf--zweit" data-act="famDateiSpeichern">todo.txt speichern</button></div></details></div>
    <div class="sima-karte"><h2>Sicherung</h2><div class="sima-reihe"><button class="sima-knopf sima-knopf--zweit" data-act="sichern">Daten sichern (Datei)</button><label class="sima-knopf sima-knopf--zweit">Sicherung zurückholen<input type="file" accept=".json,application/json" id="sicherungLaden" hidden></label></div>
      <p class="sima-klein">Private Aufgaben gibt es nur auf diesem Gerät – darum ab und zu sichern.</p></div>
    <div class="sima-karte"><h2>Datenschutz</h2><p>Die App läuft im Browser dieses iPhones und speichert hier. Familien-Aufgaben stehen zusätzlich in der gemeinsamen todo.txt im OneDrive; private nie. Die App sendet nichts an die SIMA OG oder Dritte – nur an Microsoft, wenn Sie sich anmelden (Abgleich der todo.txt).</p>
      <p class="sima-klein">Wo steht das? Art. 2 Abs. 2 lit. c DSGVO (familiäre Tätigkeit). Version ${h(APP_VERSION)} vom ${h(APP_DATUM)}.</p></div>`;
};
document.addEventListener('change', async e => {
  const el = e.target; const ein = S.d.einstellungen;
  if (el.id === 'einstIch') { S.d.ich = el.value.trim(); geaendert(); }
  else if (el.id === 'einstClient') { ein.graphClientId = el.value.trim(); geaendert(); }
  else if (el.id === 'einstLink') { ein.graphLink = el.value.trim(); geaendert(); }
  else if (el.id === 'famDateiLaden' && el.files[0]) { await famDateiLaden(await el.files[0].text()); el.value = ''; }
  else if (el.id === 'sicherungLaden' && el.files[0]) { await sicherungLaden(await el.files[0].text()); el.value = ''; }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'neuText') { e.preventDefault(); ACT.anlegen(); } });

/* ---- Sicherung (Standard B4): JSON mit allen Aufgaben; Zurückholen ergänzt nur Fehlendes (nie überschreiben, B2) ---- */
function dateiGeben(name, text, typ) {
  const f = new File([text], name, { type: typ });
  if (navigator.canShare && navigator.canShare({ files: [f] })) return navigator.share({ files: [f], title: name }).catch(() => { });
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}
ACT.sichern = () => dateiGeben(`SIMA_TODO_Familie_Sicherung_${heuteIso()}.json`, JSON.stringify(S.d, null, 1), 'application/json');
async function sicherungLaden(text) {
  let d; try { d = JSON.parse(text); } catch (_) { meldung('Das ist keine Sicherung von SIMA TODO Familie.', 'fehler'); return; }
  if (!d || d.format !== 'sima-todo-familie' || !Array.isArray(d.todos)) { meldung('Das ist keine Sicherung von SIMA TODO Familie.', 'fehler'); return; }
  const da = new Set(S.d.todos.map(t => t.id)); const neu = d.todos.filter(t => !da.has(t.id)); S.d.todos.push(...neu);
  geaendert(); show(); meldung(`${neu.length} Aufgaben aus der Sicherung ergänzt, vorhandene unverändert.`);
}

/* ==== src-familie/f30-graph.js ==== */
/* SIMA TODO Familie – Abgleich der todo.txt über Microsoft Graph (0.3.3, Entscheidung E24) und Notlösung über die Dateien-App.
   Ablauf: einmal „Mit Microsoft anmelden“ (eigenes Microsoft-Konto, Anmeldeseite von Microsoft – das Passwort sieht die App nie),
   Berechtigungscode mit PKCE (RFC 7636) gegen Zugriffs- und Erneuerungsschlüssel tauschen, die todo.txt über ihren Freigabelink öffnen
   (GET /shares/{id}/driveItem), lesen über die Download-Adresse, schreiben mit If-Match (eTag) – hat jemand anderer inzwischen gespeichert,
   lehnt OneDrive ab (412) und der nächste Abgleich führt beide Stände zusammen (63-familie.js). Schlüssel nur in diesem Browser (IndexedDB).
   Microsoft erneuert Schlüssel von Web-Apps höchstens 24 Stunden lang; danach meldet die App „neu anmelden“ und versucht es beim Start
   einmal ohne Eingabe (prompt=none), solange die Microsoft-Sitzung im Browser besteht.
   Warum / wo steht das: OAuth 2.0 Autorisierungscode mit PKCE (RFC 6749, RFC 7636; Microsoft identity platform, SPA); kleinste nötige
   Rechte: Files.ReadWrite.All (Datei eines anderen Kontos über Freigabelink), offline_access, User.Read; Art. 32 DSGVO (kein Passwort in der App). */

const GR = { SCOPE: 'Files.ReadWrite.All offline_access User.Read', GRAPH: 'https://graph.microsoft.com/v1.0', LOGIN: 'https://login.microsoftonline.com/' };
let grStand = null;   // { access, exp, refresh, rexp, ziel: {link, drive, item}, etag, name }
const grCfg = () => ({ client: S.d.einstellungen.graphClientId, link: S.d.einstellungen.graphLink, konto: S.d.einstellungen.graphKonto || 'consumers' });
const grRueck = () => location.origin + location.pathname;
async function grLaden() { if (!grStand) grStand = (await todoGet('graph').catch(() => null)) || {}; return grStand; }
async function grSpeichern() { await todoPut('graph', grStand); }
const b64url = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function grZufall(n) { const a = new Uint8Array(n); crypto.getRandomValues(a); return b64url(a); }

/* ---- Anmeldung (Weiterleitung zu Microsoft und zurück) ---- */
async function grAnmelden(ohneEingabe) {
  const c = grCfg(); if (!c.client || !c.link) { meldung('Bitte zuerst Anwendungs-ID und Freigabelink eintragen (bekommen Sie von Jürgen).', 'warn'); return; }
  const verifier = grZufall(48); const state = grZufall(16);
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  sessionStorage.setItem('grPkce', JSON.stringify({ verifier, state }));
  const q = new URLSearchParams({ client_id: c.client, response_type: 'code', redirect_uri: grRueck(), response_mode: 'query', scope: GR.SCOPE, state, code_challenge: challenge, code_challenge_method: 'S256', ...(ohneEingabe ? { prompt: 'none' } : {}) });
  location.assign(`${GR.LOGIN}${c.konto}/oauth2/v2.0/authorize?${q}`);
}
async function grTokenHolen(daten) {
  const c = grCfg();
  const r = await fetch(`${GR.LOGIN}${c.konto}/oauth2/v2.0/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: c.client, scope: GR.SCOPE, ...daten }) });
  const j = await r.json().catch(() => ({})); if (!r.ok || !j.access_token) throw new Error(j.error_description ? j.error_description.split('\r\n')[0] : 'Anmeldung fehlgeschlagen (' + r.status + ')');
  await grLaden(); grStand.access = j.access_token; grStand.exp = Date.now() + (j.expires_in || 3600) * 1000;
  if (j.refresh_token) { grStand.refresh = j.refresh_token; grStand.rexp = Date.now() + 23 * 3600 * 1000; }
  await grSpeichern();
}
/* Rückkehr von Microsoft: ?code=…&state=… bzw. ?error=… – beim Start aufgerufen */
async function grRueckkehr() {
  const p = new URLSearchParams(location.search); if (!p.has('code') && !p.has('error')) return false;
  const pk = JSON.parse(sessionStorage.getItem('grPkce') || '{}'); sessionStorage.removeItem('grPkce'); history.replaceState(null, '', grRueck());
  if (p.has('error')) { if (!/login_required|interaction_required|consent_required/.test(p.get('error'))) meldung('Microsoft-Anmeldung: ' + (p.get('error_description') || p.get('error')), 'fehler'); return false; }
  if (!pk.state || pk.state !== p.get('state')) { meldung('Anmeldung abgebrochen (Prüfwert stimmt nicht).', 'fehler'); return false; }
  try { await grTokenHolen({ grant_type: 'authorization_code', code: p.get('code'), redirect_uri: grRueck(), code_verifier: pk.verifier }); }
  catch (e) { meldung('Microsoft-Anmeldung: ' + e.message, 'fehler'); return false; }
  await famGeraet(); S.fam.weg = 'graph'; S.fam.basis = {}; await famGeraetSpeichern(); meldung('Angemeldet – die gemeinsame Liste wird abgeglichen.');
  return true;
}
async function grZugriff() {
  await grLaden();
  if (grStand.access && grStand.exp - 60000 > Date.now()) return grStand.access;
  if (grStand.refresh && grStand.rexp > Date.now()) { await grTokenHolen({ grant_type: 'refresh_token', refresh_token: grStand.refresh }); return grStand.access; }
  throw new Error('Bitte neu mit Microsoft anmelden (Einstellungen).');
}
async function grFetch(pfad, opt = {}) {
  const r = await fetch(pfad.startsWith('http') ? pfad : GR.GRAPH + pfad, { ...opt, headers: { ...(opt.headers || {}), Authorization: 'Bearer ' + await grZugriff() } });
  if (r.status === 401 && grStand.refresh) { grStand.exp = 0; return fetch(pfad.startsWith('http') ? pfad : GR.GRAPH + pfad, { ...opt, headers: { ...(opt.headers || {}), Authorization: 'Bearer ' + await grZugriff() } }); }
  return r;
}
/* Freigabelink → Laufwerk und Datei (einmal, danach gemerkt) */
async function grZiel() {
  const link = grCfg().link; if (grStand.ziel && grStand.ziel.link === link) return grStand.ziel;
  const r = await grFetch('/shares/u!' + b64url(new TextEncoder().encode(link)) + '/driveItem');
  if (!r.ok) throw new Error(r.status === 403 || r.status === 404 ? 'Kein Zugriff auf die todo.txt – Freigabelink und Freigabe (Bearbeiten) prüfen.' : 'Freigabelink nicht lesbar (' + r.status + ')');
  const j = await r.json(); if (!/\.txt$/i.test(j.name || '')) throw new Error('Der Freigabelink zeigt nicht auf eine .txt-Datei.');
  grStand.ziel = { link, drive: j.parentReference.driveId, item: j.id }; grStand.name = j.name; await grSpeichern(); return grStand.ziel;
}
window.SimaGraph = {
  bereit: () => !!(grStand && grStand.refresh && grStand.rexp > Date.now() && grCfg().client && grCfg().link),
  lesen: async () => {
    const z = await grZiel(); const r = await grFetch(`/drives/${z.drive}/items/${z.item}`);
    if (!r.ok) throw new Error('todo.txt nicht lesbar (' + r.status + ')');
    const j = await r.json(); grStand.etag = j.eTag; const dl = j['@microsoft.graph.downloadUrl'];
    if (!dl) throw new Error('OneDrive liefert keine Download-Adresse.');
    const t = await fetch(dl); if (!t.ok) throw new Error('todo.txt nicht lesbar (' + t.status + ')'); return t.text();
  },
  schreiben: async text => {
    const z = await grZiel();
    const r = await grFetch(`/drives/${z.drive}/items/${z.item}/content`, { method: 'PUT', headers: { 'Content-Type': 'text/plain; charset=utf-8', ...(grStand.etag ? { 'If-Match': grStand.etag } : {}) }, body: text });
    if (r.status === 412) throw new Error('Die Liste wurde gerade woanders geändert – der nächste Abgleich führt beides zusammen.');
    if (!r.ok) throw new Error('Speichern in OneDrive fehlgeschlagen (' + r.status + ')');
    const j = await r.json().catch(() => ({})); grStand.etag = j.eTag || ''; await grSpeichern();
  }
};
function grStatusHtml() {
  const g = grStand || {}; const angemeldet = g.refresh && g.rexp > Date.now();
  return `<p class="sima-klein">${angemeldet ? `Microsoft-Anmeldung gültig bis ${h(new Date(g.rexp).toLocaleString('de-AT', { dateStyle: 'short', timeStyle: 'short' }))}${g.name ? ' · Datei ' + h(g.name) : ''}` : 'Nicht mit Microsoft angemeldet.'}</p>`;
}
/* Beim Start: Rückkehr verarbeiten; abgelaufene Anmeldung einmal je Sitzung ohne Eingabe erneuern */
async function grStart() {
  await grLaden(); const zurueck = await grRueckkehr();
  const c = grCfg();
  if (!zurueck && c.client && c.link && S.fam && S.fam.weg === 'graph' && !window.SimaGraph.bereit() && !sessionStorage.getItem('grStill') && navigator.onLine) {
    sessionStorage.setItem('grStill', '1'); await grAnmelden(true); return 'weiter';
  }
  return zurueck;
}
ACT.grAnmelden = () => { sessionStorage.removeItem('grStill'); grAnmelden(false); };
ACT.grAbmelden = async () => {
  if (!(await confirmDlg('Abmelden', 'Danach gleicht dieses iPhone nicht mehr ab, bis Sie sich wieder anmelden. Die Aufgaben hier bleiben erhalten.'))) return;
  grStand = {}; await grSpeichern(); await famGeraet(); S.fam.weg = ''; S.fam.basis = {}; await famGeraetSpeichern(); show(); meldung('Abgemeldet. Die Aufgaben auf diesem Gerät bleiben erhalten.');
};

/* ---- Notlösung: todo.txt über die Dateien-App laden und wieder speichern ----
   Basis = Stand der zuletzt GELADENEN Datei (nicht des Gespeicherten – ob gespeichert wurde, erfährt die App nicht). */
async function famDateiLaden(text) {
  await famGeraet(); S.notOffen = true; S.fam.basis = S.fam.manuellBasis || {};
  const { erg } = famAbgleichRechnen(text);
  const basis = {}; for (const z of String(text).split(/\r?\n/)) { const e = famZeileLesen(z); if (e && e.fid) basis[e.fid] = famKanon(e); }
  S.fam.manuellBasis = basis; S.fam.basis = basis; S.fam.manuellText = text; S.fam.zuletzt = new Date().toISOString(); await famGeraetSpeichern();
  geaendert(); show(); meldung(`todo.txt geladen: ${erg.neu} neu, ${erg.geaendert} geändert, ${erg.erledigt} erledigt. Zum Zurücklegen „todo.txt speichern“.`);
}
ACT.famDateiSpeichern = async () => {
  await famGeraet(); const vorher = JSON.stringify(S.fam.manuellBasis || {}); S.fam.basis = JSON.parse(vorher);
  const { text } = famAbgleichRechnen(S.fam.manuellText || '');
  S.fam.basis = JSON.parse(vorher); await famGeraetSpeichern(); geaendert();
  dateiGeben('todo.txt', text, 'text/plain');
  meldung('In der Dateien-App den OneDrive-Ordner wählen und die vorhandene todo.txt ersetzen.');
};

/* ==== src-familie/f90-start.js ==== */
/* SIMA TODO Familie – Start (0.3.3): Daten laden, Microsoft-Rückkehr verarbeiten, Familien-Abgleich starten, Offline-Zwischenspeicher
   (Service Worker) anmelden. Warum: Die App muss am iPhone auch ohne Netz starten (SIMA-Standard A1) und nach der Anmeldung selbst abgleichen. */
(async () => {
  try {
    await laden(); await famGeraet();
    const r = await grStart(); if (r === 'weiter') return;   // Weiterleitung zur stillen Microsoft-Anmeldung läuft
    show(S.d.ich ? 'offen' : 'einstellungen');
    if (!S.d.ich) meldung('Willkommen! Bitte zuerst den eigenen Namen eintragen.');
    await familieStart();
  } catch (e) { meldung('Start fehlgeschlagen: ' + e.message, 'fehler'); }
  document.documentElement.dataset.bereit = '1';
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
})();
