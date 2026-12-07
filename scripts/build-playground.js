// Bouwt de site in _site/: de playground in _site/playground/ (een bundel van
// playground/app.js met eyemind), en de bestanden waarnaar de playground en de
// specificatie verwijzen. De specificatie zelf (_site/index.html) en het diagram
// (assets/*.svg) bouwt de GitHub-workflow met Bikeshed en PlantUML.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = path.join(root, '_site');
const read = (file) => readFileSync(path.join(root, file), 'utf8');

// Het stuk van voorbeeld.ttl dat een regel beschrijft: de prefixen, de sectie van de
// regel (tussen twee kaders van #-tekens) en de vertrouwensbases.
function beschrijvingVan(regelPad) {
  const tekst = read('voorbeeld.ttl');
  const kader = /^#{20,}\n# (.*)\n(?:#.*\n)*?#{20,}\n/gm;
  const kaders = [...tekst.matchAll(kader)];
  const secties = kaders.map((k, i) => ({ titel: k[1], tekst: tekst.slice(k.index, kaders[i + 1]?.index ?? tekst.length) }));
  const prefixen = tekst.slice(0, kaders[0].index).split('\n').filter((l) => l.startsWith('@prefix')).join('\n');
  const regel = secties.find((s) => s.tekst.includes(`regels:bestand <${regelPad}>`));
  const vertrouwen = secties.find((s) => s.titel.startsWith('Vertrouwensbases'));
  if (!regel || !vertrouwen) throw new Error(`geen beschrijving gevonden voor ${regelPad}`);
  return `# Uit voorbeeld.ttl: de beschrijving van de regel en de vertrouwensbases.\n\n${prefixen}\n\n${regel.tekst.trimEnd()}\n\n${vertrouwen.tekst.trimEnd()}\n`;
}

// De voorbeelden, met de inhoud van hun bestanden, als module 'regels:voorbeelden'.
// Elke regel staat in vijf regeltalen naast elkaar.
function voorbeelden() {
  const { voorbeelden: lijst } = JSON.parse(read('voorbeelden/voorbeelden.json'));
  return lijst.map((v) => {
    const basis = v.regel.replace(/\.le$/, '');
    return {
      ...v,
      beschrijvingTekst: beschrijvingVan(v.regel),
      regelTekst: read(v.regel),
      n3: `${basis}.n3`, n3Tekst: read(`${basis}.n3`),
      srl: `${basis}.srl`, srlTekst: read(`${basis}.srl`),
      rgs: `${basis}.rgs`, rgsTekst: read(`${basis}.rgs`),
      bal: `${basis}.bal`, balTekst: read(`${basis}.bal`),
      aanvraagTekst: read(v.aanvraag),
      dossierTekst: read(v.dossier),
    };
  });
}

const manifest = {
  name: 'voorbeelden',
  setup(build) {
    build.onResolve({ filter: /^regels:voorbeelden$/ }, (args) => ({ path: args.path, namespace: 'voorbeelden' }));
    build.onLoad({ filter: /.*/, namespace: 'voorbeelden' }, () => ({
      contents: JSON.stringify({
        voorbeelden: voorbeelden(),
        gemeenschappelijkN3: read('regels/gemeenschappelijk.n3'),
        gemeenschappelijkSrl: read('regels/gemeenschappelijk.srl'),
      }),
      loader: 'json',
    }));
  },
};

// De playground leeg maken, maar wat de workflow al bouwde (index.html, assets/) laten staan.
rmSync(path.join(site, 'playground'), { recursive: true, force: true });
mkdirSync(path.join(site, 'playground'), { recursive: true });

await esbuild.build({
  entryPoints: [path.join(root, 'playground', 'app.js')],
  outfile: path.join(site, 'playground', 'playground.js'),
  bundle: true,
  minify: true,
  sourcemap: true,
  format: 'iife',
  platform: 'browser',
  target: 'es2022',
  plugins: [manifest],
  logLevel: 'warning',
});

for (const file of ['index.html', 'style.css', 'favicon.svg']) {
  cpSync(path.join(root, 'playground', file), path.join(site, 'playground', file));
}

// De bestanden waarnaar de playground en de specificatie verwijzen.
for (const file of ['terms.ttl', 'handicap.ttl', 'alignments.ttl', 'voorbeeld.ttl']) cpSync(path.join(root, file), path.join(site, file));
for (const dir of ['regels', 'beslissingen', 'voorbeelden']) cpSync(path.join(root, dir), path.join(site, dir), { recursive: true });
mkdirSync(path.join(site, 'assets'), { recursive: true });
for (const file of readdirSync(path.join(root, 'assets'))) {
  if (/\.(svg|png|puml)$/.test(file)) cpSync(path.join(root, 'assets', file), path.join(site, 'assets', file));
}
if (!existsSync(path.join(site, 'index.html'))) console.warn('Let op: _site/index.html (de specificatie) ontbreekt; bouw ze met Bikeshed.');
console.log(`Playground gebouwd in ${path.relative(process.cwd(), path.join(site, 'playground')) || site}`);
