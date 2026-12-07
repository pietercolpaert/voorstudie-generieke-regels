// Toekenningsregel: parkeerkaart voor personen met een handicap, als IBM ODM-regelproject
// (Operational Decision Manager), in Business Action Language (BAL).
//
// ONTWERP, NIET UITGEVOERD. Er is geen open implementatie van BAL: regels in BAL draaien
// enkel in de decision engine van IBM ODM (via IRL of ARL). Dit bestand legt de regel
// naast parkeerkaart.le en parkeerkaart.n3.
//
// Een ODM-regelproject bestaat uit meerdere artefacten. Ze staan hier samen, als tekst:
//   1. het Business Object Model (BOM) met zijn verwoording (vocabulary);
//   2. een beslissingstabel met de toetsparameters;
//   3. actieregels in BAL, per regelpakket;
//   4. een ruleflow die de pakketten in volgorde uitvoert.
// De sleutelwoorden van BAL (definitions, if, then, set, there is no, ...) zijn Engels;
// de verwoording van het BOM is Nederlands. Commentaar (//) is geen BAL.
//
// Juridische basis: MB van 7 mei 1999 betreffende de parkeerkaart voor personen met een
// handicap, art. 1, 1°.
//   ELI: https://www.ejustice.just.fgov.be/eli/besluit/1999/05/07/1999022429/justel
//
// Hoe de ontwerpkeuzes van de specificatie zich vertalen naar ODM:
//  - Geldigheid in de tijd: elke regel heeft de eigenschappen effectiveDate en
//    expirationDate; ODM filtert de regels bij uitvoering op een datum (hier de peildatum).
//  - Juridische basis per regel: als eigen regeleigenschap (custom property "eli").
//  - Vertrouwensbasis: ODM kent geen named graphs. Het BOM modelleert een bewijsstuk als
//    object met een soort; de afbeelding van het TriG-dossier op het XOM (de Java-
//    objecten) moet de grenzen tussen bewijsstukken en de standaardgraaf bewaren.
//  - Uitleg: ODM houdt bij welke regels vuurden (rule trace), niet waarom; er is geen
//    bewijs dat een derde kan controleren zoals bij eyemind.


// =====================================================================================
// 1. BOM en verwoording
// =====================================================================================
//
// klasse aanvraag            verwoording "aanvraag"
//   aanvrager : persoon        "the aanvrager of {this}"
//   peildatum : datum          "the peildatum of {this}"
//   bewijsstukken : lijst      "the bewijsstukken of {this}"
//   ingediende bewijzen : lijst van tekst   "the ingediende bewijzen of {this}"
//   bevestigingen : lijst      "the bevestigingen of {this}"
//   aangetoonde voorwaarden, weerlegde voorwaarden : lijst van tekst
//   uitkomst : tekst           "the uitkomst of {this}"
//
// klasse bewijsstuk          (een named graph van het dossier)
//   soort : tekst              "the soort of {this}"            (uit de standaardgraaf)
//   ongeldig : booleaans       "{this} is ongeldig"             (zegt zelf iets over zijn soort)
//   persoon : persoon          "the persoon of {this}"
//   blijvende invaliditeit, blijvende invaliditeit onderste ledematen, vermindering
//   zelfredzaamheid, vermindering verplaatsingsmogelijkheden, oorlogsinvaliditeit,
//   score medico-sociale schaal, score zelfredzaamheid kind, BelRAI ADL-score,
//   BelRAI hulpcode IADL vervoer : getal
//   verlamd of geamputeerd bovenste ledematen, op wettelijke pensioenleeftijd : booleaans
//
// klasse bevestiging         (een bevestiging van een controleur)
//   controleur, bevestigd bewijs, voorwaarde : tekst ; persoon : persoon ;
//   aanvraag : aanvraag ; toetsparameters : lijst van getallen


// =====================================================================================
// 2. Beslissingstabel "drempels" (toetsparameters per deelvoorwaarde)
// =====================================================================================
//
//   voorwaarde                       | drempel | tweede drempel | effectiveDate
//   ---------------------------------+---------+----------------+--------------
//   invaliditeit-minstens            |   80    |                | 2000-01-01
//   onderste-ledematen-minstens      |   50    |                | 2000-01-01
//   zelfredzaamheid-minstens         |   12    |                | 2000-01-01
//   verplaatsing-minstens            |    2    |                | 2003-03-01
//   kind-mobiliteit-minstens         |    2    |                | 2005-10-13
//   kind-verplaatsing-minstens       |    2    |                | 2005-10-13
//   oorlogsinvaliditeit-minstens     |   50    |                | 2000-01-01
//   belrai-na-pensioenleeftijd       |    3    |       5        | 2026-10-15
//
// In de regels hieronder staat "the drempel for <voorwaarde>": een functie in het BOM
// die deze tabel opzoekt.


// =====================================================================================
// 3. Actieregels
// =====================================================================================

// --- pakket "aantonen" -------------------------------------------------------------
// Regel "invaliditeit-minstens"  (effectiveDate 2000-01-01; eli: art. 1, 1°, a)

definitions
    set 'de aanvraag' to an aanvraag ;
    set 'het bewijsstuk' to a bewijsstuk in the bewijsstukken of 'de aanvraag'
        where the soort of this bewijsstuk is "vb-magda-fod-handicap"
          and this bewijsstuk is not ongeldig
          and the persoon of this bewijsstuk is the aanvrager of 'de aanvraag' ;
if
    the blijvende invaliditeit of 'het bewijsstuk' is at least the drempel for "invaliditeit-minstens"
then
    add "invaliditeit-minstens" to the aangetoonde voorwaarden of 'de aanvraag' ;
else
    add "invaliditeit-minstens" to the weerlegde voorwaarden of 'de aanvraag' ;

// Dezelfde vorm voor onderste-ledematen-minstens (b), zelfredzaamheid-minstens (d),
// verplaatsing-minstens (e, effectiveDate 2003-03-01) en oorlogsinvaliditeit-minstens (h,
// soort "vb-magda-oorlogsinvaliditeit"), en voor de kinderschalen (f, g; soort
// "vb-magda-groeipakket", effectiveDate 2005-10-13).

// Regel "verlamming-bovenste-ledematen"  (effectiveDate 2000-01-01; eli: art. 1, 1°, c)

definitions
    set 'de aanvraag' to an aanvraag ;
    set 'het bewijsstuk' to a bewijsstuk in the bewijsstukken of 'de aanvraag'
        where the soort of this bewijsstuk is "vb-magda-fod-handicap"
          and this bewijsstuk is not ongeldig
          and the persoon of this bewijsstuk is the aanvrager of 'de aanvraag' ;
if
    'het bewijsstuk' is verlamd of geamputeerd bovenste ledematen
then
    add "verlamming-bovenste-ledematen" to the aangetoonde voorwaarden of 'de aanvraag' ;
else
    add "verlamming-bovenste-ledematen" to the weerlegde voorwaarden of 'de aanvraag' ;

// Regel "belrai-na-pensioenleeftijd"  (effectiveDate 2026-10-15; eli: art. 1, 1°, i)
// Hulpcode 5 = maximale hulp, 6 = volledig afhankelijk; 8 = kwam niet voor, telt niet.

definitions
    set 'de aanvraag' to an aanvraag ;
    set 'het pensioenattest' to a bewijsstuk in the bewijsstukken of 'de aanvraag'
        where the soort of this bewijsstuk is "vb-magda-pensioendienst"
          and this bewijsstuk is not ongeldig
          and the persoon of this bewijsstuk is the aanvrager of 'de aanvraag' ;
    set 'de screener' to a bewijsstuk in the bewijsstukken of 'de aanvraag'
        where the soort of this bewijsstuk is "vb-magda-belrai"
          and this bewijsstuk is not ongeldig
          and the persoon of this bewijsstuk is the aanvrager of 'de aanvraag' ;
if
    all of the following conditions are true :
        - 'het pensioenattest' is op wettelijke pensioenleeftijd
        - the BelRAI ADL-score of 'de screener' is at least the drempel for "belrai-na-pensioenleeftijd"
        - the BelRAI hulpcode IADL vervoer of 'de screener' is between
              the tweede drempel for "belrai-na-pensioenleeftijd" and 6
then
    add "belrai-na-pensioenleeftijd" to the aangetoonde voorwaarden of 'de aanvraag' ;
else
    add "belrai-na-pensioenleeftijd" to the weerlegde voorwaarden of 'de aanvraag' ;

// Regel "bevestigd"  (effectiveDate 2000-01-01; eli: art. 1, 1°)
// Een bevestiging van een toegelaten controleur telt enkel als bewijs, persoon,
// aanvraag, voorwaarde en toetsparameters overeenkomen.

definitions
    set 'de aanvraag' to an aanvraag ;
    set 'de bevestiging' to a bevestiging in the bevestigingen of 'de aanvraag' ;
if
    all of the following conditions are true :
        - the controleur of 'de bevestiging' is "attestcontroleur"
        - the voorwaarde of 'de bevestiging' is one of { "invaliditeit-minstens",
              "onderste-ledematen-minstens", "verlamming-bovenste-ledematen",
              "zelfredzaamheid-minstens", "verplaatsing-minstens" }
        - the ingediende bewijzen of 'de aanvraag' contain the bevestigd bewijs of 'de bevestiging'
        - the persoon of 'de bevestiging' is the aanvrager of 'de aanvraag'
        - the aanvraag of 'de bevestiging' is 'de aanvraag'
        - the toetsparameters of 'de bevestiging' are the toetsparameters for the voorwaarde of 'de bevestiging'
then
    add the voorwaarde of 'de bevestiging' to the aangetoonde voorwaarden of 'de aanvraag' ;

// --- pakket "beslissen" (na "aantonen") -------------------------------------------
// Eén categorie volstaat. Een voorwaarde die zowel aangetoond als weerlegd is, is
// tegenstrijdig en telt niet.

// Regel "toekenning"
definitions
    set 'de aanvraag' to an aanvraag ;
if
    there is at least one voorwaarde in the aangetoonde voorwaarden of 'de aanvraag'
        where the weerlegde voorwaarden of 'de aanvraag' do not contain this voorwaarde
then
    set the uitkomst of 'de aanvraag' to "toegekend" ;

// Regel "weigering": elke geldende voorwaarde is weerlegd en geen enkele aangetoond.
definitions
    set 'de aanvraag' to an aanvraag ;
if
    all of the following conditions are true :
        - every voorwaarde in the geldende voorwaarden of 'de aanvraag'
              is in the weerlegde voorwaarden of 'de aanvraag'
        - the number of elements in the aangetoonde voorwaarden of 'de aanvraag' equals 0
then
    set the uitkomst of 'de aanvraag' to "geweigerd" ;

// Regel "onvoldoende bewijs" (lagere prioriteit dan de twee vorige)
definitions
    set 'de aanvraag' to an aanvraag ;
if
    the uitkomst of 'de aanvraag' is null
then
    set the uitkomst of 'de aanvraag' to "onvoldoende-bewijs" ;


// =====================================================================================
// 4. Ruleflow
// =====================================================================================
//
//   start → [aantonen] → [beslissen] → einde
//
// Bij de start filtert ODM de regels op effectiveDate/expirationDate tegen de peildatum
// van de aanvraag, zoals de geldigheid in de LN- en N3-versie.
