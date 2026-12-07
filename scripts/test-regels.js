// Voert alle regels uit en faalt bij de eerste afwijking:
//  1. de testgevallen van elke regel (geen "% afwijking" in de uitvoer);
//  2. het bewijs van die testgevallen (eyemind --prove-and-check);
//  3. elk voorbeeld van de playground geeft de verwachte antwoorden;
//  4. het bewijs van elke voorbeeldbeslissing in beslissingen/ klopt;
//  5. de validatie vóór de uitvoering weert precies de verwachte bewijsstukken;
//  6. de digests in voorbeeld.ttl horen bij de bestanden waarop de beslissingen steunen;
//  7. de N3- en SPARQL-RL-versie van elke regel geven dezelfde uitkomsten en statussen als de LN-versie.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { valideer } from './valideer-dossier.js';
import { vergelijk } from './vergelijk-regeltalen.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const eyemind = path.join(root, 'node_modules', 'eyemind', 'bin', 'eyemind.js');
let failures = 0;

function run(args) {
  const result = spawnSync(process.execPath, [eyemind, ...args], { cwd: root, encoding: 'utf8' });
  return { code: result.status, out: result.stdout, err: result.stderr };
}

function check(name, ok, detail = '') {
  console.log(`${ok ? 'ok  ' : 'FOUT'} ${name}${ok || !detail ? '' : `\n     ${detail.trim().split('\n').join('\n     ')}`}`);
  if (!ok) failures++;
}

// De antwoorden op één vraag, zonder slotpunt.
function answers(output, vraag) {
  const lines = output.split('\n');
  const start = lines.findIndex((line) => line.startsWith(`% vraag ${vraag}`));
  if (start < 0) return null;
  const found = [];
  for (const line of lines.slice(start + 1)) {
    if (!line.trim() || line.startsWith('% vraag')) break;
    if (!line.startsWith('%')) found.push(line.replace(/\.$/, ''));
  }
  return found;
}

// 1 en 2: testgevallen per regel.
for (const [regel, testbestanden] of [['parkeerkaart', ['test', 'samenhang.test', 'evaluatie.test']], ['europese-handicapkaart', ['test']]]) {
  for (const test of testbestanden) {
    const files = [`regels/${regel}.le`, `regels/${regel}.${test}.le`, `regels/${regel}.test.trig`];
    const tests = run(files);
    check(`${regel}: ${test}`, tests.code === 0 && !tests.out.includes('% afwijking'), tests.err || tests.out.split('\n').filter((l) => l.includes('afwijking')).join('\n'));
    const proof = run(['--prove-and-check', ...files]);
    check(`${regel}: bewijs van ${test}`, proof.code === 0 && proof.out.trim().endsWith("verdict('checked')"), proof.err);
  }
}

// 3: de voorbeelden van de playground.
const { voorbeelden } = JSON.parse(readFileSync(path.join(root, 'voorbeelden', 'voorbeelden.json'), 'utf8'));
for (const voorbeeld of voorbeelden) {
  const result = run([voorbeeld.regel, voorbeeld.aanvraag, voorbeeld.dossier]);
  const found = answers(result.out, voorbeeld.vraag);
  const same = found !== null && JSON.stringify([...found].sort()) === JSON.stringify([...voorbeeld.verwacht].sort());
  check(`voorbeeld ${voorbeeld.id}`, result.code === 0 && same, result.err || `verwacht ${JSON.stringify(voorbeeld.verwacht)}, gekregen ${JSON.stringify(found)}`);
}

// 4: de opgeslagen bewijzen van de voorbeeldbeslissingen.
for (const naam of ['aanvraag-an', 'aanvraag-bart']) {
  const proofFile = `beslissingen/${naam}.proof.js`;
  if (!existsSync(path.join(root, proofFile))) continue;
  const result = run(['--check-proof', proofFile, 'regels/parkeerkaart.le', `beslissingen/${naam}.le`, `beslissingen/${naam}.trig`]);
  check(`bewijs ${proofFile}`, result.code === 0 && result.out.trim().endsWith("verdict('checked')"), result.err || result.out.slice(-300));
}

// 5: validatie van het dossier vóór de uitvoering.
const beschrijving = readFileSync(path.join(root, 'voorbeeld.ttl'), 'utf8');
const regelIri = { 'regels/parkeerkaart.le': 'https://example.org/regel-parkeerkaart', 'regels/europese-handicapkaart.le': 'https://example.org/regel-europese-handicapkaart' };
const validaties = [
  // Het testdossier, voor Min (een percentage van -1): de graaf van Min is niet conform;
  // drie grafen zeggen zelf iets wat enkel in de standaardgraaf thuishoort.
  { regel: 'regels/parkeerkaart.le', dossier: 'regels/parkeerkaart.test.trig', persoon: 'Min',
    geweerd: ['_:bevestiging-zelfverklaard-1', '_:magda-fod-handicap-16', '_:magda-fod-handicap-17', '_:zelfverklaard-1'] },
  ...voorbeelden.map((v) => ({
    regel: v.regel, dossier: v.dossier,
    persoon: readFileSync(path.join(root, v.aanvraag), 'utf8').match(/ingediend door ex:(\w+)/)[1],
    geweerd: v.id === 'zoe' ? ['_:zelfverklaard-1'] : [],
  })),
];
for (const v of validaties) {
  const { resultaten } = valideer({ regel: regelIri[v.regel], beschrijving, dossier: readFileSync(path.join(root, v.dossier), 'utf8'), persoon: `https://example.org/${v.persoon}` });
  const geweerd = resultaten.filter((r) => r.oordeel === 'ongeldig' || r.oordeel === 'niet conform').map((r) => r.label).sort();
  check(`validatie ${v.dossier} voor ${v.persoon}`, JSON.stringify(geweerd) === JSON.stringify(v.geweerd), `verwacht ${JSON.stringify(v.geweerd)}, gekregen ${JSON.stringify(geweerd)}`);
}

// 6: elke regels:digest in voorbeeld.ttl is de SHA-256 van het bestand ernaast.
const digests = [...beschrijving.matchAll(/regels:bestand <([^>]+)> ;\s*regels:digest "([^"]+)"/g)];
check('digests in voorbeeld.ttl gevonden', digests.length > 0);
for (const [, bestand, digest] of digests) {
  const echt = `sha256-${createHash('sha256').update(readFileSync(path.join(root, bestand))).digest('base64')}`;
  check(`digest ${bestand}`, echt === digest, `verwacht ${echt}, in voorbeeld.ttl ${digest}`);
}

// 7: Logisch Nederlands, Notation3 en SPARQL-RL op dezelfde aanvragen.
for (const v of vergelijk()) {
  check(`${v.taal} = LN: ${v.naam}`, !v.enkelLn.length && !v.enkelAnder.length,
    [...v.enkelLn.map((x) => `enkel LN: ${x}`), ...v.enkelAnder.map((x) => `enkel ${v.taal}: ${x}`)].join('\n'));
}

if (failures) {
  console.error(`\n${failures} test(s) gefaald.`);
  process.exit(1);
}
console.log('\nAlle regels, voorbeelden en bewijzen kloppen.');
