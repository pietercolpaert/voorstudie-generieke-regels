// Vergelijkt de regels in Logisch Nederlands (regels/*.ln) met hun versies in
// Notation3 (regels/*.n3) en SPARQL 1.2 RL (regels/*.srl), op dezelfde aanvragen en
// dossiers.
//
//   node scripts/vergelijk-regeltalen.js     (afsluitcode 1 bij een verschil)
//
// De aanvragen staan als LN-scenario's (testgevallen, beslissingen, voorbeelden). Dit
// script zet elk scenario om naar Turtle (ln-naar-turtle.js) en, voor SPARQL-RL, het
// dossier naar één graaf met triple terms (dossier-naar-turtle.js). Het voert elke versie
// uit en vergelijkt per aanvraag de uitkomst en de status van elke geldende deelvoorwaarde.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scenarios, uitkomstenUitRdf } from './ln-naar-turtle.js';
import { dossierNaarTurtle } from './dossier-naar-turtle.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const eyemind = path.join(root, 'node_modules', 'eyemind', 'bin', 'eyemind.js');

function run(args) {
  const r = spawnSync(process.execPath, [eyemind, ...args], { cwd: root, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`eyemind ${args.join(' ')}\n${r.stderr || r.stdout}`);
  return r.stdout;
}

// LN: uitkomst en status per aanvraag, per scenario.
function lnResultaten(output) {
  const per = new Map();
  let scenario = null, vraag = null;
  for (const line of output.split('\n')) {
    const kop = line.match(/^% vraag (\S+) bij scenario (\S+)/);
    if (kop) { [, vraag, scenario] = kop; if (!per.has(scenario)) per.set(scenario, new Set()); continue; }
    if (!scenario || line.startsWith('%') || !line.trim()) continue;
    let m;
    if (vraag === 'uitkomst' && (m = line.match(/^ex:(\S+) van \S+ onder \S+ heeft als uitkomst (\S+)\.$/))) per.get(scenario).add(`${m[1]} uitkomst ${m[2]}`);
    if (vraag === 'status' && (m = line.match(/^ex:(\S+) van \S+ onder \S+ geeft voor (\S+) de status (\S+)\.$/))) per.get(scenario).add(`${m[1]} ${m[3]} ${m[2]}`);
  }
  return per;
}

export function vergelijk() {
  const { voorbeelden } = JSON.parse(readFileSync(path.join(root, 'voorbeelden', 'voorbeelden.json'), 'utf8'));
  const gevallen = [
    ['parkeerkaart', 'regels/parkeerkaart.test.ln', 'regels/parkeerkaart.test.trig'],
    ['parkeerkaart', 'regels/parkeerkaart.samenhang.test.ln', 'regels/parkeerkaart.test.trig'],
    ['parkeerkaart', 'regels/parkeerkaart.evaluatie.test.ln', 'regels/parkeerkaart.test.trig'],
    ['europese-handicapkaart', 'regels/europese-handicapkaart.test.ln', 'regels/europese-handicapkaart.test.trig'],
    ...voorbeelden.map((v) => [path.basename(v.regel, '.ln'), v.aanvraag, v.dossier]),
  ];
  const tmp = mkdtempSync(path.join(tmpdir(), 'vergelijk-regeltalen-'));
  const verslag = [];
  try {
    for (const [regel, aanvraag, dossier] of gevallen) {
      const ln = lnResultaten(run([`regels/${regel}.ln`, aanvraag, dossier]));
      const dossierTtl = path.join(tmp, 'dossier.ttl');
      writeFileSync(dossierTtl, dossierNaarTurtle(readFileSync(path.join(root, dossier), 'utf8')));
      for (const [scenario, ttl] of scenarios(readFileSync(path.join(root, aanvraag), 'utf8'))) {
        const file = path.join(tmp, `${scenario}.ttl`);
        writeFileSync(file, ttl);
        const verwacht = ln.get(scenario) ?? new Set();
        const uitvoeringen = {
          N3: () => run(['regels/gemeenschappelijk.n3', `regels/${regel}.n3`, file, dossier]),
          SRL: () => run([`regels/${regel}.srl`, file, dossierTtl]),
        };
        for (const [taal, uitvoeren] of Object.entries(uitvoeringen)) {
          const ander = uitkomstenUitRdf(uitvoeren());
          verslag.push({
            taal, naam: `${aanvraag} / ${scenario}`, feiten: verwacht.size,
            enkelLn: [...verwacht].filter((x) => !ander.has(x)).sort(),
            enkelAnder: [...ander].filter((x) => !verwacht.has(x)).sort(),
          });
        }
      }
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  return verslag;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  let verschillen = 0;
  for (const v of vergelijk()) {
    const ok = !v.enkelLn.length && !v.enkelAnder.length;
    if (!ok) verschillen++;
    console.log(`${ok ? 'gelijk ' : 'VERSCHIL'} LN = ${v.taal}: ${v.naam} (${v.feiten} feiten)`);
    for (const x of v.enkelLn) console.log(`    enkel LN: ${x}`);
    for (const x of v.enkelAnder) console.log(`    enkel ${v.taal}: ${x}`);
  }
  process.exit(verschillen ? 1 : 0);
}
