import type { LangPack } from './types'

// Deutsch. Für deutschsprachige Leser geschrieben, nicht Wort für Wort übersetzt.
const de: LangPack = {
  frame: {
    reply: 'Einfach antworten. Die Mail landet bei mir, und ich antworte.',
    sign: 'Joel',
    place: 'Nachts geschrieben, wie fast alles an diesem Produkt.',
    why: 'Du bekommst diese Mail, weil du deine E-Mail-Adresse auf ifcvieweronline.eu hinterlassen hast. Kein Newsletter: Ich schreibe erst wieder, wenn das, wonach du gefragt hast, fertig ist.',
    whyAccount: 'Du bekommst diese Mail, weil du ein Konto auf ifcvieweronline.eu hast. Ich schreibe selten, und nur über das, was du nutzt.',
    unsub: 'Abmelden',
  },
  copy: {
    delivery_control: {
      subject: 'Das Modell, das freitags falsch ankommt',
      pre: 'Ein Link, der das verhindert. Kostenlos, ab heute.',
      open: [
        'Du kennst den Moment.',
        'Freitagnachmittag, das Modell des Nachunternehmers kommt an, und schon das Erste, was du öffnest, stimmt nicht: falscher Dateiname, keine Klassifikation, die Hälfte der Eigenschaften leer.',
        'Jetzt ist es dein Problem, und die Woche ist weg.',
        'Genau deshalb habe ich die Lieferkontrolle gebaut. Und der Teil, der das löst, ist schon kostenlos.',
      ],
      stepsTitle: 'Was ich heute tun würde:',
      steps: [
        { lead: 'Schreib das Paket einmal.', text: 'Deine IDS, falls vorhanden, einen Mindest-Health-Score und den Dateinamen nach ISO 19650.', link: { label: 'Einrichten', path: '/delivery' } },
        { lead: 'Schick einen Link.', text: 'Kopier den Link für Nachunternehmer und schick ihn mit der nächsten Lieferung. Nur einen, zum Ausprobieren.' },
        { lead: 'Lass sie zuerst prüfen.', text: 'Sie testen ihr IFC im eigenen Browser und schicken dir den Bericht, bevor das Modell bei dir ankommt.' },
      ],
      image: { file: 'delivery-control-report-verified.jpg', alt: 'Lieferbericht, geprüft gegen ein Anforderungspaket', caption: 'Was der Nachunternehmer dir zurückschickt. Echter Screenshot, kein Mock-up.' },
      close: [
        'Die Prüfung läuft auf ihrem Rechner und lädt das Modell nicht hoch, also gibt es kein Gespräch mit der IT.',
        'Was noch fehlt, ist der gehostete Teil: ein Empfangslink für alle Lieferungen, Verlauf pro Projekt, ein Hinweis bei jeder neuen Version. Das ist im Early Access und nicht im Verkauf. Ich schreibe einmal, wenn es öffnet.',
      ],
      ps: 'PS: Welche Lieferungen kommen bei dir immer wieder falsch an, und von wem? Ich entscheide anhand der Antworten, was ich als Nächstes baue.',
    },
    clash: {
      subject: 'Zuerst das Geschoss, das am meisten wehtut',
      pre: 'Wie ich eine Kollisionsprüfung lese, und der kostenlose Test.',
      open: [
        'Als ich zum ersten Mal Kollisionen an einem echten Hotelmodell geprüft habe, kamen Hunderte heraus.',
        'Hunderte klingt nach Katastrophe. Ist es fast nie.',
        'Die meisten sind derselbe Fehler, wiederholt auf einem Geschoss zwischen denselben zwei Gewerken. Einmal behoben, und ein ganzer Block verschwindet.',
        'Du hast nach der Kollisionsprüfung gefragt. Sie läuft schon in deinem Browser, mit deinen eigenen Modellen.',
      ],
      stepsTitle: 'Probier es so:',
      steps: [
        { lead: 'Lade zwei Gewerke.', text: 'Tragwerk und TGA ist das klassische Paar.', link: { label: 'Viewer öffnen', path: '/' } },
        { lead: 'Bleib einfach.', text: 'Öffne Kollisionen, lass Hart mit der Standardtoleranz und gruppiere nach Geschoss.' },
        { lead: 'Geh dahin, wo es wehtut.', text: 'Fang beim Geschoss mit den meisten Kollisionen an, und dort beim Gewerkepaar, das sich wiederholt.' },
      ],
      image: { file: 'clash-groups-by-storey.jpg', alt: 'Kollisionen gruppiert nach Geschoss', caption: 'Kollisionen nach Geschoss gruppiert, an einem Hotelmodell. Von dieser Ansicht gehe ich aus.' },
      close: [
        'Der kostenlose Lauf zeigt 20 Kollisionen vollständig und die echte Gesamtzahl für den Rest. So kennst du die Größe des Problems, bevor du alles siehst. Nichts wird hochgeladen.',
        'Die vollständige Liste, gespeicherte Läufe und der BCF-Export sind Pro. Pro ist im Early Access und nicht im Verkauf. Ich schreibe einmal, wenn es öffnet.',
      ],
      ps: 'PS: Was föderierst du, und aus welchen Programmen kommen die Modelle? Revit und Tekla verhalten sich hier sehr unterschiedlich.',
    },
    streaming: {
      subject: 'Dein Modell war zu schwer. Meine Schuld.',
      pre: 'Drei Dinge, die es heute öffnen, und woran ich baue.',
      open: [
        'Deine Datei hat sich nicht geöffnet, und das liegt an mir, nicht an dir.',
        'Ein Browser-Tab bekommt nur eine feste Menge Speicher. Ein IFC mit 400 MB verlangt mehr, als viele Laptops hergeben.',
        'Ich baue Streaming, damit das keine Rolle mehr spielt. Es ist noch nicht fertig, also hier, was die meisten schweren Modelle heute öffnet.',
      ],
      stepsTitle: 'Drei Einstellungen, zwei Minuten:',
      steps: [
        { lead: 'Leistung statt Qualität.', text: 'Umgebungsverdeckung und Kanten kosten Speicher, den das Modell braucht.', link: { label: 'Viewer öffnen', path: '/' } },
        { lead: 'Blende aus, was du nicht brauchst.', text: 'Räume, Möbel, Beschriftungen. Oder exportiere getrennt nach Gewerk oder Geschoss.' },
        { lead: 'Lass das 3D weg.', text: 'Wenn du die Daten brauchst, liefert „Ohne 3D prüfen“ den Health Score und alle Befunde, ohne Geometrie zu laden.' },
      ],
      image: { file: 'ifc-model-checker-missing-material-selected.jpg', alt: 'Ein IFC im Browser prüfen, ohne es hochzuladen', caption: 'Alles läuft auf deinem Rechner. Das ist der Grund, und die Grenze.' },
      close: [
        'Die meisten fehlgeschlagenen Ladevorgänge, die wir sehen, sind Dateien über 300 MB. Dafür: andere Tabs schließen und einen Desktop-Browser nehmen.',
        'Streaming wandelt das Modell einmal um und schickt es in Teilen, sodass eine Datei mit mehreren hundert MB auf einem normalen Laptop aufgeht. Das ist im Early Access und nicht im Verkauf. Ich schreibe einmal, wenn es öffnet.',
      ],
      ps: 'PS: Wie groß ist die Datei, und aus welchem Programm kommt sie? Wenn du es mir sagst, teste ich genau diesen Fall zuerst.',
    },
    report_19: {
      subject: 'Ein Score ist keine Schulnote',
      pre: 'Wie man den Health Score liest, und die drei Korrekturen zuerst.',
      open: [
        'Man öffnet den ersten Bericht, sieht 62 von 100 und fühlt sich bewertet.',
        'Musst du nicht. Die Zahl ist eine Zusammenfassung. Das Nützliche steht darunter: welche Regeln scheitern, und an wie vielen Elementen.',
        'Du hast nach dem Konformitätsbericht gefragt. Der Teil, der am meisten hilft, ist schon kostenlos.',
      ],
      stepsTitle: 'Mach es einmal, heute:',
      steps: [
        { lead: 'Lass es laufen.', text: 'Öffne dein IFC und lass den Validator fertig werden.', link: { label: 'Modell prüfen', path: '/' } },
        { lead: 'Sortiere nach betroffenen Elementen.', text: 'Nicht nach Schwere. Die Regel, die 800 Elemente trifft, zählt mehr als die mit 3.' },
        { lead: 'Behebe die ersten drei.', text: 'Im Autorenprogramm; jede Regel erklärt, wie. Leere oder doppelte Namen gehen mit „beheben“ auf einmal. Exportieren, noch einmal prüfen.' },
      ],
      image: { file: 'ifc-model-checker-health-score-issue-in-3d.jpg', alt: 'Health Score mit einem markierten Befund am Modell', caption: 'Klick auf einen Befund, und er leuchtet am Modell auf. Echter Screenshot.' },
      close: [
        'Der Score stammt aus 45 Regeln, die in deinem Browser laufen. Die Prüfung lädt die Datei nicht hoch.',
        'Der kostenpflichtige Bericht ergänzt ein signiertes Dokument für den Auftraggeber, die Prüfung gegen deine eigenen Anforderungen und einen Verlauf pro Lieferung. Das ist im Early Access und nicht im Verkauf. Ich schreibe einmal, wenn es öffnet.',
      ],
      ps: 'PS: Für wen prüfst du Modelle: einen Auftraggeber, einen BAP, deine eigene Qualitätskontrolle? Das ändert, welche Regeln zählen.',
    },
    project_plan: {
      subject: 'Wie eine Lieferung abläuft, von A bis Z',
      pre: 'Drei Schritte zum Ausprobieren, und die Zahlen des Plans.',
      open: [
        'Du hast nach dem Projekt-Plan gefragt, also spare ich mir den Pitch und zeige dir den Ablauf.',
        'Drei Schritte. Alle drei funktionieren heute, kostenlos. Urteile, bevor es öffnet.',
      ],
      stepsTitle: 'Der Ablauf:',
      steps: [
        { lead: 'Ein Paket pro Lieferung.', text: 'IDS, Mindest-Health-Score und Regel für den Dateinamen.', link: { label: 'Demo öffnen', path: '/delivery' } },
        { lead: 'Ein Link pro Nachunternehmer.', text: 'Sie prüfen ihr IFC im Browser, bevor sie es schicken.' },
        { lead: 'Du entscheidest.', text: 'Der Bericht kommt mit dem Modell, und bei jedem Befund nimmst du an, gibst zurück oder erteilst eine Ausnahme.' },
      ],
      image: { file: 'delivery-control-receiver-summary.jpg', alt: 'Übersichtstabelle mit vier IFC-Dateien, ihrem Health Score, den Ergebnissen für IDS und Dateiname sowie Schaltflächen zum Abnehmen und Ablehnen', caption: 'Vier Lieferungen gegen ein Paket: eine erfüllt es, zwei fallen bei der IDS durch, eine beim Dateinamen.' },
      close: [
        'Der Plan ergänzt das gehostete Projekt: geteilter Link, Versionsverlauf und 5 Plätze, für {{price.project.monthly}} im Monat ({{price.project.perMonthYearly}} im Monat bei jährlicher Zahlung). Die ersten 10 Kunden bekommen 30 % Rabatt für 12 Monate.',
        'Das ist im Early Access und nicht im Verkauf. Ich schreibe einmal, wenn es öffnet, mit diesen Konditionen.',
      ],
      ps: 'PS: Wie viele Nachunternehmer schicken dir bei einem typischen Projekt Modelle? Diese Zahl entscheidet, ob es sich für dich lohnt.',
    },
    pro: {
      subject: 'Bevor du mir irgendetwas zahlst',
      pre: 'Was schon kostenlos funktioniert, und was Pro ergänzt.',
      open: [
        'Du hast nach Pro gefragt. Zahlungen sind noch nicht offen, und ehrlich gesagt ist mir das im Moment recht.',
        'Mir ist lieber, du nutzt den kostenlosen Teil, bis dich etwas Fehlendes stört. Dann ergibt Pro Sinn.',
      ],
      stepsTitle: 'Was du heute kostenlos tun kannst:',
      steps: [
        { lead: 'Öffnen und föderieren.', text: 'Messen, schneiden und mehrere Modelle gleichzeitig laden.', link: { label: 'Viewer öffnen', path: '/' } },
        { lead: 'Prüfen.', text: 'Health Score und deine eigenen IDS-Regeln.' },
        { lead: 'Übergeben.', text: 'Den Lieferbericht exportieren, oder die Befunde als BCF für dein Koordinationstool.' },
      ],
      image: { file: 'clash-detection-coordination-report.jpg', alt: 'Aus dem Viewer exportierter Koordinationsbericht', caption: 'Ein Koordinationsbericht, mit einem Klick exportiert.' },
      close: [
        'Alles läuft in deinem Browser. Deine Dateien werden nicht hochgeladen, außer du entscheidest dich dafür.',
        'Pro ist im Early Access und nicht im Verkauf. Ich schreibe einmal, wenn es öffnet, mit den Gründerkonditionen.',
      ],
      ps: 'PS: Was würde dich dazu bringen, morgen dafür zu zahlen? Ein Satz reicht.',
    },
    welcome: {
      subject: 'Du bist drin. Das merkt es sich.',
      pre: 'Was dein Konto heute tut, ehrlich, und wo du anfängst.',
      open: [
        'Danke fürs Anmelden und fürs Reservieren von Pro. Du bist einer der Ersten, und das meine ich wörtlich.',
        'Ich sage dir klar, was das Konto heute kann, weil die meisten Willkommensmails das nicht tun.',
        'Es behält, was du behalten willst: Regelprofile und Zertifikate. Und jedes Projekt hat jetzt seinen Health-Score-Verlauf in deinem Konto, der dir auf jedes Gerät folgt. Der Verlauf speichert nur die Scores; deine Dateien werden nicht hochgeladen, außer du entscheidest dich dafür.',
      ],
      photo: { file: 'joel-kibune.jpg', caption: 'Kibune, Kyoto, Januar 2025. Manche Anstiege geht man besser langsam.' },
      stepsTitle: 'Wo ich anfangen würde:',
      steps: [
        { lead: 'Hol dir deinen Ausgangswert.', text: 'Öffne ein Modell, lass den Validator fertig werden und notier den Health Score.', link: { label: 'Modell prüfen', path: '/' } },
        { lead: 'Schreib deine Regeln einmal.', text: 'Ein Paket (IDS, Mindestscore, Dateiname) für deine nächste Lieferung.', link: { label: 'Paket festlegen', path: '/delivery' } },
        { lead: 'Oder wir schauen gemeinsam.', text: '15 Minuten, dein echtes Modell, mein Bildschirm.', link: { label: 'Gespräch buchen', path: '/call' } },
      ],
      image: { file: 'ifc-model-checker-open-ifc-file-health-score.jpg', alt: 'Ein im Viewer geöffnetes IFC mit seinem Health Score', caption: 'Dein erster Score ist weder gut noch schlecht. Er ist die Linie, von der aus du besser wirst.' },
      close: [
        'Alles oben läuft in deinem Browser. Deine Dateien werden nicht hochgeladen, außer du entscheidest dich dafür.',
        'Pro ist für dich reserviert; Zahlungen sind nicht offen. Ich schreibe einmal, wenn sie es sind, mit den Gründerkonditionen. Bis dahin nichts weiter.',
      ],
      ps: 'PS: Wofür prüfst du Modelle? Antworte mit einer Zeile, und ich sage dir, was ich zuerst einrichten würde.',
    },
    other: {
      subject: 'Angekommen. Eine Sache zum Ausprobieren.',
      pre: 'Solange das, wonach du gefragt hast, noch nicht fertig ist.',
      open: [
        'Angekommen, danke für deine E-Mail-Adresse.',
        'Das, wonach du gefragt hast, ist noch nicht fertig. Statt dich mit nichts warten zu lassen, hier, was schon kostenlos funktioniert.',
      ],
      stepsTitle: 'Zwei Minuten:',
      steps: [
        { lead: 'Öffne dein IFC.', text: 'So groß, wie dein Laptop es schafft.', link: { label: 'Viewer öffnen', path: '/' } },
        { lead: 'Lies die Liste, nicht die Zahl.', text: 'Welche Regeln scheitern, und an wie vielen Elementen.' },
        { lead: 'Nimm es mit.', text: 'Exportiere den Bericht, oder die Befunde als BCF.' },
      ],
      image: { file: 'ifc-validation-errors-list-fix-guide.jpg', alt: 'Liste der IFC-Befunde mit der Korrektur für jeden', caption: 'Jeder Befund kommt mit der Korrektur in deinem Autorenprogramm.' },
      close: [
        'Alles läuft in deinem Browser. Deine Dateien werden nicht hochgeladen, außer du entscheidest dich dafür.',
        'Ich schreibe einmal, wenn das, wonach du gefragt hast, fertig ist.',
      ],
      ps: 'PS: Was wolltest du mit deinem Modell machen? Eine ehrliche Antwort hilft mir mehr, als du denkst.',
    },
    signin_welcome: {
      subject: 'Dein Konto, und was es behält',
      pre: 'Was heute gespeichert wird, ehrlich, und drei erste Schritte.',
      open: [
        'Danke fürs Anmelden. Ich bin Joel, derjenige, der das hier baut.',
        'Ich sage dir klar, was das Konto heute kann.',
        'Es behält den Health-Score-Verlauf jedes Projekts, und dieser Verlauf folgt dir auf jedes Gerät. Regelprofile und Zertifikate ebenfalls.',
        'Der Verlauf speichert nur die Scores; deine Dateien werden nicht hochgeladen, außer du entscheidest dich dafür. Modelle öffnen sich weiter in deinem Browser.',
      ],
      stepsTitle: 'Wo ich anfangen würde:',
      steps: [
        { lead: 'Hol dir deinen Ausgangswert.', text: 'Öffne ein Modell, lass den Validator fertig werden und notier den Health Score.', link: { label: 'Modell prüfen', path: '/' } },
        { lead: 'Speichere ein Regelprofil.', text: 'Behalte die Regeln, die deinem Auftraggeber wichtig sind, damit die nächste Prüfung dort startet.' },
        { lead: 'Prüf eine Lieferung, bevor sie ankommt.', text: 'Ein Paket (IDS, Mindestscore, Dateiname) für deine nächste Lieferung.', link: { label: 'Paket festlegen', path: '/delivery' } },
      ],
      image: { file: 'screens/proof/certificate-crop.jpg', alt: 'Verifizierbarer Qualitätsbericht eines IFC-Modells', caption: 'Das Zertifikat einer Prüfung. Eines der Dinge, die dein Konto behält.' },
      close: [
        'Alles oben ist kostenlos und läuft in deinem Browser.',
        'Öffne dasselbe Projekt auf einem anderen Rechner, und deine früheren Scores sind da. Nichts einzurichten.',
      ],
      ps: 'PS: Was hat dich heute zum Anmelden gebracht? Eine Zeile reicht, und sie sagt mir, was ich als Nächstes baue.',
    },
    first_upload: {
      subject: 'Dein erster Score, und was jetzt',
      pre: 'Den Health Score in zwei Minuten lesen, und die drei Korrekturen zuerst.',
      open: [
        'Du hast gerade dein erstes Modell hier geprüft. Danke, dass du es mit einer echten Datei versucht hast.',
        'Die Zahl oben ist eine Zusammenfassung, keine Schulnote. Sie stammt aus 45 Regeln, die auf deinem Modell gelaufen sind, in deinem Browser.',
        'Das Nützliche steht darunter: welche Regeln scheitern, und an wie vielen Elementen.',
      ],
      stepsTitle: 'Zwei Minuten, heute:',
      steps: [
        { lead: 'Sortiere nach betroffenen Elementen.', text: 'Nicht nach Schwere. Die Regel, die 800 Elemente trifft, zählt mehr als die mit 3.' },
        { lead: 'Klick auf einen Befund.', text: 'Er leuchtet am Modell auf, und du siehst, wo das Problem sitzt.' },
        { lead: 'Behebe die ersten drei.', text: 'Im Autorenprogramm; jede Regel erklärt, wie. Dann exportieren und noch einmal prüfen.', link: { label: 'Erneut prüfen', path: '/' } },
      ],
      image: { file: 'ifc-model-checker-health-score-issue-in-3d.jpg', alt: 'Health Score mit einem markierten Befund am Modell', caption: 'Klick auf einen Befund, und er leuchtet am Modell auf. Echter Screenshot.' },
      close: [
        'Prüf nach den Korrekturen noch einmal und vergleich die beiden Scores. Dieser Unterschied ist das, was du einem Auftraggeber zeigen kannst.',
        'Die Prüfung lädt die Datei nicht hoch, auch nicht beim zweiten Lauf.',
      ],
      ps: 'PS: Welche Regel ist an den meisten Elementen gescheitert? Sag es mir, und ich erkläre dir, wie ich sie in deinem Programm beheben würde.',
    },
    performance_tips: {
      subject: 'Schweres Modell? Drei Einstellungen',
      pre: 'Was die meisten großen IFC-Dateien heute im Browser öffnet.',
      open: [
        'Dein Modell schien zu kämpfen. Das ist der Browser, dem der Speicher ausgeht, nicht ein Fehler von dir.',
        'Ein Tab bekommt nur eine feste Menge Speicher, und ein großes IFC verlangt viel davon.',
        'Hier ist, was die meisten schweren Modelle heute öffnet.',
      ],
      stepsTitle: 'Drei Einstellungen, zwei Minuten:',
      steps: [
        { lead: 'Leistung statt Qualität.', text: 'Umgebungsverdeckung und Kanten kosten Speicher, den das Modell braucht.', link: { label: 'Viewer öffnen', path: '/' } },
        { lead: 'Blende ganze Kategorien aus.', text: 'Räume, Möbel, Beschriftungen. Was ausgeblendet ist, kostet nichts mehr.' },
        { lead: 'Lass das 3D weg.', text: 'Wenn du die Daten brauchst, liefert „Ohne 3D prüfen“ den Health Score und alle Befunde, ohne Geometrie zu laden.' },
      ],
      image: { file: 'ifc-model-checker-missing-material-selected.jpg', alt: 'Ein IFC im Browser prüfen, ohne es hochzuladen', caption: 'Alles läuft auf deinem Rechner. Das ist der Grund, und die Grenze.' },
      close: [
        'Die meisten fehlgeschlagenen Ladevorgänge, die wir sehen, sind Dateien über 300 MB. Dafür: andere Tabs schließen, einen Desktop-Browser nehmen oder das Modell getrennt nach Gewerk oder Geschoss exportieren.',
        'Ich baue einen Weg, Dateien mit mehreren hundert MB auf einem normalen Laptop zu öffnen. Er ist noch nicht fertig, und ich verkaufe ihn nicht vorher.',
      ],
      ps: 'PS: Wie groß war die Datei, und welches Programm hat sie exportiert? Ich teste zuerst die echten Fälle.',
    },
    error_tips: {
      subject: 'Viele Fehler? Fang beim größten an',
      pre: 'Nach betroffenen Elementen sortieren, der Anleitung für dein Programm folgen, Namen auf einmal beheben.',
      open: [
        'Deine letzte Prüfung hat eine lange Liste an Befunden gezeigt. Das sieht schlimmer aus, als es ist.',
        'Eine lange Liste sind meist ein paar Regeln, wiederholt an vielen Elementen. Behebst du die Regel einmal im Autorenprogramm, verschwinden Hunderte Zeilen.',
      ],
      stepsTitle: 'In dieser Reihenfolge:',
      steps: [
        { lead: 'Sortiere nach betroffenen Elementen.', text: 'Bei den ersten drei Regeln zahlt sich deine Zeit aus.', link: { label: 'Validator öffnen', path: '/' } },
        { lead: 'Folge der Anleitung für dein Programm.', text: 'Jede Regel erklärt die Korrektur für das Programm, aus dem das Modell stammt: Revit, Archicad, Tekla und andere.' },
        { lead: '„beheben“ für Namen.', text: 'Leere oder doppelte Namen gehen mit einem Klick, ohne das Autorenmodell anzufassen.' },
      ],
      image: { file: 'ifc-validation-errors-how-to-fix-per-tool.jpg', alt: 'IFC-Prüfbefund mit der Korrektur für jedes Autorenprogramm', caption: 'Die Korrektur, geschrieben für das Programm, aus dem das Modell stammt.' },
      close: [
        'Dann neu exportieren und noch einmal prüfen, damit du siehst, was sich bewegt hat.',
        'Alles läuft in deinem Browser. Die Prüfung lädt die Datei nicht hoch.',
      ],
      ps: 'PS: Welche Regel hatte die meisten Elemente? Antworte mit ihrem Namen und deinem Programm, und ich schaue sie mir an.',
    },
    checkout_abandoned: {
      subject: 'Beim Bezahlen aufgehört? Kein Problem.',
      pre: 'Kein Druck. Was du bekämst, und eine offene Leitung für Fragen.',
      open: [
        'Du hast mit dem Bezahlen angefangen und aufgehört. Hier gibt es keinen Countdown und keinen Rabatttrick.',
        'Mir ist lieber, ich weiß, warum. Vielleicht der Preis, vielleicht eine Frage zum Umfang, vielleicht einfach nicht heute. Alles gute Antworten.',
      ],
      stepsTitle: 'Falls es bei der Entscheidung hilft:',
      steps: [
        { lead: 'Schau, was enthalten ist.', text: 'Die Preisseite sagt, was fertig ist und was noch als „kommt“ markiert ist.', link: { label: 'Pläne ansehen', path: '@pricing' } },
        { lead: 'Behalte den kostenlosen Teil.', text: 'Viewer, Health Score, IDS und BCF bleiben kostenlos, mit oder ohne Plan.' },
        { lead: 'Frag mich.', text: 'Antworte mit deiner Frage. Ich antworte selbst.' },
      ],
      image: { file: 'delivery-control-report-html.jpg', alt: 'Im Viewer erzeugter Lieferbericht', caption: 'Ein Lieferbericht aus der laufenden Version. Die bezahlten Pläne bauen darauf auf.' },
      close: [
        'Es wurde nichts abgebucht.',
        'Das ist die einzige Mail dazu. Ich laufe dir nicht hinterher.',
      ],
      ps: 'PS: Was hat dich gebremst? Ein Wort reicht: Preis, Frage oder Zeitpunkt.',
    },
    purchase_receipt: {
      subject: 'Danke. Das ist jetzt freigeschaltet.',
      pre: 'Was dein Plan ergänzt, wie du eine Rechnung bekommst, und wie du mich erreichst.',
      open: [
        'Danke. Du zahlst für ein Werkzeug, das eine einzelne Person baut, meistens nachts, und das nehme ich nicht leicht.',
        'Hier ist, was sich ab heute ändert, und wie du an die Unterlagen kommst.',
      ],
      stepsTitle: 'Drei Dinge, die du wissen solltest:',
      steps: [
        { lead: 'Was freigeschaltet ist.', text: 'Dein Plan steht in deinem Konto. Was als Early Access markiert ist, ist an; was als „kommt“ markiert ist, folgt, sobald es gebaut ist.', link: { label: 'Viewer öffnen', path: '/' } },
        { lead: 'Deine Rechnung.', text: 'Antworte mit Firmenname, Adresse und USt-IdNr., und ich schicke sie dir.' },
        { lead: 'Wenn etwas nicht funktioniert.', text: 'Antworte und sag es mir. Was du bezahlt hast, wird zuerst behoben.' },
      ],
      image: { file: 'ifc-validation-report-export-formats.jpg', alt: 'Exportformate für Berichte im Viewer', caption: 'Berichte, die du übergeben kannst. Echter Screenshot.' },
      close: [
        'Der kostenlose Teil bleibt kostenlos. Dein Plan kommt dazu; er nimmt nichts weg.',
        'Wenn du irgendwann kündigen willst, antworte auf diese Mail. Ohne Formular.',
      ],
      ps: 'PS: Was hat dich zum Zahlen bewogen? Deine Antwort bestimmt, was ich als Nächstes baue.',
    },
    payments_open: {
      subject: 'Die bezahlten Pläne sind offen',
      pre: 'Die Preise, die Gründerkonditionen, und nichts, was du tun musst.',
      open: [
        'Vor einiger Zeit hast du mich gebeten zu schreiben, wenn die bezahlten Pläne öffnen. Jetzt sind sie offen.',
        'Das ist die eine Mail, die ich versprochen habe. Es folgt keine Serie.',
      ],
      stepsTitle: 'Was es gibt:',
      steps: [
        { lead: 'Pro, {{price.pro.monthly}} im Monat.', text: 'Für eine Person. Oder {{price.pro.yearly}} im Jahr, also {{price.pro.perMonthYearly}} im Monat.' },
        { lead: 'Projekt, {{price.project.monthly}} im Monat.', text: 'Für Ihr ganzes Unternehmen: alle Projekte und 5 Plätze inklusive, Nachunternehmer kostenlos. {{price.project.perMonthYearly}} im Monat bei jährlicher Zahlung.' },
        { lead: 'Gründerkonditionen.', text: 'Die ersten 10 Kunden mit Projekt oder Organisation bekommen 30 % Rabatt für 12 Monate.', link: { label: 'Pläne ansehen', path: '@pricing' } },
      ],
      image: { file: 'delivery-control-receiver-summary.jpg', alt: 'Übersichtstabelle mit vier IFC-Dateien, ihrem Health Score, den Ergebnissen für IDS und Dateiname sowie Schaltflächen zum Abnehmen und Ablehnen', caption: 'Vier Lieferungen gegen ein Paket: eine erfüllt es, zwei fallen bei der IDS durch, eine beim Dateinamen.' },
      close: [
        'Der Viewer, der Health Score, IDS und BCF bleiben kostenlos. Nichts wandert hinter eine Bezahlschranke.',
        'Wenn nichts davon für dich passt, ignorier diese Mail. Ich schreibe dazu nicht noch einmal.',
      ],
      ps: 'PS: Falls du zögerst: Was ist das eine, das fehlt? Antworte und sag es mir.',
    },
  },
}

export default de
