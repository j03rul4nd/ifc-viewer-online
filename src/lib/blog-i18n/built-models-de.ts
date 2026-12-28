import type { BlogPost } from '../blog-posts'
import { buildBuiltModelPosts, type BuiltModelsText } from '../blog-built-models-en'

const DE: BuiltModelsText = {
  lang: 'de',
  category: 'Werkzeuge & Vergleiche',
  posts: [
    {
      title: 'IFC-Brückenmodell: ein Steg in Kyoto zum Öffnen und Zerlegen',
      seoTitle: 'BIM-Brücke: IFC-Beispieldatei zum Öffnen',
      seoDescription: 'Eine vollständige Fußgängerbrücke in IFC 4.3: Pfähle, Lager, Träger, Belag und Geländer. Im Browser über dem Fluss Kamo öffnen und herunterladen.',
      excerpt: 'Kyoto kündigte hier einst einen Steg an und sagte dann Nein. Wir haben einen anderen gezeichnet, erfunden, um zwei Dinge zu sehen: wie eine Brücke in IFC geordnet ist und was eine Brücke mit einer Aussicht macht.',
      heroAlt: 'IFC-Modell eines schlanken Stahlstegs über den Fluss Kamo in Kyoto, dahinter Hügel, davor Ziegeldächer',
      keywords: ['bim brücke', 'ifc brücke', 'ifc beispieldatei', 'ifc 4.3 brücke', 'brückenmodell 3d', 'IfcBridge', 'IfcBridgePart', 'fußgängerbrücke 3d modell', 'bim infrastruktur'],
      faqs: [
        { q: 'Welche IFC-Version brauche ich für eine Brücke?', a: 'IFC 4.3. Dort gibt es IfcBridge und seine Teile. In IFC2x3 oder IFC4 liegt eine Brücke meist als Gebäude oder als allgemeine Objekte vor.' },
        { q: 'Was ist der Unterschied zwischen IfcBridge und IfcBridgePart?', a: 'IfcBridge ist das ganze Bauwerk. IfcBridgePart teilt es: Gründung, Widerlager, Pfeiler, Überbau und Fahrbahnplatte. Träger, Platten und Geländer gehören zu einem Teil.' },
        { q: 'Wo kann ich eine IFC-Beispielbrücke herunterladen?', a: 'Hier: Szene öffnen und die Datei herunterladen, etwa 4 MB. Auch buildingSMART veröffentlicht Beispielbrücken auf GitHub.' },
        { q: 'Ist das die Brücke, die Kyoto in den 1990ern plante?', a: 'Nein. Es ist eine erfundene Brücke an einem öffentlichen Ort und keine Kopie jenes Entwurfs.' },
      ],
      refNotes: ['Wie die Stadt hier 1996 einen Steg ankündigte und 1998 zurückzog.', 'Die möglichen Namen eines Brückenteils: Widerlager, Fahrbahnplatte, Gründung, Pfeiler, Überbau und weitere.', 'Fluss, Wege, Straßen und Gebäude, von den Mitwirkenden (ODbL).'],
      intro: [
        'Ein IFC-Brückenmodell ist eine IfcBridge, die in Teile gegliedert ist: Gründung, Widerlager, Pfeiler, Überbau und Fahrbahnplatte. Jedes Teil enthält seine Träger, Lager, Platten und Geländer.',
        'Hier ist ein vollständiges, über dem Fluss Kamo in Kyoto. Es ist erfunden. Der Fluss, die Straßen und die Häuser ringsum stammen aus der Karte.',
      ],
      open: ['Sie können ', 'den Steg über dem Fluss öffnen', ', im Browser und ohne Konto, und die Datei herunterladen.'],
      takeaways: [
        'Eine Brücke hat keine Geschosse. Ihr Baum geht nach Teilen, von der Gründung bis zum Belag.',
        'Mehr als die Hälfte des Betons steckt in der Gründung, wo ihn niemand sieht.',
        'Die Datei beantwortet Fragen nach Mengen. Die Karte beantwortet Fragen zum Ort.',
        'Was niemand berechnet hat, steht ebenfalls in der Datei.',
      ],
      parts: [
        {
          h: 'Die Brücke, zu der Kyoto Nein sagte',
          p: [
            ['1996 kündigte der Bürgermeister von Kyoto an dieser Stelle einen Steg an, nach dem Vorbild des Pont des Arts in Paris. Viele waren dagegen: gegen die Kopie, gegen den verlorenen Blick auf die Hügel, gegen mehr Menschen in den engen Gassen. Der Plan ', 'wurde 1998 zurückgezogen', '.'],
            'Wir ergreifen keine Partei, und unsere Brücke ist nicht jener Entwurf. Aber die Frage ist gut. Was würde eine Brücke mit diesem Blick machen? Eine Zeichnung auf weißem Papier kann das nicht beantworten. Ein Modell am richtigen Ort zeigt es wenigstens, und dafür ist das Bild oben da: Verschieben Sie die Kante.',
          ],
        },
        {
          h: 'Wie eine Brücke in IFC geordnet ist',
          p: [['Ein Gebäude geht nach Geschossen. Eine Brücke geht nach Teilen, und IFC 4.3 ', 'hat eine Liste von Namen dafür', '. Unsere nutzt fünf Arten in sieben Teilen:']],
          table: {
            headers: ['Teil', 'Was es enthält', 'Elemente'],
            rows: [
              ['Gründung', '20 Bohrpfähle, 4 Pfahlkopfplatten und ihre Bewehrung', '64'],
              ['Zwei Widerlager', 'Steinwände, Treppen, Rampen mit Kehre, Geländer und je 2 Lager', '44'],
              ['Zwei Pfeiler', 'Je ein Schaft, ein Kopfbalken und 2 Lager', '8'],
              ['Überbau', 'Zwei Stahlträger in Abschnitten, Querträger, Konsolen und Schraubstöße', '157'],
              ['Belag', 'Bohlen, Geländer, Leuchten, Bänke und Übergangskonstruktionen', '150'],
            ],
          },
          after: 'Das sind 423 Elemente. Klicken Sie auf eines, und der Baum öffnet sich bei seinem Teil. So wissen Sie immer, wo Sie sind.',
        },
        {
          h: 'Vom Pfahl bis zum Handlauf',
          p: [
            'Folgen Sie dem Gewicht eines Menschen nach unten. Bohlen, ein Querträger aus Stahl, ein Hauptträger, ein Gummilager, der Pfeiler, die Kopfplatte, die Pfähle, der Boden. Jeder Schritt ist ein Objekt mit eigener Klasse, und jedes lässt sich anklicken.',
            'Zwei Dinge lohnen den Blick. Der Träger wird über den Pfeilern höher, von 0,65 auf 1,15 Meter, weil er dort am meisten leistet. Und er berührt nie den Stein: Er liegt auf acht Lagern, vier Reihen zu zweit, damit sich der Stahl im Sommer ausdehnen kann.',
          ],
        },
        {
          h: 'Was die Mengen sagen',
          p: ['Die Datei bringt ihre Mengen mit, niemand muss das Modell von Hand messen:'],
          table: {
            headers: ['Frage', 'Antwort in der Datei'],
            rows: [
              ['Länge und Aufteilung', '68 m: 18 + 32 + 18'],
              ['Stahl des Tragwerks', '61,3 Tonnen'],
              ['Beton', '582,5 m³'],
              ['Alle Pfähle zusammen', '252 m'],
              ['Fläche des Belags', '265 m²'],
              ['Neigung von Belag und Rampen', '1:20 und 1:12'],
            ],
          },
          after: 'Schauen Sie auf den Beton. Bei einer Brücke, die so leicht wirkt, sind 332 dieser Kubikmeter Pfähle und Kopfplatten, unter der Erde, wo kein Projektbild sie zeigt.',
        },
        {
          h: 'Was nur die Karte verrät',
          p: ['Nichts davon steht in der IFC-Datei. Es zeigt sich, wenn die Brücke an ihrem Ort steht:'],
          list: [
            'Das Westende landet in einem kleinen Park, wenige Schritte von Pontochō. Diese Gasse ist schmal, und mehr Menschen gingen hindurch.',
            'Das Ostende landet an einer Straße, unter der eine Bahn und ein Kanal liegen. Die Karte weiß, wo sie verlaufen, nicht wie tief. Unsere Pfähle bleiben auf der Flussseite.',
            'Der Uferweg führt unter der Brücke weiter, also schaut jemand von unten hinauf. Auch die Unterseite ist eine Fassade.',
          ],
        },
        {
          h: 'Prüfen Sie Ihre eigene Brückendatei',
          p: [['Wenn Ihre Brücke aus einem anderen Programm kommt, sehen Sie sich zuerst diese sechs Punkte an. Was sich im Standard geändert hat, steht in ', 'unserem Leitfaden zu IFC 4.3', '.']],
          steps: [
            { title: 'Die Version', body: 'IFC4X3 im Dateikopf. In älteren Versionen gibt es keine IfcBridge.' },
            { title: 'Die Teile', body: 'IfcBridgePart mit einem Typ: PIER, DECK und so weiter. Ein einziges Teil namens „Brücke“ mit allem darin hilft niemandem.' },
            { title: 'Echte Klassen', body: 'Lager als IfcBearing, Pfähle als IfcPile. Ist alles IfcBuildingElementProxy, lässt sich keine Menge nach Klasse abfragen.' },
            { title: 'Mengen', body: 'Längen, Volumen und Gewichte in der Datei, nicht nur in einer eigenen Tabelle.' },
            { title: 'Der Ort', body: 'Eine Kartenumrechnung mit dem richtigen Code. Für Kyoto ist es EPSG:6674. Öffnen Sie die Datei auf der Karte und prüfen Sie beide Enden.' },
            { title: 'Was fehlt', body: 'Sagen Sie, was nicht berechnet oder vermessen wurde. Unsere Datei hat dafür eine eigene Eigenschaftsgruppe.' },
          ],
        },
      ],
      shots: [
        { alt: 'Der Fluss Kamo mit dem erfundenen Stahlsteg von Ufer zu Ufer', caption: 'Verschieben Sie die Kante: der Fluss heute und mit unserer erfundenen Brücke.', before: { alt: 'Der Fluss Kamo zwischen Sanjō und Shijō ohne Brücke', labels: ['Heute', 'Mit Brücke'] } },
        { alt: 'IFC-Steg nach Teilen gefärbt: Pfähle braun, Widerlager gelb, Pfeiler grün, Träger rot und Belag blau, über einem Block Erdreich', caption: 'Dieselbe Datei, eine Farbe je Art von Teil. Braun ist die Gründung, unter der Erde.' },
        { alt: 'Schnitt durch das Gelände an einem Pfeiler: Pfähle, Kopfplatte, Schaft, Lager, Träger, Belag und Geländer', caption: 'Schnitt am Westpfeiler. Die Höhen des Geländes stammen aus dem Relief, die Länge der Pfähle ist angenommen.' },
        { alt: 'Der IFC-Steg allein von der Seite, mit Pfählen, Pfeilern, Widerlagern und Leuchten', caption: 'Die ganze Brücke von der Seite, ohne Umgebung.' },
        { alt: 'Der Steg vom Uferweg am Kamo aus, auf Augenhöhe, mit Bäumen am Ufer', caption: 'Vom Uferweg, auf Augenhöhe. Um diesen Blick ging der Streit.' },
      ],
      honest: { title: 'Ein Modell zum Ansehen, kein Entwurf', text: 'Niemand hat Lasten, Schwingungen, Hochwasser oder Auskolkung berechnet, und es gab kein Bodengutachten. Auch japanische Regeln haben wir nicht geprüft. Die Datei sagt das in einer eigenen Eigenschaftsgruppe. Bauen Sie nicht danach.' },
      limitsH: 'Was es nicht kann',
      limits: [
        'Es hat keine Trassierung. Unser Viewer listet IfcAlignment, zeichnet es aber nicht. Die Formen sind gewöhnliche Volumenkörper.',
        'Es sagt nicht, ob die Brücke eine gute Idee wäre. Es zeigt nur, was man sehen würde.',
        'Wie tief Bahn und Kanal liegen, steht nicht in der Karte. Den Abstand kann das Modell also nicht prüfen.',
      ],
      toolWhy: 'Öffnen Sie Ihre eigene Brücke, in IFC 4.3 oder älter. Kostenlos und ohne Upload.',
    },
    {
      title: 'Umbau in IFC: Bestand, Abbruch und Neubau in 3D',
      seoTitle: 'Abbruch, Bestand und Neubau in IFC',
      seoDescription: 'Eine IFC-Datei mit allem, was bleibt, was wegkommt und was neu ist. Der Umbau einer Wohnung in Barcelona in 3D, in ihrem Haus, mit Download.',
      excerpt: 'Eine Wohnung in der Altstadt von Barcelona vor, während und nach dem Umbau, in einer einzigen IFC-Datei. Und ein Haus, in dem Abstellräume zum Aufzug werden.',
      heroAlt: 'Wohnung in der Altstadt von Barcelona nach dem Umbau von oben, mit gemusterten Fliesenböden, abgehobenen Obergeschossen und den Nachbarhäusern ringsum',
      keywords: ['abbruch neubau plan farben', 'bim bauen im bestand', 'ifc umbau', 'ifc abbruch', 'revit phasen abbruch', 'bestand abbruch neubau', 'aufzug nachrüsten altbau', 'abbruchplan'],
      faqs: [
        { q: 'Wie kennzeichnet IFC eine Wand, die abgebrochen wird?', a: 'Mit der Eigenschaft Status im gemeinsamen Eigenschaftssatz des Bauteils, bei Wänden Pset_WallCommon. Der Wert ist DEMOLISH. Die übrigen sind EXISTING, NEW, TEMPORARY, OTHER, NOTKNOWN und UNSET.' },
        { q: 'Kann eine IFC-Datei den Zustand vorher und nachher enthalten?', a: 'Ja. Alles steht in der Datei, jedes Bauteil mit seinem Status, und der Viewer zeigt oder verbirgt, was zu welchem Zeitpunkt gehört.' },
        { q: 'Welche Farben gelten für Abbruch und Neubau?', a: 'Das hängt vom Land ab. Gelb für Abbruch und Rot für Neues ist in Deutschland, Österreich und Italien verbreitet. Maßgeblich ist die Vorschrift dort, wo Sie den Plan einreichen.' },
        { q: 'Haben auch Räume einen Status?', a: 'Nicht im Standardsatz. Wir haben alte und neue Räume als eigene Raumobjekte gezeichnet und in einem eigenen Eigenschaftssatz markiert.' },
      ],
      refNotes: ['Die möglichen Werte eines Bauteils laut Standard: Abbruch, Bestand, neu, temporär und weitere.', 'Revit exportiert eine Phase des Projekts, ohne andere Angabe die letzte.', 'Straßen und Gebäude rund um Wohnung und Haus, von den Mitwirkenden (ODbL).'],
      intro: [
        'Eine IFC-Datei kann von jeder Wand sagen, ob sie bleibt, wegkommt oder neu ist. Die Eigenschaft heißt Status, ihre Werte sind EXISTING, DEMOLISH und NEW.',
        'Hier ist eine Wohnung in der Altstadt von Barcelona, bei der all das in einer Datei steht, in ihrem Haus und mit abgehobenen Obergeschossen. Die Wohnung ist erfunden. Straße und Nachbarhäuser stammen aus der Karte.',
      ],
      open: ['Sie können ', 'die Baustelle in der Wohnung', ' im Browser öffnen und die Datei herunterladen, ohne Konto.'],
      takeaways: [
        'Eine Eigenschaft, Status, trennt Bestand, Abbruch, Neues und Temporäres.',
        'Die Datei behält die Wände, die wegkommen. So lässt sich der Abbruch messen.',
        'Auch Stützen auf Zeit sind Objekte: Sie kommen und gehen.',
        'Fehlen Ihre Abbruchwände, prüfen Sie zuerst den Export.',
      ],
      parts: [
        {
          h: 'Vier Zustände, eine Datei',
          p: [['Der Standard kennt ', 'eine kurze Liste von Werten', ' dafür, was mit einem Bauteil geschieht. In unserer Wohnung trägt jedes Objekt, das beim Umbau eine Rolle spielt, einen davon:']],
          table: {
            headers: ['Status', 'Was es hier ist', 'Objekte'],
            rows: [
              ['EXISTING', 'Tragende Wände, Balken, Balkone, Wohnungstür', '55'],
              ['DEMOLISH', '7 Trennwände, 2 Öffnungen in der tragenden Wand, 7 Türen, 5 Fenster, Böden, Küche und Bad', '43'],
              ['NEW', '5 Trennwände, eine zugemauerte Öffnung, ein Stahlträger, 4 Türen, 5 Fenster, Böden, Leuchten, Bad', '42'],
              ['TEMPORARY', '6 Stahlstützen und 4 Bohlen, solange die tragende Wand geöffnet wird', '10'],
            ],
          },
          after: 'Im Bild kommt Gelb weg, Rot ist neu, Blau ist temporär und Grau bleibt. Diese Farben haben wir gewählt. Die Regeln für Pläne ändern sich von Land zu Land, die Werte in der Datei nicht.',
        },
        {
          h: 'Wozu der Umbau gut ist',
          p: [
            'Vorher hat die Wohnung neun Räume, drei davon ohne Fenster: ein Alkoven, das Esszimmer und ein Schlafzimmer. Zusammen sind das 30 Quadratmeter ohne Tageslicht.',
            'Nachher sind es sieben. Wohnzimmer und Küche bilden einen Raum von 32 Quadratmetern bis zu den Balkonen. Was dunkel war, gehört jetzt zum Wohnzimmer oder zu einem Schlafzimmer, oder es ist Ankleide und Durchgang. Das steht auch in einer Tabelle, aber im neuen Wohnzimmer zu stehen geht schneller.',
          ],
        },
        {
          h: 'Was sich aus der Datei messen lässt',
          p: ['Die Bauteile, die wegkommen, stehen weiter in der Datei, mit ihren Mengen. So haben die ersten Fragen der Baufirma eine Antwort:'],
          table: {
            headers: ['Frage', 'Antwort in der Datei'],
            rows: [
              ['Wände, die abgebrochen werden', '76,5 m², 8,4 m³ im festen Zustand'],
              ['Alte Beläge, die entfernt werden', '81,7 m²'],
              ['Neue Wände', '48,2 m²'],
              ['Träger über der neuen Öffnung', 'HEB 200 auf zwei Betonauflagern'],
              ['Stützen zum Mieten', '6'],
            ],
          },
          after: 'Die Stützen fehlen in den meisten Plänen. Eine tragende Wand öffnet man in einer Reihenfolge: erst die Stützen, dann der Träger, dann das Loch. Stehen sie im Modell, hat jemand daran gedacht.',
        },
        {
          h: 'Ein Aufzug, wo keiner war',
          p: [
            ['Die zweite Datei ist ein Haus im Eixample. Neben jedem Treppenabsatz lag ein Abstellraum, einer über dem anderen. ', 'In dieser Szene werden sie zum Aufzug', '.'],
            'Was wegkommt, ist wenig und sehr genau: sieben Türen, sieben Wandstücke und acht Deckenstücke, zusammen 24,5 Quadratmeter. Was dazukommt: ein Schacht, sieben Schachttüren und eine Kabine, die 19,65 Meter fährt. Die 546 Objekte, die als Bestand markiert sind, bleiben, wo sie sind.',
          ],
        },
        {
          h: 'Warum Ihre Abbruchwände verschwinden',
          p: [
            ['Eine häufige Überraschung: Der Entwurf enthält die alten Wände, die IFC nicht. Viele Programme exportieren nur einen Zeitpunkt des Projekts. In Revit wählen Sie ', 'die Phase für den Export', ', ohne Angabe ist es die letzte. Dann sind die alten Wände schon weg.'],
            'Es gibt zwei Auswege. Exportieren Sie zwei Dateien, eine je Phase, und öffnen Sie sie zusammen. Oder schreiben Sie den Status an jedes Bauteil und exportieren Sie aus einer Ansicht, in der alles sichtbar ist, sofern Ihr Programm das kann.',
          ],
        },
        {
          h: 'Prüfen Sie Ihre eigene Datei',
          p: [['Bevor Sie einen Umbau verschicken, öffnen Sie ihn und sehen Sie sich diese fünf Punkte an. Haben Sie zwei Dateien statt einer, ', 'vergleichen Sie die beiden Stände', '.']],
          steps: [
            { title: 'Gibt es Status?', body: 'Klicken Sie auf eine Wand und sehen Sie in Pset_WallCommon nach. Steht der Wert nur in einer Eigenschaft Ihres Programms, finden ihn andere nicht.' },
            { title: 'Steht irgendwo DEMOLISH?', body: 'Suchen Sie nach dem Wert. Kein Treffer bei einem Umbau heißt, dass die alten Wände nicht exportiert wurden.' },
            { title: 'Ist alles NEW?', body: 'Manche Exporte markieren das ganze Gebäude als neu. Prüfen Sie eine Wand, von der Sie wissen, dass sie alt ist.' },
            { title: 'Überlappen sich Alt und Neu?', body: 'Eine neue Wand anstelle einer alten ist normal. Zwei neue an derselben Stelle sind es nicht.' },
            { title: 'Sind die Mengen da?', body: 'Ohne Flächen und Volumen muss der Bauschutt von Hand gemessen werden.' },
          ],
        },
      ],
      shots: [
        { alt: 'Die Wohnung nach dem Umbau von oben: großes Wohnzimmer mit gemusterten Fliesen, zwei Schlafzimmer und ein Bad', caption: 'Ziehen Sie die Kante: die Wohnung vorher und nachher, vom selben Standpunkt.', before: { alt: 'Die Wohnung vor dem Umbau von oben, in neun kleine Räume geteilt', labels: ['Vorher', 'Nachher'] } },
        { alt: 'Die Baustelle von oben: abzubrechende Wände in Gelb, neue Wände in Rot, Stützen in Blau und der Rest in Grau', caption: 'Die Baustelle. Gelb kommt weg, Rot ist neu, Blau ist temporär, Grau bleibt.' },
        { alt: 'Neues Wohnzimmer mit Holzbalken, gemustertem Fliesenboden, Kücheninsel und zwei Balkontüren', caption: 'Das neue Wohnzimmer mit Blick zu den Balkonen.' },
        { alt: 'Baustelle aus der Nähe: Stützen und Balken in Blau unter einer grauen tragenden Wand, zwischen gelben Trennwänden und roten neuen Wänden', caption: 'Blaue Stützen halten die tragende Wand, während sie geöffnet wird.' },
        { alt: 'Schnitt durch ein Haus im Eixample mit Treppe und neuem Aufzugsschacht in Rot vom Erdgeschoss bis oben', caption: 'Der neue Schacht, wo die Abstellräume waren.' },
      ],
      honest: { title: 'Eine erfundene Wohnung, kein Projekt', text: 'In dieser Wohnung lebt niemand: Wir haben sie in den Umriss eines Gebäudes der Karte gezeichnet. Träger und Stützen sind nicht berechnet, und die Maße des Aufzugs sind Demowerte, keine Vorschrift. Was eine Wand hält, muss ein Tragwerksplaner entscheiden.' },
      limitsH: 'Was die Datei nicht kann',
      limits: [
        'Sie enthält keine Termine oder Aufgaben. Die Zustände sind da, der Kalender nicht.',
        'Sie zählt weder Abfälle nach Art noch den Platz, den gebrochener Schutt braucht.',
        'Wir haben sie nicht mit den Bauvorschriften von Barcelona abgeglichen.',
      ],
      toolWhy: 'Öffnen Sie Ihren eigenen Umbau und suchen Sie nach DEMOLISH. Kostenlos, ohne Upload.',
    },
    {
      title: 'Aushub und Auffüllung in IFC: ein Haus am steilen Hang',
      seoTitle: 'Haus am Hang: Aushub und Auffüllung in IFC',
      seoDescription: 'Ein Haus am steilen Hang mit Aushub, Stützmauern und Auffüllungen in IFC 4.3. Jeden Abtrag in 3D auf dem echten Gelände ansehen und die Dateien laden.',
      excerpt: 'Drei Geschosse, eine Mauer, die den Hang hält, zehn Abträge und acht Auffüllungen. Ein erfundenes Haus über Barcelona zeigt, wie Erdarbeiten in IFC stehen und wohin der Boden geht.',
      heroAlt: 'Abgestuftes Haus mit Ziegeldächern an einem steilen Hang, im Hintergrund die Stadt Barcelona und das Meer',
      keywords: ['haus am hang schnitt', 'aushub ifc', 'erdarbeiten bim', 'revit gelände aushub', 'stützmauer ifc', 'ifc gelände', 'IfcEarthworksCut', 'aushub volumen berechnen', 'auffüllung hinterfüllung'],
      faqs: [
        { q: 'Wie modelliere ich einen Aushub in IFC?', a: 'Mit IfcEarthworksCut in IFC 4.3. Der Aushub ist mit dem Boden verbunden, aus dem er kommt, meist einem IfcGeotechnicalStratum.' },
        { q: 'Warum ist mein Aushubvolumen zu groß?', a: 'Oft, weil der Aushub ein einfacher Quader ist, der auch Luft über dem Hang enthält. Zählen Sie nur den Teil, der im Boden lag.' },
        { q: 'Braucht Boden nach dem Ausheben mehr Platz?', a: 'Ja. Gewöhnlicher Boden wächst um etwa ein Viertel: Aus 100 Kubikmetern im Boden werden 125 auf dem Lkw. Ton und Fels wachsen stärker.' },
        { q: 'Kann ich diese Mauern für mein Haus übernehmen?', a: 'Nein. Sie haben übliche Maße, und niemand hat sie berechnet. Ein echter Hang braucht ein Bodengutachten und einen Tragwerksplaner.' },
      ],
      refNotes: ['Was ein Abtrag ist, woraus er kommen und was ihn füllen kann.', 'Tabelle 1-1: wie stark Boden beim Lösen wächst und beim Verdichten schrumpft.', 'Das Gelände des Hangs, vom katalanischen Vermessungsinstitut (CC BY 4.0).', 'Straße, Gebäude und Namen rund um das Haus, von den Mitwirkenden (ODbL).'],
      intro: ['In IFC 4.3 ist der Boden, den man wegnimmt, ein IfcEarthworksCut, und der Boden, den man wieder einbaut, ein IfcEarthworksFill. Jeder Abtrag gehört zu dem Boden, aus dem er kommt.', 'Dieses Haus zeigt, wie das zusammenpasst. Es steht an einem steilen Hang über Barcelona, auf dem Gelände der Karte. Das Haus ist erfunden, niemand plant es dort.'],
      open: ['Sie können ', 'das Haus an seinem Hang öffnen', ' und die Dateien herunterladen, im Browser und ohne Konto.'],
      takeaways: ['Ein Abtrag ist ein Loch mit einem Volumen, verbunden mit dem Boden, aus dem er kommt.', 'Derselbe Boden hat drei Volumen: im Boden, auf dem Lkw und verdichtet.', 'Drei kleine Stufen brauchen weniger Aushub an einer Stelle als eine große Plattform.', 'Legen Sie den Aushub in eine eigene Datei, dann wird nichts doppelt gezählt.'],
      parts: [
        {
          h: 'Der Hang bestimmt das Haus',
          p: ['Auf ebenem Grund wählt man eine Höhe und zeichnet den Rest. Am Hang kostet jede Höhe Boden. Liegt das Haus hoch, hängt die Talseite in der Luft. Liegt es tief, steckt die Bergseite in der Erde.', 'Hier fällt das Gelände unter einem zwölf Meter tiefen Haus um etwa sieben Meter. Also geht das Haus mit: drei Geschosse, jedes ein halbes Geschoss tiefer als das vorige. Man kommt oben mit dem Auto an, und das Wohnzimmer liegt unten, mit Terrasse und Aussicht.'],
        },
        {
          h: 'Graben: zehn Abträge',
          p: [['Der Standard sagt, was ein Abtrag ist: ', 'der Hohlraum in einem Stück Boden', ', den später ein Fundament oder wieder Boden füllen kann. In unserer Datei sind es zehn, jeder mit Typ und Volumen:']],
          table: {
            headers: ['Abtrag', 'Typ in IFC', 'Im Boden'],
            rows: [
              ['Oberboden', 'TOPSOILREMOVAL', '139 m³'],
              ['Hinter der bergseitigen Mauer', 'BASE_EXCAVATION', '297 m³'],
              ['Drei Stufen für die Geschosse', 'STEPEXCAVATION', '115 m³'],
              ['Vorplatz und Treppe neben dem Haus', 'CUT', '50 m³'],
              ['Gräben für die Mauern und Pool', 'TRENCH, EXCAVATION', '13 m³'],
              ['Summe', '', '614 m³'],
            ],
          },
          after: 'Fast die Hälfte liegt hinter der bergseitigen Mauer. Dieses Loch ist breiter als die Mauer selbst, denn dort müssen Menschen arbeiten, ohne dass Erde auf sie fällt. Der Plan des fertigen Hauses zeigt es nicht.',
        },
        {
          h: 'Halten: Mauer, Dränage und Luftspalt',
          p: ['Der Hang lehnt nicht am Haus, sondern an einer Stützmauer. Dahinter liegen Kies, ein Filtervlies und ein gelochtes Rohr, das das Wasser ableitet. Zwischen Mauer und Haus verläuft ein belüfteter Spalt. So bleiben die hinteren Räume trocken und haben ein Fenster.', 'Im Schnitt sieht man alles auf einmal. Jedes Teil ist ein Objekt, und Sie können jedes fragen, was es ist.'],
        },
        {
          h: 'Auffüllen: was zurückkommt und was geht',
          p: [['Boden ändert sein Volumen, wenn man ihn bewegt. Wir haben ', 'die Durchschnittswerte eines Handbuchs der US-Armee', ' für gewöhnlichen Boden verwendet: 1 Kubikmeter im Boden sind 1,25 auf dem Lkw und 0,9 nach dem Verdichten.']],
          table: {
            headers: ['Boden', 'Auf dem Lkw'],
            rows: [
              ['Alles, was ausgehoben wird', '767 m³'],
              ['Was zurückkommt: hinter die Mauern, unter Vorplatz und Terrasse, Oberboden', '622 m³'],
              ['Was endgültig abgefahren wird', '145 m³'],
              ['Kies, der gekauft wird', '77 m³'],
            ],
          },
          after: 'Die Lkw fahren also 145 Kubikmeter ab, nicht 614. Und die 614 müssen irgendwo am Hang warten, während die Mauern entstehen. Das ist eine Frage für die erste Besprechung, und das Modell ist ein guter Ort, um sie zu stellen.',
        },
        {
          h: 'Zwei Dateien, und warum',
          p: ['Das Haus ist eine IFC, der Aushub eine andere. Stünden die Abträge in derselben Datei wie das fertige Gelände, könnte ein Programm beim Addieren denselben Boden doppelt zählen.', ['Getrennt erzählen die Dateien die Geschichte auch in der richtigen Reihenfolge: Hang, Abträge, Haus. ', 'Öffnen Sie nur den Aushub', ' und nehmen Sie die Abträge Schritt für Schritt heraus.']],
        },
        {
          h: 'Prüfen Sie Ihre eigene Datei',
          p: [['Brauchen Sie nur die Zahl, ', 'lässt sich ein Aushub auch aus dem Modell berechnen', ', ohne die Abträge zu zeichnen. Haben Sie welche, achten Sie auf Folgendes:']],
          steps: [
            { title: 'Hat jeder Abtrag seinen Boden?', body: 'Ein Abtrag allein ist nicht gültig. Er muss mit einer Bodenschicht oder einer Auffüllung verbunden sein.' },
            { title: 'Ist Luft im Abtrag?', body: 'Sehen Sie ihn von der Seite an. Ragt er über den Hang hinaus, ist sein Volumen zu groß.' },
            { title: 'Welches Volumen ist es?', body: 'Im Boden, gelöst oder verdichtet. IFC hat für jedes eine eigene Menge.' },
            { title: 'Haben die Mauern eine Dränage?', body: 'Eine Stützmauer ohne Weg für das Wasser ist eine Frage wert.' },
            { title: 'Reicht die Hinterfüllung bis zur Mauer?', body: 'Eine Lücke zwischen Füllung und Mauer heißt, dass etwas fehlt.' },
          ],
        },
      ],
      shots: [
        { alt: 'Das fertige Haus vom Hang aus, mit Ziegeldächern, Pool und Terrasse', caption: 'Ziehen Sie die Kante: der Hang vorher und das Haus an seinem Platz.', before: { alt: 'Derselbe Hang ohne das Haus, mit Gras und Bäumen', labels: ['Vorher', 'Nachher'] } },
        { alt: 'Derselbe Hang nach dem Aushub: drei Stufen für die Geschosse und eine breite Grube hinter der bergseitigen Wand', caption: 'Ziehen Sie den Rand: was ausgehoben wird, eine Farbe je Art, und was bleibt.', before: { alt: 'Der Hang vor dem Bau, jeder Abtrag in seiner Farbe: Rot hinter der Wand, Orange für die Geschosse, Gelb für den Hof', labels: ['Aushub', 'Ausgehoben'] } },
        { alt: 'Schnitt durch Hang und Haus: drei Geschosse, die in Stufen hinabgehen, jedes auf seinem Abtrag', caption: 'Schnitt: drei Geschosse, je ein halbes Geschoss versetzt.' },
        { alt: 'Schnitt hinter der bergseitigen Mauer: Kies, Dränage, Stützmauer und belüfteter Spalt neben dem Schlafzimmer', caption: 'Die Mauer hält den Hang. Das Haus steht daneben.' },
      ],
      honest: { title: 'Ein erfundenes Haus an einem echten Hang', text: 'Gelände, Straße und Nachbarn stammen aus der Karte. Haus, Garten und Aushub sind erfunden. Die Bodenschichten sind angenommen, denn es gab keine Bohrung. Mauern und Böschungen sind nicht berechnet.' },
      limitsH: 'Was das Modell nicht kann',
      limits: ['Es ist kein Rat für einen echten Hang. Der Boden entscheidet, und jemand muss ihn untersuchen.', 'Es zeigt weder den Bauablauf noch die Rampe für die Maschinen.', 'Das Gelände hat alle paar Meter einen Punkt. Ein echtes Bauvorhaben braucht eine Vermessung.'],
      toolWhy: 'Öffnen Sie Ihr eigenes Haus und stellen Sie es an seinen Hang. Kostenlos, ohne Upload.',
    },
    {
      title: 'IFC in Google Earth: KMZ oder GLB, am richtigen Ort',
      seoTitle: 'IFC in Google Earth: Export als KMZ oder GLB',
      seoDescription: 'Google Earth öffnet kein IFC. Exportiere dein Modell als KMZ für Earth Pro oder als GLB fürs Web, kostenlos im Browser, am richtigen Ort und nach Norden.',
      excerpt: 'Google Earth öffnet kein IFC. Eine Datei passt zu Earth Pro, eine andere zum Web. So entstehen beide im Browser, und das sind die drei Fehler, durch die ein Gebäude in der Luft hängt.',
      heroAlt: 'IFC-Modell eines gestuften Hauses am Hang, umgeben von Straßen und Gebäuden in Barcelona',
      keywords: ['ifc google earth', 'ifc in google earth importieren', 'ifc in kmz', 'ifc in kml', 'ifc in kml umwandeln', 'revit google earth', 'archicad google earth', 'glb google earth importieren', 'kmz 3d modell'],
      faqs: [
        { q: 'Kann Google Earth eine IFC-Datei öffnen?', a: 'Nein. Google Earth Pro liest ein KMZ mit einem COLLADA-Modell darin. Google Earth im Web liest ein GLB. Vorher musst du das IFC umwandeln.' },
        { q: 'Warum schwebt mein Modell oder steckt im Boden?', a: 'Eine Höhe über dem Meer wurde als Höhe über dem Gelände gelesen, oder umgekehrt. Exportiere zuerst auf dem Gelände und ändere das nur, wenn du die genaue Höhe brauchst.' },
        { q: 'Warum ist mein Modell in Google Earth Pro schwarz?', a: 'In unserem Test las Earth Pro auf Spanisch eine Farbe wie 0.7098 als null, weil dort das Komma das Dezimalzeichen ist, wie im Deutschen. Unser KMZ schreibt Farben ohne Dezimalpunkt.' },
        { q: 'Bleiben die IFC-Eigenschaften erhalten?', a: 'Nein. KMZ und GLB enthalten Formen und Farben. Behalte das IFC als Original.' },
      ],
      refNotes: ['Welche 3D-Dateien Google Earth im Web annimmt, und die Grenzen. Gelesen am 28. Dezember 2026.', 'Wie ein KML ein Modell platziert: Position, Höhe und Drehung.', 'Straßen, Gebäude und Namen rund um das Haus, von den Mitwirkenden (ODbL).'],
      intro: ['Google Earth öffnet keine IFC-Dateien. Für Google Earth Pro, das Programm für den Desktop, brauchst du ein KMZ. Für Google Earth im Web brauchst du ein GLB.', 'Beide kannst du im Browser erstellen, kostenlos und ohne das Modell hochzuladen. Schwierig ist nicht das Format, sondern der Ort: Position, Höhe und Norden.'],
      open: ['Zum Üben kannst du ', 'dieses Haus am Hang öffnen', ' und exportieren. An einem Hang sieht man alle Fehler auf einmal.'],
      takeaways: ['Earth Pro liest KMZ. Earth im Web liest GLB.', 'Schalte vor dem Export die Karte ein: Sie sagt der Datei, wo das Modell steht.', 'Beginne mit der Höhe „Auf dem Gelände“.', 'Formen und Farben reisen mit. Klassen und Eigenschaften nicht.'],
      parts: [
        {
          h: 'Welche Datei für welches Google Earth',
          p: ['Es gibt zwei Programme mit demselben Namen, und sie lesen nicht dieselben Dateien.'],
          table: {
            headers: ['', 'Google Earth Pro', 'Google Earth im Web'],
            rows: [
              ['Datei', 'KMZ mit einem COLLADA-Modell', 'GLB'],
              ['Ort', 'Steht in der Datei', 'Du platzierst es von Hand'],
              ['Norden', 'Steht in der Datei', 'In unserem GLB schon gedreht'],
              ['Zum Verschicken', 'Eine Datei per E-Mail', 'Du teilst das Projekt'],
            ],
          },
          after: ['Im Web sind 3D-Modelle noch eine experimentelle Funktion. ', 'Laut der Hilfeseite von Google', ' ist GLB das einzige Format, verknüpfte Texturen und Animationen werden nicht unterstützt, und Metall kann falsch aussehen. Ein Projekt mit 3D-Modellen lässt sich auch nicht als KML oder KMZ exportieren.'],
        },
        {
          h: 'Von IFC zu KMZ oder GLB, Schritt für Schritt',
          p: ['Die Schritte sind gleich für ein Modell aus Revit, Archicad, Tekla oder jedem Programm, das IFC speichert:'],
          steps: [
            { title: 'IFC öffnen und die Karte einschalten', body: 'Hat die Datei Koordinaten, kommt das Modell an seinen Ort. Wenn nicht, suche die Adresse und setze das Modell dort ab.' },
            { title: 'Mit der Umgebung vergleichen', body: 'Straßen und Nachbarn sollten zum Modell passen. Hier lässt es sich leichter korrigieren als später.' },
            { title: 'Exportieren öffnen und Google Earth suchen', body: 'Wähle „Earth Pro (KMZ)“ oder „Earth Web (GLB)“. Alle sichtbaren Modelle kommen in eine Datei. Blende also aus, was du nicht verschicken willst.' },
            { title: 'Für Earth Pro: das KMZ öffnen', body: 'Ein Doppelklick genügt. Das Programm fliegt zum Modell.' },
            { title: 'Fürs Web: das GLB importieren', body: 'Wähle in einem Projekt „Datei“ und dann „Datei importieren“. Platziere das Modell danach mit den Koordinaten aus unserem Fenster. Es gibt eine Schaltfläche zum Kopieren.' },
          ],
        },
        {
          h: 'Fehler eins: die Höhe',
          p: [['Ein KML kann die Höhe auf zwei Arten zählen: ', 'ab dem Gelände oder ab dem Meer', '. Liegt dein Erdgeschoss 120 Meter über dem Meer und das Programm zählt ab dem Gelände, hängt das Gebäude 120 Meter hoch in der Luft. Umgekehrt steckt es im Boden.'], 'Deshalb stellen wir Modelle standardmäßig auf das Gelände. Die Option „Über dem Meeresspiegel“ ist für eine vermessene Höhe da. Auch dann kann das Relief in Google Earth um einige Meter von deinem abweichen, und ein richtiges Modell wirkt etwas zu hoch oder zu tief.'],
        },
        {
          h: 'Fehler zwei: der Norden',
          p: ['Viele Modelle sind gerade auf dem Blatt gezeichnet, nicht nach Norden. Geht die Drehung verloren, steht das Gebäude quer über der Straße.', 'Es gibt denselben Fehler auch in klein. Kartengitter sind nicht genau nach Norden gedreht: Der Unterschied kann ein oder zwei Grad betragen. Bei einem 100 Meter langen Gebäude verschieben zwei Grad das Ende um dreieinhalb Meter. Unser Export misst die Drehung auf der Karte, damit ist beides enthalten.'],
        },
        {
          h: 'Fehler drei: Größe und Gewicht',
          p: ['Ist das Modell tausendmal zu klein, hat ein Programm Millimeter als Meter gelesen. Unsere Dateien sind in Metern. Google schlägt für ein unsichtbares Modell einen Test vor: den Maßstab auf 1000 % setzen.', 'Auch das Gewicht zählt. Ein Krankenhaus mit allen Rohren ist zu viel für einen Globus. Wir hören bei einer Million Dreiecken auf und lassen zuerst die kleinsten Teile weg. Das Fenster zeigt dir, wie viele. Wenn du selbst entscheiden willst, blende Rohre und Möbel vor dem Export aus.'],
        },
        {
          h: 'Was verloren geht, und wann ein Globus nicht reicht',
          p: ['Eine Wand ist in Google Earth eine Form mit einer Farbe. Sie weiß nicht mehr, dass sie eine Wand ist, in welchem Geschoss sie steht oder wie lange sie einem Brand standhält. Um zu zeigen, wo ein Projekt steht, genügt das. Um daran zu arbeiten, nicht.', ['Behalte dafür das IFC und ', 'sieh es dir auf einer 3D-Karte an', ', die seine Daten noch liest. Du kannst eine Wand anklicken, das Gelände schneiden oder die Sonne bewegen.']],
        },
      ],
      shots: [
        { alt: 'Das Haus am Hang an seinem Ort auf der 3D-Karte, neben seiner Straße', caption: 'Das Modell an seinem Ort, vor dem Export. Das Haus ist erfunden, der Hang ist echt.' },
        { alt: 'Dasselbe Haus auf dem Hang, in der richtigen Höhe', caption: 'Zieh am Rand: dasselbe Haus mit falscher und mit richtiger Höhe.', before: { alt: 'Das Haus hängt wegen einer falschen Höhe über dem Hang in der Luft', labels: ['Falsche Höhe', 'Auf dem Gelände'] } },
        { alt: 'Das Haus von oben, nach Norden gedreht und parallel zu seiner Straße', caption: 'Zieh am Rand: Drehung verloren und Drehung richtig.', before: { alt: 'Das Haus von oben, falsch gedreht quer über dem Hang', labels: ['Drehung verloren', 'Richtiger Norden'] } },
        { alt: 'Schnitt durch das Haus auf der Karte, mit Räumen, Wänden und dem Boden dahinter', caption: 'Mit dem IFC kannst du das Haus noch schneiden und jedes Teil fragen, was es ist.' },
      ],
      honest: { title: 'Was wir getestet haben', text: 'Wir haben unser KMZ in Google Earth Pro 7.3 geöffnet, und das Modell stand mit seinen Farben am richtigen Ort. Den GLB-Import im Web haben wir nicht Schritt für Schritt geprüft: Google nennt ihn experimentell, und er kann sich ändern. Die Bilder stammen von unserer Karte, nicht aus Google Earth. Wir haben nichts mit Google zu tun.' },
      limitsH: 'Was der Export nicht macht',
      limits: ['Er überträgt keine Texturen: Jedes Teil hat seine einfache Farbe.', 'Er lässt Gelände weg, das als IfcSite gespeichert ist, denn Google Earth hat sein eigenes.', 'Er erstellt kein KML nur mit dem Umriss des Gebäudes.'],
      toolWhy: 'Öffne dein IFC, schalte die Karte ein und speichere das KMZ. Kostenlos, ohne etwas hochzuladen.',
    },
  ],
}

export const BUILT_MODEL_POSTS_DE: BlogPost[] = buildBuiltModelPosts(DE)
