// De regels-playground: leidt stap voor stap door de voorbeelden in
// voorbeelden/voorbeelden.json. Elk voorbeeld past een regel (Logisch Nederlands)
// toe op een aanvraag en een dossier (TriG), met dezelfde eyemind-opdrachtregel
// als in een terminal, maar met bestanden uit het geheugen. Dezelfde regel in
// Notation3 en SPARQL 1.2 RL draait ernaast, om na te gaan dat ze dezelfde uitkomst
// geeft. RegelSpraak en IBM ODM staan er als ontwerp, zonder uitvoering.
import { main } from 'eyemind/cli';
import { voorbeelden, gemeenschappelijkN3, gemeenschappelijkSrl } from 'regels:voorbeelden';
import { scenarios, uitkomstenUitRdf } from '../scripts/ln-naar-turtle.js';
import { dossierNaarTurtle } from '../scripts/dossier-naar-turtle.js';

const CodeMirror = window.CodeMirror;
const $ = (id) => document.getElementById(id);

// --- Een eenvoudige CodeMirror-modus voor Logisch Nederlands ---------------
const LN_KEYWORDS = new Set(['als', 'en', 'of', 'omdat', 'het', 'is', 'niet', 'zo', 'dat', 'de', 'een', 'welk', 'welke',
  'bevat', 'scenario', 'vraag', 'regel', 'met', 'herkomst', 'vergelijk', 'verwacht', 'antwoorden', 'sjablonen', 'prefixen', 'kennisbank', 'zijn']);
CodeMirror.defineMode('ln', () => ({
  token(stream) {
    if (stream.match(/^%.*/)) return 'comment';
    if (stream.match(/^"(?:[^"\\]|\\.)*"/)) return 'string';
    if (stream.match(/^[A-Za-z][\w-]*:[\w-]+/)) return 'variable-3';
    const word = stream.match(/^[A-Za-zÀ-ÿ][\wÀ-ÿ-]*/);
    if (word) return LN_KEYWORDS.has(word[0]) ? 'ln-kw' : null;
    if (stream.match(/^\d{4}-\d{2}-\d{2}\b/) || stream.match(/^\d+(\.\d+)?\b/)) return 'number';
    stream.next();
    return null;
  },
}));

// --- Een eenvoudige CodeMirror-modus voor Notation3 --------------------------
const N3_KEYWORDS = new Set(['@prefix', '@base', 'a', 'true', 'false']);
CodeMirror.defineMode('n3', () => ({
  token(stream) {
    if (stream.match(/^#.*/)) return 'comment';
    if (stream.match(/^"(?:[^"\\]|\\.)*"(?:\^\^\S+|@[\w-]+)?/)) return 'string';
    if (stream.match(/^<[^>\s]*>/)) return 'atom';
    if (stream.match(/^\?[\w-]+/)) return 'n3-var';
    if (stream.match(/^(=>|<=)/)) return 'n3-arrow';
    if (stream.match(/^_:[\w-]+/)) return 'variable-3';
    const name = stream.match(/^@?[A-Za-z][\w-]*(?::[\w.-]*[\w-])?/);
    if (name) {
      if (N3_KEYWORDS.has(name[0])) return 'meta';
      return name[0].includes(':') ? 'keyword' : null;
    }
    if (stream.match(/^-?\d+(\.\d+)?/)) return 'number';
    stream.next();
    return null;
  },
}));


// --- Eenvoudige CodeMirror-modi voor SPARQL-RL, RegelSpraak en IBM ODM BAL ----
function woordModus({ commentaar, sleutelwoorden, extra = () => null, hoofdletterongevoelig = false }) {
  return () => ({
    token(stream) {
      if (stream.match(commentaar)) return 'comment';
      const eigen = extra(stream);
      if (eigen) return eigen;
      if (stream.match(/^"(?:[^"\\]|\\.)*"(?:\^\^\S+|@[\w-]+)?/)) return 'string';
      if (stream.match(/^<[^>\s]*>/)) return 'atom';
      if (stream.match(/^[A-Za-z][\w-]*:[\w.-]*[\w-]/)) return 'keyword';
      const woord = stream.match(/^[A-Za-zÀ-ÿ][\wÀ-ÿ-]*/);
      if (woord) return sleutelwoorden.has(hoofdletterongevoelig ? woord[0].toUpperCase() : woord[0]) ? 'ln-kw' : null;
      if (stream.match(/^-?\d+(\.\d+)?/)) return 'number';
      stream.next();
      return null;
    },
  });
}
CodeMirror.defineMode('srl', woordModus({
  commentaar: /^#.*/,
  sleutelwoorden: new Set(['PREFIX', 'BASE', 'IMPORTS', 'DATA', 'RULE', 'WHERE', 'NOT', 'FILTER', 'SET', 'GROUP', 'BY', 'TRUE', 'FALSE']),
  hoofdletterongevoelig: true,
  extra: (stream) => (stream.match(/^\?[\w-]+/) ? 'n3-var' : stream.match(/^(<<\(|\)>>)/) ? 'n3-arrow' : null),
}));
CodeMirror.defineMode('rgs', woordModus({
  commentaar: /^\/\/.*/,
  sleutelwoorden: new Set(['Objecttype', 'Regel', 'geldig', 'vanaf', 'indien', 'Een', 'een', 'is', 'heeft', 'aan', 'alle', 'ten', 'minste', 'van', 'de', 'volgende', 'voorwaarden', 'voldoet', 'kenmerk', 'Numeriek', 'Scenario', 'Gegeven', 'Met', 'als', 'verwacht', 'resultaat']),
}));
CodeMirror.defineMode('bal', woordModus({
  commentaar: /^\/\/.*/,
  sleutelwoorden: new Set(['definitions', 'if', 'then', 'else', 'set', 'to', 'add', 'where', 'and', 'or', 'is', 'not', 'the', 'of', 'a', 'an', 'in', 'this', 'all', 'following', 'conditions', 'are', 'true', 'there', 'at', 'least', 'one', 'every', 'between', 'contain', 'do', 'number', 'elements', 'equals', 'null', 'for', 'one', 'with']),
  extra: (stream) => (stream.match(/^'[^']*'/) ? 'variable-3' : null),
}));

const editor = (id, mode, readOnly = false, lineNumbers = !readOnly) => CodeMirror($(id), {
  mode, readOnly, theme: 'pietercolpaert', lineNumbers, lineWrapping: true, viewportMargin: Infinity,
});
// De beschrijving (stap 1) en de uitdrukkingen (stap 2, in tabbladen): altijd zichtbaar, alleen lezen.
const rdfEditor = editor('rdf-editor', 'turtle', true, true);
const ed = Object.fromEntries([
  ['ln', 'ln'], ['n3', 'n3'], ['n3-gedeeld', 'n3'], ['srl', 'srl'], ['srl-gedeeld', 'srl'], ['rgs', 'rgs'], ['bal', 'bal'],
].map(([id, mode]) => [id, editor(`${id}-editor`, mode, true, true)]));
ed['n3-gedeeld'].setValue(gemeenschappelijkN3);
ed['srl-gedeeld'].setValue(gemeenschappelijkSrl);
const tabEditors = {
  'paneel-ln': [ed.ln], 'paneel-n3': [ed.n3, ed['n3-gedeeld']], 'paneel-srl': [ed.srl, ed['srl-gedeeld']],
  'paneel-rgs': [ed.rgs], 'paneel-bal': [ed.bal],
};
const dossierEditor = editor('dossier-editor', 'turtle');
const aanvraagEditor = editor('aanvraag-editor', 'ln');
const beslissingEditor = editor('beslissing-editor', 'ln', true);
const uitlegEditor = editor('uitleg-editor', 'ln', true);

// --- eyemind met bestanden uit het geheugen ---------------------------------
// De bestandsnamen verschijnen in de uitleg: een blank node geldt binnen één bestand.
function eyemind(args, files) {
  let out = '';
  let err = '';
  const io = {
    readFile(path) {
      if (!(path in files)) throw new Error(`onbekend bestand ${path}`);
      return files[path];
    },
    readDocument() { throw new Error('de playground haalt geen documenten van het web'); },
    fileIri: (path) => `urn:playground:${path}`,
    checkSyntax() {},
    stdout: (text) => { out += text; },
    stderr: (text) => { err += text; },
    stdin: () => '',
  };
  const code = main(args, io);
  return { code, out, err };
}

// --- Inline Markdown uit het manifest: `code` en *nadruk*, als veilige DOM ---
function inline(target, text) {
  target.replaceChildren();
  for (const part of (text ?? '').split(/(`[^`]+`|\*[^*]+\*)/)) {
    if (!part) continue;
    if (part.startsWith('`')) {
      const code = document.createElement('code');
      code.textContent = part.slice(1, -1);
      target.append(code);
    } else if (part.startsWith('*')) {
      const em = document.createElement('em');
      em.textContent = part.slice(1, -1);
      target.append(em);
    } else target.append(part);
  }
}

// De antwoorden op één vraag, zonder slotpunt.
function antwoorden(output, vraag) {
  const lines = output.split('\n');
  const start = lines.findIndex((line) => line.startsWith(`% vraag ${vraag}`));
  if (start < 0) return [];
  const found = [];
  for (const line of lines.slice(start + 1)) {
    if (!line.trim() || line.startsWith('% vraag')) break;
    if (!line.startsWith('%')) found.push(line.replace(/\.$/, ''));
  }
  return found;
}

function badge(target, text, kind) {
  const span = document.createElement('span');
  span.className = `badge ${kind}`;
  span.textContent = text;
  target.append(span);
}

function setStatus(text, kind = '') {
  $('status').textContent = text;
  $('status').className = kind;
}

// --- Een voorbeeld tonen en uitvoeren -------------------------------------
let current = 0;

function bestandsnaam(pad) {
  return pad.split('/').pop();
}

function toon(index) {
  current = index;
  const v = voorbeelden[index];
  $('example').value = v.id;
  inline($('example-description'), v.samenvatting);
  $('example-facts').replaceChildren(...[
    ['regel', v.regel],
    ['vraag', v.vraag],
    ['verwacht', v.verwacht.length ? 'in aanmerking' : 'niet in aanmerking'],
  ].map(([k, val]) => {
    const li = document.createElement('li');
    const strong = document.createElement('strong');
    strong.textContent = `${k}: `;
    li.append(strong, val);
    return li;
  }));
  $('prev').disabled = index === 0;
  $('next').disabled = index === voorbeelden.length - 1;
  inline($('note-dossier'), v.stappen.dossier);
  inline($('note-aanvraag'), v.stappen.aanvraag);
  inline($('note-beslissing'), v.stappen.beslissing);
  $('regel-hint').textContent = bestandsnaam(v.regel).replace(/\.le$/, '');
  for (const [id, pad] of [['link-ln', v.regel], ['link-n3', v.n3], ['link-n3-gedeeld', 'regels/gemeenschappelijk.n3'],
    ['link-srl', v.srl], ['link-srl-gedeeld', 'regels/gemeenschappelijk.srl'], ['link-rgs', v.rgs], ['link-bal', v.bal], ['link-dossier', v.dossier]]) {
    $(id).textContent = bestandsnaam(pad);
    $(id).href = `../${pad}`;
  }
  rdfEditor.setValue(v.beschrijvingTekst);
  ed.ln.setValue(v.regelTekst);
  ed.n3.setValue(v.n3Tekst);
  ed.srl.setValue(v.srlTekst);
  ed.rgs.setValue(v.rgsTekst);
  ed.bal.setValue(v.balTekst);
  dossierEditor.setValue(v.dossierTekst);
  aanvraagEditor.setValue(v.aanvraagTekst);
  $('code-cli').textContent = [
    'npm install --global eyemind',
    `eyemind ${v.regel} ${v.aanvraag} ${v.dossier}`,
    `eyemind --explain ${v.regel} ${v.aanvraag} ${v.dossier}`,
    `eyemind --proof ${v.regel} ${v.aanvraag} ${v.dossier} > bewijs.js`,
    `eyemind --check-proof bewijs.js ${v.regel} ${v.aanvraag} ${v.dossier}`,
    '# dezelfde regel in Notation3 en SPARQL-RL, vergeleken met Logisch Nederlands op alle voorbeelden',
    'node scripts/vergelijk-regeltalen.js',
  ].join('\n');
  if (history.replaceState) history.replaceState(null, '', `#${v.id}`);
  beslis();
}

function beslis() {
  const v = voorbeelden[current];
  const regel = bestandsnaam(v.regel);
  const files = {
    [regel]: v.regelTekst,
    'aanvraag.le': aanvraagEditor.getValue(),
    'dossier.trig': dossierEditor.getValue(),
  };
  const inputs = [regel, 'aanvraag.le', 'dossier.trig'];
  setStatus('Bezig met beslissen…', 'busy');
  // Even wachten zodat de status getekend wordt voor de berekening start.
  setTimeout(() => {
    try {
      const antwoord = eyemind(inputs, files);
      if (antwoord.code !== 0) throw new Error(antwoord.err.trim() || 'eyemind gaf een fout');
      beslissingEditor.setValue(antwoord.out.trim());
      const toegekend = antwoorden(antwoord.out, v.vraag);
      $('outcome').replaceChildren();
      if (toegekend.length) toegekend.forEach((zin) => badge($('outcome'), `✔ ${zin}`, 'toegekend'));
      else badge($('outcome'), '✘ geen toekenning', 'geweigerd');
      $('beslissing-hint').textContent = `vraag "${v.vraag}" en de andere vragen van de regel`;

      vergelijkMetAndereTalen(v, antwoord.out, files);

      const uitleg = eyemind(['--explain', ...inputs], files);
      uitlegEditor.setValue((uitleg.out || uitleg.err).trim());

      const bewijs = eyemind(['--proof', ...inputs], files);
      const controle = eyemind(['--check-proof', 'bewijs.js', ...inputs], { ...files, 'bewijs.js': bewijs.out });
      const verdict = controle.out.trim().split('\n').pop() ?? '';
      $('proof-outcome').replaceChildren();
      if (controle.code === 0 && verdict === "verdict('checked')") badge($('proof-outcome'), `✔ ${verdict}`, 'gecontroleerd');
      else badge($('proof-outcome'), `✘ ${verdict || controle.err.trim() || 'niet gecontroleerd'}`, 'niet-gecontroleerd');
      $('proof-code').firstElementChild.textContent = bewijs.out;
      $('proof-size').textContent = `(${(bewijs.out.length / 1024).toFixed(1)} kB)`;

      document.querySelector('.layout').classList.remove('stale');
      setStatus(`${v.titel}: ${toegekend.length ? 'in aanmerking' : 'niet in aanmerking'}${JSON.stringify(toegekend.sort()) === JSON.stringify([...v.verwacht].sort()) ? '' : ' (anders dan in het oorspronkelijke voorbeeld)'}.`);
    } catch (error) {
      document.querySelector('.layout').classList.add('stale');
      setStatus(`${error.message} De resultaten hieronder komen van de laatste geslaagde uitvoering.`, 'error');
    }
  }, 20);
}

// --- Dezelfde aanvraag met de regel in Notation3 en SPARQL 1.2 RL ----------------
// De aanvraag (een LN-scenario) wordt Turtle; voor SPARQL-RL wordt het dossier één graaf
// met triple terms. De uitkomst per aanvraag moet in elke taal dezelfde zijn.
function vergelijkMetAndereTalen(v, lnUitvoer, files) {
  const doel = $('talen-outcome');
  doel.replaceChildren();
  const ln = new Map();
  for (const zin of antwoorden(lnUitvoer, 'uitkomst')) {
    const m = zin.match(/^ex:(\S+) van \S+ onder \S+ heeft als uitkomst (\S+)$/);
    if (m) ln.set(m[1], m[2]);
  }
  let turtle;
  let dossierTtl;
  try {
    turtle = [...scenarios(files['aanvraag.le']).values()].join('\n');
    dossierTtl = dossierNaarTurtle(files['dossier.trig']);
  } catch (error) {
    badge(doel, `N3 en SPARQL-RL: niet om te zetten (${error.message})`, 'niet-gecontroleerd');
    return;
  }
  const n3Bestand = bestandsnaam(v.n3);
  const srlBestand = bestandsnaam(v.srl);
  const talen = {
    'Notation3': () => eyemind(['gemeenschappelijk.n3', n3Bestand, 'aanvraag.ttl', 'dossier.trig'],
      { 'gemeenschappelijk.n3': gemeenschappelijkN3, [n3Bestand]: v.n3Tekst, 'aanvraag.ttl': turtle, 'dossier.trig': files['dossier.trig'] }),
    // In de browser wordt de import van de gedeelde logica ingevoegd.
    'SPARQL-RL': () => eyemind([srlBestand, 'aanvraag.ttl', 'dossier.ttl'], {
      [srlBestand]: v.srlTekst.replace(/^IMPORTS <gemeenschappelijk\.srl>\s*$/m, gemeenschappelijkSrl),
      'aanvraag.ttl': turtle, 'dossier.ttl': dossierTtl,
    }),
  };
  for (const [taal, uitvoeren] of Object.entries(talen)) {
    const res = uitvoeren();
    if (res.code !== 0) {
      badge(doel, `✘ ${taal}: ${res.err.trim() || 'fout'}`, 'niet-gecontroleerd');
      continue;
    }
    const uitkomst = new Map();
    for (const feit of uitkomstenUitRdf(res.out)) {
      const [a, soort, waarde] = feit.split(' ');
      if (soort === 'uitkomst') uitkomst.set(a, waarde);
    }
    const aanvragen = [...new Set([...ln.keys(), ...uitkomst.keys()])].sort();
    const verschil = aanvragen.filter((a) => ln.get(a) !== uitkomst.get(a));
    if (!verschil.length) badge(doel, `✔ ${taal}: dezelfde uitkomst als Logisch Nederlands`, 'gecontroleerd');
    else for (const a of verschil) {
      badge(doel, `✘ ${taal}: ${a} ${uitkomst.get(a) ?? 'geen uitkomst'}, Logisch Nederlands: ${ln.get(a) ?? 'geen uitkomst'}`, 'niet-gecontroleerd');
    }
  }
}

// --- Tabbladen ----------------------------------------------------------------
const tabs = [...document.querySelectorAll('[role="tab"]')];
function kiesTab(tab) {
  for (const t of tabs) {
    const actief = t === tab;
    t.setAttribute('aria-selected', String(actief));
    t.tabIndex = actief ? 0 : -1;
    $(t.getAttribute('aria-controls')).hidden = !actief;
  }
  // CodeMirror meet zich opnieuw zodra zijn paneel zichtbaar is.
  for (const e of tabEditors[tab.getAttribute('aria-controls')]) e.refresh();
}
for (const tab of tabs) {
  tab.addEventListener('click', () => kiesTab(tab));
  tab.addEventListener('keydown', (event) => {
    const stap = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!stap) return;
    const volgende = tabs[(tabs.indexOf(tab) + stap + tabs.length) % tabs.length];
    kiesTab(volgende);
    volgende.focus();
  });
}

// --- Bediening ---------------------------------------------------------------
for (const v of voorbeelden) {
  const option = document.createElement('option');
  option.value = v.id;
  option.textContent = v.titel;
  $('example').append(option);
}
$('example').addEventListener('change', (event) => toon(voorbeelden.findIndex((v) => v.id === event.target.value)));
$('prev').addEventListener('click', () => toon(Math.max(0, current - 1)));
$('next').addEventListener('click', () => toon(Math.min(voorbeelden.length - 1, current + 1)));

let timer;
const opnieuw = () => { clearTimeout(timer); timer = setTimeout(beslis, 500); };
dossierEditor.on('change', (cm, change) => { if (change.origin !== 'setValue') opnieuw(); });
aanvraagEditor.on('change', (cm, change) => { if (change.origin !== 'setValue') opnieuw(); });

for (const button of document.querySelectorAll('.copy-btn')) {
  button.addEventListener('click', async () => {
    await navigator.clipboard.writeText($(button.dataset.target).textContent);
    button.textContent = 'Gekopieerd';
    setTimeout(() => { button.textContent = 'Kopieer'; }, 1500);
  });
}

const start = voorbeelden.findIndex((v) => v.id === location.hash.slice(1));
toon(start >= 0 ? start : 0);
