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

1. *Berekend* uit gegevens die enkel meetellen `volgens KADER`: hun bron moet een toelaatbare soort zijn (bv. MAGDA-antwoord). Een eigen verklaring met hetzelfde sjabloon toont niets aan.
2. *Bevestigd*: de burger dient een bewijsreferentie in, een toegelaten controleur verifieert die cryptografisch buiten de regel. De bevestiging telt alleen voor dezelfde persoon, aanvraag, regeling, deelconditie en toetsparameters. Hergebruik voor een andere aanvraag, een ander persoon of een andere drempel faalt.

Bij een weigering zegt de vraag `ontbrekend` welke deelcondities niet aangetoond zijn.

**Geldigheid.** Een regel en elke deelconditie hebben `regels:geldigVanaf` en eventueel `regels:geldigTot` (laatste dag), gekoppeld aan de rechtsakte die ze invoert of opheft (`regels:ingevoerdDoor`, `regels:opgehevenDoor`). Een aanvraag heeft een `regels:peildatum`; enkel wat op die dag van kracht is, telt. In LN zit die logica op één plaats: `aanvraag … moet VOORWAARDE aantonen`. Zo blijven oude beslissingen reproduceerbaar na een wijziging of opheffing. Deelcondities hebben een stabiele naam, want de letters in de wet verschuiven: in het MB van 7 mei 1999 werd de oorlogsinvaliditeit e), daarna f), en sinds 2005 h).

**Koppeling RDF ↔ Logisch Nederlands.** `regels:naamInUitdrukking` verwijst naar de regeling, een sjabloon, deelconditie, vraag, soort bron of controleur in het LN-bestand. `regels:vertrouwenskader` verwijst naar het kader in `… volgens KADER`, en `regels:toetsparameters` naar `vereist … met toetsparameters [...]`.

**Ontwerpprincipe: eventual interoperability.** [terms.ttl](terms.ttl) gebruikt enkel eigen termen. [alignments.ttl](alignments.ttl) aligneert naar CCCEV 2.2.0, FnO-steps, PROV-O en Dublin Core, met een informatieve mapping naar IBM ODM.

## Bestanden

| Pad | Inhoud |
|---|---|
| [terms.ttl](terms.ttl) | Vocabularium (RDFS, nl/en labels) + codelijsten |
| [alignments.ttl](alignments.ttl) | Aligneringen |
| [voorbeeld.ttl](voorbeeld.ttl) | Casus "Heeft een persoon een handicap?": parkeerkaart, Europese Handicapkaart, twee beslissingen |
| [regels/](regels/) | Uitvoerbare regels (`*.ln`) en testgevallen (`*.test.ln`) |
| [beslissingen/](beslissingen/) | Dossier, bewijs en uitleg van twee voorbeeldbeslissingen |
| `spec.bs` | Specificatie (Bikeshed), nog leeg |

## Uitvoeren

Vereist [eyemind](https://github.com/eyereasoner/eyemind) 0.9.45 of later (`npm install --global eyemind`). Die versie lost drie problemen op die deze voorstudie aankaartte: leesbare uitleg bij negatie, een duidelijke melding bij een cyclus via negatie, en exacte decimale rekenkunde met `round` van nul weg (of `round(X, N, half_even)`).

```sh
# testgevallen
eyemind regels/parkeerkaart.ln regels/parkeerkaart.test.ln
eyemind regels/europese-handicapkaart.ln regels/europese-handicapkaart.test.ln

# een beslissing nemen, uitleggen, bewijzen en controleren
# (aanvraag-an: berekend uit MAGDA; aanvraag-bart: bevestigd zero-knowledge-bewijs)
eyemind           regels/parkeerkaart.ln beslissingen/aanvraag-bart.ln
eyemind --explain regels/parkeerkaart.ln beslissingen/aanvraag-bart.ln
eyemind --check-proof beslissingen/aanvraag-bart.proof.js \
        regels/parkeerkaart.ln beslissingen/aanvraag-bart.ln
```

## Open punten

- **RDF-feiten gelden als vertrouwd kanaal.** eyemind behandelt RDF-feiten (ook in named graphs) als kennisbank, waardoor ze elke `volgens`-voorwaarde halen. Dat past voor bevestigingen van een controleur, maar gegevens uit verschillende bronnen kunnen in RDF niet van elkaar onderscheiden worden. Daarom worden ze nu als LN-scenario aangeleverd. Wenselijk: named graph → bron van de feiten.
- De parkeerkaart toont de bevestigingsroute; de Europese Handicapkaart heeft ze enkel voor `erkenning-fod`.
- **Parkeerkaart** bevat alle negen categorieën van art. 1, 1° van het [MB van 7 mei 1999](https://www.ejustice.just.fgov.be/eli/besluit/1999/05/07/1999022429/justel), met hun inwerkingtreding uit de wijzigingsbesluiten van [2003](https://www.ejustice.just.fgov.be/eli/besluit/2003/03/03/2003022284/justel), [2005](https://www.ejustice.just.fgov.be/eli/besluit/2005/09/26/2005022829/justel) en [2026](https://www.ejustice.just.fgov.be/eli/besluit/2026/09/16/2026202579/justel). Nog niet gemodelleerd: de *formulering* van een categorie die wijzigt zonder dat de voorwaarde verandert (oorlogsinvaliden 1999 vs. 2003), en of i) de pensioenleeftijd zelf moet berekenen (nu een invoer).
- **Europese Handicapkaart** heeft nog geen geldigheid: de begindatum hangt af van de omzetting, die nog niet gevonden is.
- **Europese Handicapkaart** verwijst naar [Richtlijn (EU) 2024/2841](http://data.europa.eu/eli/dir/2024/2841/oj), art. 4, a). De richtlijn moet nog omgezet worden (uiterlijk 5 juni 2027); de Belgische en Vlaamse omzettingsteksten zijn nog niet als ELI gevonden. Welke erkenningen meetellen is vereenvoudigd.
- Het Staatsblad en EUR-Lex geven geen ELI per artikel of punt; die zijn nu blanco knopen met `eli:is_part_of`. MAGDA-diensten en VC-types zijn plaatshouders (`ex:`).
- **Organisaties**: VAPH en Opgroeien hebben een URI uit het [CBB](https://data.cbb.omgeving.vlaanderen.be/). De FOD Sociale Zekerheid (KBO 0367.303.366) en de Federale Pensioendienst (KBO 0206.738.078) staan er niet in en blijven plaatshouders met hun KBO-nummer. Het CBB is een register van exploitanten in het omgevingsbeleid, geen algemeen organisatieregister; een register met alle overheidsorganisaties op basis van het KBO-nummer zou beter passen. Wie de gegevens over oorlogsinvaliditeit beheert sinds het Nationaal Instituut voor Oorlogsinvaliden in 2018 stopte, is nog uit te zoeken.
- Domeineigenschappen (invaliditeitspercentage, zelfredzaamheid, BelRAI-scores, ...) hebben nog geen OSLO-term.
- Structurele vertaling `regels:vertrouwensbasis` → `cccev:hasEvidenceTypeList/specifiesEvidenceType` (CONSTRUCT of N3).
- Een bewijs controleren vereist het dossier, dus persoonsgegevens: wie mag een bewijs controleren, en hoe deelt men het minimaal?
