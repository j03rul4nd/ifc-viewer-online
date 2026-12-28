import { buildSnowGondolaPost, type SnowGondolaText } from '../blog-snow-gondola-en'

const DE: SnowGondolaText = {
  lang: 'de',
  category: 'Digitale Zwillinge',
  post: {
    title: '3D-Pistenplan mit gemessenem Schnee und einer Gondelbahn als IFC',
    seoTitle: '3D-Pistenplan mit gemessenem Schnee und Gondel',
    seoDescription: '3D-Pistenplan im Browser: Pisten und Lifte aus der Karte, gemessene Schneehöhen und eine Gondelstation als IFC, durch die Kabinen fahren.',
    excerpt: 'Ein kleines Skigebiet in Südtirol, gezeichnet aus der offenen Karte. Die Schneehöhe haben Menschen am Berg gemessen. Die Gondelstation ist eine IFC-Datei, und die Kabinen der Karte fahren hindurch.',
    heroAlt: 'IFC-Gondelstation in der Abenddämmerung mit eingeschaltetem Licht, Kabinen am Seil und einer roten Piste am verschneiten Berg dahinter',
    keywords: ['3D Pistenplan', 'Pistenplan 3D', 'Skigebiet 3D Karte', 'Schneehöhen Karte', 'Schneehöhe Skigebiet', 'Liftstatus API', 'Gondelbahn Talstation', 'IfcSensor', 'digitaler Zwilling'],
    faqs: [
      { q: 'Ist der Liftstatus auf diesem Pistenplan live?', a: 'Nein. Die Lifte folgen einem simulierten Tag, und das steht auch auf dem Bildschirm. Von den Werten, die sich ändern, kommt nur die Schneehöhe aus einer echten Quelle.' },
      { q: 'Woher kommt die Schneehöhe?', a: 'Von drei Messpunkten in Reinswald, die der Open Data Hub South Tyrol unter CC0 veröffentlicht. Bei jedem Wert steht, wann er gemessen wurde.' },
      { q: 'Gibt es eine offene API für den Liftstatus?', a: 'Wir haben keine mit einer klaren offenen Lizenz gefunden. Wenn Sie ein Skigebiet betreiben, kann Ihr eigenes System dieselbe Szene versorgen.' },
      { q: 'Kann ich meine eigene Station auf die Karte setzen?', a: 'Ja, mit einer IFC, die ihre Koordinaten enthält. Hat sie ein Element mit dem Namen „Drive wheel“, läuft das Seil der Karte dorthin.' },
    ],
    refNotes: ['Schneehöhe, Neuschnee und Temperatur an Punkten in ganz Südtirol, als CC0 gekennzeichnet. Manche Einträge sind Jahre alt, achten Sie also auf das Datum.', 'Die Liste der Sensortypen in IFC. Die Schneehöhe ist einer davon.', 'Lifte, Pisten, Gebäude und Straßen der Gegend, von ihren Mitwirkenden (ODbL).'],
    intro: [
      'Ein Pistenplan zeigt Ihnen, wo die Pisten sind. Selten sagt er, wie viel Schnee darauf liegt, und in die Station, in der der Tag beginnt, lässt er Sie auch nicht.',
      'Dieser kann beides. Er zeigt Reinswald, ein kleines Skigebiet in Südtirol. Pisten und Lifte kommen aus der offenen Karte, der Schnee wurde dort gemessen, und die Gondelstation ist eine IFC-Datei.',
    ],
    open: ['Sie können ', 'den Berg öffnen', ', im Browser und ohne Konto. Die Schneehöhen sind echt und tragen ein Datum. Die Station ist erfunden, und der Tag der Lifte ist simuliert.'],
    takeaways: [
      'Eine Schneehöhe ist nur mit Datum etwas wert. Nach 48 Stunden zeigt diese Karte sie nicht mehr als aktuell an.',
      'In IFC ist ein Schneepegel ein IfcSensor. Der Messwert bleibt außerhalb der Datei und wird über die GlobalId zugeordnet.',
      'Die Kabinen der Karte fahren durch das Gebäude aus der Datei und um dessen eigene Antriebsscheibe.',
      'Eine offene Quelle für den Liftstatus haben wir nicht gefunden, deshalb folgen die Lifte hier einem simulierten Tag.',
    ],
    parts: [
      {
        h: 'Schnee, den Sie nachprüfen können',
        p: [
          ['Am Morgen des 27. Dezember 2026 hat jemand an drei Punkten dieses Berges den Schnee gemessen. ', 'Das Land veröffentlicht die Werte als offene Daten', ', frei nutzbar, und die Szene fragt sie beim Öffnen ab.'],
        ],
        table: {
          headers: ['Punkt', 'Höhe', 'Schnee', 'Neuschnee', 'Gemessen'],
          rows: [
            ['Talstation', '1.570 m', '30 cm', '20 cm', '27.12.2026, 07:54'],
            ['Bergstation der Gondelbahn', '2.130 m', '40 cm', '25 cm', '27.12.2026, 07:54'],
            ['Bergstation des Sessellifts Sattele', '2.460 m', '40 cm', '25 cm', '27.12.2026, 07:54'],
          ],
        },
        after: 'Beim Öffnen erhalten Sie die neueste Messung, Ihre Zahlen können also andere sein. Der blaue Teil der Skala ist die Schneehöhe, und das Datum steht immer daneben.',
      },
      {
        h: 'Warum das Datum wichtiger ist als die Zahl',
        p: [
          'Dieselbe offene Quelle enthält auch einen Eintrag von 2017. Er sieht genauso aus wie die neuen. Eine Karte, die ihn ohne Datum zeigt, meldet Schnee, wo vielleicht keiner liegt.',
          'Die Regel ist deshalb einfach: Eine Schneehöhe, die älter als 48 Stunden ist, gilt nicht als aktuell. Der Pegel zeigt dann nichts an, und das ist die richtige Antwort.',
          'Auch das Weiß am Boden richtet sich nach den drei Punkten. Dazwischen wird es aus der Höhe berechnet, und unterhalb des tiefsten nehmen wir je 100 Meter abwärts 5 cm weniger an. Das ist eine Zeichnung, keine Vermessung.',
        ],
      },
      {
        h: 'Ein Seil, das durch ein Gebäude läuft',
        p: [
          'Die Karte weiß, wo die Gondelbahn fährt, kennt aber das Gebäude nicht, in dem sie beginnt. Dieses Gebäude haben wir gezeichnet: 208 Objekte, mit der Halle, fünf Drehkreuzen für den Skipass, einem Kommandoraum und einem Holzdach.',
          ['Das Seil der Karte läuft auf die Antriebsscheibe aus der Datei, und die Kabinen fahren um sie herum. Neben der Station steht der Schneepegel, ', 'ein Sensor des genormten Typs für die Schneehöhe', '. Eine zweite Datei stellt den gleichen Pegel oben auf.'],
        ],
      },
      {
        h: 'Ein Tag an den Liften',
        p: ['Die Uhr läuft in 24 Sekunden durch einen ganzen Tag. Er ist simuliert, und das steht die ganze Zeit auf dem Bildschirm.'],
        steps: [
          { title: 'Die Lifte öffnen', body: 'Die Lichter über der Halle werden grün, die Scheibe dreht sich, und die ersten Kabinen fahren los.' },
          { title: 'Der Wind frischt auf', body: 'Vor 13:00 Uhr werden zwei Lifte angehalten. Ihre Lichter werden orange, und die Kabinen warten.' },
          { title: 'Alles schließt', body: 'Am späten Nachmittag werden die Lichter rot, und die Pisten bekommen die Streifen für „gesperrt“.' },
        ],
      },
      {
        h: 'Von der Halle zum ganzen Berg',
        p: [
          'Die Tour fährt mit den Kabinen hinauf, von 1.570 auf 2.130 Meter. Die Stützen stehen dort, wo die Karte sie hat; ihre Höhe und der Durchhang des Seils sind geschätzt.',
          ['Am Ende sehen Sie alle Pisten der Karte in ihrer Farbe. Wie aus den Pisten und Liften der offenen Karte ein 3D-Bild wird, ', 'steht in einem eigenen Artikel', '.'],
        ],
      },
      {
        h: 'Was die Betriebsleitung fragen würde',
        p: ['Klicken Sie auf den Motor in der Halle. Die Antwort steht in der Datei, nicht in einem Ordner anderswo:'],
        table: {
          headers: ['Objekt', 'Was es angibt', 'Art des Werts'],
          rows: [
            ['Hauptantriebsmotor', '520 kW, 690 V', 'Demowert'],
            ['Antriebsscheibe', 'Seil mit 6 m/s, Einlage zu 18 % abgenutzt', 'Demowert'],
            ['Nächste Prüfung', '10. Mai 2027', 'Demowert'],
            ['Schneepegel', 'Schneehöhe und Datum', 'Gemessen'],
            ['Lichter über der Halle', 'In Betrieb, angehalten, geschlossen', 'Simuliert'],
          ],
        },
        after: 'Drei Arten von Werten in einem Gebäude. Bei jedem steht, welche Art es ist, damit niemand eine Demozahl für eine echte hält.',
      },
      {
        h: 'Machen Sie es mit Ihrem eigenen Berg',
        p: ['Sie brauchen weniger, als es scheint:'],
        steps: [
          { title: 'Öffnen Sie die Karte bei Ihrem Skigebiet', body: 'Pisten und Lifte erscheinen überall dort, wo OpenStreetMap sie hat.' },
          { title: 'Fügen Sie die IFC Ihrer Station hinzu', body: 'Enthält die Datei ihre Koordinaten, steht sie gleich am richtigen Ort. Wenn nicht, suchen Sie die Adresse und setzen sie dort ab.' },
          { title: 'Verbinden Sie Ihre Messwerte', body: 'Eine Liste im Web oder ein MQTT-Server genügt. Sagen Sie dem Viewer, welcher Messwert zu welchem Sensor gehört.' },
        ],
        after: ['Der dritte Schritt geht bei einem Gebäude genauso. ', 'Dieser Busbahnhof ist so angebunden', ', Schritt für Schritt erklärt.'],
      },
    ],
    shots: [
      { alt: 'Die Gondelstation um 17:19 Uhr des simulierten Tages, mit roten Lichtern und rot gestreiften gesperrten Pisten', caption: 'Ziehen Sie an der Kante: der simulierte Tag um 11:29 Uhr mit vier laufenden Liften und um 17:19 Uhr, wenn alle geschlossen sind.', before: { alt: 'Dieselbe Station um 11:29 Uhr des simulierten Tages, mit grünen Lichtern und offenen Pisten', labels: ['11:29', '17:19'] } },
      { alt: 'IFC-Schneepegel neben der Gondelstation, die Skala bis 30 Zentimeter blau, mit dem Datum der Messung', caption: 'Der Pegel im Tal: 30 cm, gemessen am 27. Dezember 2026 um 07:54 Uhr.' },
      { alt: 'Der gleiche Pegel auf freiem Schnee nahe der Bergstation, blau bis 40 Zentimeter', caption: 'Der Pegel oben: 40 cm. Er steht in der Nähe des Lifts, nicht am echten Messpunkt.' },
      { alt: 'Halle der IFC-Gondelstation mit roten Kabinen, die unter einem Holzdach um die Antriebsscheibe fahren', caption: 'Die Halle. Das Gebäude kommt aus der Datei, das Seil und seine Kabinen kommen aus der Karte.' },
      { alt: 'Blick während der Auffahrt mit Kabinen am Seil, einer Stütze und roten Pisten im Schnee', caption: 'Die Auffahrt. Die Stützen kommen aus der Karte, ihre Höhe ist geschätzt.' },
      { alt: 'Das ganze Skigebiet Reinswald aus der Luft, mit roten Pisten und drei Schneehöhen samt Datum', caption: 'Der ganze Berg mit den drei gemessenen Punkten.' },
    ],
    honest: { title: 'Echter Schnee, erfundene Station', text: 'Das Skigebiet, das Land und die Liftgesellschaft haben mit dieser Seite nichts zu tun. Die Station ist von uns und sieht nicht aus wie die echte. Entscheiden Sie nicht anhand dieser Karte, ob Sie Ski fahren: Fragen Sie das Skigebiet und lesen Sie den Lawinenbericht.' },
    limitsH: 'Was das nicht leistet',
    limits: [
      'Es sagt Ihnen nicht, welche Lifte heute offen sind.',
      'Es informiert weder über Lawinen noch über die Schneequalität.',
      'Der Berg ist aus einem weltweiten Geländemodell gezeichnet, kleine Buckel und Einschnitte fehlen deshalb.',
    ],
    toolWhy: 'Öffnen Sie die IFC Ihrer Station oder Ihres Gebäudes und setzen Sie sie auf ihren Berg. Kostenlos, und nichts wird hochgeladen.',
  },
}

export const SNOW_GONDOLA_POST_DE = buildSnowGondolaPost(DE)
