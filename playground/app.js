// De regels-playground: leidt stap voor stap door de voorbeelden in
// voorbeelden/voorbeelden.json. Elk voorbeeld past een regel (Logisch Nederlands)
// toe op een aanvraag en een dossier (TriG), met dezelfde eyemind-opdrachtregel
// als in een terminal, maar met bestanden uit het geheugen.
import { main } from 'eyemind/cli';
import { voorbeelden } from 'regels:voorbeelden';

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

const editor = (id, mode, readOnly = false) => CodeMirror($(id), {
  mode, readOnly, theme: 'pietercolpaert', lineNumbers: !readOnly, lineWrapping: true, viewportMargin: Infinity,
});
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
  $('regel-hint').textContent = v.regel;
  $('regel-file').textContent = `(${bestandsnaam(v.regel)}, alleen lezen)`;
  CodeMirror.runMode(v.regelTekst, 'ln', $('regel-code').firstElementChild);
  dossierEditor.setValue(v.dossierTekst);
  aanvraagEditor.setValue(v.aanvraagTekst);
  $('code-cli').textContent = [
    'npm install --global eyemind',
    `eyemind ${v.regel} ${v.aanvraag} ${v.dossier}`,
    `eyemind --explain ${v.regel} ${v.aanvraag} ${v.dossier}`,
    `eyemind --proof ${v.regel} ${v.aanvraag} ${v.dossier} > bewijs.js`,
    `eyemind --check-proof bewijs.js ${v.regel} ${v.aanvraag} ${v.dossier}`,
  ].join('\n');
  if (history.replaceState) history.replaceState(null, '', `#${v.id}`);
  beslis();
}

function beslis() {
  const v = voorbeelden[current];
  const regel = bestandsnaam(v.regel);
  const files = {
    [regel]: v.regelTekst,
    'aanvraag.ln': aanvraagEditor.getValue(),
    'dossier.trig': dossierEditor.getValue(),
  };
  const inputs = [regel, 'aanvraag.ln', 'dossier.trig'];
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
