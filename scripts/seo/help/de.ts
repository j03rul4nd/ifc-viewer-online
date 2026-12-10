import type { HelpCopy } from './types'

export const de: HelpCopy = {
  ui: {
    hub: 'Hilfe: der kostenpflichtige Arbeitsbereich',
    hubIntro: 'Kurze Anleitungen für den kostenpflichtigen Arbeitsbereich: Lieferungen empfangen, Dateien, Abläufe, das Team, die Suche, Ihre Marke, Lieferprüfung und Integrationen.',
    preview: 'Vorschau: Für diese Funktionen ist noch keine Registrierung möglich. Die Anleitungen beschreiben, wie sie heute funktionieren.',
    local: 'Bis das kostenpflichtige Backend in Betrieb ist, bleibt alles, was Sie mit diesen Werkzeugen anlegen, in diesem Browser: Nichts wird an unsere Server gesendet, und ein anderer Browser oder ein anderes Gerät sieht es nicht.',
    all: 'Alle Anleitungen',
    home: 'IFC Viewer Online',
    pricing: 'Tarife',
  },
  topics: {
    setup: {
      title: 'Ein Projekt einrichten',
      desc: 'Vom leeren Arbeitsbereich zur ersten geprüften Lieferung in fünf Schritten.',
      sections: [
        ['1. Das Projekt anlegen', 'Ein Projekt ist eine Baustelle oder ein Vertrag. Geben Sie ihm einen Namen, ein Kurzkürzel (2 bis 6 Großbuchstaben, am Anfang jedes Dateinamens verwendet) und die Mindestpunktzahl, die eine Lieferung erreichen muss. Sie können alles später ändern.'],
        ['2. Die Anforderungen festlegen', 'Wählen Sie eine Vorlage (ein EIR-Profil) oder laden Sie Ihre eigene IDS hoch. Lieferanten werden vor dem Senden daran geprüft und beim Eingang der Datei erneut auf dem Server.'],
        ['3. Die Lieferanten einladen', 'Jeder Lieferant erhält einen eigenen Upload-Link; ein Konto ist nicht nötig. Der Link wird nur einmal angezeigt: Kopieren Sie die vorbereitete Nachricht und senden Sie sie aus Ihrem eigenen E-Mail-Konto.'],
        ['4. Einen Ordner oder einen Webhook anbinden', 'Lieferungen können auch aus einem überwachten SharePoint- oder Drive-Ordner eingehen, und jedes Prüfergebnis kann per Webhook an Ihre Werkzeuge gesendet werden. Beides ist optional.'],
        ['5. Eine Testlieferung senden', 'Die Einstiegsliste schickt eine kleine öffentliche IFC durch dieselben Prüfungen wie die Datei eines Lieferanten, sodass Sie ein Prüfergebnis im Posteingang sehen, bevor jemand liefert.'],
      ],
    },
    suppliers: {
      title: 'Ihre Lieferanten vorbereiten',
      desc: 'Was ein Lieferant sieht, was er richtig machen muss und was jeder Fehler bedeutet.',
      sections: [
        ['Ihr Link', 'Der Link öffnet eine Seite mit den Anforderungen des Projekts, der Regel für Dateinamen und dem nächsten Fälligkeitsdatum. Jeder mit dem Link kann im Namen dieses Lieferanten liefern, daher sollte er nicht weitergegeben werden. Gelangt er nach außen, erstellen Sie auf der Karte des Lieferanten einen neuen: Der alte funktioniert sofort nicht mehr.'],
        ['Die kostenlose Prüfung', 'Wenn ein Lieferant eine Datei auswählt, wird sie in seinem eigenen Browser geprüft: ob es eine vollständige IFC ist, die Namensregel und die Punktzahl. Er sieht, was zu korrigieren ist, mit einer kostenlosen Anleitung für jede Regel, bevor etwas gesendet wird.'],
        ['Der Dateiname', 'Namen folgen ISO 19650: Projektkürzel, eigenes Kürzel des Lieferanten, Bereich, Geschoss, Typ, Rolle, Nummer, Status (S0 bis S4) und Revision, zum Beispiel `TNO-ESTRUC-ZZ-02-M3-S-0001-S2-P01.ifc`. Ein Name, der gegen die Regel verstößt, wird auch vom Server abgelehnt.'],
        ['Wenn etwas fehlschlägt', 'Zu groß: ohne ungenutzte Elemente exportieren oder das Modell aufteilen. Keine IFC: erneut als IFC exportieren, eine umbenannte native Datei funktioniert nicht. Beschädigt: Die Datei wurde beim Export oder Download abgeschnitten, also erneut exportieren. Zu viele Versuche: eine Minute warten; nichts geht verloren.'],
      ],
    },
    verdict: {
      title: 'Ein Prüfergebnis lesen',
      desc: 'Der Zustand der Datei, das automatische Prüfergebnis und Ihre Prüfung sind drei verschiedene Dinge.',
      sections: [
        ['Die Datei', 'Jede Lieferung erhält zuerst einen Dateizustand: ok, beschädigt (abgeschnitten oder nicht abgeschlossen, nie bewertet), keine IFC oder nicht die angegebene Datei (ihr SHA-256 weicht ab).'],
        ['Das automatische Prüfergebnis', 'Eine Datei, die sich öffnen lässt, wird gegen Ihre Anforderungen mit 0 bis 100 bewertet. Bei oder über dem Mindestwert des Projekts wird sie automatisch angenommen; darunter mit Begründung abgelehnt. Dieses Prüfergebnis stammt vom Server und bleibt erhalten.'],
        ['Ihre Prüfung', 'Eine Person kann jede Lieferung mit Begründung annehmen oder zurückweisen, und diese Entscheidung wird mit dem Fingerabdruck der Datei im Register versiegelt. Eine Lieferung kann nicht angenommen werden, bevor sie validiert wurde; eine frühe Zurückweisung bleibt möglich.'],
        ['Das Register', 'Jeder Eingang und jede Entscheidung wird der Reihe nach festgehalten, mit wer und wann. Exportieren Sie es jederzeit aus dem Projekt-Tab als ZIP (JSON und CSV) oder JSON.'],
      ],
    },
    api: {
      title: 'API und Webhooks',
      desc: 'Lieferungen, Prüfergebnisse und Ereignisse für Ihre eigenen Werkzeuge.',
      sections: [
        ['Lieferungen', 'Die Liste der Lieferungen gibt für jede den Dateizustand, das automatische Prüfergebnis (`auto`) und die Prüfung durch eine Person (`review`) als getrennte Felder zurück. `verdict` bleibt für ältere Integrationen der maßgebliche Wert. Der vollständige Vertrag ist in OpenAPI beschrieben.'],
        ['Webhooks', 'Wählen Sie die Ereignisse (eingegangen, validiert, angenommen, zurückgewiesen) und eine https-Adresse. Jeder Aufruf wird mit HMAC-SHA256 über Zeitstempel und Inhalt signiert; das Geheimnis wird nur einmal angezeigt. Adressen in privaten Netzen werden abgelehnt.'],
        ['Überwachte Ordner', 'Ein SharePoint- oder Drive-Ordner kann im Namen eines Lieferanten liefern. Mehrere Dateien werden gleichzeitig verarbeitet, und der Bericht wird neben jedes Modell geschrieben. Eine Datei, die im Netzwerk fehlgeschlagen ist, wird bei der nächsten Prüfung erneut versucht.'],
        ['Grenzen', 'Öffentliche Seiten erlauben 60 Anfragen pro Minute und Adresse, die angemeldete API 600 pro Minute und Benutzer. Darüber lautet die Antwort 429 mit `Retry-After: 60`.'],
      ],
    },
    security: {
      title: 'Sicherheit und Ihre Daten',
      desc: 'Wie die Daten eines Unternehmens getrennt gehalten werden und wie Sie alle exportieren.',
      sections: [
        ['Jedes Unternehmen getrennt', 'Jede Abfrage wird nach Unternehmen gefiltert, und die Datenbank selbst setzt das zusätzlich durch (Row-Level Security): Ein Unternehmen liest oder ändert nie die Daten eines anderen, auch nicht durch Anfrage einer bekannten ID.'],
        ['Rollen', 'Eigentümer und Administratoren verwalten Personen, Links der Lieferanten, Webhooks und das Löschen von Projekten. Bearbeiter prüfen Lieferungen, Prüfer kommentieren und Betrachter lesen. Ein Lieferant sieht immer nur seine eigenen Lieferungen.'],
        ['Protokoll', 'Das Einladen oder Widerrufen eines Lieferanten, Entscheidungen, Kunden-Links, Webhooks, Automatisierungen, Rollen, das Logo, Exporte und Löschungen hinterlassen jeweils eine Zeile mit wer und wann.'],
        ['Daten mitnehmen', 'Exportieren Sie im Projekt-Tab alles (Lieferungen mit beiden Prüfergebnissen, das Register und die Mängel) oder löschen Sie das Projekt. Zum Löschen muss der Projektname eingegeben werden; es entfernt auch die Dateien und hinterlässt nur eine Zeile im Protokoll.'],
      ],
    },
    files: {
      title: 'Dateien: Ihre Projektdateien an einem Ort',
      desc: 'Dateien, Ordner und ZIP-Archive hochladen, in Ordnern ablegen, Wichtiges anheften und eine Datei an Kollegen übergeben.',
      sections: [
        ['Dateien hinzufügen', 'Öffnen Sie Dateien und nutzen Sie Dateien hochladen, Ordner hochladen, oder ziehen Sie Dateien, Ordner oder ein ZIP auf die Liste. Ein ZIP wird auf diesem Gerät in einen gleichnamigen Ordner entpackt. Ein beschädigtes oder passwortgeschütztes ZIP lässt sich nicht entpacken; die übrigen Dateien werden trotzdem hinzugefügt. Ein ZIP, das schon in der Liste liegt, öffnen Sie und entpacken es mit Hier entpacken.'],
        ['Ordner', 'Neuer Ordner legt einen Ordner an der aktuellen Stelle an; der Pfad über der Liste führt zurück nach oben. Ziehen Sie Einträge auf einen Ordner oder einen Teil des Pfads, um sie zu verschieben, oder wählen Sie sie aus und nutzen Sie Verschieben. Farbe und Symbol gibt einem Ordner eine Farbe und ein Symbol, damit er schnell zu finden ist.'],
        ['Anheften, markieren, Status', 'Oben anheften hält eine Datei oder einen Ordner über allen anderen. Als wichtig markieren kennzeichnet eine Datei, und der Filter Wichtig zeigt nur diese. Wählen Sie Dateien aus und setzen Sie mit Status setzen WIP, Geteilt, Veröffentlicht oder Archiviert, wie in ISO 19650. Suche, die Filter nach Typ und Zuständigem und Sortieren nach helfen, eine Datei in einer langen Liste zu finden.'],
        ['Eine Datei übergeben', 'Zuweisen öffnet ein kurzes Formular: die Person, ein Kommentar, was sie tun soll, und ein optionales Fälligkeitsdatum. Die Person sieht es unter Mir zugewiesen, mit Ihrem Kommentar, und schließt es mit Als erledigt markieren. Wählen Sie mehrere Dateien aus, um sie auf einmal zuzuweisen.'],
      ],
    },
    workflows: {
      title: 'Geführte Abläufe und Kundenvorlagen',
      desc: 'Typische Aufgaben Schritt für Schritt und eine Vorlage pro Kunde, erstellt aus seiner IDS, seinem AIA-PDF oder seiner Excel-Liste.',
      sections: [
        ['Einen Ablauf starten', 'Öffnen Sie Abläufe. Wählen Sie unter Ablauf starten eine typische Aufgabe, etwa eine Lieferung eines Nachunternehmers empfangen oder ein Anforderungsregister für eine Ausschreibung vorbereiten, und klicken Sie Starten. Der Balken zeigt, wie viele Schritte erledigt sind, und Weiter öffnet das passende Werkzeug für den nächsten Schritt.'],
        ['Schritte, die sich selbst abhaken', 'Schritte mit Hakt sich selbst ab werden abgehakt, wenn Sie die Arbeit in den kostenlosen Werkzeugen in diesem Browser erledigen, zum Beispiel eine Qualitätsschranke speichern oder eine Entscheidung festhalten. Jeder Schritt lässt sich auch von Hand abhaken. Als eigene Vorlage speichern behält dieselben Schritte unter Ihrem Namen; Diesen Ablauf beenden entfernt ihn.'],
        ['Eine Vorlage pro Kunde', 'Wählen Sie im Tab Kundenvorlagen Neue Kundenvorlage, geben Sie den Kunden und einen Namen ein und fügen Sie hinzu, was der Kunde Ihnen gegeben hat: eine IDS, eine AIA als PDF oder eine Anforderungsliste als Excel oder CSV. Sie können auch von einer früheren Vorlage ausgehen. Vorschlagen liest die Dateien in diesem Browser und schlägt Anforderungen, Prüfungen der Qualitätsschranke, eine Checkliste und die Ablaufschritte vor; prüfen Sie sie und klicken Sie Vorlage speichern.'],
        ['Ein Projekt daraus starten', 'Projekt starten lädt die Anforderungen und Prüfungen in das Register unter /delivery/, startet den Ablauf und legt die Projekt-Checkliste an. Liegt in diesem Browser schon ein Register, wird es ersetzt; exportieren Sie es vorher, wenn Sie es brauchen.'],
        ['Zwischen Kunden kopieren', 'Für einen anderen Kunden duplizieren kopiert alles unter einem neuen Kundennamen. Kopieren legt die Vorlage als Text in die Zwischenablage; in einem anderen Browser oder Arbeitsbereich fügt Vorlage einfügen sie hinzu. Vergleichen und einfügen zeigt, was nur in einer Vorlage steht oder abweicht, und ergänzt Fehlendes oder ersetzt ganze Teile.'],
      ],
    },
    checklists: {
      title: 'Checklisten und Ziele',
      desc: 'Aufgabenlisten und messbare Ziele für Sie, das Team oder ein Projekt.',
      sections: [
        ['Eine Checkliste anlegen', 'Öffnen Sie Abläufe, dann den Tab Checklisten & Ziele, und wählen Sie Neue Checkliste. Geben Sie einen Namen ein und wählen Sie, mit wem sie geteilt wird: Nur ich, Das Team oder Ein Projekt. Fügen Sie Einträge mit Zuständigem und Fälligkeitsdatum hinzu und haken Sie sie ab, wenn sie erledigt sind.'],
        ['Ein Ziel setzen', 'Neues Ziel fragt nach einem Namen, einer Zielzahl, einer Einheit (etwa Modelle oder Anforderungen), mit wem es geteilt wird und einem optionalen Fälligkeitsdatum. Tragen Sie den aktuellen Wert nach, während Sie vorankommen; der Balken zeigt, wie nah Sie dem Ziel sind.'],
        ['Ihre eigene Liste in der Übersicht', 'Meine Checkliste in der Übersicht sammelt die offenen Einträge, die Ihnen gehören: Ihre persönlichen Listen und geteilte Einträge, die Ihnen zugewiesen sind. Überfällige stehen oben, und Sie können sie direkt dort abhaken.'],
        ['Filtern', 'Anzeigen beschränkt den Tab auf eine Liste, damit eine Projektliste nicht zwischen persönlichen untergeht.'],
      ],
    },
    team: {
      title: 'Rollen und Rechte im Team',
      desc: 'Wer im Arbeitsbereich ist, was jede Rolle darf, und Ausnahmen für ein Projekt.',
      sections: [
        ['Personen einladen', 'Öffnen Sie Team und klicken Sie Personen einladen. Fügen Sie eine oder mehrere E-Mail-Adressen ein, getrennt durch Kommas oder Zeilenumbrüche, und wählen Sie eine Rolle. Eine Rolle belegt nur dann einen bezahlten Platz, wenn sie hochlädt, veröffentlicht, den Standard ändert oder Personen verwaltet; Prüfer, Kunden und Nachunternehmer sind kostenlos.'],
        ['Rollen in einfachen Worten', 'Der Tab Rollen listet fertige Vorlagen: Inhaber, BIM-Manager, BIM-Koordinator, Modellierer, Prüfer, Kunde und Nachunternehmer, jede mit einem Satz, wofür sie gedacht ist. Vorlagen bleiben unverändert; nutzen Sie Duplizieren, um eine anzupassen, oder Rolle erstellen und gehen Sie von einer Vorlage aus. Wählen Sie für jeden Bereich (Projekte, Dateien, Qualität, Lieferung, Team, Abrechnung), ob die Rolle ansehen, bearbeiten oder freigeben kann, und lesen Sie die Zusammenfassung, was die Person tun kann und was nicht.'],
        ['Ausnahmen für ein Projekt', 'Im Tab Personen öffnet die Spalte Projekte die Projekte dieser Person. Geben Sie ihr in einem Projekt eine andere Rolle oder blenden Sie ein Projekt für sie aus. Wer was darf zeigt für ein Projekt die Rolle jeder Person dort, mit angewandten Ausnahmen.'],
        ['Sammeländerungen', 'Wählen Sie mehrere Personen aus, um ihre Rolle auf einmal zu ändern oder sie zu entfernen. Der Arbeitsbereich behält immer mindestens einen Inhaber, und eine Änderung, die mehr bezahlte Plätze braucht als vorhanden, wird abgelehnt.'],
      ],
    },
    search: {
      title: 'Suche, Favoriten und zuletzt besucht',
      desc: 'Jeden Bereich, jedes Projekt, jede Datei oder Person mit einem Tastenkürzel finden und Häufiges griffbereit halten.',
      sections: [
        ['Suche öffnen', 'Drücken Sie überall im Arbeitsbereich `Ctrl+K` (oder `Cmd+K` auf dem Mac), oder nutzen Sie die Suchschaltfläche in der Kopfzeile. Tippen Sie einen Teil eines Namens: Bereiche, Projekte, Dateien, Personen, Funktionen und geführte Touren werden gemeinsam durchsucht.'],
        ['Mit der Tastatur', 'Pfeil hoch und runter bewegen durch die Ergebnisse, Enter öffnet das markierte, Esc schließt das Feld. Ohne Eingabe zeigt das Feld Ihre Favoriten und zuletzt besuchten Seiten.'],
        ['Favoriten', 'Markieren Sie einen Bereich, ein Projekt oder eine Datei mit dem Stern, um sie anzuheften. Favoriten erscheinen am Computer in der Seitenleiste und in der Übersicht; ein erneuter Klick auf den Stern entfernt sie.'],
        ['Zuletzt besucht und am häufigsten genutzt', 'Seiten, die Sie öffnen, stehen unter Zuletzt besucht, und was Sie am häufigsten öffnen, erscheint nach einiger Zeit unter Am häufigsten genutzt. Beides wird in diesem Browser gespeichert.'],
      ],
    },
    brand: {
      title: 'Ihre Marke auf Berichten',
      desc: 'Ihr Logo, Firmenname, Farbe und Fußzeile auf den Berichten und Links, die Sie teilen.',
      sections: [
        ['Wo Sie sie einstellen', 'Öffnen Sie Einstellungen und suchen Sie Deine Marke in Viewer und Bericht. Geben Sie den Firmennamen ein, laden Sie ein Logo hoch (PNG, SVG oder JPG, bis 512 KB), wählen Sie eine Akzentfarbe und schreiben Sie eine Fußzeile, etwa Ihre Adresse oder einen Hinweis. Die Vorschau daneben zeigt das Ergebnis; klicken Sie Speichern.'],
        ['Wo sie erscheint', 'Einmal einstellen: Prüfbericht und Zertifikat, der Bericht der Qualitätsschranke, die Erfüllungsmatrix, BCF-Themen und geteilte Viewer-Links tragen sie. Geteilte Links zeigen eine Leiste "Geteilt von" mit Ihrem Namen und Ihrer Farbe.'],
        ['Lesbare Farben', 'Wäre Text auf Ihrer Farbe schwer lesbar, weist die Seite darauf hin; wählen Sie eine dunklere oder hellere. Keine Farbe kehrt zur Standardfarbe zurück.'],
        ['Tarife', 'Die Marke gehört zum Team-Tarif. In anderen Tarifen werden Berichte ohne Marke gedruckt. Marke entfernen entfernt sie überall.'],
      ],
    },
    delivery: {
      title: 'Lieferung & QA und das Anforderungsregister der Ausschreibung',
      desc: 'Modelle prüfen, bevor sie bei Ihnen ankommen, und jede Anforderung der Ausschreibung mit Quelle und Nachweis festhalten.',
      sections: [
        ['Die Übersicht', 'Lieferung & QA im Arbeitsbereich zeigt für diesen Browser, wie viele Anforderungen das Register enthält, wie viele erfüllt und nicht erfüllt sind, wie viele vorgeschlagene auf Prüfung warten und wie viele Schranken-Richtlinien gespeichert sind. Von dort öffnen Sie die Lieferkontrolle, das Register, die Demo der Qualitätsschranke oder den Revisionsvergleich.'],
        ['Das Register anlegen', 'Wählen Sie unter /delivery/ im Anforderungsregister Register anlegen. Fügen Sie Anforderungen von Hand hinzu oder holen Sie sie herein: Ausschreibungs-PDF lesen macht aus verpflichtenden Sätzen (muss, ist zu) vorgeschlagene Anforderungen mit Seite und Zitat; Excel/CSV importieren liest die Spalte mit der Überschrift Anforderung oder Beschreibung; IDS importieren macht aus jeder Spezifikation eine Anforderung, die von dieser Regel geprüft wird. Alles wird in diesem Browser gelesen.'],
        ['Vorschläge prüfen', 'Importierte Anforderungen kommen als Vorschläge an. Übernehmen, bearbeiten oder verwerfen Sie jede einzeln, oder klicken Sie Alle übernehmen. Nur übernommene zählen. Jede behält Quelldokument, Seite, Abschnitt, Verantwortlichen, Fälligkeit und Prüfmethode.'],
        ['Verwenden und berichten', 'Im Paket verwenden macht aus den prüfbaren Anforderungen IDS, Mindestpunktzahl und Qualitätsschranke des Pakets. Status ergeben sich nur aus Nachweisen: den Prüfungen, die an den genannten Dateien liefen. Exportieren Sie die Erfüllungsmatrix nach Excel oder drucken Sie sie als PDF, und senden Sie dem Lieferanten ein BCF-Thema pro nicht erfüllter Anforderung. Register exportieren speichert das ganze Register als Datei.'],
      ],
    },
    integrations: {
      title: 'Audit-Protokoll und Webhooks',
      desc: 'Wer was wann getan hat, und Ereignisse an Ihren Chat oder Ihre Automatisierungen.',
      sections: [
        ['Das Audit-Protokoll', 'Öffnen Sie Qualitätsschranke und scrollen Sie zu Audit-Protokoll. Jede Zeile sagt, was geschah, wer es tat und wann. Filtern Sie nach Ereignis und öffnen Sie es mit Als CSV exportieren in einer Tabellenkalkulation.'],
        ['Einen Webhook hinzufügen', 'Öffnen Sie Integrationen und suchen Sie Webhook hinzufügen. Fügen Sie die Adresse eines eingehenden Slack- oder Teams-Webhooks für Chat-Nachrichten ein, oder eine andere https-Adresse (etwa n8n, Zapier, Make oder Power Automate) für signiertes JSON. Haken Sie die Ereignisse an und klicken Sie Webhook hinzufügen. Nur öffentliche https-Adressen werden angenommen.'],
        ['Die Ereignisse', 'Zur Wahl stehen `delivery.received`, `delivery.accepted`, `delivery.rejected`, `validation.completed`, `score.dropped`, `issue.created`, `issue.closed`, `link.opened` und `automation.fired`. Die Liste Webhook-Ereignisse sagt, wann jedes gesendet wird.'],
        ['Die Signatur prüfen', 'Das Signaturgeheimnis wird einmal angezeigt, beim Hinzufügen des Webhooks: Bewahren Sie es beim Empfänger auf. Jede Anfrage ist mit HMAC-SHA256 im Header `X-Signature` signiert, und ein fehlgeschlagener Aufruf wird etwa zwei Tage lang wiederholt. Entfernen stoppt einen Webhook sofort.'],
      ],
    },
  },
}
