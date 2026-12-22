// The viewer performance post in Deutsch. Structure comes from
// buildPerformancePosts() in blog-performance-en.ts.

import type { BlogPost } from '../blog-posts'
import { buildPerformancePosts, type PerformanceText } from '../blog-performance-en'

const T: PerformanceText = {
  lang: 'de',
  category: 'Werkzeuge & Vergleiche',
  title: 'Was einen IFC-Viewer im Browser schnell macht – mit unseren eigenen Messwerten',
  seoTitle: 'Schneller IFC-Viewer im Browser: Was Sie testen sollten',
  seoDescription: 'Was einen IFC-Viewer im Browser schnell oder langsam macht: Öffnen, Drehen, Ruhe und Speicher am Smartphone, mit Messwerten und Fünf-Minuten-Test.',
  excerpt: 'Jeder IFC-Viewer nennt sich schnell. Hier lesen Sie, woraus dieses „schnell“ besteht, was wir an unserem gemessen haben, was wir nicht belegen konnten, und einen Fünf-Minuten-Test für jeden Viewer mit Ihrem eigenen Modell.',
  heroAlt: 'IFC-Modell des Hotel Vela, im Browser geöffnet mit IFC Viewer Online',
  keywords: ['schneller IFC-Viewer', 'IFC-Viewer langsam', 'IFC-Viewer Performance', 'schneller BIM-Viewer online', 'IFC-Viewer große Modelle', 'IFC auf dem iPhone öffnen', 'fast IFC viewer', 'IFC viewer performance'],
  faqs: [
    { q: 'Welcher IFC-Viewer ist der schnellste?', a: 'Wir haben keinen unabhängigen Test gefunden, der sie mit denselben Dateien und Rechnern vergleicht, und beanspruchen den Titel deshalb nicht. Machen Sie den Fünf-Minuten-Test aus diesem Artikel mit zwei oder drei Viewern und Ihrem größten Modell: Diese Antwort ist mehr wert als jede Rangliste.' },
    { q: 'Warum ist mein IFC-Viewer langsam?', a: 'Es kommt darauf an, wann. Langsam beim Öffnen: Die Datei wird in 3D-Geometrie umgewandelt. Langsam beim Drehen: zu viele Pixel oder Objekte für den Grafikchip. Immer langsam und mit laufendem Lüfter: Der Viewer zeichnet womöglich, obwohl sich nichts bewegt.' },
    { q: 'Nutzt ein IFC-Viewer im Browser meine Grafikkarte?', a: 'Ja, über WebGL. Auf einem Laptop mit zwei Grafikchips wählt der Browser unter Umständen den schwächeren; in den Grafikeinstellungen des Betriebssystems legen Sie fest, welcher benutzt wird. Die erste Umwandlung einer IFC-Datei hängt vor allem von Prozessor und Arbeitsspeicher ab.' },
    { q: 'Kann ich eine große IFC-Datei auf dem iPhone öffnen?', a: 'Manchmal. Die Grenze ist der Speicher, nicht die Geschwindigkeit. Ab 120 MB fragt unser Viewer auf Smartphones und Tablets nach, bevor er eine Datei umwandelt, weil sich die Seite schließen könnte. Am Computer fragt er nicht.' },
    { q: 'Werden meine Dateien hochgeladen, damit der Viewer schneller ist?', a: 'Nein. Die IFC-Datei wird auf Ihrem eigenen Gerät umgewandelt, und das Ergebnis bleibt dort in einem privaten Speicher des Browsers. Deshalb geht das zweite Öffnen schneller.' },
  ],
  refNotes: [
    'Ein WebKit-Entwickler beschreibt eine weiche Grenze von rund 1,5 GB pro Seite auf dem iPhone, niedriger bei Modellen mit weniger Speicher.',
    'Ein Entwickler berichtet von Seiten, die auf einem iPhone 17 Pro bei 2 GB beendet werden. Apple hat die Zahl nicht bestätigt.',
    'Ein Entwickler berichtet von Seiten, die ohne die Warnung enden, die eine Website zum Reagieren bräuchte.',
    'Der private Speicher des Browsers, in dem das umgewandelte Modell bleibt.',
  ],
  intro: [
    'Ein Viewer kann ein Modell schnell öffnen und dann beim Drehen ruckeln. Ein anderer dreht flüssig, lässt aber den Lüfter laufen, während Sie eine Eigenschaft lesen. „Schnell“ sind mehrere verschiedene Dinge, und jedes hat seine eigene Ursache.',
    'Wir haben gerade überarbeitet, wie unser Viewer Grafikchip, Prozessor und Speicher des jeweiligen Geräts nutzt. Das haben wir dabei gelernt – mit den Zahlen, die gut ausfielen, und denen, die nichts geklärt haben.',
  ],
  takeaways: [
    'Öffnen, Drehen, Ruhe und Speicher sind verschiedene Probleme. Testen Sie sie getrennt.',
    'Das zweite Öffnen desselben Modells dauerte in unserem Test 0,70 s statt 3,39 s, weil die Umwandlung aufbewahrt wird.',
    'Auf dem Smartphone ist der Speicher die Grenze, nicht die Geschwindigkeit. Ein guter Viewer warnt, bevor sich die Seite schließt.',
    'Trauen Sie niemandem, der sich „schnellster Viewer“ nennt, auch uns nicht. Testen Sie mit Ihrem eigenen Modell: Es dauert fünf Minuten.',
  ],
  partsH: 'Langsam – aber wobei? Fünf verschiedene Probleme',
  partsTable: {
    headers: ['Was Sie bemerken', 'Was dahintersteckt', 'Was ein guter Viewer tut'],
    rows: [
      ['Das erste Öffnen dauert lange', 'IFC ist Text und muss in 3D-Geometrie umgewandelt werden', 'Wandelt im Hintergrund um, damit die Seite weiter reagiert'],
      ['Das zweite Öffnen dauert genauso lange', 'Die Umwandlung wurde weggeworfen', 'Bewahrt das umgewandelte Modell auf Ihrem Gerät auf'],
      ['Beim Drehen ruckelt das Modell', 'Zu viele Pixel oder Objekte pro Bild', 'Zeichnet in Bewegung weniger Pixel und in Ruhe alle'],
      ['Der Lüfter läuft, obwohl sich nichts bewegt', 'Dasselbe Bild wird immer wieder gezeichnet', 'Zeichnet erst wieder, wenn sich etwas ändert'],
      ['Die Seite schließt oder lädt sich von selbst neu', 'Dem Browser ging der Speicher für diese Seite aus', 'Setzt Grenzen je Gerät und fragt vor einer riskanten Datei'],
    ],
  },
  openH: 'Öffnen: einmal umwandeln, dann wiederverwenden',
  open1: ['Eine IFC-Datei beschreibt ein Gebäude; sie enthält keine Dreiecke, die man direkt zeichnen könnte. Die Umwandlung ist der teure Teil. Unser Viewer erledigt sie einmal, im Hintergrund, und bewahrt das Ergebnis in einem ', 'privaten Speicher des Browsers', ' auf Ihrem Gerät auf. Wenn Sie dieselbe Datei wieder öffnen, entfällt dieser Schritt.'],
  openBars: {
    title: 'Zeit, bis das Modell zu sehen ist',
    labels: ['Ein Modell, erstes Mal', 'Ein Modell, zweites Mal', 'Drei Modelle, erstes Mal', 'Drei Modelle, zweites Mal'],
    caption: 'Beispielmodell Hotel Vela: Architektur 5,2 MB, Tragwerk 1,4 MB, TGA 0,2 MB. Median aus drei Durchgängen in Chromium auf einem Rechner mit 12 Kernen und 16 GB, 24. September 2026, Entwicklungsversion. Weniger ist besser.',
  },
  open2: 'Das sind kleine Dateien. Achten Sie also auf den Unterschied zwischen erstem und zweitem Mal, nicht auf die Sekunden: Ein großes Modell braucht beim ersten Mal deutlich länger. Wenn Sie die Browserdaten löschen, beginnt es wieder beim ersten Mal.',
  turnH: 'Drehen: weniger Pixel, solange sich das Modell bewegt',
  turn1: 'Ein moderner Bildschirm hat mehrere Millionen Pixel, und der Grafikchip muss sie bei jedem Bild füllen. Für 60 Bilder pro Sekunde bleiben je Bild 16,7 Millisekunden. So viel kostete ein 66-MB-Modell auf einem integrierten Intel-Chip ohne eigene Grafikkarte:',
  turnBars: {
    title: 'Grafikzeit pro Bild, 66-MB-Modell',
    labels: ['Volle Auflösung (2×)', 'Reduziert (1,4×)', 'Einfach (1×)'],
    caption: 'Am Grafikchip gemessen bei 1920×1080, 22. Dezember 2026. In Klammern: gezeichnete Pixel je Bildschirmpunkt und Achse. Weniger ist besser.',
  },
  turn2: 'Sind die Bilder zu langsam, senkt unser Viewer die Auflösung deshalb nur, solange sich das Modell bewegt, und zeichnet es wieder scharf, sobald Sie anhalten. Bringt eine Stufe weniger als 8 %, wird sie zurückgenommen: Ein unschärferes Bild, das nicht schneller ist, hilft niemandem.',
  turnNote: 'Das löst nicht alles. Bei einem sehr großen Modell begrenzt auch der Prozessor das Tempo, und dort helfen weniger Pixel nicht. In unseren Tests drehte sich das 5-MB-Modell deutlich flüssiger; beim 66-MB-Modell widersprachen sich zwei Durchgänge, deshalb behaupten wir dort keine Verbesserung.',
  restH: 'In Ruhe: dasselbe Bild nicht noch einmal zeichnen',
  rest1: 'Die meiste Zeit mit einem Modell lesen Sie: eine Eigenschaft, eine Liste, einen Kommentar. Viele 3D-Programme zeichnen dabei dasselbe Bild immer weiter. Unseres zeichnet jetzt, wenn sich Kamera oder Modell ändern, dazu kommt eine langsame Kontrolle, falls etwas übersehen wurde.',
  restBars: {
    title: 'Gezeichnete Bilder pro Sekunde ohne Bewegung',
    labels: ['5-MB-Modell, vorher', '5-MB-Modell, jetzt', '66-MB-Modell, vorher', '66-MB-Modell, jetzt'],
    caption: 'Erster von zwei Durchgängen auf einem Laptop, der mit anderen Aufgaben beschäftigt war, 22. Dezember 2026. Im zweiten: von 15 auf 1 und von 10 auf 2,5. Die Akkulaufzeit haben wir nicht gemessen. Weniger ist besser.',
  },
  phoneH: 'iPhone, iPad und Android: Die Grenze ist der Speicher',
  phone1: ['Auf dem Smartphone ist meist nicht das Tempo das Problem. Ein WebKit-Entwickler beschreibt ', 'eine weiche Grenze von rund 1,5 GB pro Seite', ' auf dem iPhone, und ein Entwickler berichtet von ', 'Seiten, die bei 2 GB beendet werden', ', auf einem iPhone 17 Pro. Ein anderer berichtet, dass die Seite enden kann, ', 'ohne dass die Website gewarnt wird', '. Safari lädt sie dann neu, dasselbe Modell wird geöffnet, und es kann wieder passieren. Deshalb haben wir geändert, was der Viewer auf Smartphones und Tablets tut:'],
  phoneList: [
    'Er hält weniger Geometrie im Speicher als am Computer.',
    'Ab 60 MB prüft er die Datei nicht automatisch: Sie tippen auf Validieren, wenn Sie es möchten.',
    'Ab 120 MB fragt er vor der Umwandlung. Mit „Trotzdem versuchen“ geht es weiter.',
    'Hat sich die Seite mit geöffnetem Modell geschlossen, kommt sie in einem leichteren Modus zurück. Passiert es gleich noch einmal, hält sie an und Sie entscheiden.',
    'Entzieht der Browser der Seite den Grafikchip, wird das Modell mit derselben Kamera, den ausgeblendeten Elementen und den Farben neu aufgebaut.',
  ],
  shot: {
    alt: 'Hinweis in IFC Viewer Online auf einem Smartphone: Der Speicher des Geräts reicht für eine 130 MB große IFC-Datei womöglich nicht aus, mit der Schaltfläche Trotzdem versuchen',
    caption: 'Die Rückfrage bei einer 130-MB-Datei mit der Schaltfläche „Trotzdem versuchen“. Echter Viewer mit emuliertem Bildschirm eines iPhone 14 Pro; Testdatei auf diese Größe aufgefüllt.',
  },
  testH: 'Jeden IFC-Viewer in fünf Minuten testen',
  test1: 'Nehmen Sie Ihr größtes Modell, denselben Computer und denselben Browser, und schließen Sie andere Programme. Das funktioniert mit jedem Viewer, nicht nur mit unserem.',
  steps: [
    { title: 'Modell öffnen und Zeit stoppen', body: 'Zählen Sie, bis Sie das Gebäude drehen können, nicht bis der Fortschrittsbalken endet. Rechnen Sie den Upload mit, wenn der Viewer die Datei an einen Server schickt.' },
    { title: 'Währenddessen die Seite benutzen', body: 'Öffnen Sie ein Menü, während das Modell lädt. Reagiert nichts, erledigt der Viewer die Arbeit an derselben Stelle, die auch die Seite zeichnet.' },
    { title: 'Tab schließen und das Modell erneut öffnen', body: 'Dauert das zweite Mal so lange wie das erste, wird die Umwandlung nicht aufbewahrt.' },
    { title: 'Das ganze Modell drehen, dann nah herangehen', body: 'Die Gesamtansicht hat die meisten Objekte. In einem Raum sind es weniger, aber sie füllen mehr vom Bildschirm. In beiden Fällen sollte das Modell Ihrer Hand folgen.' },
    { title: 'Eine Minute stillstehen lassen', body: 'Sehen Sie in die Systemüberwachung oder in Chrome und Edge in den Task-Manager des Browsers. Die Aktivität sollte fast auf null sinken.' },
    { title: 'Auf dem Smartphone wiederholen', body: 'Nehmen Sie das Modell, das Sie auf der Baustelle wirklich öffnen würden. Achten Sie darauf, ob der Viewer warnt oder ob sich die Seite einfach schließt.' },
  ],
  compare: ['Sie können unseren Viewer auch mit sich selbst vergleichen. Öffnen Sie das ', 'Beispielhotel, wie es heute läuft', ', und ', 'dasselbe Modell ohne diese Verbesserungen beim Zeichnen', '. Auf einem starken Rechner sehen Sie vielleicht keinen Unterschied, und auch das ist ein gültiges Ergebnis.'],
  otherH: 'Wann ein anderes Werkzeug besser passt',
  otherList: [
    'Koordinationsmodelle mit mehreren Hundert MB auf dem Smartphone: Nehmen Sie einen Computer oder einen Dienst, der das Modell auf seinem Server vorbereitet.',
    'Ein Rechner mit wenig Speicher und täglich sehr große Dateien: Ein Desktop-Programm stößt nicht an die Speichergrenzen eines Browser-Tabs.',
    'Eine Datei, die schwerer ist als nötig: Verkleinern Sie sie zuerst. Das hilft in jedem Viewer.',
  ],
  otherMore: ['Öffnet sich Ihre Datei gar nicht, beginnen Sie mit ', 'warum große IFC-Dateien den Browser zum Absturz bringen', '.'],
  otherCompare: ['Für die Auswahl nach Funktionen und Preis gibt es den ', 'Vergleich kostenloser IFC-Viewer', '.'],
  limitsH: 'Was wir nicht belegt haben',
  limits: [
    'Wir haben nicht auf einem echten iPhone getestet. Wir haben die Safari-Engine mit einem iPhone-Profil auf einem Computer benutzt, und das bildet die Speichergrenze von Apple nicht nach.',
    'Wir haben unsere Zeiten nicht mit denen anderer Viewer verglichen.',
    'Unsere Zahlen stammen von wenigen Modellen und von Linux-Rechnern. Ihre werden anders ausfallen.',
  ],
  toolWhy: 'Öffnen Sie Ihr größtes Modell und machen Sie den Test. Kostenlos, ohne Konto, und die Datei bleibt auf Ihrem Gerät.',
}

export const PERFORMANCE_POSTS_DE: BlogPost[] = buildPerformancePosts(T)
