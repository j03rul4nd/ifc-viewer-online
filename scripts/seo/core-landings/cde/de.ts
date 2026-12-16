import type { PageCopy } from '../types'

export const cde: PageCopy = {
  title: "Schlanke CDE für kleine BIM-Büros — Dateien und Rollen",
  desc: "Projektdateien, Ordner, Pins und Zuweisungen für kleine BIM-Teams, mit Rollen in klarer Sprache und Suche per Ctrl+K. Bezahlplan im Early Access.",
  nav: "Schlanke CDE für kleine Büros",
  kicker: "Dateien · ZIP · ISO-19650-Status · Rollen · Suche mit Ctrl+K · Early Access",
  h1: ["Schlanke CDE", "für kleine BIM-Büros"],
  lead: "Ein Ort für die Projektdateien eines kleinen Büros: Legen Sie ein ZIP ab, und es wird in Ordner entpackt. Heften Sie Wichtiges an, markieren Sie Dringendes und übergeben Sie eine Datei mit Kommentar und Termin an eine Kollegin. Rollen sagen in klaren Worten, wer sehen, bearbeiten oder freigeben darf, und Ctrl+K findet jede Datei, jede Person und jede Ansicht.",
  cta: "Am Early Access teilnehmen",
  cta2: '',
  note: "Teil der Bezahlpläne, im Early Access. Die Abrechnung startet im Januar 2027; bis dahin bleiben Ihre Dateien in der Vorschau auf diesem Gerät, und es wird nichts berechnet.",
  shots: [
    { alt: "Bereich Dateien im Workspace: der Ordner 02 Shared eines Krankenhausprojekts, ein als wichtig markiertes IFC-Modell, Marta Soler zugewiesen mit dem Kommentar „Clashes with structure on level 2 — please review before Friday“ und einem Termin, sowie eine Tabelle, beide mit ISO-19650-Status Shared", cap: "Ein geteilter Projektordner: Das TGA-Modell ist markiert, mit Kommentar und Termin zugewiesen, und beide Dateien tragen ihren ISO-19650-Status." },
    { alt: "Dialog Rolle erstellen: Bereiche Projekte, Dateien, Qualität, Lieferung, Team und Abrechnung mit Schaltern für Ansehen, Bearbeiten und Freigeben, eine Zusammenfassung, was die Person tun kann und was nicht, der belegte Bezahlplatz und ein Hinweis zum Löschen", cap: "Eine Rolle aus Schaltern. Die Zusammenfassung sagt in klaren Worten, was die Person kann und was nicht und welchen Platz sie belegt." },
  ],
  sections: [
    {
      kind: 'steps', label: "So funktioniert es", h2: "Vom ZIP zum geordneten Projekt in vier Schritten",
      steps: [
        ["Dateien ablegen", "Dateien, ganze Ordner oder ZIP-Archive. Ein ZIP wird im Browser zu einem Ordner mit seiner Struktur entpackt; Systemreste und Pfade, die den Ordner verlassen wollen, werden übersprungen."],
        ["Ordnung schaffen", "Ordner mit Farbe und Symbol, Dateien mit ISO-19650-Status (in Bearbeitung, geteilt, veröffentlicht, archiviert), Pins für das, was Sie täglich öffnen, und eine Markierung für Wichtiges. Ziehen zum Verschieben, mehrere auswählen, um alle auf einmal zu bearbeiten."],
        ["Übergeben", "Weisen Sie eine Datei mit Kommentar und Termin einer Kollegin oder einem Kollegen zu. Jede Person hat eine Ansicht „Mir zugewiesen“ mit dem, was auf sie wartet."],
        ["Finden und öffnen", "Jede Datei hat ein Vorschaubild aus ihrem eigenen Inhalt und eine Schnellansicht: PDF-Seiten, Tabellenzeilen, der Inhalt eines ZIP oder die Eckdaten eines IFC. Öffnen bringt das IFC in den [Viewer](viewer). Ctrl+K (Cmd+K auf dem Mac) durchsucht Dateien, Projekte, Personen und Ansichten, mit Favoriten und zuletzt verwendeten Elementen."],
      ],
    },
    {
      kind: 'text', label: "Enthalten", h2: "Was zum Arbeitsbereich gehört",
      ps: [
        "Dateien: ZIP-Archive, die im Browser entpackt werden, Ordner mit Farbe und Symbol, Anheften, eine Markierung als wichtig, Zuweisen einer Datei mit Kommentar und Fälligkeitsdatum und eine Schnellansicht, die auch auf dem Handy funktioniert. Siehe die [Anleitung zu Dateien](helpFiles).",
        "Team: Rollen in klaren Worten, ein Rollen-Editor mit Schaltern für Ansehen, Bearbeiten und Freigeben je Bereich und eine andere Rolle für eine Person in einem einzelnen Projekt. Siehe die [Anleitung zum Team](helpTeam).",
        "Suche und Marke: Strg+K (Cmd+K auf dem Mac) findet Dateien, Projekte, Personen, Ansichten und Anleitungen, mit Favoriten und zuletzt Verwendetem. Im Projekt-Plan stehen Ihr Logo, Name und Ihre Farbe auf Berichten, dem Zertifikat, dem Gate-Bericht, der Compliance-Matrix, BCF-Issues und geteilten Viewer-Links. Siehe die [Anleitung zur Suche](helpSearch) und die [Anleitung zur Marke](helpBrand).",
        "Jeder Bereich hat eine kurze geführte Tour, und die Hilfe hat Anleitungen zu [Workflows](helpWorkflows), [Checklisten](helpChecklists), [Lieferungen](helpDelivery) und [Integrationen](helpIntegrations), mit Audit-Log, CSV-Export und mit HMAC-SHA256 signierten Webhooks. Im Early Access bleibt all das in diesem Browser.",
      ],
    },
    {
      kind: 'cols', label: "Was es tut", h2: "Was es tut und was nicht",
      cols: [
        { h: "Es tut", items: [
          "Hält die Dateien jedes Projekts in Ordnern, denen ein kleines Team ohne Schulung folgen kann.",
          "Bietet Rollen in klarer Sprache: Vorlagen für BIM-Manager, Koordinator, Modellierer, Prüfer, Auftraggeber und Nachunternehmer, oder eine eigene Rolle aus Schaltern für Ansehen, Bearbeiten und Freigeben je Bereich.",
          "Ändert die Rolle einer Person nur für ein Projekt, ändert oder entfernt mehrere Personen auf einmal und behält immer einen Eigentümer.",
          "Zählt die Plätze, die eine Rolle belegt: Prüfer, Auftraggeber und Nachunternehmer sind kostenlose Plätze.",
        ] },
        { h: "Es tut nicht", items: [
          "Eine große Enterprise-CDE mit Transmittals und firmenübergreifenden Freigabeprozessen ersetzen. Es ist für die Dateien eines Büros gebaut.",
          "Dateien schon mit dem Team teilen. Im Early Access bleibt alles auf diesem Gerät; gemeinsamer Speicher kommt mit dem kostenpflichtigen Server.",
          "Etwas hochladen, um Ihre Dateien zu lesen: Vorschaubilder, Schnellansicht und ZIP-Entpacken laufen in Ihrem Browser.",
          "Vor Januar 2027 etwas berechnen.",
        ] },
      ],
    },
    {
      kind: 'text', label: "Preis", h2: "Was es kostet",
      ps: [
        "Dateien und Suche sind Teil der Bezahlpläne; Rollen für ein Team gehören zum Projekt-Plan. Die Abrechnung startet im Januar 2027, die Preise stehen auf der [Preisseite](pricing). Melden Sie sich dort für den Early Access an, und wir schreiben Ihnen, sobald es losgeht.",
        "Viewer, Validator und [Lieferkontrolle](delivery) bleiben kostenlos und laufen weiter in Ihrem Browser.",
      ],
    },
  ],
  faq: [
    ["Was ist eine schlanke CDE?", "Eine einfach gehaltene gemeinsame Datenumgebung: ein Ort für die Dateien eines Projekts, mit Ordnern, Status, Verantwortlichen und Rechten, ohne die Einrichtung und Schulung einer Enterprise-Plattform. Sie ist für Büros und kleine Firmen gedacht, die heute ein gemeinsames Laufwerk nutzen."],
    ["Kann ich ein ZIP mit dem ganzen Projekt hochladen?", "Ja. Legen Sie das ZIP ab, und es wird im Browser in einen gleichnamigen Ordner mit seinen Unterordnern entpackt. Verschachtelte ZIPs bleiben Dateien und lassen sich aus der Schnellansicht entpacken."],
    ["Wie funktionieren Rollen?", "Jede Person erhält eine Rolle. Eine Rolle ist ein Satz Schalter je Bereich (Projekte, Dateien, Qualität, Lieferung, Team, Abrechnung) auf drei Stufen: Ansehen, Bearbeiten und Freigeben. Die Ansicht sagt in klaren Worten, was die Person tun kann und was nicht und ob die Rolle einen Bezahlplatz belegt."],
    ["Ist es schon verfügbar?", "Es ist im Early Access: Sie können es in der Workspace-Vorschau ausprobieren, in der die Dateien auf diesem Gerät bleiben. Die Abrechnung startet im Januar 2027, das Teilen mit dem Team kommt mit dem kostenpflichtigen Server."],
    ["Werden meine Dateien irgendwohin gesendet?", "Im Early Access nicht. Die Dateien liegen im Speicher dieses Browsers, und Vorschaubilder werden lokal erzeugt. Wenn der gemeinsame Speicher startet, halten die Bezahlpläne Projekte auf Servern in der EU."],
  ],
  bottom: ["Bringen Sie die Dateien Ihres Büros in Ordnung", "Bezahlplan im Early Access. Die Abrechnung startet im Januar 2027."],
}
