// Zet de scenario's van een aanvraag in Logisch Nederlands om naar Turtle, voor de
// regels in Notation3 (regels/*.n3). Zonder Node-afhankelijkheden, zodat ook de
// playground het in de browser gebruikt. Kent alleen de zinnen die in aanvragen en
// testgevallen voorkomen; een andere zin geeft een fout.
export const RG = 'https://example.org/regels/uitdrukking#';
export const EX = 'https://example.org/';

// De scenario's van een LN-bestand, als Turtle voor de N3-versie.
export function scenarios(text) {
  const out = new Map();
  let naam = null, ttl = [];
  const term = (t) => (t.startsWith('ex:') ? `<${EX}${t.slice(3)}>` : `<${RG}${t}>`);
  const date = (d) => `"${d}"^^<http://www.w3.org/2001/XMLSchema#date>`;
  const D = '(\\d{4}-\\d\\d-\\d\\d)';
  const patterns = [
    [/^(\S+) is ingediend door (\S+) voor (\S+)\.$/, (a, p, r) => `${term(a)} <${RG}ingediendDoor> ${term(p)} ; <${RG}regeling> ${term(r)} .`],
    [new RegExp(`^(\\S+) heeft als peildatum ${D}\\.$`), (a, d) => `${term(a)} <${RG}peildatum> ${date(d)} .`],
    [/^(\S+) dient (\S+) in\.$/, (a, b) => `${term(a)} <${RG}dientIn> ${term(b)} .`],
    [new RegExp(`^(\\S+) geldt onder (\\S+) vanaf ${D}\\.$`), (v, r, d) => `[] <${RG}regeling> ${term(r)} ; <${RG}voorwaarde> ${term(v)} ; <${RG}geldtVanaf> ${date(d)} .`],
    [new RegExp(`^(\\S+) geldt onder (\\S+) tot en met ${D}\\.$`), (v, r, d) => `[] <${RG}regeling> ${term(r)} ; <${RG}voorwaarde> ${term(v)} ; <${RG}geldtTotEnMet> ${date(d)} .`],
    [new RegExp(`^(\\S+) geldt vanaf ${D}\\.$`), (r, d) => `${term(r)} <${RG}geldtVanaf> ${date(d)} .`],
    [new RegExp(`^(\\S+) geldt tot en met ${D}\\.$`), (r, d) => `${term(r)} <${RG}geldtTotEnMet> ${date(d)} .`],
    [/^(\S+) combineert haar voorwaarden als (\S+)\.$/, (r, c) => `${term(r)} <${RG}combineert> ${term(c)} .`],
    [/^(\S+) vereist (\S+) met toetsparameters \[(.*)\]\.$/, (r, v, p) => `[] <${RG}regeling> ${term(r)} ; <${RG}voorwaarde> ${term(v)} ; <${RG}toetsparameters> ( ${p.split(',').join(' ')} ) .`],
  ];
  let inVerwachting = false;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    const start = line.match(/^scenario (\S+) is/);
    if (start) {
      if (naam) out.set(naam, ttl.join('\n'));
      naam = start[1]; ttl = []; inVerwachting = false;
      continue;
    }
    if (!naam || !line || line.startsWith('%')) continue;
    if (/ verwacht /.test(line)) { inVerwachting = !line.endsWith('.'); continue; }
    if (inVerwachting) { if (line.endsWith('.')) inVerwachting = false; continue; }
    const hit = patterns.find(([re]) => re.test(line));
    if (!hit) throw new Error(`onbekende zin in scenario ${naam}: ${line}`);
    ttl.push(hit[1](...line.match(hit[0]).slice(1)));
  }
  if (naam) out.set(naam, ttl.join('\n'));
  return out;
}

