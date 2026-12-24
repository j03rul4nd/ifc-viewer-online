import type { TerrainCopy } from './types'

export const de: TerrainCopy = {
  title: 'IFC auf 3D-Gelände — Ihr Modell in lebendiger Landschaft',
  desc: 'IFC im Browser öffnen und auf echtes 3D-Gelände setzen: blühende Wiesen, Bäume, Fels an steilen Hängen, Dunst auf fernen Graten. Kostenlos, ohne Upload.',
  nav: 'IFC auf 3D-Gelände',
  kicker: 'Karte · Ansicht Präsentation',
  h1: ['Ihr IFC-Modell auf echtem 3D-Gelände', 'in einer lebendigen Berglandschaft, direkt im Browser'],
  lead: 'Ziehen Sie eine IFC-Datei hinein, und der Viewer setzt sie auf das echte Relief ihres Grundstücks, mit dem Ort aus OpenStreetMap ringsum. Stellen Sie die Karte auf Präsentation, und der Hang wird lebendig: Bäume, blühender Unterwuchs, Wildblumenwiesen, Fels, wo es steil wird, und blauer Dunst auf den fernen Graten. Kostenlos, und Ihre Datei wird nur hochgeladen, wenn Sie es wollen.',
  cta: 'Live-Szene öffnen',
  cta2: 'Kostenlosen IFC-Viewer öffnen',
  hero: {
    alt: 'IFC-Haus FZK-Haus des KIT auf einer blühenden Bergwiese über Vielha, Pyrenäen, auf 3D-Gelände, dahinter der Ort und der Dunst im Tal, in IFC Viewer Online',
    cap: 'FZK-Haus (KIT) an einem Hang über Vielha in den Pyrenäen: Höhen vom IGN, Ort aus OpenStreetMap, Ansicht Präsentation.',
  },
  compare: {
    label: 'Einfach oder Präsentation',
    h2: 'Dasselbe Tal, zwei Ansichten',
    sub: 'Ziehen Sie den Regler. Einfach hält die Karte leicht und schnell zum Arbeiten; Präsentation zeichnet die Landschaft für das Bild, das Sie dem Bauherrn schicken.',
    before: 'Einfach',
    after: 'Präsentation',
    range: 'Trennlinie zwischen der Ansicht Einfach und Präsentation verschieben',
    alt: [
      'Tal von Vielha auf 3D-Gelände in der Ansicht Einfach: glatte runde Bäume und flache grüne Hänge, das IFC-Haus FZK-Haus am Hang',
      'Dasselbe Tal in der Ansicht Präsentation: Laub- und Nadelbäume aus Blättern, Wiesen und blauer Dunst auf den fernen Graten',
    ],
  },
  features: {
    label: 'Was Präsentation hinzufügt',
    h2: 'Eine Landschaft, kein grüner Teppich',
    items: [
      { h: 'Bäume mit echten Kronen', p: 'Laub- und Nadelbaumkronen aus Blattkarten, durch die Licht fällt. In den Bergen folgt die Mischung der Höhe und der Ausrichtung jedes Hangs.' },
      { h: 'Unterwuchs und blühende Wiesen', p: 'Sträucher und Gras am Fuß der Bäume und Wildblumenwiesen um Ihr Gebäude, auf die Nähe des Modells begrenzt, damit die Szene flüssig bleibt.' },
      { h: 'Fels, wo der Hang steil ist', p: 'Steile Flächen werden zu blankem Fels, sanftes Gelände bleibt grün, abgeleitet aus der Neigung des Reliefs selbst.' },
      { h: 'Dunst auf fernen Graten', p: 'Ferne Berge verschwimmen in blauer Luft wie draußen, und der Blick findet zuerst das Gebäude.' },
    ],
  },
  gallery: {
    label: 'Galerie',
    h2: 'Im Viewer aufgenommen, nichts übermalt',
    shots: [
      { alt: 'Grate über Vielha, Pyrenäen, mit Fels an den steilen Flanken, bewaldeten Hängen und blauem Dunst auf den fernen Gipfeln, auf 3D-Gelände in IFC Viewer Online', cap: 'Über dem Tal: bewaldete Hänge, Fels an den steilen Flanken, Dunst auf den Gipfeln.' },
      { alt: 'IFC-Haus FZK-Haus des KIT in einer Wildblumenwiese an einem Pyrenäenhang, dahinter Bäume, auf 3D-Gelände in IFC Viewer Online', cap: 'Das Haus in seiner Wiese, mit Bäumen am Hang dahinter.' },
      { alt: 'IFC-Haus FZK-Haus des KIT an einem Hang am Rand von Vielha auf IGN-Gelände, mit Höhenquelle, Lizenz und Datum im Kartenpanel', cap: 'Das Kartenpanel nennt Höhenquelle, Lizenz und Höhenbezug.' },
    ],
  },
  live: {
    label: 'Ausprobieren',
    h2: 'Gehen Sie selbst durch die Szene',
    p: 'Ein Klick lädt hier den Viewer mit dem FZK-Haus an seinem Hang über Vielha. Drehen, an die Wiese heranzoomen oder im [Vollbild](live) öffnen.',
    button: 'Live-3D-Szene laden',
    note: 'Lädt etwa 3 MB Modell plus Gelände- und Kartenkacheln. Am flüssigsten auf einem Rechner mit Grafikkarte; auf dem Handy ist Einfach die bessere Ansicht.',
    title: 'IFC-Modell FZK-Haus auf 3D-Gelände über Vielha, live in IFC Viewer Online',
  },
  steps: {
    label: 'So geht es',
    h2: 'Drei Schritte, etwa eine Minute',
    items: [
      { h: 'IFC öffnen', p: 'Datei in den [Viewer](viewer) ziehen. Sie wird im Browser gelesen, nicht hochgeladen.' },
      { h: 'Karte einschalten', p: 'Das Modell wird über seine eigene [Georeferenzierung](georef) platziert; fehlt sie, wählen Sie den Ort auf der Karte. Gelände und Gebäude einschalten.' },
      { h: 'Präsentation wählen', p: 'Im Kartenpanel Präsentation wählen. Mit Clip Studio nehmen Sie einen Überflug oder ein Standbild auf.' },
    ],
  },
  honest: {
    label: 'Was gemessen und was gezeichnet ist',
    h2: 'Echter Boden, illustratives Grün',
    ps: [
      'Relief, Straßen und Gebäude sind Daten: Höhen aus öffentlichen Modellen (IGN in Spanien, ICGC in Katalonien, GSI in Japan, ein weltweites Modell anderswo) und der Ort aus OpenStreetMap.',
      'Das Grün wird für das Bild gezeichnet. Wälder und Bäume erscheinen dort, wo OpenStreetMap sie kartiert, aber Art und Größe jedes Baums und die Blumen der Wiese sind illustrativ, keine Vermessung. Für eine nüchterne Arbeitsansicht nehmen Sie Einfach.',
    ],
  },
  faqLabel: 'FAQ',
  faqTitle: 'Fragen',
  faq: [
    ['Ist das kostenlos?', 'Ja. IFC öffnen, 3D-Karte, Gelände und die Ansicht Präsentation gehören zum kostenlosen [Viewer](viewer). Kein Konto nötig.'],
    ['Wird meine IFC irgendwo hochgeladen?', 'Nein. Die Datei wird in Ihrem Browser gelesen. Heruntergeladen werden nur Kartenkacheln, Höhen und OpenStreetMap-Daten, um die Umgebung zu zeichnen.'],
    ['Woher kommt das Gelände?', 'Aus öffentlichen Höhenmodellen: IGN MDT in Spanien, ICGC in Katalonien, GSI in Japan und ein weltweites Modell überall sonst. Das Kartenpanel nennt die genutzte Quelle und ihre Lizenz.'],
    ['Mein Modell hat keine Koordinaten. Geht es trotzdem?', 'Ja. Hat die IFC keine Georeferenzierung, fragt der Viewer nach dem Ort auf der Karte, und Sie können das Modell danach verschieben und drehen.'],
    ['Läuft das auf meinem Laptop?', 'Präsentation zeichnet einige Millionen Dreiecke rund um das Modell. Ein aktueller Laptop mit Grafikkarte schafft das; auf Handys und älteren Geräten nehmen Sie Einfach, schlichter und viel schneller.'],
  ],
  credits: { label: 'Nachweise', p: 'IFC-Modell FZK-Haus © IAI / Karlsruher Institut für Technologie (KIT), frei verwendbar · Höhenmodell MDT © Instituto Geográfico Nacional (CC BY 4.0) · Kartendaten © OpenStreetMap-Mitwirkende (ODbL).' },
  home: 'IFC Viewer Online',
  georef: 'So funktioniert IFC-Georeferenzierung',
  related: 'Verwandt',
  bottom: ['Setzen Sie Ihr eigenes Projekt an seinen Hang', 'IFC öffnen, Karte einschalten, Präsentation wählen. Kostenlos, im Browser.'],
}
