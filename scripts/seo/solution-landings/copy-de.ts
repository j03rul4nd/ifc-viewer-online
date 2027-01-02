// German copy of the two solution pages. Source: copy-en.ts.
// Rules for translators: scripts/seo/solution-landings/TRANSLATING.md.
import type { LangCopy } from './types'

export const copy: LangCopy = {
  ui: {
    home: 'IFC Viewer Online',
    sources: 'Quellen',
    readOn: 'gelesen am',
    preview: 'Mit Projekt',
    faqLabel: 'FAQ',
    faqTitle: 'Was Käufer fragen',
    related: 'Weiterlesen',
    pricing: 'Pläne und Preise',
    postReception: 'IFC-Modelle von Nachunternehmern prüfen',
    postClash: 'Kollisionsprüfung im Browser',
    postBatch: 'Viele IFC-Dateien auf einmal validieren',
    postSupplier: 'Upload-Seite für Lieferanten ohne Konto',
  },
  pages: {
    contractors: {
      title: 'IFC-Modellannahme für Bauunternehmen und Projektentwickler',
      desc: 'Nachunternehmer prüfen ihr IFC kostenlos gegen Ihre Anforderungen, bevor sie es senden; Sie prüfen nur, was besteht. Mit dem Projekt-Plan.',
      nav: 'Für Bauunternehmen',
      kicker: 'Für Bauunternehmen und Projektentwickler · Projekt-Plan',
      h1: ['Nur IFC-Modelle erhalten, die bereits bestehen', 'für Bauunternehmen und Projektentwickler, die Modelle von Nachunternehmern erhalten'],
      lead: 'Veröffentlichen Sie Ihre Anforderungen als einen einzigen Link. Jeder Nachunternehmer prüft sein Modell kostenlos im Browser dagegen und korrigiert es vor dem Versand. Sie sehen, wer geliefert hat, was besteht und warum der Rest zurückgeht – mit einem fertigen Bericht für den Bauherrn.',
      cta: 'Sprechen Sie mit uns',
      cta2: 'So funktioniert die Prüfung',
      note: 'Ein Modell zu prüfen ist kostenlos, schon heute. Alles Weitere gehört zum Projekt-Plan: Er beginnt mit einem kostenlosen Pilot, und wir richten ihn mit Ihnen ein.',
      sections: [
        {
          kind: 'text', label: 'Das Problem', h2: 'Schlechte Modelle fallen erst beim Empfänger auf',
          ps: [
            'Nach ISO 19650-2 ist die Prüfung und Annahme des Informationsmodells Aufgabe des Auftraggebers: des Bauunternehmens oder Projektentwicklers, der es erhält. Der Leitfaden des UK BIM Framework beschreibt diese Prüfung als Teil des Workflows in der gemeinsamen Datenumgebung.',
            'Skanska UK sagt, seine Ziele hingen "critically" (entscheidend) davon ab, qualitativ gute Informationen aus der Lieferkette zu erhalten. BIM-Manager von Bauunternehmen beschreiben erhebliche Schwierigkeiten, Informationen per E-Mail und FTP die Kette hinunter und wieder hinauf zu bringen.',
            'In der Praxis öffnet ein Koordinator jede Lieferung, findet dieselben fehlenden Eigenschaften und falschen Namen, schreibt die Gründe von Hand und wartet auf die nächste Version. Der Nachunternehmer erfährt die Regeln erst, wenn er abgelehnt wird.',
          ],
          sources: ['ukbimPartC', 'skanska', 'cmTier2'],
        },
        {
          kind: 'flow', label: 'So funktioniert es', h2: 'Von Ihren Anforderungen zum Bericht für den Bauherrn',
          steps: [
            { h: 'Anforderungen als Link veröffentlichen', p: 'Regeln, IDS und Mindestscore je ISO-19650-Status. Nachunternehmer erhalten die freigegebene Version; ein älterer Link funktioniert weiter.' },
            { h: 'Nachunternehmer prüfen kostenlos vor dem Versand', p: 'Ohne Konto. Sie sehen den Score, was fehlschlägt, die betroffenen Elemente und die [Korrekturanleitung](fix) zu jeder Regel, sodass die meisten Fehler behoben sind, bevor sie bei Ihnen ankommen.' },
            { h: 'Eine Warteschlange prüfen statt eines Posteingangs', p: 'Lieferungen kommen bereits geprüft an, mit dem nach ISO 19650 gelesenen Dateinamen und einem Vorher-Nachher-Vergleich zur vorigen Version. Tastenkürzel führen Sie durch die Warteschlange.' },
            { h: 'Mit umsetzbaren Gründen zurückgeben', p: 'Jeder Grund verweist auf die Elemente in 3D und darauf, wie sie zu korrigieren sind. Alles wird mit verkettetem Hash protokolliert und als CSV exportiert.' },
            { h: 'Kollisionen zwischen Gewerken im Zeitverlauf sehen', p: 'Kollisionsläufe im Browser, nach geschätzten Kosten sortiert, mit dem Trend zwischen den Läufen.' },
            { h: 'Den Bauherrn informieren, ohne selbst zu schreiben', p: 'Eine Projektseite mit dem aktuellen Score, angenommenen Lieferungen, gelösten Kollisionen und dem nächsten Meilenstein.' },
            { h: 'Den Wochenbericht an die Bauleitung senden', p: 'Erhalten, bestanden, fehlend und die geschätzte eingesparte Zeit, fertig formuliert zum Kopieren oder Herunterladen.' },
          ],
        },
        {
          kind: 'table', label: 'Geschätzte Einsparung', h2: 'Rund 22 Stunden eines Koordinators im Monat, nach unseren Annahmen',
          sub: 'Eine Schätzung, keine Messung. Setzen Sie Ihre eigenen Zahlen ein: In der Projekt-Übersicht lässt sich jede Annahme bearbeiten.',
          head: ['Aufgabe', 'Annahme', 'Eingesparter Anteil (angenommen)', 'Minuten pro Monat'],
          rows: [
            ['Lieferungen von Hand prüfen', '40 Lieferungen × 25 min', '80 %', '800'],
            ['Kollisionsbesprechung vorbereiten', '4 Besprechungen × 90 min', '70 %', '252'],
            ['Bericht für den Bauherrn schreiben', '8 Berichte × 45 min', '80 %', '288'],
            ['Gesamt', '', '', '1.340 min ≈ 22 h'],
          ],
          after: [
            'Bei 45 € pro Stunde sind das rund 1.000 € im Monat. Der Projekt-Plan kostet {{price.project.monthly}} pro Monat für alle Ihre Projekte und würde sich nach diesen Annahmen etwa sechsfach bezahlt machen. Vermiedene Nacharbeit und Vertragsstrafen sind nicht eingerechnet.',
          ],
        },
        {
          kind: 'table', label: 'Vergleich', h2: 'Neben einer gemeinsamen Datenumgebung',
          sub: 'Jede Anbieterspalte gibt nur wieder, was auf der Seite des Anbieters an dem Tag stand, an dem wir sie gelesen haben. Wo eine Seite nichts sagt, steht das in der Zelle.',
          head: ['', 'Catenda Hub', 'Dalux Box', 'Autodesk Construction Cloud', 'IFC Viewer Online Projekt'],
          rows: [
            ['Veröffentlichter Preis', 'Pro Projekt, nach Bauvolumen: rund 400 € im Monat für ein 10-Mio.-€-Projekt, rund 1.100 € für 50 Mio. €; Angebot auf Anfrage', 'Keiner auf der Produktseite; Kontaktformular', 'Keiner; Angebot pro Paket, mit Preisen nach Nutzern, Projekten und Konto', 'Ab {{price.project.monthly}} pro Monat für alle Ihre Projekte, mit beliebig vielen Lieferanten, oder Organisation ab {{price.organization.fromMonthly}} mit 25 Nutzern'],
            ['Lieferanten brauchen eine Lizenz', 'Nein: "Your subs don\'t need a licence to log a defect" (Ihre Nachunternehmer brauchen keine Lizenz, um einen Mangel zu erfassen)', 'Auf der Seite nicht angegeben', 'Auf der Seite nicht angegeben', 'Kein Konto: Sie prüfen kostenlos im Browser'],
            ['Modellprüfung gegen Anforderungen', 'Auf der Preisseite nicht angegeben', 'Ja: Modelldaten und Geometrie gegen Projektanforderungen validieren', 'Das Paket Model Management nennt Modellaufbereitung, Koordination und Kollisionsprüfung', 'Regeln und IDS 1.0 mit Score je Lieferung. Die Prüfung ist heute kostenlos; der Eingang gehört zu Projekt'],
            ['Freigabe erhaltener Modelle', 'Auf der Preisseite nicht angegeben', 'Freigabe-Workflows und eine durchsetzbare Dateibenennungskonvention', 'Auf der Preisseite nicht angegeben', 'Annehmen oder mit Gründen und 3D-Elementen zurückgeben'],
          ],
          after: [
            'Das ersetzt Ihre CDE nicht. Es sitzt davor: Welche CDE Sie auch nutzen, das Modell kommt bereits gegen Ihre Anforderungen geprüft an, und der Lieferant kannte sie vor dem Versand.',
          ],
          sources: ['catenda', 'dalux', 'acc'],
        },
        {
          kind: 'cols', label: 'Kostenlos und mit Projekt', h2: 'Was kostenlos ist und was zu Projekt gehört',
          cols: [
            { h: 'Kostenlos, heute verfügbar', items: ['Jedes IFC im Browser öffnen und prüfen, ohne Upload', 'Ihre IDS-1.0-Dateien und 45 Regeln mit Health Score', 'BCF-Import und -Export, Versionsvergleich', 'Die [Korrekturanleitungen](fix) zu jeder Regel'] },
            { h: 'Mit dem Projekt-Plan', items: ['Anforderungslink mit Versionen je ISO-19650-Status', 'Lieferwarteschlange mit Annahme oder Rückgabe samt Gründen', 'Lieferantenakte und Protokoll mit verkettetem Hash', 'Bauherrenseite und Wochenbericht'] },
          ],
        },
      ],
      faq: [
        ['Kann ich Projekt heute nutzen?', 'Ja, in einem Pilot. Projekt beginnt mit einer E-Mail: [Sagen Sie uns](pricing), was Sie empfangen, und wir richten es mit Ihnen ein, 14 Tage kostenlos und ohne Karte. Ein Modell gegen Ihre Anforderungen zu prüfen ist kostenlos und ohne Konto im [Viewer](viewer) möglich.'],
        ['Zahlen Nachunternehmer oder brauchen sie ein Konto?', 'Nein. Sie öffnen Ihren Link und prüfen ihr Modell kostenlos im Browser. Bezahlt wird von dem, der die Lieferungen erhält und verwaltet. So funktioniert es: [Upload-Seite für Lieferanten ohne Konto](postSupplier).'],
        ['Ersetzt es Catenda, Dalux oder Autodesk Construction Cloud?', 'Nein. Es prüft das Modell, bevor es Ihre CDE erreicht, und funktioniert mit jeder CDE. Jede CDE hat ihren eigenen Workflow; siehe den Vergleich oben mit dem Datum, an dem wir ihre Seiten gelesen haben.'],
        ['Wird das Modell zur Prüfung hochgeladen?', 'Bei der kostenlosen Prüfung nicht: Sie läuft im Browser des Nachunternehmers. In Projekt wird die angenommene Lieferung für Sie in der EU gespeichert.'],
        ['Was wird es kosten?', '{{price.project.monthly}} pro Monat für alle Ihre Projekte, ohne Grenze bei den Lieferanten, oder Organization ab {{price.organization.fromMonthly}} mit 25 Plätzen. Der Pilot ist kostenlos. Siehe die [Pläne](pricing).'],
        ['Woher kommt die Einsparungszahl?', 'Aus den Annahmen in der Tabelle oben: Anzahl der Lieferungen, Minuten je Aufgabe und der eingesparte Anteil je Aufgabe. Es sind Annahmen, keine Messungen, und Sie können sie in der Übersicht ändern.'],
      ],
      faqSources: ['catenda', 'dalux', 'acc'],
      bottom: ['Sie erhalten Modelle von Nachunternehmern?', 'Sagen Sie uns, wie viele Projekte und Lieferanten Sie haben, und wir richten den Pilot mit Ihnen ein.'],
    },
    engineering: {
      title: 'BIM-Koordination für Ingenieurbüros – Projekt-Plan',
      desc: 'Modelle, die der Bauherr beim ersten Mal annimmt: gemeinsame Regeln, Kollisionsläufe, Issues mit Lösungsvorschlag, Freigabesperre. Mit dem Projekt-Plan.',
      nav: 'Für Ingenieurbüros',
      kicker: 'Für Ingenieurbüros und Planungsbüros · Projekt-Plan',
      h1: ['Modelle liefern, die der Bauherr beim ersten Mal annimmt', 'für Ingenieurbüros und Planungsbüros, die mehrere Gewerke koordinieren'],
      lead: 'Ein einheitliches Regelwerk für das Büro, Kollisionsläufe im Browser, Issues mit Kameraansicht und Lösungsvorschlag und eine Sperre, die verhindert, dass ein Modell unter Ihrem Mindestscore veröffentlicht wird. Der Bauherr sieht den Fortschritt, ohne dass Sie ihn aufschreiben.',
      cta: 'Pilotplatz anfragen',
      cta2: 'Mehr zur Kollisionsprüfung im Browser',
      note: 'Ein Modell mit Ihrer IDS zu prüfen ist kostenlos, schon heute. Alles Weitere gehört zum Projekt-Plan: Er beginnt mit einem kostenlosen Pilot, und wir richten ihn mit Ihnen ein.',
      sections: [
        {
          kind: 'text', label: 'Das Problem', h2: 'Ablehnungen entstehen durch Details, die niemand geprüft hat',
          ps: [
            'Bauherren schicken heute ihre eigenen Informationsanforderungen, oft als IDS. Eine Lieferung, bei der ein Eigenschaftsname oder eine Klassifizierung fehlt, geht zurück, und die Korrektur kostet mehr, als die Prüfung gekostet hätte.',
            'Ein BIM-Berater beschreibt ein Problem bei der Validierung von IFC-Daten, das Wochen kostete, weil Eigenschaftsnamen nicht den Vorgaben entsprachen. ISO 19650-2 macht die Prüfung vor dem Teilen zu einem Schritt des Lieferteams, nicht des Bauherrn.',
            'In einem Büro leben die Regeln im Kopf oder in der Tabelle einer Person, Kollisionen werden in einer Besprechung durchgesehen, und die Issues landen in E-Mail-Verläufen ohne die Ansicht, die sie erklärt.',
          ],
          sources: ['bimCorner', 'ukbimPartC'],
        },
        {
          kind: 'flow', label: 'So funktioniert es', h2: 'Vom Büro-Regelwerk zum veröffentlichten Modell',
          steps: [
            { h: 'Regeln einmal schreiben, als Sätze', p: 'Klasse, Bedingung, Anforderung und Schweregrad, einschließlich Geometrie (Freiraum vor Türen, lichte Höhe) und Beziehungen (Tür in einer Wand). Jede Regel ist IDS 1.0.' },
            { h: 'Sie als Büro verwalten', p: 'Eine gemeinsame Bibliothek mit Versionen, Autor, Prüfung und Freigabe (der Autor gibt seine eigene Regel nicht frei), Kommentaren und Export nach IDS.' },
            { h: 'Kollisionen im Browser prüfen', p: 'Harte Kollisionen und Abstandskollisionen zwischen Gewerken, gruppiert, mit Regeln zum Ausblenden des Akzeptierten und geschätzten Kosten für jede.' },
            { h: 'Aus jedem Fehler ein Issue mit Korrektur machen', p: 'Zugewiesen, mit Frist, gespeicherter Kamera und einem Korrekturvorschlag je Autorenwerkzeug aus unseren Korrekturanleitungen. Gäste kommentieren kostenlos; BCF rein und raus.' },
            { h: 'Ein schwaches Modell vor der Veröffentlichung stoppen', p: 'Nichts erreicht den Status Veröffentlicht unter Ihrem Mindestscore, mit optionalem Prüfer und einer Historie, was bestanden hat und warum.' },
            { h: 'Den Bauherrn informiert halten', p: 'Updates je Phase aus Live-Daten: Score, Lieferungen, Issues und Meilensteine.' },
          ],
        },
        {
          kind: 'table', label: 'Geschätzte Einsparung', h2: 'Rund 17 Stunden im Monat, nach unseren Annahmen',
          sub: 'Eine Schätzung für ein Team von drei Personen, keine Messung. Setzen Sie Ihre eigenen Zahlen ein.',
          head: ['Aufgabe', 'Annahme', 'Eingesparter Anteil (angenommen)', 'Minuten pro Monat'],
          rows: [
            ['Lieferungen vor dem Versand prüfen', '12 Lieferungen × 60 min', '60 %', '432'],
            ['Kollisionsbesprechung vorbereiten', '4 Besprechungen × 90 min', '70 %', '252'],
            ['Zurückgegebene Lieferungen nacharbeiten', '3 Rückgaben × 120 min', '50 %', '180'],
            ['Bauherren-Updates schreiben', '8 Updates × 30 min', '70 %', '168'],
            ['Gesamt', '', '', '1.032 min ≈ 17 h'],
          ],
          after: [
            'Bei 45 € pro Stunde sind das rund 775 € im Monat. Der Projekt-Plan kostet {{price.project.monthly}} im Monat mit allen Projekten und fünf Plätzen und würde sich nach diesen Annahmen etwa fünffach bezahlt machen.',
          ],
        },
        {
          kind: 'table', label: 'Vergleich', h2: 'Neben den üblichen Koordinationswerkzeugen',
          sub: 'Jede Anbieterspalte gibt nur wieder, was auf der Seite des Anbieters an dem Tag stand, an dem wir sie gelesen haben.',
          head: ['', 'BIMcollab', 'Solibri', 'IFC Viewer Online Projekt'],
          rows: [
            ['Veröffentlichter Preis', 'Basic 12,50 €, Advanced 18,75 €, Enterprise 25 € pro Nutzer und Monat bei jährlicher Abrechnung', 'Pro Lizenz und Jahr: Essential 1.428 €, Advanced 2.109 €, Premium 2.772 €', 'Projekt-Plan: {{price.project.monthly}} im Monat, alle Projekte und fünf Plätze enthalten'],
            ['Issues', 'BCF-basiertes Issue-Management mit Plug-ins für BIM-Werkzeuge', 'BCF-Issue-Management ab Essential', 'Issues mit Kamera, Frist und Korrekturvorschlag; BCF rein und raus'],
            ['Regeln', 'Kollisionsregeln und Smart Views, gemeinsam nutzbar in BIMcollab Zoom', 'Vordefinierte Regeln ab Essential; eigene Regeln ab Advanced; Regel-Governance in Premium', 'Regeln als Sätze, IDS 1.0, gemeinsame Bibliothek mit Freigabe'],
            ['Gäste', 'Ein oder zwei Gastkonten je zahlendem Nutzer, je nach Plan', 'Auf der Preisseite nicht angegeben', 'Gäste kommentieren kostenlos'],
          ],
          after: [
            'Solibri ist die stärkere Wahl für tiefgehende regelbasierte Prüfung am Desktop, BIMcollab für einen großen werkzeugübergreifenden Issue-Workflow. Projekt ist für Büros, die Regeln, Kollisionen, Issues und das Bauherren-Update an einem Ort im Browser haben wollen.',
          ],
          sources: ['bimcollab', 'solibri'],
        },
        {
          kind: 'cols', label: 'Kostenlos und mit Projekt', h2: 'Was kostenlos ist und was zu Projekt gehört',
          cols: [
            { h: 'Kostenlos, heute verfügbar', items: ['Mehrere IFC-Dateien im Browser öffnen und föderieren', 'Jedes Modell mit Ihrer IDS 1.0 und 45 Regeln prüfen', 'BCF-Import und -Export, Versionsvergleich', 'Die [Korrekturanleitungen](fix) zu jeder Regel'] },
            { h: 'Mit dem Projekt-Plan', items: ['Regelbibliothek des Büros mit Freigabe', 'Kollisionsprüfung zwischen Gewerken', 'Gemeinsame Issues mit Korrekturvorschlag, Freigabesperre', 'Bauherren-Updates je Phase'] },
          ],
        },
      ],
      faq: [
        ['Kann ich Projekt heute nutzen?', 'Ja, in einem Pilot. Projekt beginnt mit einer E-Mail: [Sagen Sie uns](pricing), wie Sie arbeiten, und wir richten es mit Ihnen ein, 14 Tage kostenlos und ohne Karte. Ein Modell mit Ihrer IDS zu prüfen ist kostenlos und ohne Konto im [Viewer](viewer) möglich.'],
        ['Ist die Kollisionsprüfung kostenlos?', 'Sie gehört zu den Bezahlplänen, und Pro kaufen Sie heute online. Öffnen, Föderieren und Prüfen jedes Modells bleibt kostenlos. Mehr im Artikel über [Kollisionsprüfung im Browser](postClash).'],
        ['Können wir die IDS unseres Bauherrn verwenden?', 'Ja, und dieser Teil ist heute kostenlos. In Projekt können Sie eine IDS außerdem in die Bibliothek des Büros importieren und ihre Versionen behalten.'],
        ['Ersetzt es BIMcollab oder Solibri?', 'Nicht für jedes Team. Siehe den Vergleich oben, mit den Preisen von ihren Seiten und dem Datum, an dem wir sie gelesen haben.'],
        ['Was wird es kosten?', '{{price.project.monthly}} im Monat, mit allen Ihren Projekten und fünf Plätzen; Gäste sind kostenlos. Der Pilot ist kostenlos. Siehe die [Pläne](pricing).'],
        ['Können wir einen ganzen Ordner mit Modellen prüfen?', 'Das gehört zu den Bezahlplänen: So funktioniert die [Stapelvalidierung](postBatch).'],
      ],
      faqSources: ['bimcollab', 'solibri'],
      bottom: ['Sie koordinieren mehrere Gewerke?', 'Sagen Sie uns, wie Sie arbeiten und wie viele Sie sind, und wir richten den Pilot mit Ihnen ein.'],
    },
  },
}
