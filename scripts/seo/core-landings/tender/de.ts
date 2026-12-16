import type { PageCopy } from '../types'

export const tender: PageCopy = {
  title: "BIM-Anforderungsregister für Ausschreibungen — mit Nachweis",
  desc: "Machen Sie aus Ausschreibung oder AIA ein Register mit Klausel und Prüfweg je Anforderung, gefüllt von den IFC-Modellen, die Sie prüfen. Kostenlos, im Browser.",
  nav: "Anforderungsregister Ausschreibung",
  kicker: "AIA · Ausschreibung · IDS · ISO 19650 · Kostenlos, im Browser",
  h1: ["Anforderungsregister für Ausschreibungen", "mit Nachweis aus den Modellen"],
  lead: "Jede Klausel des Auftraggebers wird zu einer Zeile: woher sie stammt, wer verantwortlich ist, wann sie fällig ist und wie sie geprüft wird. Prüfen Sie ein IFC, und die Zeilen, die es abdeckt, werden mit dem Ergebnis gefüllt. Sie wissen jederzeit, was erfüllt ist und was nicht, und können es belegen.",
  cta: "Register öffnen",
  cta2: '',
  note: "Kein Konto. Das Register bleibt in Ihrem Browser und wird als Datei exportiert; Ausschreibungsunterlagen und Modelle werden nicht hochgeladen.",
  shots: [
    { alt: "Anforderungsregister zu den AIA eines Krankenhauses: acht Klauseln mit Abschnittsnummer, Prüfweg (IDS-Regel, Dateiname, manuelle Freigabe, Dokument) und Status erfüllt, nicht erfüllt, offen oder nicht anwendbar", cap: "Ein Register aus AIA. Jede Zeile behält ihre Klausel, ihren Prüfweg und einen Status, der aus dem Nachweis kommt, nicht aus einem Häkchen." },
    { alt: "Eine geöffnete Anforderung: das Zitat von Seite 12 der AIA, die IDS-Regel IfcWall Pset_WallCommon FireRating und der Nachweis aus dem geprüften IFC: nicht bestanden, 9 von 57 Wänden", cap: "Die nicht erfüllte Anforderung geöffnet: der Satz aus dem Dokument, die IDS-Regel, die ihn prüft, und das Ergebnis am zuletzt geprüften Modell mit den fehlerhaften Wänden." },
  ],
  sections: [
    {
      kind: 'steps', label: "So funktioniert es", h2: "Von der Ausschreibung zum Nachweis in vier Schritten",
      steps: [
        ["Anforderungen übernehmen", "Lesen Sie das Ausschreibungs-PDF: Sätze mit einer Pflicht (muss, ist zu, shall, must…) werden mit Klausel und Seite als Anforderungen vorgeschlagen. Oder importieren Sie die Excel- oder CSV-Liste des Auftraggebers oder eine IDS. Nichts zählt, bevor eine Person es annimmt."],
        ["Prüfweg festlegen", "Eine IDS-Regel am Modell, der ISO-19650-Dateiname, eine Prüfung des Quality Gates, eine manuelle Freigabe oder ein geliefertes Dokument. Die ersten drei werden automatisch geprüft."],
        ["Modelle prüfen", "Nutzen Sie das Register als Anforderungen einer [Lieferkontrolle](delivery): Jedes geprüfte IFC ergänzt den Nachweis der Zeilen, die es abdeckt, mit Datei, Datum und den fehlerhaften Elementen."],
        ["Berichten", "Exportieren Sie die Compliance-Matrix nach Excel oder drucken Sie sie, und senden Sie je nicht erfüllter Anforderung ein BCF-Issue mit den markierten fehlerhaften Elementen an das BIM-Werkzeug des Erstellers."],
      ],
    },
    {
      kind: 'cols', label: "Was es tut", h2: "Was das Register tut und was nicht",
      cols: [
        { h: "Es tut", items: [
          "Bewahrt die Quelle jeder Anforderung: Dokument, Seite, Klausel und den zitierten Satz.",
          "Leitet den Status aus dem Nachweis ab: erfüllt, nicht erfüllt, offen. Eine Person kann eine Anforderung erlassen oder als nicht anwendbar markieren, immer mit Grund und Namen.",
          "Bevorzugt neuere Revisionen desselben Modells gegenüber älteren, damit ein alter Fehler keine Korrektur verdeckt.",
          "Exportiert das Register als Datei zum Teilen, Importieren und Ablegen beim Projekt.",
          "Setzt im Projekt-Plan Ihr Logo, Ihren Namen und Ihre Farbe auf die Compliance-Matrix.",
        ] },
        { h: "Es tut nicht", items: [
          "Die Ausschreibung mit KI lesen. Vorschläge entstehen aus Satzregeln, und jeder wartet auf die Annahme durch eine Person.",
          "Ausschreibung oder Modelle hochladen. Alles läuft im Browser; das Register bleibt in diesem Browser, bis Sie es exportieren.",
          "Entscheiden, was für Sie akzeptabel ist: Anforderungen und Nachweise gehören Ihnen, und ein Erlass wird als Entscheidung gespeichert, nicht als bestanden.",
          "Das Register in Echtzeit mit einem Team teilen. Das ist für die kostenpflichtigen Pläne geplant.",
        ] },
      ],
    },
    {
      kind: 'text', label: "Preis", h2: "Was es kostet",
      ps: [
        "Nichts. Register, Matrix, BCF-Export und Lieferkontrolle laufen in Ihrem Browser, kosten uns also nichts und bleiben kostenlos. Kostenpflichtige Pläne mit einem gemeinsamen Server stehen auf der [Preisseite](pricing).",
      ],
    },
  ],
  faq: [
    ["Was ist ein Anforderungsregister für Ausschreibungen?", "Eine Liste aller Anforderungen aus Ausschreibung oder AIA, jeweils mit Quelle, Verantwortlichem, Frist, Prüfweg und dem Nachweis, dass sie erfüllt ist. Das zeigen Sie dem Auftraggeber, wenn er fragt, ob die Lieferung konform ist."],
    ["Kann es die Anforderungen aus dem Ausschreibungs-PDF lesen?", "Es schlägt sie vor: Sätze mit einer Pflicht (muss, shall, must, deberá, doit…) werden in zehn Sprachen zu vorgeschlagenen Anforderungen mit Klausel und Seite. Jeder Vorschlag muss von einer Person angenommen werden, bevor er zählt. Es wird keine KI genutzt und das PDF nicht hochgeladen."],
    ["Wie wird eine Anforderung als erfüllt markiert?", "Durch Nachweis. Eine Anforderung mit IDS-Regel, Dateiname oder Gate-Prüfung ist erfüllt, wenn das zuletzt geprüfte Modell sie besteht. Manuelle Anforderungen gibt eine Person mit ihrem Namen frei. Niemand setzt ein Häkchen."],
    ["Kann ich nicht erfüllte Anforderungen an den Modellersteller senden?", "Ja. Der BCF-Export schreibt je nicht erfüllter Anforderung ein Issue mit Klausel, Verantwortlichem, Frist und markierten fehlerhaften Elementen; es öffnet sich in Revit, Archicad oder jedem anderen BCF-Werkzeug."],
    ["Wo wird das Register gespeichert?", "In Ihrem Browser. Exportieren Sie es als Datei, um es beim Projekt abzulegen oder weiterzugeben, und importieren Sie es auf einem anderen Rechner."],
  ],
  bottom: ["Machen Sie aus der Ausschreibung ein Register", "Kostenlos, im Browser, ohne Upload."],
}
