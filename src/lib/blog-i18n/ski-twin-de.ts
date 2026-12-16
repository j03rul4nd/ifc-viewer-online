// Die sechs Beiträge zum Skigebiets-Zwilling (Grandvalira) auf Deutsch.
// Struktur aus buildSkiPosts() in blog-ski-twin-en.ts.

import type { BlogPost } from '../blog-posts'
import { buildSkiPosts, type SkiText } from '../blog-ski-twin-en'

const T: SkiText = {
  lang: 'de',
  category: 'Digitale Zwillinge',
  previewTitle: 'Jetzt verfügbar',
  preview: ['Die kostenlosen Ski-Ebenen – Pisten und Lifte auf dem Gelände, der Überflug, der 3D-Aufnahme-Viewer, 360-Pins und die Gipfelbestimmung – sind im Viewer freigeschaltet: ', 'Grandvalira in 3D öffnen', '. Die Serverfunktionen (Liftstatus-Feed, Wetter pro Sektor, Video zu 3D) sind kostenpflichtig und auf Anfrage verfügbar. Die Videos entstehen nach der Aufnahmereise in Grandvalira; bis dahin zeigt jedes ein Platzhalterbild.'],
  pending: 'Video in Produktion.',
  tiersH: 'Was kostenlos ist und was kostenpflichtig',
  tiersHeaders: ['Funktion', 'Kostenlos, in Ihrem Browser', 'Kostenpflichtig, auf unseren Servern verarbeitet'],
  tiersRows: [
    ['Pisten und Lifte in 3D', 'Ja: OpenSkiMap-Daten auf dem Gelände', '—'],
    ['Hangneigungs-Schattierung', 'Ja: aus dem Höhenmodell berechnet', '—'],
    ['Gipfel auf einem Foto erkennen', 'Ja: der Horizont wird auf Ihrem Gerät berechnet', '—'],
    ['Veröffentlichte 3D-Aufnahmen und 360-Fotos ansehen', 'Ja', '—'],
    ['Vom Video zu 3D (Gaussian Splats, Punktwolken)', '—', 'GPU-Verarbeitung Ihrer Videos und Fotos'],
    ['Aufnahmen mit GPS und Gelände georeferenzieren', 'Manuelle Platzierung mit drei Punkten zum Ansehen', 'Automatische Ausrichtung und Geländeanpassung'],
    ['Status von Liften und Pisten', '—', 'Connector zum eigenen Feed des Skigebiets'],
    ['Wetter und Schnee pro Sektor', 'Link zu öffentlichen Vorhersagen', 'Lizenzierte Vorhersage oder eigene Stationen des Skigebiets'],
    ['Schneebedeckung per Satellit', '—', 'Sentinel-2-Verarbeitung pro Datum'],
  ],
  tiersCaption: 'Kostenlose Funktionen laufen im Browser der Leser und laden nichts hoch. Kostenpflichtige brauchen Verarbeitung auf unserer Infrastruktur und sind auf Anfrage verfügbar.',
  creditsTitle: 'Daten und Quellen',
  credits: 'Pisten, Lifte, Stützen und Gipfel: © OpenStreetMap-Mitwirkende, verfügbar unter der Open Database Licence (ODbL), über OpenSkiMap. Gelände: Copernicus DEM GLO-30, © DLR e.V. und © Airbus Defence and Space GmbH, bereitgestellt unter COPERNICUS von der Europäischen Union und der ESA. Schneebedeckung: enthält modifizierte Copernicus-Sentinel-2-Daten. Wetter: Open-Meteo, CC BY 4.0. Grandvalira bezeichnet nur den Ort; diese Arbeit ist nicht mit dem Skigebiet verbunden oder von ihm unterstützt.',
  cta: ['Sie betreiben ein Skigebiet, Bergbahnen oder ein Seilbahn-Ingenieurbüro? ', 'Tragen Sie sich in die Warteliste ein', ' und wir schalten Ihnen die kostenpflichtigen Ebenen zuerst frei, auf Ihrer eigenen Domain.'],
  articles: {
    day: {
      title: 'Vom Skitag zum 3D-Zwilling: Grandvalira mit einer 360-Kamera',
      seoTitle: 'Vom Skitag zum 3D-Zwilling mit einer 360-Kamera',
      seoDescription: 'Wie ein Tag 360-Video in Grandvalira zur georeferenzierten 3D-Aufnahme auf echtem Gelände wird: Einzelbilder, Structure from Motion, Gaussian Splats.',
      excerpt: 'Ein Tag auf der Piste mit einer Insta360 X4, einem iPhone und einer Osmo Pocket 3, verwandelt in Gaussian Splats auf dem echten Gelände von Grandvalira, neben Pisten und Liften.',
      keywords: ['Skigebiet 3D-Modell', '360-Kamera Gaussian Splatting', 'Insta360 X4 3D-Rekonstruktion', 'Skigebiet digitaler Zwilling', 'Gaussian Splat Gelände'],
      faqs: [
        { q: 'Welche Kameras habt ihr verwendet?', a: 'Eine Insta360 X4 für 360-Video mit GPS, ein iPhone für Fotos mit GPS in der Datei und eine DJI Osmo Pocket 3 für stabilisiertes Video ohne GPS.' },
        { q: 'Kann ich das Ergebnis auf dem Handy ansehen?', a: 'Ja. Veröffentlichte Aufnahmen werden auf etwa eine Million Splats begrenzt, damit sie auf einem aktuellen iPhone öffnen. Größere sind für den Desktop gedacht.' },
        { q: 'Ist die Umwandlung von Video in 3D kostenlos?', a: 'Nein. Eine veröffentlichte Aufnahme anzusehen ist kostenlos. Video in 3D umzuwandeln braucht GPU-Verarbeitung auf unseren Servern und gehört zu den kostenpflichtigen Plänen, die auf Anfrage verfügbar sind.' },
      ],
      intro: 'Ein Skigebiet sind einige hundert Hektar Gelände, ein Netz aus Pisten und Dutzende Lifte. Fast alle 3D-Ansichten davon werden für einen Pistenplan von Hand gezeichnet. Wir wollten sehen, wie weit ein einziger Drehtag kommt: was ein Skifahrer mit drei Consumer-Kameras aufnehmen kann und wie es auf dem echten Gelände aussieht.',
      takeaways: [
        'Drei Kameras, ein Tag: 360-Video mit GPS, Handyfotos mit GPS und Gimbal-Video ohne GPS.',
        'Einzelbilder werden nach zurückgelegter Strecke und Schärfe gewählt und mit Structure from Motion rekonstruiert.',
        'Das Ergebnis ist ein Gaussian Splat auf dem Geländemodell, neben den Pisten und Liften aus OpenStreetMap.',
        'Ansehen ist kostenlos im Browser; die Umwandlung in 3D ist ein kostenpflichtiger Server-Job.',
      ],
      sections: [
        { h: 'Was wir aufgenommen haben', p: ['Die 360-Kamera fuhr an einem Stab über Pisten in Grau Roig und Pas de la Casa und nahm 8K-Equirectangular-Video mit GPS auf. Das iPhone machte Fotos von Aussichtspunkten und Liftstationen. Die Osmo Pocket 3 filmte ruhige Fahrten entlang der Liftlinien. Ein Handy zeichnete zusätzlich den GPX-Track des ganzen Tages auf.'] },
        { h: 'Vom Video zu scharfen Einzelbildern', p: ['Eine Rekonstruktion braucht scharfe, überlappende Bilder, nicht 30 Bilder pro Sekunde. Wir wählen Bilder nach zurückgelegter Strecke anhand der GPS-Geschwindigkeit und verwerfen unscharfe mit einem Schärfetest. Jedes 360-Bild wird in acht normale Ansichten zerlegt, Skifahrer und Stab werden maskiert.'] },
        { h: 'Structure from Motion', p: ['COLMAP findet übereinstimmende Merkmale zwischen den Bildern, GLOMAP löst die Kamerapositionen und eine dünne Punktwolke des Hangs. Schnee macht es schwer: große weiße Flächen haben wenige Merkmale. Felsen, Bäume, Zäune, Stützen und Pistenmarkierungen tragen die Rekonstruktion.'] },
        { h: 'Gaussian Splats auf echtem Gelände', p: ['Die dünne Punktwolke und die Kamerapositionen trainieren einen Gaussian Splat: Millionen kleiner farbiger Ellipsoide, die die Szene so darstellen, wie sie aussah. Nach der Bereinigung wird er komprimiert und mit der aus GPS berechneten Transformation auf das Geländemodell gesetzt, sodass er zu den Pisten und Liften aus OpenStreetMap passt.'] },
        { h: 'Wie nah es an die Wirklichkeit kommt', p: ['Entlang des Kamerawegs sieht ein Splat dem Video sehr ähnlich. Abseits davon fällt das Detail schnell ab, merkmalslose Schneeflächen bleiben weich. Für Marketing-Ansichten und As-built-Kontext von Liften und Stationen funktioniert es; für Messungen bleibt eine Vermessung die Referenz.'] },
      ],
      shots: [
        { title: '360-Rohvideo', caption: 'Acht Sekunden Equirectangular-Video der Insta360 X4, wie aufgenommen.' },
        { title: 'Die Einzelbilder wählen', caption: 'Nach Strecke und Schärfe behaltene Bilder; unscharfe sind grau.' },
        { title: 'Die dünne Rekonstruktion', caption: 'Kamerapositionen und Punkte erscheinen, während die Bilder registriert werden.' },
        { title: 'Flug über Grau Roig', caption: 'Der Splat auf dem Geländemodell, mit Pisten und Liften aus OpenStreetMap.' },
        { title: 'Video und Splat nebeneinander', caption: 'Das Originalvideo und derselbe Weg durch die Rekonstruktion.' },
      ],
    },
    peaks: {
      title: 'Welcher Gipfel ist das? Pyrenäengipfel auf einem Handyfoto mit offenen Höhendaten erkennen',
      seoTitle: 'Berggipfel auf einem Foto mit offenen Daten erkennen',
      seoDescription: 'Benennen Sie die Pyrenäengipfel auf einem Handyfoto: GPS aus dem Foto, ein Horizont aus einem offenen Höhenmodell, Silhouetten-Abgleich und Gipfelnamen.',
      excerpt: 'Ein Foto vom Pic Blanc, und der Viewer benennt die Gipfel am Horizont. GPS aus dem Foto, ein aus offenen Höhendaten berechneter Horizont und ein Silhouetten-Abgleich. Kostenlos, im Browser.',
      keywords: ['Berge auf Foto erkennen', 'Gipfelfinder Pyrenäen', 'Horizont-Abgleich Höhenmodell', 'Berghorizont aus Höhendaten', 'Berge auf einem Foto benennen'],
      faqs: [
        { q: 'Verlässt mein Foto mein Gerät?', a: 'Nein. Der Horizont wird in Ihrem Browser aus Höhenkacheln berechnet, und der Abgleich läuft dort ebenfalls. Das Foto wird nie hochgeladen.' },
        { q: 'Was, wenn mein Foto kein GPS hat?', a: 'Dann setzen Sie den Standort selbst auf der Karte. Alles andere funktioniert gleich.' },
        { q: 'Wie genau sind die Namen?', a: 'Auf Bruchteile eines Grades, wenn die Silhouette frei ist. Tiefe Wolken, Bäume im Vordergrund oder ein Foto durch eine Scheibe können den Abgleich scheitern lassen; der Viewer sagt dann, dass er unsicher ist, statt zu raten.' },
      ],
      intro: 'Oben an einem Lift in Andorra sieht man Dutzende Gipfel, und in der Gruppe ist sich niemand über die Namen einig. Die Antwort steckt im Gelände: Von einer bekannten Position sagt ein Höhenmodell genau, wie der Horizont aussehen muss. Gleicht man ihn mit dem Foto ab, bekommt jeder Gipfel seinen Namen.',
      takeaways: [
        'Das Foto liefert die Position (GPS in der Datei); Richtung und Bildwinkel ergeben sich aus dem Abgleich der Silhouette.',
        'Der erwartete Horizont wird aus einem offenen Höhenmodell berechnet, in einem Hintergrund-Thread des Browsers.',
        'Gipfelnamen und Höhen aus OpenStreetMap, mit Wikidata abgeglichen.',
        'Kostenlos: Es wird nichts hochgeladen.',
      ],
      sections: [
        { h: 'Position aus dem Foto, Horizont aus dem Gelände', p: ['Ein iPhone schreibt seine GPS-Position in jedes Foto. Von diesem Punkt aus schickt der Viewer Strahlen in alle Richtungen über das Höhenmodell und notiert den höchsten Winkel, den jeder erreicht. Das Ergebnis ist der 360-Grad-Horizont, den man dort sähe, Berg für Berg.'] },
        { h: 'Die Silhouette abgleichen', p: ['Im Foto ist die Silhouette die Linie zwischen Himmel und Land. Die erste Version findet sie mit Helligkeits- und Kantenschwellen, ohne trainiertes Modell. Dann verschiebt und skaliert der Viewer den berechneten Horizont, bis er auf diese Linie passt; daraus folgen Himmelsrichtung, Neigung und Bildwinkel des Fotos. Passt er, werden die Gipfel aus OpenStreetMap dort beschriftet, wo sie liegen.'] },
        { h: 'Wo es scheitert', p: ['Ein Grat in 200 Metern kann den Gipfel dahinter verdecken, und das Modell weiß das, also wird ein verdeckter Gipfel nicht beschriftet. Wolken auf der Silhouette, Bäume im Vordergrund und sehr weitwinklige Objektive erschweren den Abgleich. Auch das Höhenmodell zählt: Bei 30 Metern verschwinden kleine Felstürme.'] },
      ],
      shots: [
        { title: 'Der Horizont rastet ein', caption: 'Ein Foto vom Pic Blanc, auf dessen Silhouette die berechnete Horizontlinie gleitet.' },
        { title: 'Beschriftete Gipfel', caption: 'Namen und Höhen aus OpenStreetMap auf dem abgeglichenen Foto.' },
        { title: 'Der volle 360-Grad-Horizont', caption: 'Alles, was vom Fotostandort sichtbar ist, aus dem Höhenmodell berechnet.' },
      ],
    },
    pistes: {
      title: 'Alle Pisten und Lifte von Grandvalira in 3D aus offenen Daten',
      seoTitle: 'Skipisten und Lifte in 3D aus offenen Daten',
      seoDescription: 'Alle Pisten und Lifte von Grandvalira auf echtem Gelände aus OpenSkiMap-Daten: Pisten nach Schwierigkeit, Liftlinien mit Stützen, Hangneigung.',
      excerpt: 'Pisten nach Schwierigkeit gefärbt, Liftlinien mit Stützen und Seilen, Hangneigung in Klassen: das ganze Gebiet von Grandvalira in 3D aus OpenSkiMap und einem offenen Höhenmodell.',
      keywords: ['Pistenplan 3D', 'OpenSkiMap 3D', 'Sessellift 3D-Modell', 'Hangneigungskarte Ski', 'Skigebiet 3D offene Daten'],
      faqs: [
        { q: 'Woher kommen die Pisten?', a: 'Von OpenSkiMap, das die in OpenStreetMap kartierten Pisten und Lifte veröffentlicht. Wir halten einen Schnappschuss des Gebiets und nennen die Quelle unter der ODbL.' },
        { q: 'Ist die Hangneigung eine Lawinenkarte?', a: 'Nein. Sie zeigt die Steilheit des Geländes aus dem Höhenmodell. Sie ersetzt weder den Lawinenlagebericht noch eine fachliche Beurteilung.' },
        { q: 'Kann ein Skigebiet die Daten korrigieren?', a: 'Ja, indem es OpenStreetMap bearbeitet, wovon alle profitieren; oder, in einem kostenpflichtigen Plan, indem es eigene Lift- und Pistendaten darüberlegt.' },
      ],
      intro: 'Jeder Pistenplan ist ein Gemälde: schön, lesbar und nicht maßstäblich. Die Daten darunter sind offen. Freiwillige haben Pisten und Lifte der meisten Skigebiete in OpenStreetMap kartiert, und OpenSkiMap bündelt sie pro Gebiet. Auf einem Höhenmodell werden sie zu einer 3D-Karte, in der man messen kann.',
      takeaways: [
        'Pisten liegen auf dem Gelände und sind nach Schwierigkeit gefärbt.',
        'Lifte werden als Seile zwischen ihren Stützen gezeichnet, mit Durchhang.',
        'Die Hangneigung wird in Klassen von 30, 35, 40 und 45 Grad schattiert.',
        'Kostenlos, aus offenen Daten, im Browser.',
      ],
      sections: [
        { h: 'Das Gebiet aus offenen Daten', p: ['Der Grandvalira-Schnappschuss enthält Pisten, Lifte und den Gebietsumriss aus OpenSkiMap, einmal geladen und gefiltert. Pisten werden zu Bändern, die dem Gelände folgen, in Grün, Blau, Rot oder Schwarz. Lifte werden zu Linien zwischen Stationen mit ihrem Typ: Sessellift, Gondelbahn, Schlepplift.'] },
        { h: 'Hangneigung', p: ['Das Höhenmodell liefert die Steilheit jeder Zelle. In Klassen von 30, 35, 40 und 45 Grad schattiert zeigt sie auf einen Blick, wo das Gelände steil genug ist, um für Präparierung, Beschneiung und Lawinenplanung zu zählen. Es ist eine Lesart des Geländes, keine Gefahrenkarte.'] },
        { h: 'Stützen und Seile', p: ['Liftstützen sind oft als einzelne Punkte kartiert. Wo das so ist, zieht der Viewer die Linie durch sie und lässt das Seil zwischen den Stützen durchhängen, sodass ein Lift wie ein Lift aussieht. Der Vergleich dieser Linie mit Video des echten Lifts ist die schnellste Prüfung der Daten.'] },
      ],
      shots: [
        { title: 'Das ganze Gebiet', caption: 'Pisten nach Schwierigkeit und Liftlinien über dem Gelände.' },
        { title: 'Neigungsklassen', caption: 'Klassen von 30, 35, 40 und 45 Grad aus dem Höhenmodell.' },
        { title: 'Eine Sessellift-Linie, kartiert und gefilmt', caption: 'Die Stützenlinie aus OpenStreetMap, dann derselbe Lift im Video.' },
      ],
    },
    ops: {
      title: 'Schnee, Wind und Nullgradgrenze pro Sektor: eine Betriebsansicht für Skigebiete',
      seoTitle: 'Schnee, Wind und Nullgradgrenze pro Skigebiets-Sektor',
      seoDescription: 'Eine Betriebsansicht für Skigebiete: Schneehöhe, Wind und Nullgradgrenze pro Sektor, Liftstatus aus dem Feed des Gebiets und Satelliten-Schnee in 3D.',
      excerpt: 'Schneehöhe, Wind auf Lifthöhe und die Nullgradgrenze pro Sektor, Liftstatus aus dem eigenen Feed des Skigebiets und Schneebedeckung per Satellit, alles auf dem 3D-Gelände.',
      keywords: ['Skigebiet Betriebs-Dashboard', 'Liftstatus Karte', 'Nullgradgrenze Skigebiet', 'Schneebedeckung Satellit Ski', 'Skigebiet digitaler Zwilling Betrieb'],
      faqs: [
        { q: 'Ist der Liftstatus im Video live?', a: 'Nein. Es ist ein Schnappschuss, einmal für die Demo aufgenommen und so gekennzeichnet. Bei einem Kunden kommt der Status aus dem eigenen Feed des Skigebiets.' },
        { q: 'Welche Wetterquelle nutzt ihr?', a: 'Die Videos zeigen einmal aufgenommene Vorhersagewerte von Open-Meteo, genannt unter CC BY 4.0. Ein Live-Einsatz nutzt eine lizenzierte Vorhersage oder die eigenen Stationen des Skigebiets.' },
        { q: 'Wie oft wird die Schneebedeckung aktualisiert?', a: 'Immer wenn Sentinel-2 bei wolkenfreiem Himmel überfliegt, bestenfalls alle paar Tage. Es ist eine Planungsansicht, keine Live-Ansicht.' },
      ],
      intro: 'Ein Skigebiet läuft mit wenigen Zahlen pro Sektor: wie viel Schnee, wie viel Wind oben an jedem Lift, wo die Nullgradgrenze liegt und welche Lifte offen sind. Meist stehen sie in getrennten Werkzeugen. Hier liegen sie auf dem Gelände, Sektor für Sektor.',
      takeaways: [
        'Schneehöhe, Neuschnee, Wind in 80 Metern und Nullgradgrenze pro Sektorhöhe.',
        'Lift- und Pistenstatus aus dem eigenen Feed des Skigebiets, über einen dokumentierten Connector.',
        'Schneebedeckung aus Sentinel-2, Wolken maskiert, auf dem Gelände.',
        'Alle drei sind kostenpflichtig: Sie brauchen Verarbeitung oder lizenzierte Daten auf unserer Seite.',
      ],
      sections: [
        { h: 'Wetter pro Sektor', p: ['Jeder Sektor, von Encamp bis Grau Roig, bekommt eine Karte auf seiner eigenen Höhe: Schneehöhe, Neuschnee, Wind auf Lifthöhe und Nullgradgrenze. In den Videos wurden die Werte einmal von Open-Meteo aufgenommen. Ein Einsatz ersetzt sie über dieselbe Schnittstelle durch eine lizenzierte Vorhersage oder die Stationen des Skigebiets.'] },
        { h: 'Die Nullgradgrenze als Ebene', p: ['Eine Zahl wie 2.150 m sagt mehr, wenn man sie sieht: Eine durchscheinende Ebene, die das Gelände schneidet, zeigt, welche Pisten darüber liegen und welche Regen abbekommen. Bewegt man sie durch den Tag, sieht man, wann die tiefen Pisten weich werden.'] },
        { h: 'Liftstatus aus dem Feed des Skigebiets', p: ['Der Connector liest einen einfachen Feed, den das Skigebiet kontrolliert: ein Eintrag pro Lift und Piste mit Status (offen, geschlossen, angehalten, geplant) und Zeitpunkt der Aktualisierung. Lifte und Pisten werden danach gefärbt. Das Video nutzt einen einmal für die Demo aufgenommenen Schnappschuss; im Betrieb lesen wir keine Webseiten von Skigebieten aus.'], li: ['Formate: JSON oder CSV, per URL oder Webhook.', 'Zuordnung über Liftnamen oder OpenStreetMap-Referenz.', 'Warnungen, wenn ein Feed nicht mehr aktualisiert wird.'] },
        { h: 'Schneebedeckung per Satellit', p: ['Sentinel-2 sieht Schnee deutlich in zwei Bändern, Grün und kurzwelliges Infrarot. Ihre normalisierte Differenz, der NDSI, markiert Schnee ab 0,4. Auf unseren Servern mit maskierten Wolken verarbeitet, wird daraus eine Ebene pro Datum: nützlich, um Saisons zu vergleichen und zu sehen, wo die Beschneiung das Gebiet trägt.'] },
      ],
      shots: [
        { title: 'Sektor-Karten', caption: 'Schnee, Wind und Nullgradgrenze pro Sektor, aufgenommene Werte.' },
        { title: 'Die Nullgradgrenze über einen Tag', caption: 'Eine Ebene auf Höhe der Nullgradgrenze, die durch aufgenommene Stunden wandert.' },
        { title: 'Lifte nach Status', caption: 'Farben aus einem einmal aufgenommenen Demo-Schnappschuss, kein Live-Feed.' },
        { title: 'Schneebedeckung an zwei Tagen', caption: 'Sentinel-2-NDSI-Schneebedeckung, Wolken maskiert, auf dem Gelände.' },
      ],
    },
    georef: {
      title: '360-Video und Gimbal-Aufnahmen ohne Vermessungsgerät georeferenzieren',
      seoTitle: '360-Video ohne Vermessungsgerät georeferenzieren',
      seoDescription: '3D-Rekonstruktionen aus 360- und Gimbal-Video ohne GNSS-Vermessung auf die Karte bringen: Kamera-GPS, Modellausrichtung, Geländeanpassung, Passpunkte.',
      excerpt: 'Keine Totalstation, kein RTK, keine Passpunkte: wie das GPS der Kamera, ein Ausrichtungsschritt und eine Anpassung an das Höhenmodell eine Rekonstruktion aus Ski-Video an die richtige Stelle bringen.',
      keywords: ['360-Video georeferenzieren', 'Gaussian Splat georeferenzieren', 'COLMAP model_aligner GPS', 'Punktwolke an DGM ausrichten', 'ICP Geländeausrichtung'],
      faqs: [
        { q: 'Wie genau ist das?', a: 'GPS von Handy und Kamera liegt horizontal auf wenige Meter genau, vertikal schlechter. Die Geländeanpassung korrigiert den Großteil des Höhenfehlers. Rechnen Sie mit Meter-Genauigkeit, nicht mit Vermessungsqualität.' },
        { q: 'Welches Koordinatensystem nutzt ihr?', a: 'ETRS89 / UTM Zone 31N (EPSG:25831) für Andorra, mit der Aufnahme als Ursprung und 4×4-Transformation gespeichert.' },
        { q: 'Kann ich eine Aufnahme selbst platzieren?', a: 'Ja. Die Platzierung mit drei Punkten ist im Browser kostenlos ansehbar und anpassbar. Die automatische Ausrichtung läuft auf unseren Servern und ist kostenpflichtig.' },
      ],
      intro: 'Eine Rekonstruktion kommt aus Structure from Motion in ihrem eigenen Bezugssystem: richtige Form, unbekannter Maßstab, Lage und Ausrichtung. Um sie neben Pisten und Liften auf die Karte zu bringen, braucht sie eine Transformation. Auf einer Skipiste gibt es kein Vermessungsteam, also muss die Transformation aus dem kommen, was die Kameras aufgezeichnet haben.',
      takeaways: [
        'Die Insta360 X4 und das iPhone zeichnen GPS auf; die Osmo Pocket 3 nicht.',
        'Eine Ausrichtung mit sieben Parametern am Kamera-GPS liefert Maßstab, Drehung und Lage.',
        'Die Anpassung der Bodenpunkte an das Höhenmodell korrigiert die Höhe.',
        'Für Video ohne GPS reichen drei auf dem Gelände gesetzte Passpunkte.',
      ],
      sections: [
        { h: 'GPS aus den Kameras', p: ['Die 360-Kamera speichert GPS in ihren Videodateien; das iPhone schreibt es in jedes Foto; ein Handy zeichnet den GPX-Track des Tages auf. Jedes Einzelbild bekommt eine Position, interpoliert aus den nächsten Messpunkten und in UTM Zone 31N umgerechnet.'] },
        { h: 'Die Rekonstruktion ausrichten', p: ['Der Model Aligner von COLMAP nimmt die rekonstruierten Kamerapositionen und ihre GPS-Positionen und löst die Ähnlichkeitstransformation zwischen beiden: Maßstab, Drehung und Verschiebung. Eine robuste Schwelle von wenigen Metern wirft die schlechten Messpunkte hinaus, die jedes Handy unter dem Dach einer Liftstation liefert.'] },
        { h: 'An das Gelände anpassen', p: ['Die GPS-Höhe ist der schwächste Wert. Die Bodenpunkte der Rekonstruktion werden per ICP an das Höhenmodell angepasst, und die vertikale Verschiebung wird ausgewiesen. Eine Aufnahme, die zwei Meter über dem Schnee schwebt, fällt hier auf.'] },
        { h: 'Video ohne GPS', p: ['Die Osmo Pocket 3 zeichnet keine Position auf. Ihre Rekonstruktion wird mit drei oder mehr Punkten auf erkennbaren Merkmalen platziert, einem Stützenfuß, einer Stationsecke, einem Felsen, die auf dem Gelände zugeordnet werden. Sie lässt sich auch mit einer GPS-Rekonstruktion desselben Bereichs koregistrieren.'] },
      ],
      shots: [
        { title: 'Der Track des Tages', caption: 'Der GPX-Track auf der Karte, Kamerapositionen als Punkte.' },
        { title: 'Vor und nach der Ausrichtung', caption: 'Die Rekonstruktion in ihrem eigenen System, dann auf der Karte.' },
        { title: 'Anpassung an das Gelände', caption: 'Bodenpunkte rasten auf dem Höhenmodell ein; die vertikale Verschiebung in Metern.' },
        { title: 'Drei Punkte für einen Gimbal-Clip', caption: 'Eine Osmo-Pocket-3-Rekonstruktion mit drei Passpunkten platzieren.' },
      ],
    },
    b2b: {
      title: 'Digitale Zwillinge für Skigebiete und Seilbahntechnik',
      seoTitle: 'Digitale Zwillinge für Skigebiete und Seilbahnen',
      seoDescription: 'Ein digitaler Zwilling im Browser für Skigebiete und Seilbahn-Ingenieure: Pisten und Lifte in 3D, As-built-Aufnahmen, Wetter und Status pro Sektor.',
      excerpt: 'Gelände, Pisten und Lifte aus offenen Daten, Aufnahmen von Liften und Stationen wie gebaut, Wetter und Status pro Sektor: ein Zwilling eines Skigebiets, der im Browser öffnet.',
      keywords: ['Skigebiet digitaler Zwilling', 'Seilbahn As-built', 'Seilbahntechnik 3D', 'Software Bergbahnbetrieb', 'Skigebiet GIS 3D'],
      faqs: [
        { q: 'Für wen ist das?', a: 'Für Betriebs- und Marketingteams von Skigebieten, Bergbahnbetreiber mit mehreren Gebieten und Ingenieurbüros, die Lifte planen, bauen oder prüfen.' },
        { q: 'Müssen wir etwas installieren?', a: 'Nein. Es öffnet im Browser, am Desktop oder Handy. Aufnahmen werden auf unseren Servern verarbeitet; kostenlose Ebenen laufen auf dem Gerät der Besucher.' },
        { q: 'Können wir eigene Daten verwenden?', a: 'Ja: Ihren Lift- und Pistenstatus-Feed, Ihre Wetterstationen, Ihre Vermessung oder Ihr CAD von Liften und Stationen. Kostenpflichtige Pläne binden sie an; nichts davon wird geteilt.' },
      ],
      intro: 'Ein Skigebiet ist Infrastruktur, verteilt über einen Berg: Lifte mit Dutzenden Stützen, Stationen, Beschneiungsleitungen, Pisten, die sich jeden Winter ändern. Wer es betreibt und baut, arbeitet mit Pistenplänen, CAD-Zeichnungen und Tabellen. Eine gemeinsame 3D-Ansicht des echten Geländes hilft allen.',
      takeaways: [
        'Betrieb: Wetter, Schnee, Lift- und Pistenstatus pro Sektor, auf dem Gelände.',
        'Seilbahntechnik: As-built-Aufnahmen von Stützen und Stationen, auf der Karte platziert.',
        'Marketing: 3D-Flüge und 360-Fotos dort, wo sie aufgenommen wurden.',
        'Kostenlose Ebenen im Browser; Aufnahmeverarbeitung und Live-Feeds in kostenpflichtigen Plänen.',
      ],
      sections: [
        { h: 'Eine Ansicht für den ganzen Berg', p: ['Gelände aus einem offenen Höhenmodell, Pisten und Lifte aus OpenStreetMap über OpenSkiMap, benannte Gipfel, schattierte Neigungsklassen. Darauf liegen die Aufnahmen eines Drehtags, georeferenziert. Wetter pro Sektor, Schneebedeckung und Liftstatus aus dem Feed des Skigebiets vervollständigen es. Alles öffnet im Browser, ohne Installation.'] },
        { h: 'Lifte wie gebaut', p: ['Für ein Seilbahn-Ingenieurbüro ist die Linie selbst interessant: Stützenpositionen und -höhen, Abstände zum Gelände, Grundrisse der Stationen. Eine Aufnahme aus Video ersetzt keine Vermessung, gibt aber allen Beteiligten dasselbe Bild davon, was da steht, auf dem Gelände platziert, bevor jemand auf den Berg fährt.'], li: ['Stützenlinie verglichen mit der kartierten Linie und dem Geländeprofil.', 'Stationen und Stützen in 3D mit Consumer-Kameras aufgenommen.', 'Planungsmodelle (IFC) können im selben Viewer neben der Aufnahme liegen.'] },
      ],
      shots: [
        { title: 'Fünf Ebenen, ein Berg', caption: 'Aufnahmen, Pisten, Gipfel, Wetter und Schneebedeckung in einer Ansicht.' },
        { title: 'Ein Lift wie gebaut', caption: 'Stützen und Bergstation aus Video aufgenommen, auf dem Gelände platziert.' },
      ],
    },
  },
}

export const SKI_TWIN_POSTS_DE: BlogPost[] = buildSkiPosts(T)
