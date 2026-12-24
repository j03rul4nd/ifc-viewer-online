import type { PageCopy } from '../types'

export const las: PageCopy = {
  title: 'LAS-, LAZ- und COPC-Viewer online — kostenlos im Browser',
  desc: 'LAS-, LAZ- und COPC-Punktwolken im Browser öffnen, nach Klasse, Höhe oder Intensität färben, Koordinaten ablesen, IFC ergänzen. Der Scan wird nicht hochgeladen.',
  nav: 'LAS- und LAZ-Viewer',
  kicker: 'LAS 1.0 bis 1.4 · LAZ · COPC · Ohne Konto · Kostenlos',
  h1: ['LAS- und LAZ-Viewer', 'im Browser, mit Ihrem IFC neben dem Scan'],
  lead: 'Ja, eine LAS-, LAZ- oder COPC-Datei lässt sich ohne Installation öffnen: Fügen Sie sie im Viewer hinzu und färben Sie sie nach Klasse, Höhe oder Intensität. Klicken Sie einen Punkt an, um seine Koordinaten abzulesen, und laden Sie dann das IFC-Modell zum Vergleich dazu. Der Scan wird in Ihrem Browser-Tab gelesen und nicht hochgeladen.',
  cta: 'Viewer öffnen',
  cta2: 'oder einen Beispielscan mit seinem IFC öffnen',
  note: 'Ohne Konto. Das IFC neben dem Scan darf bis zu 1,5 GB groß sein.',
  shots: [
    { alt: 'COPC-Punktwolke von Notre-Dame und den umliegenden Straßen im Browser-Viewer, nach Klassifizierung gefärbt: Gebäude lachsfarben, Vegetation grün, Boden braun, rechts das Punktwolken-Panel mit den Farbmodi', cap: 'Eine COPC-Datei über Notre-Dame in Paris, nach Klassifizierung gefärbt. Die Datei enthält 1.498.742 Punkte; das Panel zählt die bisher geladenen. Quelle des Scans:' },
    { alt: 'LAS-Aufnahme eines Grundstücks mit Bäumen und Nachbarfassaden, darin das IFC-Tragwerksmodell an seinem Platz; der Reiter Position zeigt die Georeferenzierung mit EPSG:25831', cap: 'Unsere Beispielaufnahme (synthetisch, 150.000 Punkte) und das IFC-Tragwerk desselben Grundstücks. Beide nennen EPSG:25831, deshalb liegt der Scan von selbst auf dem Modell.' },
  ],
  sections: [
    {
      kind: 'steps', label: 'So geht es', h2: 'Von der Datei zum Scan mit IFC in vier Schritten',
      steps: [
        ['Scan hinzufügen', '[Viewer öffnen](viewer), auf „IFC-Datei öffnen“ und dann auf „Daten hinzufügen“ klicken und die LAS-, LAZ- oder COPC-Datei wählen. Im Viewer können Sie Dateien auch auf die 3D-Ansicht ziehen.'],
        ['Färben', 'Im Reiter Darstellung Scanfarbe, Intensität, Höhe oder Klassifizierung wählen. Ein Modus, für den die Datei keine Daten hat, ist ausgegraut.'],
        ['Einen Punkt ablesen', 'Im Reiter Analysieren auf „Punkt anklicken“ gehen: Sie sehen die Koordinaten, wie sie in der Datei stehen, dazu Klasse und Intensität, falls vorhanden. Sie können auch nur ein Höhenband anzeigen.'],
        ['IFC hinzufügen', 'Das Modell auf die Ansicht ziehen. War der Scan zuerst da, im Reiter Position auf „Ausrichtung neu berechnen“ klicken. Mit geladenem IFC rasten Abstände, Flächen und Winkel auf den Punkten des Scans ein.'],
      ],
    },
    {
      kind: 'table', label: 'Formate', h2: 'Was der Viewer aus jedem Format liest',
      head: ['Format', 'Was Sie erwartet'],
      rows: [
        ['LAS', 'Versionen 1.0 bis 1.4, Punktformate 0 bis 10.'],
        ['LAZ', 'Wird im Browser entpackt. Die ganze Datei muss in den Speicher passen, deshalb liegt die Grenze bei 600 MB.'],
        ['COPC', 'Wird stückweise gelesen, zuerst die groben Punkte, mit mehr Details beim Heranzoomen. Die beste Wahl für eine große Aufnahme.'],
        ['Mehr als 20 Millionen Punkte', 'Aus einer LAS- oder LAZ-Datei behält der Viewer die ersten 20 Millionen Punkte, und das Panel nennt, wie viele von allen gezeigt werden.'],
      ],
    },
    { kind: 'shot', label: 'Mit dem Modell', h2: 'Scan und IFC am selben Ort', sub: 'Nennen beide Dateien dasselbe Koordinatensystem, legt der Viewer den Scan auf das Modell. Sie können [diese Szene öffnen](scanScene) oder [die Beispiel-LAS herunterladen](scanFile) (3,9 MB) und die Schritte selbst ausprobieren.' },
    {
      kind: 'cols', label: 'Grenzen', h2: 'Was er kann und was nicht',
      cols: [
        { h: 'Er kann', items: [
          'Mehrere Scans gleichzeitig zeigen, jeden einzeln ein- und ausblendbar.',
          'Den Scan nach seinem Koordinatensystem platzieren, oder Sie verschieben, drehen und skalieren ihn im Reiter Position von Hand.',
          'Klassen ausblenden, etwa die Vegetation, wenn die Datei klassifiziert ist.',
          'Höhenlinien zeichnen und den Scan auf ein Höhenband beschneiden.',
        ] },
        { h: 'Er kann nicht', items: [
          'Die Punktwolke bearbeiten, klassifizieren oder exportieren.',
          'Abstand, Fläche oder Winkel messen, solange kein IFC in der Szene ist. Die Koordinaten eines Punkts lassen sich auch ohne ablesen.',
          'Wissen, wohin ein Scan ohne Koordinatensystem gehört: Er wird mit einem Hinweis auf dem Modell zentriert.',
          'RCP-, RCS- oder FARO-Projekte öffnen. Exportieren Sie sie vorher als [E57](e57), LAS oder LAZ.',
        ] },
      ],
    },
  ],
  faq: [
    ['Wird mein Scan hochgeladen?', 'Nein. LAS-, LAZ- und COPC-Dateien werden in Ihrem Browser-Tab gelesen. Das IFC daneben wird nicht hochgeladen, außer Sie entscheiden sich, es zu senden oder umzuwandeln.'],
    ['Kann ich eine LAZ öffnen, ohne sie in LAS umzuwandeln?', 'Ja, bis 600 MB. Größere Dateien speichern Sie als COPC, das stückweise gelesen wird. Einige alte LAZ-Dateien nutzen eine Kompression, die der Viewer nicht lesen kann; er sagt es Ihnen, und erneutes Speichern als LAS oder COPC löst das.'],
    ['Kann ich einen Scan ohne IFC öffnen?', 'Ja. Der Scan steht dann für sich, und Sie können ihn färben, nach Höhe schneiden und Koordinaten ablesen. Zum Messen von Abständen braucht es ein IFC in der Szene.'],
    ['Warum zeigt das Panel weniger Punkte, als meine Datei hat?', 'Eine COPC lädt beim Heranzoomen mehr Punkte. Eine LAS oder LAZ mit mehr als 20 Millionen Punkten wird bis zu dieser Zahl gelesen.'],
    ['Ist es kostenlos?', 'Ja. Scans öffnen, färben und ausrichten ist kostenlos und braucht kein Konto.'],
  ],
  bottom: ['Öffnen Sie Ihre LAS- oder LAZ-Datei', 'Im Browser, ohne Konto.'],
}
