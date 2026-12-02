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

// De voorbeelden, met de inhoud van hun bestanden, als module 'regels:voorbeelden'.
function voorbeelden() {
  const { voorbeelden: lijst } = JSON.parse(read('voorbeelden/voorbeelden.json'));
  return lijst.map((v) => ({
    ...v,
    regelTekst: read(v.regel),
    n3: v.regel.replace(/\.ln$/, '.n3'),
    n3Tekst: read(v.regel.replace(/\.ln$/, '.n3')),
    aanvraagTekst: read(v.aanvraag),
    dossierTekst: read(v.dossier),
  }));
}

const manifest = {
  name: 'voorbeelden',
  setup(build) {
    build.onResolve({ filter: /^regels:voorbeelden$/ }, (args) => ({ path: args.path, namespace: 'voorbeelden' }));
    build.onLoad({ filter: /.*/, namespace: 'voorbeelden' }, () => ({
      contents: JSON.stringify({
        voorbeelden: voorbeelden(),
        gemeenschappelijkN3: read('regels/gemeenschappelijk.n3'),
        beschrijving: read('voorbeeld.ttl'),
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
for (const file of ['terms.ttl', 'alignments.ttl', 'voorbeeld.ttl']) cpSync(path.join(root, file), path.join(site, file));
for (const dir of ['regels', 'beslissingen', 'voorbeelden']) cpSync(path.join(root, dir), path.join(site, dir), { recursive: true });
mkdirSync(path.join(site, 'assets'), { recursive: true });
for (const file of readdirSync(path.join(root, 'assets'))) {
  if (/\.(svg|png|puml)$/.test(file)) cpSync(path.join(root, 'assets', file), path.join(site, 'assets', file));
}
if (!existsSync(path.join(site, 'index.html'))) console.warn('Let op: _site/index.html (de specificatie) ontbreekt; bouw ze met Bikeshed.');
console.log(`Playground gebouwd in ${path.relative(process.cwd(), path.join(site, 'playground')) || site}`);
