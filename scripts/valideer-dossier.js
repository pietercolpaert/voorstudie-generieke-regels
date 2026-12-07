// Valideert een dossier vóór de regel uitgevoerd wordt (spec, "Validatie van het dossier").
//
//   node scripts/valideer-dossier.js REGEL-IRI DOSSIER.trig PERSOON-IRI [--uit GEZUIVERD.trig]
//
// Per named graph (bewijsstuk of bevestiging):
//  1. Ongeldig als de graaf zelf iets zegt wat enkel in de standaardgraaf thuishoort
//     (soort, herkomst, integriteitsbewijs of controleur), ook als de standaardgraaf
//     hetzelfde zegt. Zo'n bewijsstuk telt niet.
//  2. Voor elke invoer van de regel waarvan de vertrouwensbasis de soort van het
//     bewijsstuk is: SHACL-validatie van de inhoud van de graaf tegen de shape van die
//     invoer, met de aangevraagde persoon als focusnode (sh:targetNode). De shape zelf
//     heeft geen target: welke knoop gevalideerd wordt, bepaalt de aanvraag.
// Een bewijsstuk dat ongeldig of niet conform is, telt niet: met --uit wordt een dossier
// geschreven zonder die grafen en zonder wat de standaardgraaf erover zegt.
// Afsluitcode 0 als alle bewijsstukken tellen, 1 als er een geweerd werd, 2 bij een fout.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_GRAPH, parseRdf, writeRdf } from 'eyemind/rdf';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const eyemind = path.join(root, 'node_modules', 'eyemind', 'bin', 'eyemind.js');
const REGELS = 'https://example.org/data.vlaanderen.be/ns/regels#';
const SH = 'http://www.w3.org/ns/shacl#';
const METADATA = ['soort', 'afkomstigVan', 'verkregenVia', 'verkregenOp', 'integriteitsbewijs', 'controleur'].map((n) => REGELS + n);

const key = (t) => (typeof t === 'object' && t !== null ? `${t.name}(${t.args.join('|')})` : String(t));
// Een IRI als eyemind-term, via de parser.
const iri = (v) => parseRdf(`<${v}> <${v}> <${v}> .`, { format: 'turtle' }).quads[0][0];
const isIri = (t, v) => t?.name === 'iri' && t.args[0] === v;

// De sh:resultPath van elk resultaat in een validatierapport, als SPARQL-eigenschapspad:
// <p>, ^<p> voor sh:inversePath en a/b voor een reeks (RDF-lijst).
function resultPaden(rapport) {
  const quads = parseRdf(rapport, { format: 'turtle', scope: 'rapport' }).quads;
  const object = (s, p) => quads.find((q) => key(q[0]) === key(s) && isIri(q[1], p))?.[2];
  const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#';
  const pad = (t) => {
    if (t?.name === 'iri') return `<${t.args[0]}>`;
    const invers = object(t, SH + 'inversePath');
    if (invers) return `^${pad(invers)}`;
    const stappen = [];
    for (let cel = t; cel && !isIri(cel, RDF + 'nil'); cel = object(cel, RDF + 'rest')) stappen.push(pad(object(cel, RDF + 'first')));
    return stappen.join('/');
  };
  return quads.filter((q) => isIri(q[1], SH + 'resultPath')).map((q) => pad(q[2]));
}

export function valideer({ regel, beschrijving, dossier, persoon }) {
  const beschr = parseRdf(beschrijving, { format: 'turtle', scope: 'beschrijving' }).quads;
  const data = parseRdf(dossier, { format: 'trig', scope: 'dossier' }).quads;
  const objects = (s, p) => beschr.filter((q) => key(q[0]) === key(s) && isIri(q[1], p)).map((q) => q[2]);

  // De invoer van de regel, met shape en vertrouwensbases.
  const invoer = objects(iri(regel), REGELS + 'invoer').map((i) => ({
    naam: i.args[0],
    shape: objects(i, REGELS + 'shape')[0],
    bases: new Set(objects(i, REGELS + 'vertrouwensbasis').map(key)),
  }));
  if (!invoer.length) throw new Error(`geen invoer gevonden voor ${regel}`);

  // De shape met alles wat via blanco knopen eraan hangt.
  const closure = (start) => {
    const out = [], seen = new Set(), todo = [start];
    while (todo.length) {
      const node = todo.pop();
      if (seen.has(key(node))) continue;
      seen.add(key(node));
      for (const q of beschr.filter((q) => key(q[0]) === key(node))) {
        out.push(q);
        if (q[2]?.name === 'bnode') todo.push(q[2]);
      }
    }
    return out;
  };

  const grafen = new Map();
  for (const q of data) if (q[3] !== DEFAULT_GRAPH) grafen.set(key(q[3]), q[3]);
  const resultaten = [];
  const tmp = mkdtempSync(path.join(tmpdir(), 'valideer-'));
  try {
    for (const [k, graaf] of grafen) {
      const inhoud = data.filter((q) => key(q[3]) === k);
      const label = graaf.name === 'bnode' ? `_:${graaf.args[1]}` : `<${graaf.args[0]}>`;
      const zelf = inhoud.filter((q) => METADATA.some((m) => isIri(q[1], m)));
      if (zelf.length) {
        resultaten.push({ graaf: k, label, oordeel: 'ongeldig', reden: `de graaf zegt zelf ${zelf.map((q) => q[1].args[0].replace(REGELS, 'regels:')).join(', ')}` });
        continue;
      }
      const soorten = new Set(data.filter((q) => q[3] === DEFAULT_GRAPH && key(q[0]) === k && isIri(q[1], REGELS + 'soort')).map((q) => key(q[2])));
      const shapes = invoer.filter((i) => [...i.bases].some((b) => soorten.has(b)));
      const schendingen = [];
      for (const i of shapes) {
        const quads = [
          ...inhoud.map((q) => [q[0], q[1], q[2], DEFAULT_GRAPH]),
          ...closure(i.shape).map((q) => [q[0], q[1], q[2], DEFAULT_GRAPH]),
          [i.shape, iri(SH + 'targetNode'), iri(persoon), DEFAULT_GRAPH],
        ];
        const file = path.join(tmp, 'validatie.ttl');
        writeFileSync(file, writeRdf(quads, { format: 'turtle' }));
        const run = spawnSync(process.execPath, [eyemind, '--shacl', file], { encoding: 'utf8' });
        if (run.status !== 0) throw new Error(run.stderr || run.stdout);
        if (/sh:conforms false/.test(run.stdout)) {
          const paden = resultPaden(run.stdout);
          const waarden = [...run.stdout.matchAll(/sh:value (\S+)/g)].map((m) => m[1]);
          schendingen.push(`${i.naam.replace('https://example.org/', 'ex:')}: ${paden.map((p, n) => `${p} = ${waarden[n] ?? '?'}`).join(', ')}`);
        }
      }
      resultaten.push(schendingen.length
        ? { graaf: k, label, oordeel: 'niet conform', reden: schendingen.join('; ') }
        : { graaf: k, label, oordeel: shapes.length ? 'conform' : 'geen invoershape', reden: '' });
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  const geweerd = new Set(resultaten.filter((r) => r.oordeel === 'ongeldig' || r.oordeel === 'niet conform').map((r) => r.graaf));
  let gezuiverd = data.filter((q) => !geweerd.has(key(q[3])) && !(q[3] === DEFAULT_GRAPH && geweerd.has(key(q[0]))));
  // Blanco knopen in de standaardgraaf waarnaar niets meer verwijst (zoals het
  // integriteitsbewijs van een geweerd bewijsstuk) vallen mee weg.
  for (let changed = true; changed;) {
    const used = new Set(gezuiverd.flatMap((q) => [key(q[2]), key(q[3])]));
    const before = gezuiverd.length;
    gezuiverd = gezuiverd.filter((q) => q[3] !== DEFAULT_GRAPH || q[0]?.name !== 'bnode' || used.has(key(q[0])) || grafen.has(key(q[0])));
    changed = gezuiverd.length !== before;
  }
  return { resultaten, geweerd, gezuiverd };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  const uit = args.includes('--uit') ? args.splice(args.indexOf('--uit'), 2)[1] : null;
  const [regel, dossierPad, persoon] = args;
  if (!regel || !dossierPad || !persoon) {
    console.error('gebruik: node scripts/valideer-dossier.js REGEL-IRI DOSSIER.trig PERSOON-IRI [--uit GEZUIVERD.trig]');
    process.exit(2);
  }
  try {
    const { resultaten, geweerd, gezuiverd } = valideer({
      regel,
      beschrijving: readFileSync(path.join(root, 'voorbeeld.ttl'), 'utf8'),
      dossier: readFileSync(dossierPad, 'utf8'),
      persoon,
    });
    for (const r of resultaten) console.log(`${r.label}\t${r.oordeel}${r.reden ? `\t${r.reden}` : ''}`);
    if (uit) writeFileSync(uit, writeRdf(gezuiverd, { format: 'trig' }));
    process.exit(geweerd.size ? 1 : 0);
  } catch (e) {
    console.error(e.message);
    process.exit(2);
  }
}
