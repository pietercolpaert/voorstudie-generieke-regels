// Voert alle regels uit en faalt bij de eerste afwijking:
//  1. de testgevallen van elke regel (geen "% afwijking" in de uitvoer);
//  2. het bewijs van die testgevallen (eyemind --prove-and-check);
//  3. elk voorbeeld van de playground geeft de verwachte antwoorden;
//  4. het bewijs van elke voorbeeldbeslissing in beslissingen/ klopt.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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
for (const regel of ['parkeerkaart', 'europese-handicapkaart']) {
  const files = [`regels/${regel}.ln`, `regels/${regel}.test.ln`, `regels/${regel}.test.trig`];
  const tests = run(files);
  check(`${regel}: testgevallen`, tests.code === 0 && !tests.out.includes('% afwijking'), tests.err || tests.out.split('\n').filter((l) => l.includes('afwijking')).join('\n'));
  const proof = run(['--prove-and-check', ...files]);
  check(`${regel}: bewijs van de testgevallen`, proof.code === 0 && proof.out.trim().endsWith("verdict('checked')"), proof.err);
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
  const result = run(['--check-proof', proofFile, 'regels/parkeerkaart.ln', `beslissingen/${naam}.ln`, `beslissingen/${naam}.trig`]);
  check(`bewijs ${proofFile}`, result.code === 0 && result.out.trim().endsWith("verdict('checked')"), result.err || result.out.slice(-300));
}

if (failures) {
  console.error(`\n${failures} test(s) gefaald.`);
  process.exit(1);
}
console.log('\nAlle regels, voorbeelden en bewijzen kloppen.');
