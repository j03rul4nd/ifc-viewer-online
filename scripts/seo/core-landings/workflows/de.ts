import type { PageCopy } from '../types'

export const workflows: PageCopy = {
  title: "BIM-Workflows und Auftraggeber-Vorlagen — aus IDS oder AIA",
  desc: "Die Vorgaben jedes Auftraggebers als Vorlage: Anforderungen, IDS-Regeln, Quality Gate, Checkliste und Workflow, vorgeschlagen aus IDS, AIA-PDF oder Excel.",
  nav: "BIM-Workflows und Auftraggeber-Vorlagen",
  kicker: "IDS · AIA-PDF · Excel · Quality Gate · Checklisten · Early Access",
  h1: ["BIM-Workflows je Auftraggeber", "und Vorlagen zum Wiederverwenden"],
  lead: "Jeder Auftraggeber verlangt dasselbe auf seine Weise. Bringen Sie einmal seine IDS, sein AIA-PDF oder seine Excel-Liste mit und erhalten Sie eine Vorlage mit den Anforderungen, den Prüfungen des Quality Gates, einer Checkliste und dem Workflow, als Vorschlag zur Durchsicht. Das nächste Projekt dieses Auftraggebers startet daraus, und ein geführter Workflow zeigt den nächsten Schritt als einen Button.",
  cta: "Am Early Access teilnehmen",
  cta2: '',
  note: "Teil der Bezahlpläne, im Early Access. Die Abrechnung startet im Januar 2027; bis dahin bleiben Vorlagen und Workflows in Ihrem Browser, und es wird nichts berechnet.",
  shots: [
    { alt: "Auftraggeber-Vorlagen im Workspace: Vergleich der Vorlage Hospitals: EIR rev C mit Schools: BIM requirements 2026, Teil für Teil — Anforderungen, Quality Gate, Checkliste und Workflow-Schritte —, mit drei Anforderungen nur in der Krankenhaus-Vorlage, und Einfügen durch Ergänzen des Fehlenden", cap: "Zwei Auftraggeber-Vorlagen Teil für Teil verglichen. Wählen Sie, was übernommen wird und ob Fehlendes ergänzt oder ersetzt wird." },
    { alt: "Ein laufender geführter Workflow: Prepare a tender requirement register, 2 von 4 Schritten, die ersten beiden von selbst abgehakt, und der nächste Schritt, Use the register in the quality gate, mit einem Button zum Öffnen", cap: "Ein laufender Workflow. Schritte haken sich selbst ab, wenn die Arbeit in den Liefer-Werkzeugen erledigt ist, und die nächste Aktion ist einen Button entfernt." },
  ],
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
          "Vorlagen schon automatisch mit dem Team teilen. Heute kopieren und fügen Sie sie ein; geteilte Vorlagen kommen mit dem kostenpflichtigen Server.",
          "Vor Januar 2027 etwas berechnen.",
        ] },
      ],
    },
    {
      kind: 'text', label: "Preis", h2: "Was es kostet",
      ps: [
        "Workflows, Auftraggeber-Vorlagen, Checklisten und Ziele sind Teil der Bezahlpläne. Die Abrechnung startet im Januar 2027, die Preise stehen auf der [Preisseite](pricing). Melden Sie sich dort für den Early Access an, und wir schreiben Ihnen, sobald es losgeht.",
        "Das Ausschreibungsregister, das Quality Gate und die [Lieferkontrolle](delivery), die diese Workflows steuern, bleiben kostenlos.",
      ],
    },
  ],
  faq: [
    ["Was ist eine Auftraggeber-Vorlage?", "Das, was Sie mit einem Auftraggeber vereinbart haben, an einem Ort: das Anforderungsregister mit seinen IDS-Regeln, die Prüfungen des Quality Gates, eine Checkliste und der Workflow. Das nächste Projekt dieses Auftraggebers startet daraus statt von einem leeren Blatt."],
    ["Kann es die Vorlage aus den AIA des Auftraggebers erstellen?", "Es schlägt eine vor. Sätze mit einer Pflicht (muss, ist zu, shall, must…) im AIA-PDF werden mit Klausel und Seite zu Anforderungen, eine Excel- oder CSV-Liste wird Zeile für Zeile gelesen und eine IDS kommt als Regeln herein. Sie prüfen alles vor dem Speichern. Es wird keine KI verwendet."],
    ["Kann ich eine Vorlage von einem Auftraggeber auf einen anderen übertragen?", "Ja. Duplizieren Sie sie, kopieren Sie sie als Text und fügen Sie sie anderswo ein, oder vergleichen Sie zwei Vorlagen Teil für Teil (Anforderungen, Gate, Checkliste, Schritte) und übernehmen Sie durch Ergänzen des Fehlenden oder Ersetzen."],
    ["Woher weiß ein Workflow, dass ein Schritt erledigt ist?", "Manche Schritte haken sich selbst ab anhand dessen, was die Liefer-Werkzeuge in diesem Browser hinterlassen: ein gespeichertes oder geprüftes Register, eine gespeicherte Gate-Richtlinie, eine festgehaltene Lieferentscheidung. Den Rest haken Sie selbst ab."],
    ["Ist es schon verfügbar?", "Es ist im Early Access, in der Workspace-Vorschau, und alles bleibt in Ihrem Browser. Die Abrechnung startet im Januar 2027."],
  ],
  bottom: ["Starten Sie das nächste Projekt jedes Auftraggebers aus einer Vorlage", "Bezahlplan im Early Access. Die Abrechnung startet im Januar 2027."],
}
