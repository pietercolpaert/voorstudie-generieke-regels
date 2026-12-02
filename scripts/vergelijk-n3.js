// Vergelijkt de regels in Logisch Nederlands (regels/*.ln) met hun versie in
// Notation3 (regels/*.n3), op dezelfde aanvragen en dossiers.
//
//   node scripts/vergelijk-n3.js            (afsluitcode 1 bij een verschil)
//
// De aanvragen staan als LN-scenario's (testgevallen, beslissingen, voorbeelden). Dit
// script zet elk scenario om naar Turtle voor de N3-versie, voert beide versies uit en
// vergelijkt per aanvraag de uitkomst en de status van elke geldende deelvoorwaarde.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scenarios } from './ln-naar-turtle.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const eyemind = path.join(root, 'node_modules', 'eyemind', 'bin', 'eyemind.js');
import { EX, RG } from './ln-naar-turtle.js';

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

// N3: dezelfde feiten uit de afgeleide triples (één triple per regel, met prefixen).
function n3Resultaten(output) {
  const prefixes = new Map();
  for (const m of output.matchAll(/^@prefix (\w*): <([^>]+)> \.$/gm)) prefixes.set(m[1], m[2]);
  const iri = (t) => (t.startsWith('<') ? t.slice(1, -1) : (prefixes.get(t.split(':')[0]) ?? '') + t.split(':').slice(1).join(':'));
  const local = (t) => iri(t).replace(RG, '').replace(EX, '');
  const set = new Set();
  for (const line of output.split('\n')) {
    const m = line.match(/^(\S+) (\S+) (\S+) \.$/);
    if (!m || !iri(m[2]).startsWith(RG)) continue;
    const p = iri(m[2]).slice(RG.length);
    if (p === 'uitkomst') set.add(`${local(m[1])} uitkomst ${local(m[3])}`);
    else if (['aangetoond', 'weerlegd', 'tegenstrijdig', 'open'].includes(p)) set.add(`${local(m[1])} ${p} ${local(m[3])}`);
  }
  return set;
}

export function vergelijk() {
  const { voorbeelden } = JSON.parse(readFileSync(path.join(root, 'voorbeelden', 'voorbeelden.json'), 'utf8'));
  const gevallen = [
    ['parkeerkaart', 'regels/parkeerkaart.test.ln', 'regels/parkeerkaart.test.trig'],
    ['parkeerkaart', 'regels/parkeerkaart.samenhang.test.ln', 'regels/parkeerkaart.test.trig'],
    ['europese-handicapkaart', 'regels/europese-handicapkaart.test.ln', 'regels/europese-handicapkaart.test.trig'],
    ...voorbeelden.map((v) => [path.basename(v.regel, '.ln'), v.aanvraag, v.dossier]),
  ];
  const tmp = mkdtempSync(path.join(tmpdir(), 'vergelijk-n3-'));
  const verslag = [];
  try {
    for (const [regel, aanvraag, dossier] of gevallen) {
      const ln = lnResultaten(run([`regels/${regel}.ln`, aanvraag, dossier]));
      for (const [scenario, ttl] of scenarios(readFileSync(path.join(root, aanvraag), 'utf8'))) {
        const file = path.join(tmp, `${scenario}.ttl`);
        writeFileSync(file, ttl);
        const n3 = n3Resultaten(run(['regels/gemeenschappelijk.n3', `regels/${regel}.n3`, file, dossier]));
        const verwacht = ln.get(scenario) ?? new Set();
        const enkelLn = [...verwacht].filter((x) => !n3.has(x)).sort();
        const enkelN3 = [...n3].filter((x) => !verwacht.has(x)).sort();
        verslag.push({ naam: `${aanvraag} / ${scenario}`, feiten: verwacht.size, enkelLn, enkelN3 });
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
    const ok = !v.enkelLn.length && !v.enkelN3.length;
    if (!ok) verschillen++;
    console.log(`${ok ? 'gelijk ' : 'VERSCHIL'} ${v.naam} (${v.feiten} feiten)`);
    for (const x of v.enkelLn) console.log(`    enkel LN: ${x}`);
    for (const x of v.enkelN3) console.log(`    enkel N3: ${x}`);
  }
  process.exit(verschillen ? 1 : 0);
}
