import type { PageCopy } from '../types'

export const cde: PageCopy = {
  title: "Schlanke CDE für kleine BIM-Büros — Dateien und Rollen",
  desc: "Modelle, Pläne, Baustellenfotos und Aufgaben eines kleinen BIM-Büros an einem Ort. Alle wissen, welche Datei gilt, wer sie hat und bis wann.",
  nav: "Schlanke CDE für kleine Büros",
  kicker: "Modelle · Pläne · Fotos · Aufgaben · Eine Suche",
  h1: ["Schlanke CDE", "für kleine BIM-Büros"],
  lead: "Modelle, Pläne, Fotos der Baustelle und Aufgaben an einem Ort. Kein Suchen mehr nach der letzten Version in den E-Mails, kein Fragen, wer den richtigen Plan hat: Sie geben ein Wort ein, und er ist da.",
  cta: "Für mein Büro anfragen",
  cta2: "oder das Beispielmodell öffnen",
  note: "Teil des Projekt-Plans: Wir richten ihn mit Ihnen ein, Büro für Büro. Hinterlassen Sie Ihre E-Mail, und wir schreiben Ihnen.",
  sections: [
    {
      kind: 'steps', label: "So funktioniert es", h2: "Von losen Ordnern und E-Mails zum geordneten Projekt",
      steps: [
        ["Ablegen, was Sie haben", "Dateien, ganze Ordner oder ein ZIP. Sie kommen in ihren Ordnern an, so wie sie waren."],
        ["Sagen, welche Datei gilt", "Jede Datei zeigt, ob sie Entwurf, geteilt oder endgültig ist, mit den Status der ISO 19650. Was Sie täglich öffnen, heften Sie an."],
        ["Weitergeben", "Sie geben eine Datei mit Kommentar und Datum an jemanden aus dem Team. Dort steht sie in der eigenen Liste, ohne weitere E-Mail."],
        ["In Sekunden finden", "Eine Suche sieht im Gebäude, in den Problemen und in den Dokumenten nach. Ein Klick öffnet das Modell im [Viewer](viewer)."],
      ],
    },
    {
      kind: 'text', label: "Enthalten", h2: "Was zum Arbeitsbereich gehört",
      ps: [
        "Dateien, die man ohne Öffnen versteht. Das Titelbild kommt aus dem Inhalt: die ersten Zeilen des Protokolls, der Plan, die Summe des Lieferscheins. Siehe die [Dateien-Anleitung](helpFiles).",
        "Jede Person sieht, was sie braucht. Sie wählen, wer ansehen, bearbeiten oder freigeben darf, und der Bildschirm sagt es in einfachen Worten. Auftraggeber und Nachunternehmer belegen keinen bezahlten Platz. Siehe die [Team-Anleitung](helpTeam).",
        "Es trägt Ihren Namen. Ihr Logo und Ihre Farbe stehen auf den Berichten und auf dem, was Ihr Kunde öffnet. Siehe die [Marken-Anleitung](helpBrand) und die [Such-Anleitung](helpSearch).",
        "Niemand braucht einen Kurs. Jeder Bereich hat eine kurze Tour, und es gibt Anleitungen zu [Workflows](helpWorkflows), [Checklisten](helpChecklists), [Lieferungen](helpDelivery) und [Integrationen](helpIntegrations).",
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
          "Die Dateien schon online für das ganze Team speichern: Dieser Teil ist unterwegs. Heute behält jede Person ihre Dateien im eigenen Browser.",
          "Etwas hochladen, um Ihre Dateien zu lesen: Vorschaubilder, Schnellansicht und ZIP-Entpacken laufen in Ihrem Browser.",
        ] },
      ],
    },
    {
      kind: 'text', label: "Preis", h2: "Was es kostet",
      ps: [
        "Der Arbeitsbereich auf dieser Seite gehört zum Projekt-Plan: ein Preis für Ihr Büro, mit allen Projekten. Er beginnt mit einer E-Mail, und wir richten ihn mit Ihnen ein. Wer allein arbeitet, kauft Pro heute online. Beides steht auf der [Preisseite](pricing).",
        "Viewer, Validator und [Lieferkontrolle](delivery) bleiben kostenlos und laufen weiter in Ihrem Browser.",
      ],
    },
  ],
  faq: [
    ["Was ist eine schlanke CDE?", "Eine einfach gehaltene gemeinsame Datenumgebung: ein Ort für die Dateien eines Projekts, mit Ordnern, Status, Verantwortlichen und Rechten, ohne die Einrichtung und Schulung einer Enterprise-Plattform. Sie ist für Büros und kleine Firmen gedacht, die heute ein gemeinsames Laufwerk nutzen."],
    ["Kann ich ein ZIP mit dem ganzen Projekt hochladen?", "Ja. Legen Sie das ZIP ab, und es wird im Browser in einen gleichnamigen Ordner mit seinen Unterordnern entpackt. Verschachtelte ZIPs bleiben Dateien und lassen sich aus der Schnellansicht entpacken."],
    ["Wie funktionieren Rollen?", "Jede Person erhält eine Rolle. Eine Rolle ist ein Satz Schalter je Bereich (Projekte, Dateien, Qualität, Lieferung, Team, Abrechnung) auf drei Stufen: Ansehen, Bearbeiten und Freigeben. Die Ansicht sagt in klaren Worten, was die Person tun kann und was nicht und ob die Rolle einen Bezahlplatz belegt."],
    ["Ist es schon verfügbar?", "Die Bezahlpläne sind geöffnet. Pro und den Einzelbericht kaufen Sie online. Dieser Arbeitsbereich gehört zu Projekt, das wir mit jedem Büro einrichten: Hinterlassen Sie Ihre E-Mail auf der [Preisseite](pricing), und wir schreiben Ihnen. Dateien online für das ganze Team zu speichern, ist noch unterwegs."],
    ["Werden meine Dateien irgendwohin gesendet?", "Nein. Die Dateien bleiben in diesem Browser, und die Titelbilder entstehen auf Ihrem Computer. Sobald Dateien online für das Team gespeichert werden können, liegen sie auf Servern in der EU."],
  ],
  bottom: ["Bringen Sie die Dateien Ihres Büros in Ordnung", "Erzählen Sie uns, wie Sie heute arbeiten, und wir richten es mit Ihnen ein."],
}
