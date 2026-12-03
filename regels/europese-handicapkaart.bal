// Toekenningsregel: Europese Handicapkaart (Vlaanderen), als IBM ODM-regelproject in
// Business Action Language (BAL).
//
// ONTWERP, NIET UITGEVOERD. Er is geen open implementatie van BAL; zie parkeerkaart.bal
// voor de opbouw van een ODM-regelproject en hoe de ontwerpkeuzes zich vertalen.
// Het BOM is dat van parkeerkaart.bal, met drie booleaanse gegevens op een bewijsstuk:
//   erkend met handicap door de FOD, ingeschreven bij het VAPH,
//   zorgtoeslag voor een specifieke ondersteuningsbehoefte.
//
// Juridische basis: Richtlijn (EU) 2024/2841, art. 4, a).
//   ELI: http://data.europa.eu/eli/dir/2024/2841/oj
// De richtlijn moet nog omgezet worden; welke erkenningen meetellen is VEREENVOUDIGD.


// --- pakket "aantonen" -------------------------------------------------------------

// Regel "erkenning-fod"  (eli: art. 4, a)
definitions
    set 'de aanvraag' to an aanvraag ;
    set 'het bewijsstuk' to a bewijsstuk in the bewijsstukken of 'de aanvraag'
        where the soort of this bewijsstuk is "vb-magda-fod-handicap"
          and this bewijsstuk is not ongeldig
          and the persoon of this bewijsstuk is the aanvrager of 'de aanvraag' ;
if
    'het bewijsstuk' is erkend met handicap door de FOD
then
    add "erkenning-fod" to the aangetoonde voorwaarden of 'de aanvraag' ;
else
    add "erkenning-fod" to the weerlegde voorwaarden of 'de aanvraag' ;

// Regel "inschrijving-vaph"  (eli: art. 4, a)
definitions
    set 'de aanvraag' to an aanvraag ;
    set 'het bewijsstuk' to a bewijsstuk in the bewijsstukken of 'de aanvraag'
        where the soort of this bewijsstuk is "vb-magda-vaph"
          and this bewijsstuk is not ongeldig
          and the persoon of this bewijsstuk is the aanvrager of 'de aanvraag' ;
if
    'het bewijsstuk' is ingeschreven bij het VAPH
then
    add "inschrijving-vaph" to the aangetoonde voorwaarden of 'de aanvraag' ;
else
    add "inschrijving-vaph" to the weerlegde voorwaarden of 'de aanvraag' ;

// Regel "zorgtoeslag-ondersteuningsbehoefte"  (eli: art. 4, a)
definitions
    set 'de aanvraag' to an aanvraag ;
    set 'het bewijsstuk' to a bewijsstuk in the bewijsstukken of 'de aanvraag'
        where the soort of this bewijsstuk is "vb-magda-groeipakket"
          and this bewijsstuk is not ongeldig
          and the persoon of this bewijsstuk is the aanvrager of 'de aanvraag' ;
if
    'het bewijsstuk' heeft zorgtoeslag voor een specifieke ondersteuningsbehoefte
then
    add "zorgtoeslag-ondersteuningsbehoefte" to the aangetoonde voorwaarden of 'de aanvraag' ;
else
    add "zorgtoeslag-ondersteuningsbehoefte" to the weerlegde voorwaarden of 'de aanvraag' ;

// Regel "bevestigd": enkel de FOD-erkenning kan bevestigd worden, door de attestcontroleur.
definitions
    set 'de aanvraag' to an aanvraag ;
    set 'de bevestiging' to a bevestiging in the bevestigingen of 'de aanvraag' ;
if
    all of the following conditions are true :
        - the controleur of 'de bevestiging' is "attestcontroleur"
        - the voorwaarde of 'de bevestiging' is "erkenning-fod"
        - the ingediende bewijzen of 'de aanvraag' contain the bevestigd bewijs of 'de bevestiging'
        - the persoon of 'de bevestiging' is the aanvrager of 'de aanvraag'
        - the aanvraag of 'de bevestiging' is 'de aanvraag'
then
    add "erkenning-fod" to the aangetoonde voorwaarden of 'de aanvraag' ;

// --- pakket "beslissen": zoals in parkeerkaart.bal (één erkenning volstaat) ----------
