import type { PageCopy } from '../types'

export const workflows: PageCopy = {
  title: "BIM-Workflows und Auftraggeber-Vorlagen — aus IDS oder AIA",
  desc: "Die Vorgaben jedes Auftraggebers als Vorlage: Anforderungen, IDS-Regeln, Quality Gate, Checkliste und Workflow, vorgeschlagen aus IDS, AIA-PDF oder Excel.",
  nav: "BIM-Workflows und Auftraggeber-Vorlagen",
  kicker: "IDS · AIA-PDF · Excel · Quality Gate · Checklisten",
  h1: ["BIM-Workflows je Auftraggeber", "und Vorlagen zum Wiederverwenden"],
  lead: "Jeder Auftraggeber verlangt dasselbe auf seine Weise. Bringen Sie einmal seine IDS, sein AIA-PDF oder seine Excel-Liste mit und erhalten Sie eine Vorlage mit den Anforderungen, den Prüfungen des Quality Gates, einer Checkliste und dem Workflow, als Vorschlag zur Durchsicht. Das nächste Projekt dieses Auftraggebers startet daraus, und ein geführter Workflow zeigt den nächsten Schritt als einen Button.",
  cta: "Für mein Büro anfragen",
  cta2: "oder das Beispielmodell öffnen",
  note: "Teil des Projekt-Plans: Wir richten ihn mit Ihnen ein, Büro für Büro. Hinterlassen Sie Ihre E-Mail, und wir schreiben Ihnen.",
  sections: [
    {
      kind: 'steps', label: "So funktioniert es", h2: "Von den Unterlagen des Auftraggebers zum Projekt, das von selbst läuft, in vier Schritten",
      steps: [
        ["Mitbringen, was der Auftraggeber geliefert hat", "Seine IDS, die AIA als PDF, eine Excel- oder CSV-Liste von Anforderungen oder eine frühere Vorlage. Sie werden in Ihrem Browser gelesen: Sätze mit einer Pflicht werden mit Klausel und Seite als Anforderungen vorgeschlagen, IDS-Regeln kommen als Prüfungen herein."],
        ["Vorlage durchsehen", "Register, Prüfungen des Quality Gates, eine Checkliste und die Workflow-Schritte werden gezeigt, bevor etwas gespeichert wird. Behalten, bearbeiten oder verwerfen Sie jeden Teil."],
        ["Ein Projekt daraus starten", "Das Register wird in die [Lieferkontrolle](delivery) geladen, seine Prüfungen stehen als Regeln des Pakets bereit, der Workflow startet und die Projekt-Checkliste wird angelegt."],
        ["Wiederverwenden", "Duplizieren Sie eine Vorlage für einen ähnlichen Auftraggeber, kopieren Sie sie als Text und fügen Sie sie in einem anderen Browser ein, oder vergleichen Sie zwei Vorlagen Teil für Teil und übernehmen Sie nur, was Sie brauchen."],
      ],
    },
    {
      kind: 'cols', label: "Was es tut", h2: "Was es tut und was nicht",
      cols: [
        { h: "Es tut", items: [
          "Bringt vier Workflows für die üblichen Aufgaben mit: eine Lieferung eines Nachunternehmers entgegennehmen, ein Anforderungsregister für eine Ausschreibung vorbereiten, ein Modell an den Auftraggeber übergeben und die wöchentliche Koordinationsrunde.",
          "Hakt Schritte selbst ab anhand dessen, was die kostenlosen Liefer-Werkzeuge in diesem Browser festhalten, etwa ein gespeichertes Register oder eine entschiedene Lieferung.",
          "Speichert jeden durchlaufenen Workflow als eigene Vorlage.",
          "Führt Checklisten für Sie, das Team oder ein Projekt, mit Verantwortlichem und Termin, und Ziele mit Zielwert und Fortschritt.",
          "Lässt einen Prüfer über eine klar beschriebene Rolle ansehen und freigeben, ohne zu bearbeiten, und Strg+K springt zu jedem Bereich, Projekt oder jeder Datei.",
        ] },
        { h: "Es tut nicht", items: [
          "Die Unterlagen des Auftraggebers mit KI lesen. Vorschläge entstehen aus Satzregeln und der IDS selbst, und eine Person prüft sie.",
          "Die Unterlagen hochladen. Alles wird in Ihrem Browser gelesen.",
          "Vorlagen schon automatisch mit dem Team teilen. Heute kopieren Sie sie und fügen sie ein; das Teilen online ist unterwegs.",
        ] },
      ],
    },
    {
      kind: 'text', label: "Preis", h2: "Was es kostet",
      ps: [
        "Workflows, Auftraggeber-Vorlagen, Checklisten und Ziele gehören zum Projekt-Plan: ein Preis für Ihr Büro, mit allen Projekten. Er beginnt mit einer E-Mail, und wir richten ihn mit Ihnen ein. Die Preise stehen auf der [Preisseite](pricing).",
        "Das Ausschreibungsregister, das Quality Gate und die [Lieferkontrolle](delivery), die diese Workflows steuern, bleiben kostenlos.",
      ],
    },
  ],
  faq: [
    ["Was ist eine Auftraggeber-Vorlage?", "Das, was Sie mit einem Auftraggeber vereinbart haben, an einem Ort: das Anforderungsregister mit seinen IDS-Regeln, die Prüfungen des Quality Gates, eine Checkliste und der Workflow. Das nächste Projekt dieses Auftraggebers startet daraus statt von einem leeren Blatt."],
    ["Kann es die Vorlage aus den AIA des Auftraggebers erstellen?", "Es schlägt eine vor. Sätze mit einer Pflicht (muss, ist zu, shall, must…) im AIA-PDF werden mit Klausel und Seite zu Anforderungen, eine Excel- oder CSV-Liste wird Zeile für Zeile gelesen und eine IDS kommt als Regeln herein. Sie prüfen alles vor dem Speichern. Es wird keine KI verwendet."],
    ["Kann ich eine Vorlage von einem Auftraggeber auf einen anderen übertragen?", "Ja. Duplizieren Sie sie, kopieren Sie sie als Text und fügen Sie sie anderswo ein, oder vergleichen Sie zwei Vorlagen Teil für Teil (Anforderungen, Gate, Checkliste, Schritte) und übernehmen Sie durch Ergänzen des Fehlenden oder Ersetzen."],
    ["Woher weiß ein Workflow, dass ein Schritt erledigt ist?", "Manche Schritte haken sich selbst ab anhand dessen, was die Liefer-Werkzeuge in diesem Browser hinterlassen: ein gespeichertes oder geprüftes Register, eine gespeicherte Gate-Richtlinie, eine festgehaltene Lieferentscheidung. Den Rest haken Sie selbst ab."],
    ["Ist es schon verfügbar?", "Die Bezahlpläne sind geöffnet. Pro und den Einzelbericht kaufen Sie online. Dieser Arbeitsbereich gehört zu Projekt, das wir mit jedem Büro einrichten: Hinterlassen Sie Ihre E-Mail auf der [Preisseite](pricing), und wir schreiben Ihnen. Heute bleiben Ihre Vorlagen und Workflows in Ihrem Browser."],
  ],
  bottom: ["Starten Sie das nächste Projekt jedes Auftraggebers aus einer Vorlage", "Erzählen Sie uns, wie Sie heute arbeiten, und wir richten es mit Ihnen ein."],
}
