// Zet een TriG-dossier om naar één graaf in Turtle (RDF 1.2), voor regels in
// SPARQL 1.2 RL (regels/*.srl). SPARQL-RL werkt op één graaf; een named graph kan
// het niet lezen. Daarom wordt elke triple van een named graph G een triple term:
//
//   G rg:bevat <<( s p o )>> .
//
// Een triple term wordt niet beweerd: de gegevens van een bewijsstuk gelden dus niet
// als feit, net zoals een geciteerde formule in N3. De standaardgraaf blijft gewone
// triples. Zonder Node-afhankelijkheden, zodat ook de playground het gebruikt.
//
//   node scripts/zet-dossier-om.js DOSSIER.trig > DOSSIER.ttl
import { DEFAULT_GRAPH, parseRdf } from 'eyemind/rdf';

export const BEVAT = 'https://example.org/regels/uitdrukking#bevat';

const escape = (s) => s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\r/g, '\\r');

function term(t) {
  if (typeof t === 'bigint') return t.toString();
  switch (t.name) {
    case 'iri': return `<${t.args[0]}>`;
    case 'bnode': return `_:${String(t.args[1]).replace(/[^\w-]/g, '_')}`;
    case 'literal': {
      const [lex, extra] = t.args;
      if (extra?.name === 'datatype') return `"${escape(lex)}"^^<${extra.args[0]}>`;
      if (extra?.name === 'lang') return `"${escape(lex)}"@${extra.args[0]}`;
      return `"${escape(lex)}"`;
    }
    case 'triple': return `<<( ${t.args.map(term).join(' ')} )>>`;
    default: throw new Error(`onbekende RDF-term ${t.name}`);
  }
}

export function dossierNaarTurtle(trig) {
  const { quads } = parseRdf(trig, { format: 'trig', scope: 'dossier' });
  return quads.map(([s, p, o, g]) => (g === DEFAULT_GRAPH
    ? `${term(s)} ${term(p)} ${term(o)} .`
    : `${term(g)} <${BEVAT}> <<( ${term(s)} ${term(p)} ${term(o)} )>> .`)).join('\n') + '\n';
}

