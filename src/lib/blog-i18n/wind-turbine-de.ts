import { buildWindTurbinePost, type WindTurbineText } from '../blog-wind-turbine-en'

const DE: WindTurbineText = {
  lang: 'de',
  category: 'Werkzeuge & Vergleiche',
  post: {
    title: 'Windrad als IFC: 40 alte Türme und ein neuer',
    seoTitle: 'Windrad als IFC-Modell: öffnen und schneiden',
    seoDescription: 'Ein Windrad als IFC-Modell auf einem echten Höhenzug, neben denen der 1990er-Jahre. Mit passenden IFC-Klassen, Schnitt durchs Innere und Größenvergleich.',
    excerpt: 'Auf einem Höhenzug in Navarra stehen 40 Windräder aus den 1990er-Jahren. Wir haben eines in heutiger Größe danebengestellt, als IFC-Datei, die Sie öffnen, aufschneiden und von innen ansehen können.',
    heroAlt: 'Ein großes modernes Windrad auf einem Höhenzug im warmen Abendlicht, dahinter eine Reihe viel kleinerer aus den 1990er-Jahren',
    keywords: ['Windrad IFC', 'Windkraftanlage BIM', 'Windrad 3D Modell', 'Windpark BIM', 'Windrad Größenvergleich', 'Windpark Sichtbarkeit', 'Windrad Fundament', 'IFC 4.3', 'IfcElectricGenerator'],
    faqs: [
      { q: 'Welche IFC-Klasse hat ein Windrad?', a: 'IFC 4.3 hat keine eigene. Wir nehmen eine IfcFacility für das Ganze und allgemeine Klassen für die Teile, und bei jedem Teil steht im Typ, was es ist.' },
      { q: 'Wie hoch ist ein modernes Windrad im Vergleich zu einem aus den 1990er-Jahren?', a: 'In diesem Beispiel sind es 199,5 Meter bis zur Blattspitze, gegenüber 59,5 Metern.' },
      { q: 'Ist auf der Sierra del Perdón ein neues Windrad geplant?', a: 'Uns ist kein solches Projekt bekannt. Das Modell ist erfunden und steht nur dort, um Größen zu vergleichen.' },
      { q: 'Kann ich diese Bilder für einen Genehmigungsantrag verwenden?', a: 'Nein. Dafür braucht es geprüfte Fotomontagen nach der Methode, die Ihre Behörde verlangt.' },
    ],
    refNotes: ['Die Seite des Eigentümers über den Windpark: 40 Windräder mit 500 kW und der Nabe auf 40 Metern, die ersten sechs seit Dezember 1994.', 'Eine Frage von 2022, welche Klassen für ein Windrad passen, mit unterschiedlichen Meinungen.', 'Die Klasse für eine Maschine, die mechanische Energie in Strom umwandelt.', 'Die alten Windräder, die Straße und die Wege, von ihren Mitwirkenden (ODbL).'],
    intro: [
      'Wie groß ein Windrad ist, lässt sich schwer einschätzen. Auf einem Plan ist es eine Zahl, und auf einem Höhenzug steht nichts daneben, mit dem man es vergleichen könnte.',
      'Hier schon. Auf der Sierra del Perdón bei Pamplona stehen seit den 1990er-Jahren 40 Windräder. Wir haben eines in heutiger Größe danebengestellt, als IFC-Datei.',
    ],
    open: ['Sie können ', 'den Höhenzug mit dem Windrad öffnen', ', im Browser und ohne Konto. Die alten Windräder kommen aus der Karte. Das neue ist erfunden, und niemand plant es dort.'],
    takeaways: [
      'IFC 4.3 hat keine Klasse für Windräder. Man baut sie aus allgemeinen Klassen auf und gibt an, was jedes Teil ist.',
      'Drei Windräder in heutiger Größe haben so viel Nennleistung wie die 40 alten.',
      'Aus 3,4 Kilometern wirkt das neue so hoch wie ein altes aus 1 Kilometer.',
      'Das meiste, was es hält, liegt unter dem Gras: ein Fundament von 24 Metern Breite.',
    ],
    parts: [
      {
        h: 'Zwei Größen, dreißig Jahre dazwischen',
        p: [['Die ersten sechs Windräder auf diesem Höhenzug gingen im Dezember 1994 in Betrieb. ', 'Ihr Eigentümer beschreibt sie', ' als die damals größten der Welt. Neben einem heutigen sehen sie aus wie Modelle.']],
        table: {
          headers: ['', 'Auf dem Höhenzug', 'Das neue'],
          rows: [
            ['Nabenhöhe', '40 m', '118 m'],
            ['Rotor', '39 m', '163 m'],
            ['Blattspitze', '59,5 m', '199,5 m'],
            ['Nennleistung', '500 kW', '6.800 kW'],
          ],
        },
        after: 'Der Rotor der alten Windräder ist unsere Annahme, nach der üblichen Größe dieser Klasse. Vierzig mal 500 Kilowatt sind 20 Megawatt. Drei mal 6,8 sind 20,4.',
      },
      {
        h: 'IFC hat keine Klasse für Windräder',
        p: [
          ['Brücken, Straßen und Bahnstrecken haben in IFC 4.3 eigene Klassen. Windräder nicht. 2022 wurde ', 'im Forum des Standards danach gefragt', ', und auf eine einzige Antwort einigte man sich nicht.'],
          ['Dies ist also ein vernünftiger Weg, nicht der einzige. Ordnen Sie nicht das ganze Windrad als Generator ein: ', 'Diese Klasse ist für die Maschine', ', die den Strom erzeugt, und die sitzt im Inneren.'],
        ],
        table: {
          headers: ['Teil', 'Klasse', 'Typ'],
          rows: [
            ['Das ganze Windrad', 'IfcFacility', 'Windrad'],
            ['Fundament', 'IfcFooting', 'PAD_FOOTING'],
            ['128 Ankerbolzen', 'IfcMechanicalFastener', 'ANCHORBOLT'],
            ['Turm aus fünf Abschnitten', 'IfcElementAssembly', 'MAST'],
            ['Rotor und seine drei Blätter', 'IfcElementAssembly, IfcMember', 'Eigene Namen von uns'],
            ['Generator', 'IfcElectricGenerator', 'Eigener Name von uns'],
            ['Transformator', 'IfcTransformer', 'VOLTAGE'],
            ['Aufzug', 'IfcTransportElement', 'ELEVATOR'],
            ['Rote Lichter', 'IfcAlarm', 'LIGHT'],
          ],
        },
        after: 'Die Zahlen für das Ganze, etwa Nabenhöhe und Rotorfläche, stehen in einer eigenen Merkmalgruppe von uns. Ein anderes Programm kann sie lesen, wird sie aber nicht am Namen erkennen.',
      },
      {
        h: 'Der Maschinenraum, aufgeschnitten',
        p: ['In 118 Metern Höhe liegt ein Raum, so lang wie ein Bus. Die Tour nimmt eine Seite weg, und Sie sehen, wie aus Wind Strom wird, von links nach rechts:'],
        steps: [
          { title: 'Rotor und Hauptwelle', body: 'Die drei Blätter drehen sich langsam und mit viel Kraft.' },
          { title: 'Getriebe', body: 'Es macht aus langsam schnell, wie die Gangschaltung am Fahrrad.' },
          { title: 'Generator', body: 'Er erzeugt den Strom, mit 690 Volt.' },
          { title: 'Transformator', body: 'Er bringt ihn auf 30.000 Volt, damit dünnere Kabel genügen.' },
        ],
      },
      {
        h: 'Den Turm hinunter und unter das Gras',
        p: [
          'Der Turm ist ein Stahlrohr, am Fuß 4,3 Meter breit. Innen gibt es eine Leiter bis auf 113 Meter, einen Aufzug für zwei Personen und die Kabel, die nach unten führen.',
          'Was beim Spaziergang niemand sieht, ist das Fundament. In diesem Modell ist es ein runder Betonkörper, 24 Meter breit, mit 582 Kubikmetern. Darauf kommt wieder Erde, und das Gras wächst nach.',
          'Berechnet haben wir es nicht. Ein echtes Fundament hängt vom Baugrund ab, und vorher muss jemand bohren.',
        ],
      },
      {
        h: 'Wie groß wirkt es aus der Ferne?',
        p: ['Das hängt vom Winkel ab, und den kann man ausrechnen. Der Vollmond ist etwa ein halbes Grad breit. Zum Vergleich:'],
        table: {
          headers: ['Aus', 'Altes Windrad', 'Neues Windrad'],
          rows: [['1 km', '3,4°', '11,3°'], ['5 km', '0,7°', '2,3°'], ['15 km', '0,2°', '0,8°']],
        },
        after: 'Das sind Höhen auf ebenem Gelände, vom Fuß bis zur Spitze. Hügel verdecken einen Teil davon, Dunst noch mehr. Das Bild zeigt es aus 5 Kilometern, mit einem vergrößerten Ausschnitt.',
      },
      {
        h: 'Das rote Licht in der Nacht',
        p: ['Auf dem Dach sitzen zwei rote Lichter, die Flugzeuge warnen. In der Datei sind sie Objekte wie alle anderen, und die Nachtansicht des Viewers schaltet sie ein.'],
      },
      {
        h: 'Machen Sie es mit Ihrem eigenen Windrad',
        p: ['Das geht genauso mit dem Modell eines Herstellers oder mit Ihrem eigenen:'],
        steps: [
          { title: 'Exportieren Sie es als IFC', body: 'IFC 4.3 ist die beste Wahl, wenn Sie Infrastrukturbauwerke und Erdarbeiten brauchen. Ältere Versionen lassen sich auch öffnen.' },
          { title: 'Geben Sie ihm seinen Platz', body: 'Mit Koordinaten in der Datei steht es gleich auf seinem Höhenzug, auf der Höhe des Geländes.' },
          { title: 'Sehen Sie es von dort an, wo Menschen wohnen', body: 'Gehen Sie auf der Karte ins nächste Dorf und drehen Sie sich um.' },
        ],
        after: ['Steht es am falschen Ort, ', 'prüfen Sie zuerst seine Koordinaten', '.'],
      },
    ],
    shots: [
      { alt: 'Derselbe Höhenzug mit einem neuen Windrad, viel höher als die Reihe der alten dahinter', caption: 'Ziehen Sie an der Kante: der Höhenzug heute und mit einem Windrad in heutiger Größe.', before: { alt: 'Der Höhenzug der Sierra del Perdón mit seiner Reihe alter Windräder', labels: ['Heute', 'Mit einem neuen'] } },
      { alt: 'Vorderansicht eines hohen neuen Windrads neben einem kleinen alten, mit einem vergrößerten Ausschnitt einer Person am Fuß', caption: 'Neu und alt nebeneinander. Im Rahmen vergrößert: eine Person am Fuß des Turms.' },
      { alt: 'Aufgeschnittener Maschinenraum des Windrads mit Welle, Getriebe, Generator und Transformator', caption: 'Der Maschinenraum, aufgeschnitten. Maße und Anordnung sind angenommen.' },
      { alt: 'Aufgeschnittener Turmfuß mit Schaltschränken, gelber Aufzugskabine, Leiter und Kabeln', caption: 'Der Eingang: Schränke, Aufzug und Leiter.' },
      { alt: 'Aufgeschnittener Boden unter dem Turm, das breite runde Fundament in Dunkelbraun', caption: 'Was unter dem Gras bleibt. Die Schnittfläche des Betons ist dunkelbraun gezeichnet.' },
      { alt: 'Eine Person in gelber Jacke neben der Treppe und dem weißen Turm', caption: 'Eine Person von 1,75 Metern an der Tür.' },
      { alt: 'Landschaft aus fünf Kilometern Entfernung, der Höhenzug in einem Rahmen vergrößert, darin überragt das neue Windrad die alten', caption: 'Aus 5 Kilometern. Der Rahmen vergrößert die Bildmitte dreifach.' },
      { alt: 'Der obere Teil des Windrads bei Nacht mit zwei leuchtenden roten Lichtern, dahinter die alten Windräder', caption: 'Die roten Lichter bei Nacht.' },
    ],
    honest: { title: 'Erfunden und nicht berechnet', text: 'Das neue Windrad ist kein Projekt und keinem Hersteller nachgebaut. Wir haben weder Wind noch Lasten, Baugrund oder Stromnetz geprüft. Die Karte zeichnet nur die alten Windräder nahe am Modell, nicht alle 40, und in geschätzter Größe, denn OpenStreetMap nennt nur ihre Leistung.' },
    limitsH: 'Was das nicht leistet',
    limits: [
      'Die Blätter stehen still. Eine IFC-Datei enthält keine Bewegung, und die Szene hat keine Winddaten.',
      'Es sagt nichts über Lärm oder den Schattenwurf der drehenden Blätter.',
      'Es ist keine geprüfte Fotomontage. Eine Behörde wird eine verlangen.',
    ],
    toolWhy: 'Öffnen Sie die IFC Ihres Windrads oder Ihres Gebäudes und setzen Sie sie auf ihren Hügel. Kostenlos, und nichts wird hochgeladen.',
  },
}

export const WIND_TURBINE_POST_DE = buildWindTurbinePost(DE)
