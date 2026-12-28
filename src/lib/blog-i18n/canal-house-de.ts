import { buildCanalHousePost, type CanalHouseText } from '../blog-canal-house-en'

const DE: CanalHouseText = {
  lang: 'de',
  category: 'Werkzeuge & Vergleiche',
  post: {
    title: 'Läuft es von selbst ab? Ein IFC-Haus über dem echten Kanal seiner Straße',
    seoTitle: 'Keller unter dem Kanal? Ein IFC-Haus mit WFS in 3D',
    seoDescription: 'Liegt dein Keller tiefer als der Kanal? Sieh ein Haus als IFC über dem echten Kanalnetz, jedes Rohr auf seiner Höhe, direkt aus einem WFS.',
    excerpt: 'Ein Haus mit Keller in Delft, als IFC-Datei, über dem echten Kanal seiner Straße. Das Erdgeschoss entwässert von selbst. Der Keller nicht.',
    heroAlt: 'Ein aufgeschnittenes Backsteinhaus über einer Straße aus Glas, mit grünen, roten und blauen Abflüssen und dem orangen Kanal daneben',
    keywords: ['Keller unter Rückstauebene', 'Sohlhöhe Kanal', 'Kanalnetz 3D', 'unterirdische Leitungen 3D', 'WFS Viewer 3D', 'WFS und IFC', 'Entwässerung BIM', 'IfcPipeSegment', 'IfcDistributionSystem', 'Hebeanlage Keller'],
    faqs: [
      { q: 'Was ist die Sohlhöhe eines Kanals?', a: 'Die Höhe des inneren Bodens im Rohr, dort wo das Wasser läuft. Gemessen wird sie ab dem Höhennull des Landes, nicht ab der Straße.' },
      { q: 'Woher weiß ich, ob ein Keller von selbst entwässert?', a: 'Vergleiche die Höhen. Der Abfluss muss über dem Kanal in der Straße ankommen, und die Geräte müssen über der Höhe der Straße liegen. Sonst braucht es eine Pumpe oder einen Schutz gegen Rückstau, je nach örtlicher Regel.' },
      { q: 'Kann ich einen WFS zusammen mit einer IFC-Datei öffnen?', a: 'Ja. Füge die Adresse des WFS bei den Datenebenen des Viewers ein. Die Ebene landet am selben Ort wie das Modell, ohne Konto.' },
      { q: 'Kann ich nach dieser Karte graben?', a: 'Nein. Hol zuerst die offizielle Auskunft deines Landes ein. In den Niederlanden heißt sie KLIC.' },
    ],
    refNotes: [
      'Eine Prüfliste für Abflüsse, auf Niederländisch. Sie verlangt unter 150 mm über der Straße eine Pumpe oder einen Rückstauschutz und nennt NEN 3215, Artikel 4.1.4.',
      'Die Anleitung eines Herstellers, mit der Schleife der Druckleitung über der Rückstauebene.',
      'Das Kanalregister, das sich die niederländischen Gemeinden teilen, mit seinen Webdiensten.',
      'Die Klasse, die Rohre, Schächte und Geräte zu einem System mit einem Zweck verbindet.',
      'Der niederländische Dienst, der vor dem Graben sagt, wo Kabel und Rohre liegen.',
      'Gebäude, Straßen und Bäume, von ihren Mitwirkenden (ODbL).',
    ],
    intro: [
      'Ein Keller mit Bad klingt einfach. Bis jemand fragt, wie tief der Kanal liegt, und es keiner weiß.',
      'In den Niederlanden kann man nachsehen. Also haben wir ein Haus in Delft als IFC-Datei gezeichnet, auf die Karte gestellt und den echten Kanal der Straße dazugeholt.',
    ],
    open: ['Du kannst ', 'das Haus mit seinem Kanal öffnen', ', im Browser und ohne Konto. Das Haus ist erfunden. Der Kanal nicht.'],
    takeaways: [
      'Es zählt die Höhe der Kanalsohle, nicht wie tief sie aussieht.',
      'Das Erdgeschoss kommt 49 Zentimeter über dem Kanal an und entwässert von selbst.',
      'Der Abfluss des Kellers endet 1,11 Meter darunter, also muss eine Pumpe das Wasser heben.',
      'Die Rohre kommen aus einem öffentlichen WFS. Dein eigenes Netz lässt sich genauso zeichnen.',
    ],
    parts: [
      {
        h: 'Acht Höhen erzählen die ganze Geschichte',
        p: ['Alle Höhen stehen in Metern über NAP, dem niederländischen Höhennull. Lies die Tabelle von oben nach unten, so wie das Wasser läuft:'],
        table: {
          headers: ['Was', 'Höhe', 'Quelle'],
          rows: [
            ['Höchster Punkt der Druckleitung', '+0,85', 'Haus'],
            ['Erdgeschoss', '+0,60', 'Haus'],
            ['Straße', '+0,30', 'Lasermessung'],
            ['Grüner Abfluss, wo er auf den Kanal trifft', '−0,63', 'Haus'],
            ['Scheitel des Kanals', '−1,13', 'Register'],
            ['Sohle des Kanals', '−1,53', 'Register'],
            ['Boden des Kellers', '−2,00', 'Haus'],
            ['Roter Abfluss, wo er in den Schacht läuft', '−2,64', 'Haus'],
          ],
        },
        after: 'Was über dem Kanal liegt, kann hineinfallen. Was darunter liegt, nicht.',
      },
      {
        h: 'Das Erdgeschoss entwässert von selbst',
        p: [
          'Küche, WC und das Bad oben teilen sich das grüne Rohr. Es fällt einen Zentimeter pro Meter und kommt mit Reserve an.',
          ['Es gibt eine zweite Regel. Nach starkem Regen kann sich ein Kanal bis zur Straße füllen. In den Niederlanden braucht, ', 'was weniger als 15 Zentimeter über der Straße liegt', ', eine Pumpe oder einen Schutz gegen Rückstau. Dieser Boden liegt 30 darüber.'],
        ],
      },
      {
        h: 'Der Keller braucht eine Pumpe',
        p: [
          'Dusche, WC und Waschmaschine unten laufen in einen Schacht unter dem Boden. Steigt das Wasser, startet ein Schwimmer die Pumpe.',
          ['Das orange Rohr macht etwas Seltsames: Es steigt ', 'über die Höhe der Straße', ' und kommt wieder herunter. Diese Schleife ist da, damit ein voller Kanal nicht ins Haus zurücklaufen kann. Eine Klappe hilft, aber die Schleife hängt nicht von ihr ab.'],
        ],
      },
      {
        h: 'Regen hat sein eigenes Rohr, bis zur Straße',
        p: ['Blau ist Regen. Das Register zeigt in dieser Straße nur einen Kanal für beide Arten von Wasser, also enden die zwei Rohre heute am selben Ort. Das Haus trennt sie trotzdem. Legt die Stadt einmal ein Rohr für Regen, muss niemand den Boden öffnen.'],
      },
      {
        h: 'Woher der Kanal kommt',
        p: [
          ['Niederländische Gemeinden tragen ihre Rohre in ', 'ein gemeinsames Register', ' ein, und es steht allen offen. Es antwortet über einen WFS, einen Dienst, der Kartendaten mit allen Feldern liefert. Die Szene fragt ihn beim Öffnen.'],
          'In diesem Teil von Delft lieferte er am 28. Dezember 2026 363 Rohre, 362 davon mit Höhe. Das ist nicht überall so. In den Teilen von Utrecht und Leiden, die wir ansahen, hatte keines eine. Dort zeichnet der Viewer das Rohr flach auf die Straße und erfindet nichts.',
        ],
        table: {
          headers: ['Feld im Register', 'Was es angibt'],
          rows: [
            ['breedteLeiding', 'Breite des Rohrs in Millimetern'],
            ['bobBeginpuntLeiding', 'Sohlhöhe am Anfang'],
            ['bobEindpuntLeiding', 'Sohlhöhe am Ende'],
            ['maaiveldhoogte', 'Geländehöhe am Schacht'],
            ['hoogtePut', 'Tiefe des Schachts'],
          ],
        },
      },
      {
        h: 'Wie die Abflüsse in der IFC-Datei stehen',
        p: [['Ein Rohr allein sagt wenig. ', 'Ein System', ' sagt, wofür es da ist, und in dieser Datei gibt es drei:']],
        table: {
          headers: ['Was', 'Klasse', 'Typ'],
          rows: [
            ['Läuft von selbst', 'IfcDistributionSystem', 'WASTEWATER'],
            ['Von der Pumpe gehoben', 'IfcDistributionSystem', 'SEWAGE'],
            ['Regen', 'IfcDistributionSystem', 'RAINWATER'],
            ['Rohre', 'IfcPipeSegment', 'RIGIDSEGMENT'],
            ['Pumpenschacht', 'IfcDistributionChamberElement', 'SUMP'],
            ['Pumpe', 'IfcPump', 'SUBMERSIBLEPUMP'],
            ['Schwimmer', 'IfcSensor', 'LEVELSENSOR'],
          ],
        },
        after: 'Jedes liegende Rohr trägt auch sein Gefälle und die Höhe an beiden Enden. Klick eines an, um sie zu lesen.',
      },
      {
        h: 'Mach es mit deinem Gebäude',
        p: ['Es geht mit jedem Netz, das seine Höhen angibt: Kanal, Wasser, Gas oder Fernwärme.'],
        steps: [
          { title: 'Öffne deine IFC auf der Karte', body: 'Mit Koordinaten in der Datei landet sie an ihrem Platz und auf ihrer Höhe.' },
          { title: 'Füge das Netz hinzu', body: 'In den Niederlanden wählst du die Kanäle aus der Liste der öffentlichen Daten. Anderswo fügst du eine WFS-Adresse ein oder ziehst ein GeoJSON oder Shapefile hinein.' },
          { title: 'Setze den Haken bei „Als Rohre zeichnen“', body: 'Er steht im Stil der Ebene. Sag, welches Feld der Durchmesser ist und welche die Höhen sind.' },
          { title: 'Mach den Boden zu Glas', body: 'Mit dem Knopf mit dem Pfeil nach unten, am rechten Rand der Karte.' },
        ],
        after: ['Schweben oder versinken die Rohre, sind zwei Höhennull vermischt. ', 'Prüfe zuerst Koordinaten und Höhen', '.'],
      },
    ],
    shots: [
      { alt: 'Backsteinhaus mit Keller über einer Straße aus Glas, mit einem orangen Kanal entlang der Gracht', caption: 'Zieh an der Kante: die Straße und dieselbe Straße als Glas. Orange ist der echte Kanal, die dunklen Zylinder sind seine Schächte.', before: { alt: 'Dasselbe Backsteinhaus in seiner Straße an der Gracht, mit Bäumen und Nachbarn', labels: ['Straße', 'Darunter'] } },
      { alt: 'Halbiertes Haus mit einem grünen Abfluss, der zum orangen Kanal in der Straße führt', caption: 'Das Haus in der Mitte geschnitten. Das grüne Rohr läuft von selbst.' },
      { alt: 'Aufgeschnittener Keller mit rotem Abfluss unter dem Boden, der in einem schwarzen Schacht mit blauer Pumpe endet', caption: 'Das rote Rohr endet im Schacht, tiefer als der Kanal rechts. Das orange Rohr steigt von der Pumpe auf.' },
      { alt: 'Graben vor dem Haus mit blauem Regenrohr und grünem Abwasserrohr, die den öffentlichen Kanal erreichen', caption: 'Die Straße geöffnet: Regen in Blau, Abwasser in Grün, der öffentliche Kanal in Orange.' },
      { alt: 'Durchsichtiges Viertel von Delft mit orangen Kanälen unter allen Straßen', caption: 'Das ganze Viertel. Klick ein Rohr an, um seinen Eintrag zu lesen.' },
    ],
    honest: { title: 'Haus erfunden, Kanal echt', text: 'Niemand plant dieses Haus. Es steht auf einem Parkplatz. Seine Rohre haben übliche Maße, die niemand berechnet hat, und wo sie auf den Kanal treffen, haben wir gewählt. Die Höhen des Kanals stehen so da, wie die Stadt sie eintrug. Nachgemessen haben wir sie nicht.' },
    limitsH: 'Was es nicht kann',
    limits: [
      'Es rechnet nicht aus, wie viel Wasser ein Rohr schafft.',
      'Es kennt deine örtlichen Regeln nicht. Die Gemeinde entscheidet über den Anschluss.',
      'Es ersetzt keine Auskunft vor dem Graben. Hausanschlüsse, Kabel und Gas fehlen hier.',
    ],
    toolWhy: 'Öffne dein Gebäude und leg die Rohre seiner Straße darunter. Kostenlos, und deine IFC-Datei wird nicht hochgeladen.',
  },
}

export const CANAL_HOUSE_POST_DE = buildCanalHousePost(DE)
