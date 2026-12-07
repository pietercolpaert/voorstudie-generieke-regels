# Voorstudie Generieke Regels

Eén generiek model waarmee een **beslissende dienst** een regel publiceert, in eender welk domein, om transparant te maken hoe ze beslissingen neemt.

## Model

| Klasse | Rol |
|---|---|
| `regels:Regel` | De gepubliceerde regel: beslissende dienst, juridische basis (ELI), geldigheid |
| `regels:Uitdrukking` | Verwijzing naar het uitvoerbare bestand in **Logisch Nederlands** |
| `regels:Invoer` | Benodigde gegevens, getypeerd met een **SHACL**-shape over OSLO-klassen |
| `regels:Deelconditie` | Adresseerbare voorwaarde met eigen juridische basis en **toetsparameters**; **berekend** uit invoer óf rechtstreeks **bewezen** (bv. zero-knowledge) |
| `regels:Vertrouwensbasis` | Soort bewijsstuk dat aanvaard wordt: `Bronraadpleging` (bv. MAGDA) of `VerifieerbareVerklaring` (VC) |
| `regels:Uitvoer` | Beschrijving (SHACL) van de beslissing |
| `regels:Beslissing` | Uitkomst over een aanvraag, met een `regels:Bewijs` dat een derde kan controleren |
| `regels:Bewijsstuk` | Het concrete stuk (bv. MAGDA-antwoord) dat bij een beslissing gebruikt werd |
| `regels:Bewijsreferentie` | Een bewijs dat de betrokkene zelf indient (VC, ZKP); telt pas na bevestiging |
| `regels:Bevestiging` | Resultaat van een toegelaten controleur, gebonden aan betrokkene, aanvraag, deelconditie en toetsparameters |

Regels worden samengesteld via `regels:levertBeslissingVan`: een erkenning is de beslissing van de ene regel en de invoer van de andere.

**Twee routes per deelconditie** (patroon uit eyemind's [deelvoorwaarden-bewijs-ln](https://eyereasoner.github.io/eyemind/examples/deck/deelvoorwaarden-bewijs-ln)):

1. *Berekend* uit gegevens in een RDF-dossier (TriG). Elk bewijsstuk is een **named graph**, bij voorkeur een **blank node**, zodat de triples enkel binnen die uitwisseling gelden. Het label draagt geen betekenis: de standaardgraaf geeft per bewijsstuk zijn `regels:soort` (een vertrouwensbasis) en zijn herkomst (`regels:afkomstigVan`, `regels:verkregenVia`, `regels:verkregenOp`), en eventueel een `regels:integriteitsbewijs` volgens W3C VC Data Integrity. Een gegeven telt enkel als zijn bewijsstuk onder het kader van de deelconditie toegelaten is; een eigen verklaring of een bewijsstuk zonder soort toont niets aan. Ja/nee-gegevens zijn `xsd:boolean` (`ex:An handicap:opWettelijkePensioenleeftijd true`); in Logisch Nederlands komt `true` overeen met `ja` en `false` met `nee`.
2. *Bevestigd*: de burger dient een bewijsreferentie in, een toegelaten controleur verifieert die cryptografisch buiten de regel en levert een **bevestiging als named graph** die zichzelf beschrijft (`regels:bevestigt`, `regels:betrokkene`, `regels:aanvraag`, `regels:levert`, `regels:toetsparameters`). Ze telt alleen voor dezelfde persoon, aanvraag, deelconditie en toetsparameters. Hergebruik voor een andere aanvraag, een ander persoon of een andere drempel faalt.

**Wat het dossier over een bewijsstuk zegt, telt enkel uit de standaardgraaf.** De soort van een bewijsstuk en de controleur van een bevestiging tellen alleen als ze in de standaardgraaf staan en in geen enkele named graph. Een bewijsstuk kan zichzelf dus geen soort of controleur toekennen (testgevallen Zoe en Xan).

Bij een weigering zegt de vraag `ontbrekend` welke deelcondities niet aangetoond zijn.

**Geldigheid.** Een regel en elke deelconditie hebben `regels:geldigVanaf` en eventueel `regels:geldigTot` (laatste dag), gekoppeld aan de rechtsakte die ze invoert of opheft (`regels:ingevoerdDoor`, `regels:opgehevenDoor`). Een aanvraag heeft een `regels:peildatum`; enkel wat op die dag van kracht is, telt. In LN zit die logica op één plaats: `aanvraag … moet VOORWAARDE aantonen`. Zo blijven oude beslissingen reproduceerbaar na een wijziging of opheffing. Deelcondities hebben een stabiele naam, want de letters in de wet verschuiven: in het MB van 7 mei 1999 werd de oorlogsinvaliditeit e), daarna f), en sinds 2005 h).

**Koppeling RDF ↔ Logisch Nederlands.** `regels:naamInUitdrukking` verwijst naar de regeling, een sjabloon, deelconditie, vraag of controleur in het LN-bestand. `regels:vertrouwenskader` verwijst naar een kader (`… is toegelaten onder KADER`), en `regels:toetsparameters` naar `vereist … met toetsparameters [...]`. Vertrouwensbases en klassen worden in LN rechtstreeks bij hun IRI genoemd (`ex:vb-magda-fod-handicap`), via `de RDF-eigenschappen zijn:` met een sjabloon dat de graaf als laatste plaats heeft.

**Ontwerpprincipe: eventual interoperability.** [terms.ttl](terms.ttl) gebruikt enkel eigen termen. [alignments.ttl](alignments.ttl) aligneert naar CCCEV 2.2.0, FnO-steps, PROV-O en Dublin Core, met een informatieve mapping naar IBM ODM.

## Bestanden

| Pad | Inhoud |
|---|---|
| [terms.ttl](terms.ttl) | Vocabularium (RDFS, nl/en labels) + codelijsten |
| [handicap.ttl](handicap.ttl) | Tweede vocabularium (`handicap:`, RDFS, nl/en labels): de gegevens over een handicap waarop de voorbeeldregels steunen |
| [alignments.ttl](alignments.ttl) | Aligneringen |
| [voorbeeld.ttl](voorbeeld.ttl) | Casus "Heeft een persoon een handicap?": parkeerkaart, Europese Handicapkaart, twee beslissingen |
| [regels/](regels/) | Dezelfde regels in vijf regeltalen. Uitgevoerd met eyemind: Logisch Nederlands (`*.le`, met testgevallen `*.test.le`), Notation3 (`*.n3`, met `gemeenschappelijk.n3`) en SPARQL 1.2 RL (`*.srl`, met `gemeenschappelijk.srl`). Ontwerpen zonder uitvoering: RegelSpraak (`*.rgs`) en IBM ODM Business Action Language (`*.bal`) |
| [beslissingen/](beslissingen/) | Dossier, bewijs en uitleg van twee voorbeeldbeslissingen |
| [spec.bs](spec.bs) | Specificatie (Bikeshed): hoe alles werkt en hoe regels geschreven worden |
| [handicap.bs](handicap.bs) | Specificatie van het handicap-vocabularium (Bikeshed, OSLO-stijl): per term definitie, bereik, gebruik en de regel die hem gebruikt |
| [assets/regels-overzicht.puml](assets/regels-overzicht.puml) | UML-klassediagram van het vocabularium (PlantUML) |
| [assets/handicap-overzicht.puml](assets/handicap-overzicht.puml) | UML-klassediagram van het handicap-vocabularium (PlantUML) |
| [playground/](playground/) | Playground die stap voor stap door de voorbeelden leidt; eyemind draait in de browser. Stap 1 toont de RDF-beschrijving van de regel met de ontwerpkeuzes; stap 2 de regel in vijf regeltalen (Logisch Nederlands, Notation3, SPARQL 1.2 RL, RegelSpraak en IBM ODM). Elke beslissing wordt ook met de N3- en SPARQL-RL-versie nagegaan |
| [voorbeelden/](voorbeelden/) | Voorbeelden van de playground ([voorbeelden.json](voorbeelden/voorbeelden.json)), met verwachte uitkomst |
| [scripts/](scripts/) | `test-regels.js` (npm test), `valideer-dossier.js` (validatie vóór de uitvoering), `vergelijk-regeltalen.js` (LN, N3 en SPARQL-RL op dezelfde aanvragen), `ln-naar-turtle.js` en `dossier-naar-turtle.js` (omzettingen daarvoor) en `build-playground.js` (npm run build) |
| [.github/workflows/](.github/workflows/) | Bouwt diagram, specificatie en playground, en publiceert ze op GitHub Pages |

## Site: specificatie en playground

Gepubliceerd op <https://www.pieter.pm/voorstudie-generieke-regels/> (specificatie), <https://www.pieter.pm/voorstudie-generieke-regels/handicap/> (handicap-vocabularium) en <https://www.pieter.pm/voorstudie-generieke-regels/playground/> (playground).

Bij elke push naar `main` bouwt [pages.yml](.github/workflows/pages.yml) het diagram (PlantUML), de specificatie (Bikeshed, als `index.html`) en de playground (`/playground/`), test alle regels en publiceert alles op GitHub Pages. [check-pr.yml](.github/workflows/check-pr.yml) doet hetzelfde voor een pull request, zonder te publiceren.

Lokaal:

```sh
npm ci
npm test                      # testgevallen, voorbeelden en bewijzen
java -jar plantuml.jar -tsvg assets/*.puml
bikeshed spec spec.bs _site/index.html
bikeshed spec handicap.bs _site/handicap/index.html
npm start                     # bouwt de playground en opent ze
```

## Uitvoeren

Vereist [eyemind](https://github.com/eyereasoner/eyemind) 0.9.71 of later (`npm install --global eyemind`). Recente versies van eyemind lezen Logisch Nederlands enkel uit `.le`-bestanden die hun taal zelf aangeven met de openingszin `de doeltaal is: prolog.` ([LE-talen](https://eyereasoner.github.io/eyemind/LE-LANGUAGES#logisch-nederlands)). 0.9.45 loste drie problemen op die deze voorstudie aankaartte: leesbare uitleg bij negatie, een duidelijke melding bij een cyclus via negatie, en exacte decimale rekenkunde met `round` van nul weg (of `round(X, N, half_even)`). 0.9.46 zet `xsd:boolean` om naar `ja`/`nee`.

Een beslissing gaat in drie stappen: het dossier valideren (SHACL, met de aangevraagde persoon als focusnode; ongeldige bewijsstukken worden geweerd), de regel uitvoeren, en een bewijs maken. De uitkomst is `toegekend`, `geweigerd` of `onvoldoende-bewijs`, volgens hoe de regel de deelvoorwaarden samen vereist (in de uitdrukking; de RDF beschrijft het in `dct:description`) en hun status (aangetoond, weerlegd, tegenstrijdig, open).

```sh
# testgevallen
eyemind regels/parkeerkaart.le regels/parkeerkaart.test.le regels/parkeerkaart.test.trig
eyemind regels/parkeerkaart.le regels/parkeerkaart.samenhang.test.le regels/parkeerkaart.test.trig
eyemind regels/parkeerkaart.le regels/parkeerkaart.evaluatie.test.le regels/parkeerkaart.test.trig
eyemind regels/europese-handicapkaart.le regels/europese-handicapkaart.test.le regels/europese-handicapkaart.test.trig

# het dossier valideren (schrijft met --uit een dossier zonder geweerde bewijsstukken)
node scripts/valideer-dossier.js https://example.org/regel-parkeerkaart beslissingen/aanvraag-bart.trig https://example.org/Bart

# dezelfde regels in Notation3 en SPARQL-RL, vergeleken met Logisch Nederlands op alle aanvragen
node scripts/vergelijk-regeltalen.js

# SPARQL-RL leest één graaf: het dossier eerst omzetten (named graphs worden triple terms)
node scripts/zet-dossier-om.js beslissingen/aanvraag-an.trig > dossier.ttl
eyemind regels/parkeerkaart.srl AANVRAAG.ttl dossier.ttl

# een beslissing nemen, uitleggen, bewijzen en controleren
# (aanvraag-an: berekend uit een MAGDA-bewijsstuk; aanvraag-bart: bevestiging van een zero-knowledge-bewijs; beide in een .trig-dossier)
eyemind           regels/parkeerkaart.le beslissingen/aanvraag-bart.le beslissingen/aanvraag-bart.trig
eyemind --explain regels/parkeerkaart.le beslissingen/aanvraag-bart.le beslissingen/aanvraag-bart.trig
eyemind --check-proof beslissingen/aanvraag-bart.proof.js \
        regels/parkeerkaart.le beslissingen/aanvraag-bart.le beslissingen/aanvraag-bart.trig
```

## Open punten

- **RDF-lijsten** (`regels:toetsparameters ( 12 )`) komen in eyemind binnen als `rdf:first`/`rdf:rest`-cellen en worden in de LN-regel zelf naar een LN-lijst omgezet. Sinds eyemind 0.9.46 worden `xsd:boolean`-waarden wel rechtstreeks omgezet naar `ja`/`nee`.
- De bevestigingslogica (standaardgraaf, RDF-lijsten, bevestiging) staat in beide LN-regels; een gedeeld LN-bestand zou dat vermijden.
- **LN kan de standaardgraaf niet rechtstreeks selecteren.** "Volgens het dossier" betekent daarom: geldt over alle grafen en staat in geen enkele named graph. Staat dezelfde triple ook in de named graph, dan telt het bewijsstuk niet; de validatie weert zo'n bewijsstuk vooraf.
- **Een sjabloon met twee plaatsen leest uit alle grafen** en omzeilt zo de vertrouwenscontrole. Invoer met een vertrouwensbasis moet altijd via het sjabloon met graaf gelezen worden.
- De parkeerkaart toont de bevestigingsroute; de Europese Handicapkaart heeft ze enkel voor `erkenning-fod`.
- **Parkeerkaart** bevat alle negen categorieën van art. 1, 1° van het [MB van 7 mei 1999](https://www.ejustice.just.fgov.be/eli/besluit/1999/05/07/1999022429/justel), met hun inwerkingtreding uit de wijzigingsbesluiten van [2003](https://www.ejustice.just.fgov.be/eli/besluit/2003/03/03/2003022284/justel), [2005](https://www.ejustice.just.fgov.be/eli/besluit/2005/09/26/2005022829/justel) en [2026](https://www.ejustice.just.fgov.be/eli/besluit/2026/09/16/2026202579/justel). Nog niet gemodelleerd: de *formulering* van een categorie die wijzigt zonder dat de voorwaarde verandert (oorlogsinvaliden 1999 vs. 2003), en of i) de pensioenleeftijd zelf moet berekenen (nu een invoer).
- **Europese Handicapkaart** heeft nog geen geldigheid: de begindatum hangt af van de omzetting, die nog niet gevonden is.
- **Europese Handicapkaart** verwijst naar [Richtlijn (EU) 2024/2841](http://data.europa.eu/eli/dir/2024/2841/oj), art. 4, a). De richtlijn moet nog omgezet worden (uiterlijk 5 juni 2027); de Belgische en Vlaamse omzettingsteksten zijn nog niet als ELI gevonden. Welke erkenningen meetellen is vereenvoudigd.
- Het Staatsblad en EUR-Lex geven geen ELI per artikel of punt; die zijn nu blanco knopen met `eli:is_part_of`. MAGDA-diensten en VC-types zijn plaatshouders (`ex:`).
- **Organisaties**: VAPH en Opgroeien hebben een URI uit het [CBB](https://data.cbb.omgeving.vlaanderen.be/). De FOD Sociale Zekerheid (KBO 0367.303.366) en de Federale Pensioendienst (KBO 0206.738.078) staan er niet in en blijven plaatshouders met hun KBO-nummer. Het CBB is een register van exploitanten in het omgevingsbeleid, geen algemeen organisatieregister; een register met alle overheidsorganisaties op basis van het KBO-nummer zou beter passen. Wie de gegevens over oorlogsinvaliditeit beheert sinds het Nationaal Instituut voor Oorlogsinvaliden in 2018 stopte, is nog uit te zoeken.
- Domeineigenschappen (invaliditeitspercentage, zelfredzaamheid, BelRAI-scores, ...) staan in een schets van een eigen vocabularium, [handicap.ttl](handicap.ttl); resultaten van een evaluatie staan op een `handicap:Evaluatie` die de persoon betreft (`handicap:betrokkene`), en een regel leest beide uit hetzelfde bewijsstuk. Open punten (definitieve namespace, juridische basis per instrument, welke evaluatie telt als er meerdere zijn) staan in [handicap.bs](handicap.bs).
- Structurele vertaling `regels:vertrouwensbasis` → `cccev:hasEvidenceTypeList/specifiesEvidenceType` (CONSTRUCT of N3).
- Een bewijs controleren vereist het dossier, dus persoonsgegevens: wie mag een bewijs controleren, en hoe deelt men het minimaal?
