import type { PageCopy } from '../types'

export const e57: PageCopy = {
  title: 'E57-Viewer online — kostenlos im Browser, mit Ihrem IFC',
  desc: 'E57-Laserscans im Browser öffnen: alle Scans an ihrer Position und in Farbe. Koordinaten ablesen, IFC-Modell ergänzen. Die E57 wird nicht hochgeladen.',
  nav: 'E57-Viewer',
  kicker: 'E57 (ASTM E2807) · Alle Scans der Datei · Ohne Konto · Kostenlos',
  h1: ['E57-Viewer', 'im Browser, mit Ihrem IFC neben dem Scan'],
  lead: 'Ja, eine E57 lässt sich ohne Installation öffnen: Fügen Sie sie im Viewer hinzu, und Sie sehen alle Scans der Datei an ihrer Position und in ihrer Farbe. Klicken Sie einen Punkt an, um seine Koordinaten abzulesen, messen Sie Abstände im Scan, und laden Sie dann das IFC-Modell dazu. Die E57 wird in Ihrem Browser-Tab gelesen und nicht hochgeladen.',
  cta: 'Viewer öffnen',
  cta2: 'oder einen Beispielscan (LAS) mit seinem IFC öffnen',
  note: 'Ohne Konto. Das IFC neben dem Scan darf bis zu 1,5 GB groß sein.',
  shots: [
    { alt: 'E57-Laserscan eines industriellen Prüfraums im Browser-Viewer: Roboterarme, Tische, Bildschirme und Stühle in echter Farbe, rechts das Punktwolken-Panel mit 4,9 Millionen Punkten, E57 und den Farbmodi', cap: 'Eine E57 mit 73,8 MB und 4.896.310 Punkten von einem Leica BLK360. Intensität und Klassifizierung sind ausgegraut, weil diese Datei sie nicht enthält. Quelle des Scans:' },
    { alt: 'Nahansicht eines Robotertischs in einem E57-Scan, rechts der Reiter Analysieren mit Szenenposition, Dateikoordinaten und Kameraabstand eines angeklickten Punkts', cap: 'Ein Punkt am Robotertisch: seine Position in der Szene, seine Koordinaten in der Datei und sein Abstand zur Kamera. Quelle des Scans:' },
  ],
  sections: [
    {
      kind: 'steps', label: 'So geht es', h2: 'Von der E57 zum Scan mit IFC in vier Schritten',
      steps: [
        ['Scan hinzufügen', 'Die E57 auf die [Startseite](viewer) ziehen oder dort auf „IFC-Datei öffnen“ klicken und sie auswählen. Der Viewer öffnet sich mit dem Scan.'],
        ['Färben', 'Im Reiter Darstellung Scanfarbe, Intensität, Höhe oder Klassifizierung wählen. Ein Modus, für den die Datei keine Daten hat, ist ausgegraut.'],
        ['Ablesen und messen', 'Im Reiter Analysieren auf „Punkt anklicken“ gehen, um seine Koordinaten zu sehen. Im selben Reiter können Sie nur ein Höhenband anzeigen, etwa für den Grundriss des Raums. Abstand, Fläche und Winkel rasten auf den Punkten des Scans ein.'],
        ['IFC hinzufügen', 'Das Modell auf die Ansicht ziehen. War der Scan zuerst da, im Reiter Position auf „Ausrichtung neu berechnen“ klicken.'],
      ],
    },
    {
      kind: 'cols', label: 'Was gelesen wird', h2: 'Was der Viewer aus einer E57 liest und was er auslässt',
      cols: [
        { h: 'Er liest', items: [
          'Alle Scans der Datei, jeden mit seiner eigenen Position und Drehung.',
          'Punkte in kartesischen oder sphärischen Koordinaten.',
          'Farbe, Intensität und Klassifizierung, wenn die Datei sie enthält. Punkte ohne Farbe werden grau gezeichnet.',
          'Das Koordinatensystem, wenn die Datei es nennt. Die Einheit ist Meter und Z zeigt nach oben, wie es die Norm festlegt.',
        ] },
        { h: 'Er lässt aus', items: [
          'Die in der E57 gespeicherten Fotos. Gezeigt werden nur die Punkte.',
          'Punkte, die der Scanner als ungültig markiert hat.',
          'Einen Teil der Punkte über 20 Millionen: Sie werden gleichmäßig über alle Scans ausgedünnt, und das Panel nennt, wie viele gezeigt werden.',
          'Beschädigte Dateien: Der Viewer prüft die Datei beim Lesen und meldet, wenn sie beschädigt oder unvollständig ist.',
        ] },
      ],
    },
    { kind: 'shot', label: 'Koordinaten', h2: 'Die Koordinaten eines beliebigen Punkts ablesen', sub: 'Das geht mit dem Scan allein, ohne geladenes Modell. Sie können die Koordinaten kopieren oder den Scan auf dieser Höhe schneiden.' },
    {
      kind: 'text', label: 'Mit dem Modell', h2: 'IFC und E57 zusammenbringen',
      ps: [
        'Nennt die E57 dasselbe Koordinatensystem wie das IFC, liegt der Scan auf dem Modell. Viele E57-Dateien nennen keines: Dann wird der Scan mit einem Hinweis auf dem Modell zentriert, und Sie verschieben und drehen ihn im Reiter Position.',
        'Abstände, Flächen und Winkel messen Sie im Scan mit oder ohne IFC. Das Werkzeug nimmt den Scanpunkt, der dem Cursor am nächsten liegt. Zoomen Sie deshalb vor dem Klick heran: Aus der Ferne kann es einen Punkt dahinter nehmen.',
        'Ist Ihre Datei LAS, LAZ oder COPC, sehen Sie sich den [LAS- und LAZ-Viewer](las) an.',
      ],
    },
  ],
  faq: [
    ['Wird meine E57 hochgeladen?', 'Nein. Sie wird in Ihrem Browser-Tab gelesen. Das IFC daneben wird nicht hochgeladen, außer Sie entscheiden sich, es zu senden oder umzuwandeln.'],
    ['Wie groß darf die E57 sein?', 'Der Viewer behält bis zu 20 Millionen Punkte und dünnt den Rest gleichmäßig aus. Getestet haben wir ihn mit einer E57 von 73,8 MB und 4.896.310 Punkten. Bei sehr großen Dateien kommt es auf den Speicher Ihres Rechners an.'],
    ['Zeigt er die Panoramafotos?', 'Nein. Er liest die Punkte und ihre Farbe und lässt die in der Datei gespeicherten Bilder weg.'],
    ['Kann ich ein ReCap- oder FARO-Projekt öffnen?', 'Nicht direkt. Exportieren Sie es aus ReCap oder FARO SCENE als E57, LAS oder LAZ und öffnen Sie diese Datei.'],
    ['Ist es kostenlos?', 'Ja. Scans öffnen, färben und ausrichten ist kostenlos und braucht kein Konto.'],
  ],
  bottom: ['Öffnen Sie Ihre E57-Datei', 'Im Browser, ohne Konto.'],
}
