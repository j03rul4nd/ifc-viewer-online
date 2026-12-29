import type { BlogPost } from '../blog-posts'
import { buildLivingModelPosts, type LivingModelsText } from '../blog-living-models-en'

const DE: LivingModelsText = {
  lang: 'de',
  category: 'Digitale Zwillinge',
  posts: [
    {
      title: 'BIM-Modell eines Tunnels: Ventilatoren, Leuchten und Sensoren im Betrieb',
      seoTitle: 'BIM im Tunnelbau: Lüftung, Licht, Sensoren',
      seoDescription: 'Sechs IFC-Dateien eines Straßentunnels, die zusammenarbeiten: Sensoren melden schlechte Luft, Ventilatoren laufen an. Direkt im Browser öffnen.',
      excerpt: 'Ein Straßentunnel ist eine Maschine. Wir haben einen in sechs IFC-Dateien zerlegt, seine Sensoren mit den Ventilatoren verbunden und einen simulierten Tag ablaufen lassen, vom Stau am Morgen bis zum Rauch in der Nothaltebucht.',
      heroAlt: 'Innenansicht eines IFC-Straßentunnels mit blau gefärbten laufenden Strahlventilatoren unter dem Gewölbe, Leuchten, Schildern und einem Sensor mit Messwert',
      keywords: ['BIM im Tunnelbau', 'Tunnel BIM Modell', 'Tunnellüftung', 'Strahlventilator Tunnel', 'Tunnel digitaler Zwilling', 'Längslüftung Tunnel', 'IfcSensor', 'IfcFan', 'BIM IoT'],
      faqs: [
        { q: 'Kann eine IFC-Datei Messwerte von Sensoren enthalten?', a: 'Sie kann deren Verlauf enthalten. Aktuelle Messwerte bleiben besser außerhalb und werden über die GlobalId mit dem Sensor verbunden. Die Datei sagt, welcher Sensor es ist und wo er sitzt; die Quelle sagt, was er gerade misst.' },
        { q: 'Welche IFC-Klasse hat ein Strahlventilator?', a: 'IfcFan. In unserer Datei hat er den Typ TUBEAXIAL, und der Eigenschaftssatz Pset_FanTypeCommon enthält Luftmenge, Drehzahl und Leistung.' },
        { q: 'Eine Datei für den ganzen Tunnel oder eine je Gewerk?', a: 'Eine je Gewerk, alle mit derselben Kartenumrechnung. Jedes Büro verantwortet seine Datei, und beim Öffnen passen alle zusammen.' },
        { q: 'Stammen die Werte aus einem echten Tunnel?', a: 'Nein. Tunnel, Verkehr, Grenzen und Lasten sind erfunden. Der Verlauf der Straße und der Berg sind echt.' },
      ],
      refNotes: ['Die Beziehung, die zwei Anschlüsse verbindet: hier einen Sensor mit der Steuerung und die Steuerung mit einem Ventilator.', 'Die Klasse für die Aufzeichnung, wie etwas über die Zeit gearbeitet hat, gemessen oder simuliert.', 'Der Verlauf der Straße und ihre Umgebung, von ihren Mitwirkenden (ODbL).'],
      intro: [
        'Ein Straßentunnel ist eine Maschine. Wird die Luft schlecht, melden Sensoren das einer Steuerung, die Steuerung startet die Ventilatoren, und die Ventilatoren drücken die Luft hinaus. Die meisten Tunnelmodelle zeigen nur die Wände.',
        'Dieses zeigt die Maschine. Bauwerk, Fahrbahn, Strom, Lüftung, Sicherheit und Entwässerung sind sechs IFC-Dateien, durch die ein simulierter Tag in vier Minuten läuft.',
      ],
      open: ['Sie können ', 'den Tunnel im Betrieb öffnen', ', im Browser und ohne Konto. Der Tag ist simuliert und der Tunnel erfunden; der Berg darum herum ist echt.'],
      takeaways: [
        'Jeder Wert gehört zu einem Objekt: der Messwert zum Sensor, der Lauf zum Ventilator, die Last zum Transformator.',
        'Die IFC sagt, was womit verbunden ist. Der aktuelle Wert bleibt außerhalb und wird über die GlobalId zugeordnet.',
        'Alle 136 Tunnelleuchten zusammen brauchen weniger als die halbe Leistung eines einzigen Strahlventilators.',
        'Auf dieselbe Weise bringen Sie Ihre Messwerte auf Ihr Modell.',
      ],
      parts: [
        {
          h: 'Sechs Dateien, ein Tunnel',
          p: ['Niemand liefert einen Tunnel in einem Stück. Jedes Gewerk gibt seine Datei ab, und die Maschine läuft nur, wenn sie zueinander passen. Unsere beschreiben 340 Meter derselben Röhre mit derselben Kartenumrechnung.'],
          table: {
            headers: ['Datei', 'Was darin ist', 'Elemente'],
            rows: [
              ['Bauwerk', 'Auskleidung, Portalwand, Türen, Geländer und die Schrauben der Platten', '91'],
              ['Fahrbahn', 'Belag, Borde, Markierungen und Schilder', '94'],
              ['Elektro', '184 Leuchten, 9 Verteiler, ein Transformator, Kabeltrassen und Rohre', '471'],
              ['Lüftung', '10 Strahlventilatoren, 16 Sensoren, 4 Rauchklappen, ein Kanal und eine Steuerung', '52'],
              ['Sicherheit', 'Löschleitung, Hydranten, Fahrstreifensignale, Kameras und Notrufnischen', '128'],
              ['Entwässerung', 'Abläufe, Schächte und Rohre', '71'],
            ],
          },
        },
        {
          h: 'Die Luft: wer merkt es, wer handelt',
          p: [
            'An der Wand sitzen vier Gruppen von Sensoren. Jede misst Kohlenmonoxid, Stickstoffdioxid, Sichttrübung und Luftgeschwindigkeit. Der Verkehr verschlechtert die Luft auf dem Weg hinein, deshalb zeigt die letzte Gruppe mehr an als die erste.',
            ['In der Datei sind das keine losen Kästen. Jeder Sensor hat einen Anschluss, der ', 'mit einem Anschluss der Steuerung verbunden', ' ist, und die Steuerung ist mit den zehn Ventilatoren und den vier Klappen verbunden. Insgesamt dreißig Signale. Wählen Sie einen Ventilator aus, und Sie erfahren, wer ihm Befehle gibt.'],
          ],
        },
        {
          h: 'Stau um acht Uhr morgens',
          p: ['Diesen Teil sollten Sie ansehen. Die Uhr beginnt um Mitternacht, und eine Stunde dauert zehn Sekunden.'],
          steps: [
            { title: 'Der Verkehr wird langsam', body: 'Kurz vor acht kriechen die Autos. Die Fahrstreifensignale werden gelb. Ein kriechendes Auto bleibt länger in der Röhre und belastet die Luft stärker.' },
            { title: 'Die Sensoren steigen, einer nach dem anderen', body: 'Der an der Einfahrt bleibt grün. Weiter innen werden sie gelb und der hinterste rot. Der Messwert schwebt neben jedem.' },
            { title: 'Die Ventilatoren antworten in Stufen', body: 'Erst vier, dann sechs, und alle zehn, wenn das nicht reicht. Laufende sind blau, und die Luftgeschwindigkeit steigt mit ihnen.' },
            { title: 'Die Steuerung wartet', body: 'Ist die Luft wieder gut, halten die Ventilatoren nicht sofort an. Sonst würden sie den ganzen Morgen an- und auslaufen.' },
          ],
        },
        {
          h: 'Wohin der Strom fließt',
          p: [
            'Der Transformator trägt die Summe aller anderen, und die können Sie nachrechnen. In der Datei braucht eine Tunnelleuchte 60 Watt, und es gibt 136 davon: 8,2 Kilowatt bei vollem Licht. Ein Strahlventilator braucht 22 Kilowatt, und es gibt zehn: 220.',
            'Die Leuchten bestimmen die Größe dieses Transformators also nicht. Das tun die Ventilatoren, in den wenigen Momenten des Tages, in denen alle laufen. Eine Geräteliste würde dasselbe sagen, aber hier sehen Sie es geschehen.',
            'Die Leuchten haben ihren eigenen Tag. Nahe der Einfahrt folgen sie dem Tageslicht, damit sich das Auge an die Dunkelheit gewöhnt. Weiter innen ist das nicht nötig.',
          ],
        },
        {
          h: '14:30 Uhr: Rauch in der Nothaltebucht',
          p: ['Ein Transporter hält, aus dem Motorraum kommt Rauch. Jetzt müssen vier Dateien im selben Moment zusammenpassen.'],
          list: [
            'Lüftung: Alle zehn Ventilatoren laufen, und die Klappen über der Bucht öffnen.',
            'Sicherheit: Die Fahrstreifen werden gesperrt, und die Schilder der Notrufnischen leuchten grün.',
            'Elektro: Jede Leuchte geht auf volles Licht, egal zu welcher Stunde.',
            'Bauwerk: Die Türen sind dort, wo die Schilder sie anzeigen. Das prüft man besser, bevor jemand baut.',
          ],
          after: 'Das ist eine Skizze der Idee, kein Brandgutachten. Sie zeigt, welche Objekte reagieren müssen, nicht ob der Rauch abzieht.',
        },
        {
          h: 'Welches Objekt welchen Wert trägt',
          p: ['Die Eigenschaftssätze sind die der Norm, also kann auch ein anderes Programm sie lesen.'],
          table: {
            headers: ['Objekt', 'Klasse', 'Fest, in der Datei', 'Ändert sich am Tag'],
            rows: [
              ['Strahlventilator', 'IfcFan', 'Luftmenge, Drehzahl und Leistung', 'Läuft oder steht'],
              ['Luftsensoren', 'IfcSensor', 'Was er misst und wo er sitzt', 'Der Messwert'],
              ['Steuerung', 'IfcController', 'Ihre drei Grenzen, erfunden', 'Stufe 0 bis 3'],
              ['Rauchklappe', 'IfcDamper', 'Wann sie öffnet', 'Offen oder zu'],
              ['Leuchte', 'IfcLightFixture', 'Watt', 'Anteil am vollen Licht'],
              ['Transformator', 'IfcTransformer', 'Spannungen und Leistung, 400 kVA', 'Last'],
            ],
          },
          after: ['Die Norm hat auch eine Klasse für ', 'die Aufzeichnung eines Betriebs über die Zeit', '. Unser Viewer liest sie noch nicht, deshalb kommen die veränderlichen Werte von außerhalb der Datei.'],
        },
        {
          h: 'Machen Sie es mit Ihren Sensoren',
          p: ['Sie brauchen eine Quelle, eine Regel und ein Element. Der Viewer schickt Ihr Modell dafür nirgendwohin.'],
          steps: [
            { title: 'Öffnen Sie Ihre IFC', body: 'Ihre Sensoren sollten eine Klasse und einen Namen haben. Sind alle IfcBuildingElementProxy, können Sie sie immer noch von Hand auswählen.' },
            { title: 'Fügen Sie die Quelle hinzu', body: 'Eine Adresse, die Ihre Messwerte als JSON oder CSV liefert, oder ein MQTT-Server. Geben Sie an, wie oft gefragt wird.' },
            { title: 'Verbinden Sie einen Messwert mit einem Element', body: 'Wählen Sie das Gerät in der Quelle und das Element im Modell.' },
            { title: 'Schreiben Sie die Regel', body: 'Zum Beispiel: über diesem Wert gelb. Von da an ändert sich die Farbe von selbst, und der Messwert kann neben dem Element schweben.' },
          ],
        },
      ],
      shots: [
        { alt: 'Innenansicht des IFC-Tunnels bei Nacht mit Leuchten am Gewölbe und grünen Sensoren', caption: 'Mitternacht im Tunnel. Wenig Verkehr, gute Luft, gedämpftes Licht. Simulierte Werte.' },
        { alt: 'Sensoren an der Tunnelwand mit ihren Messwerten: 14 ppm in Grün nahe dem Portal, 26 ppm in Gelb weiter innen', caption: 'Die Sensoren im Stau, jeder mit seinem Messwert. Simulierte Werte an erfundenen Geräten.' },
        { alt: 'Blaue Strahlventilatoren unter dem Gewölbe des IFC-Tunnels, gelbe Fahrstreifensignale zeigen langsamen Verkehr', caption: 'Laufende Ventilatoren sind blau. Simulierte Werte.' },
        { alt: 'Transformator und Schaltschränke des IFC-Tunnels in ihrem Raum neben der Röhre, darüber schwebt die Last', caption: 'Der Transformatorraum. Die Last ist die Summe aus Leuchten, Ventilatoren und dem Rest. Simulierte Werte.' },
        { alt: 'Nothaltebucht des IFC-Tunnels mit offenen Rauchklappen in Gelb und grün leuchtenden Notrufschildern', caption: 'Rauch in der Nothaltebucht: offene Klappen, gesperrte Fahrstreifen, leuchtende Schilder. Eine Skizze der Idee, kein Brandgutachten.' },
      ],
      honest: { title: 'Ein erfundener Tunnel, ein erfundener Tag', text: 'Unter diesem Pass gibt es einen Tunnel, und dies ist er nicht. Unseren haben wir mit üblichen Maßen gezeichnet und Verkehr, Grenzen und Lasten erfunden. Verwenden Sie keine dieser Zahlen für eine Planung.' },
      limitsH: 'Was das nicht leistet',
      limits: [
        'Es ist keine Lüftungsberechnung. Die Luft ist eine einfache Summe für vier Abschnitte der Röhre.',
        'Die Ventilatoren ändern die Farbe, drehen sich aber nicht.',
        'Der Viewer zeigt Messwerte an. Er schickt keinem Gerät einen Befehl.',
      ],
      toolWhy: 'Öffnen Sie Ihren Tunnel oder eine seiner Dateien. Kostenlos, und nichts wird hochgeladen.',
    },
    {
      title: 'Züge in Echtzeit in einem IFC-Bahnhof: Tokio unter der Straße',
      seoTitle: 'BIM-Bahnhof mit Zügen aus Tokio in Echtzeit',
      seoDescription: 'Ein IFC-Bahnhof unter einer Straße in Tokio, dessen Züge den echten folgen. Was live ist, was berechnet wird und wie die Bahnsteige reagieren.',
      excerpt: 'Wir haben eine Straße in Shinjuku aufgeschnitten und einen IFC-Bahnhof darunter gestellt. Die Züge folgen dank offener Daten den echten, und Leitstreifen und Anzeigen reagieren, wenn einer ankommt.',
      heroAlt: 'Aufgeschnittene Straße in Shinjuku mit dem IFC-Modell eines Bahnhofs darunter, einem Zug am Bahnsteig und Hochhäusern darüber',
      keywords: ['BIM Bahn', 'BIM Bahnhof Modell', 'digitaler Zwilling Bahn', 'U-Bahn Tokio Karte 3D', 'Züge Tokio Echtzeit', 'Zugkarte live', 'IFC Bahnhof', 'ODPT'],
      faqs: [
        { q: 'Sind die Züge genau dort, wo ich sie sehe?', a: 'Nicht auf den Meter. Die Quelle sagt, an welchem Bahnhof ein Zug steht oder zwischen welchen beiden er fährt. Der Viewer berechnet die Bewegung dazwischen, mit Anfahren und Bremsen wie bei einem echten Zug.' },
        { q: 'Warum ist der Bahnhof leer?', a: 'Vielleicht ist in Tokio Nacht, und die U-Bahn ist geschlossen. Drücken Sie den Knopf, der den aufgezeichneten Morgen abspielt. Die Anzeige sagt dann, dass es eine Aufzeichnung ist und von welchem Tag.' },
        { q: 'Brauche ich einen Schlüssel für die Daten?', a: 'Für diese Quelle von Toei nicht. Andere Betreiber in Japan verlangen vorher eine Anmeldung.' },
        { q: 'Ist das der echte Bahnhof?', a: 'Ort, Gleise und Bahnsteige stammen aus der Karte. Räume und Tiefen sind übliche Werte, von uns gezeichnet. Es ist keine Vermessung.' },
      ],
      refNotes: ['An welchem Bahnhof jeder Zug steht oder zwischen welchen er fährt. CC BY 4.0.', 'Straßen, Gleise, Bahnsteige und Gebäude, von ihren Mitwirkenden (ODbL).'],
      intro: [
        'Die Züge in diesem Bahnhof folgen den echten. Toei veröffentlicht, wo sich jeder Zug seiner U-Bahn befindet, und der Viewer bewegt ihn am Bahnsteig unseres IFC-Modells entlang.',
        'Darüber liegt eine Straße in Shinjuku, am Fuß der Türme der Stadtregierung. Wir haben sie aufgeschnitten, damit Sie hineinsehen können.',
      ],
      open: ['Sie können ', 'den Bahnhof öffnen und auf einen Zug warten', '. Er läuft im Browser, ohne Konto.'],
      takeaways: [
        'Eine Zeile offener Daten genügt, um einen Zug durch ein Gebäude zu bewegen.',
        'Die Quelle nennt einen Bahnhof oder einen Abschnitt. Die Bewegung dazwischen ist berechnet, und wir sagen das.',
        'Leitstreifen und Anzeigen sind IFC-Objekte, also kann eine Regel sie auf einen Zug reagieren lassen.',
        'Wenn Tokio schläft, können Sie einen aufgezeichneten Morgen abspielen, mit seinem Datum auf dem Bildschirm.',
      ],
      parts: [
        {
          h: 'Ein Bahnhof ist ein Gebäude unter einer Straße',
          p: [
            'Auf den meisten Karten ist ein U-Bahnhof ein Punkt mit einem Namen. Hier hat er vier Ebenen: Straße, Gänge, Halle und Bahnsteige. Das Modell hat rund 1.300 Objekte, von den Sperren bis zu den Aufzügen.',
            'Der Boden öffnet sich nur dort, wo der Bahnhof liegt, so verlieren Sie die Straße nie aus dem Blick. Das hilft allen, die unter der Erde planen: Sie sehen, was über Ihnen ist.',
          ],
        },
        {
          h: 'Was live ist und was berechnet wird',
          p: [['Alle 30 Sekunden fragt der Viewer ', 'die offene Quelle von Toei', ' ab. Auf dem Bildschirm treffen verschiedene Arten von Angaben zusammen, und nicht alle sind gleich sicher.']],
          table: {
            headers: ['Was Sie sehen', 'Woher es kommt'],
            rows: [
              ['Welche Züge fahren, auf welcher Linie und in welche Richtung', 'Live, aus der Quelle'],
              ['Wie viel Verspätung ein Zug hat', 'Live, aus der Quelle'],
              ['An welchem Bahnhof er ist oder zwischen welchen beiden', 'Live, aus der Quelle'],
              ['Seine Stelle auf dem Gleis zwischen zwei Bahnhöfen', 'Vom Viewer berechnet'],
              ['Den Bahnsteig, den er nutzt', 'Aus Richtung und Gleisen der Karte abgeleitet'],
              ['Die Tiefe der Gleise und die Form der Räume', 'Demowert, üblich'],
            ],
          },
        },
        {
          h: 'Der Bahnhof antwortet',
          p: ['Einem Zug zuzusehen ist nett. Nützlich wird es, wenn das Gebäude davon weiß. Deshalb haben wir Leitstreifen und Abfahrtsanzeigen jedes Bahnsteigs mit dem Gleis daneben verbunden.'],
          list: [
            'Orange: Ein Zug kommt zu diesem Bahnsteig.',
            'Grün: Ein Zug steht hier.',
            'Ohne Farbe: Das Gleis ist frei.',
          ],
          after: 'In Ihrem Projekt könnte es der Aufzug dieses Bahnsteigs sein, die Lüftung der Halle oder die Reinigungsschicht. Die Regel ist dieselbe.',
        },
        {
          h: 'Wenn Tokio schläft',
          p: ['Nachts ist die U-Bahn geschlossen, und ein leerer Bahnhof erklärt nichts. Deshalb haben wir einen Morgen aufgezeichnet, den von Montag, dem 28. Dezember 2026, und Sie können ihn jederzeit abspielen. Er behält seine Uhrzeit und sein Datum, und die Anzeige sagt Aufgezeichnet. Er gibt sich nie als live aus.'],
        },
        {
          h: 'Machen Sie es mit Ihrem Bahnhof',
          p: [['Dieser Artikel erklärt die Quelle selbst nicht. Lesen Sie dazu, ', 'wie wir die Verkehrsdaten von Tokio angebunden haben', '. Mit Ihrem eigenen Modell sind es vier Schritte:']],
          steps: [
            { title: 'Stellen Sie den Bahnhof an seinen Platz', body: 'Mit seiner Kartenumrechnung oder von Hand. Die Gleise der Karte sollten an Ihren Bahnsteigen entlanglaufen.' },
            { title: 'Schalten Sie die Züge ein', body: 'Wählen Sie eine Live-Quelle, wenn es für Ihre Stadt eine gibt. Sonst fahren simulierte Züge auf den Gleisen der Karte, und die Anzeige sagt das.' },
            { title: 'Geben Sie den Schienen ihre Höhe', body: 'Eine Karte weiß nicht, wie tief ein Gleis liegt. Ihr Modell weiß es.' },
            { title: 'Verbinden Sie einen Bahnsteig mit seinem Gleis', body: 'Wählen Sie die Elemente, die reagieren sollen, und die Farbe für jeden Zustand.' },
          ],
        },
      ],
      shots: [
        { alt: 'Shinjuku aus der Luft, der Boden über einem IFC-Bahnhof geöffnet, Hochhäuser ringsum', caption: 'Der Bahnhof unter seiner Straße. Ort und Umrisse aus der Karte; Räume und Tiefen sind übliche Werte.' },
        { alt: 'Bahnsteig des IFC-Bahnhofs mit einer haltenden U-Bahn', caption: 'Am Bahnsteig. Der Zug folgt einem echten; der Bahnhof ist unser Modell.' },
        { alt: 'Leitstreifen und Abfahrtsanzeigen des IFC-Bahnsteigs in Orange, während ein Zug naht', caption: 'Orange: Ein Zug kommt zu diesem Bahnsteig.' },
        { alt: 'Derselbe Bahnsteig mit Leitstreifen und Anzeigen in Grün und einem stehenden Zug', caption: 'Grün: Der Zug ist da.' },
        { alt: 'Derselbe Bahnhof während des aufgezeichneten Morgens, mit der Anzeige, die das sagt', caption: 'Der aufgezeichnete Morgen des 28. Dezember 2026, mit seiner Anzeige.' },
      ],
      honest: { title: 'Offene Daten, unser Modell', text: 'Toei und ODPT veröffentlichen die Zugdaten und haben mit dieser Seite nichts zu tun. Der Bahnhof ist eine Demo, gezeichnet auf den Gleisen der Karte. Nutzen Sie ihn weder zur Orientierung noch, um einen Zug zu erreichen.' },
      limitsH: 'Was das nicht leistet',
      limits: [
        'Es ist kein Fahrplan. Nutzen Sie für Ihre Fahrt den Dienst des Betreibers.',
        'Es zeigt nur die Züge, die Toei veröffentlicht. In Shinjuku fahren auch andere Gesellschaften.',
        'Wie voll ein Zug ist, steht nicht dabei. Die Quelle gibt das nicht an.',
      ],
      toolWhy: 'Öffnen Sie die IFC Ihres Bahnhofs oder Gebäudes. Kostenlos, und nichts wird hochgeladen.',
    },
  ],
}

export const LIVING_MODEL_POSTS_DE: BlogPost[] = buildLivingModelPosts(DE)
