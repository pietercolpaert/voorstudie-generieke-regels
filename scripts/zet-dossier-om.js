// Zet een TriG-dossier om naar één graaf voor regels in SPARQL 1.2 RL (zie
// dossier-naar-turtle.js): named graphs worden triple terms.
//
//   node scripts/zet-dossier-om.js DOSSIER.trig > dossier.ttl
import { readFileSync } from 'node:fs';
import { dossierNaarTurtle } from './dossier-naar-turtle.js';

if (!process.argv[2]) {
  console.error('gebruik: node scripts/zet-dossier-om.js DOSSIER.trig > dossier.ttl');
  process.exit(2);
}
process.stdout.write(dossierNaarTurtle(readFileSync(process.argv[2], 'utf8')));
