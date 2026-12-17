// Words of the 3D scenes (src/lib/blog-scenes.ts) in this language.
import { registerSceneCopy } from '../blog-scenes'

registerSceneCopy('de', {
  clips: {
    breaks: ["Was ein schlechter Export aus einem guten Modell macht", "Ein Bürogebäude, nach Geschossen getrennt: 36 Möbel landen ein Geschoss tiefer, 21 Wände fehlen, ein ganzes Geschoss wird zu IfcBuildingElementProxy und das Modell liegt am Ende weit weg vom Grundstück."],
    storeys: ["Wie IFC ein Gebäude in Geschosse gliedert", "Die vier Geschosse heben sich auseinander und zeigen den Baum in der Datei. Werden die 36 Möbel aus Geschoss 02 dem Geschoss 01 zugeordnet, fehlen sie in der einen Mengenliste und stehen in der anderen zu viel."],
    classes: ["Jedes Objekt einer IFC-Datei hat eine Klasse", "Dasselbe Gebäude nach Klassen sortiert: 167 IfcWindow, 88 IfcWall, 144 IfcFurniture, 11 IfcSlab, 49 IfcDoor und 6 IfcStairFlight. Erst die Klasse macht Filtern, Zählen und Prüfen möglich."],
    guid: ["Zwei Objekte mit derselben GlobalId", "Zwei Tische tragen eine Kennung. Ein BCF-Kommentar zu dieser GlobalId zeigt auf beide und kann sich beim falschen öffnen."],
    revisions: ["Stabile und neu erzeugte GlobalIds zwischen zwei Ständen", "Solange die Kennungen bleiben, findet sich jedes Fenster aus Stand 2 in Stand 3 wieder. Erzeugt der Export sie neu, reißen alle Verbindungen und alles wirkt neu."],
    coords: ["Wie die Kartenumrechnung ein IFC-Modell verortet", "Das Modell wird bei 0, 0, 0 exportiert und liegt neben seinem Grundstück. IfcMapConversion bringt es zum vermessenen Punkt, hier E 292082,40, N 5630531,30."],
    severity: ["Viele kleine Warnungen gegen einen Strukturfehler", "Fenster und Türen mit Warnungen lassen das Modell brauchbar. Ein Geschoss, das seinen Platz in der Struktur verliert, macht die Datei unbrauchbar für die Übergabe."],
    lighten: ["Leichtere IFC-Datei: weglassen, was niemand braucht", "144 Möbel und 49 Türen verlassen das Modell. Tragwerk und Hülle bleiben, und beim Empfänger öffnet sich eine leichtere Datei."],
    wallpset: ["Was eine IFC-Datei über eine einzige Wand weiß", "Eine Außenwand tritt mit ihren Eigenschaften aus dem Gebäude. IsExternal und LoadBearing kommen vom Typ; FireRating fehlt."],
  },
  stills: {
    'ifc-export-missing-walls': ["Bürogebäude mit getrennten Geschossen; die Wände von Geschoss 01 fehlen, ein Etikett zeigt IfcWall", "Die 21 Wände eines Geschosses haben den Export nicht überstanden. Ohne Zählung nach Klassen fällt das kaum auf."],
    'ifc-model-far-from-plot': ["Bürogebäude weit entfernt vom grünen Umriss seines Grundstücks", "Das Modell ist vollständig, wurde aber mit falschem Ursprung geschrieben: Es liegt weit weg von seinem Grundstück."],
    'ifc-storey-building-element-proxy': ["Oberstes Geschoss eines Bürogebäudes in einheitlichem Grau mit dem Etikett IfcBuildingElementProxy", "Die Geometrie ist da, die Klasse nicht: Als IfcBuildingElementProxy fällt dieses Geschoss aus Mengenlisten und Prüfregeln."],
    'ifc-structural-error-storey': ["Ein rotes Geschoss, aus einem Bürogebäude herausgeschoben, mit dem Etikett IfcRelAggregates", "Eine defekte IfcRelAggregates-Beziehung lässt ein ganzes Geschoss außerhalb des Gebäudes. Dieser eine Fehler wiegt schwerer als hundert leere Namen."],
    'ifc-duplicate-globalid-two-desks': ["Erdgeschoss mit zwei angehobenen Tischen unter derselben GlobalId und einem orangen BCF-Kommentar, der zu beiden führt", "Eine GlobalId an zwei Tischen: Der Kommentar kann nicht wissen, welcher gemeint war."],
    'ifc-spatial-structure-four-storeys': ["Bürogebäude, in vier Geschosse getrennt, beschriftet mit Geschoss 00 bis Geschoss 03", "Die räumliche Struktur einer IFC-Datei: Jedes Element gehört zu einem Geschoss, und die Geschosse hängen am Gebäude."],
    'ifc-desks-in-wrong-storey': ["Rote Möbel in Geschoss 01 eines Bürogebäudes, Geschoss 02 ist leer", "Die 36 Möbel wurden für Geschoss 02 modelliert, sind aber 01 zugeordnet. Beide Geschosse liefern jetzt falsche Mengen."],
    'ifc-wall-property-set-fire-rating-missing': ["Außenwand vor einem Gebäude mit einer Karte: IsExternal TRUE, LoadBearing TRUE, FireRating fehlt", "Zwei Werte erreichen die Wand über ihren Typ. Der Feuerwiderstand steht weder an der Wand noch am Typ, also hat die Brandschutzprüfung nichts zu lesen."],
    'ifc-revisions-stable-globalids': ["Zwei Stände eines Bürogebäudes, mit grünen Linien von Fenster zu Fenster verbunden", "Mit stabilen GlobalIds wird jedes Fenster im nächsten Stand erkannt: Kommentare und Vergleiche bleiben gültig."],
    'ifc-revisions-changed-globalids': ["Zwei Stände eines Bürogebäudes, die Linien zwischen den Fenstern rot und durchtrennt", "Mit neuen GlobalIds wird nichts erkannt: Der Vergleich meldet alles als gelöscht und alles als neu."],
    'ifc-classes-sorted-office-building': ["Bürogebäude, in sechs Gruppen getrennt: Fenster, Wände, Möbel, Decken, Türen und Treppenläufe, jeweils mit Anzahl", "537 Elemente nach IFC-Klasse sortiert. Diese Struktur liest jeder Filter, jede Mengenliste und jedes Skript."],
    'ifc-export-structure-only-lighter': ["Bürogebäude nach Geschossen getrennt, ohne Möbel und Türen, nur Tragwerk und Hülle", "Was nach dem Entfernen von 144 Möbeln und 49 Türen bleibt: genug für die Koordination des Tragwerks, mit viel weniger Objekten zu laden."],
    'ifc-health-score-small-warnings': ["Bürogebäude mit bernsteinfarbenen Fenstern und Türen in allen vier Geschossen", "Bernstein markiert Elemente mit kleinen Warnungen, etwa einem leeren Namen. Sie senken die Punktzahl, das Modell bleibt aber brauchbar."],
  },
  ads: {
    'ad-health': ["Health Score: was zuerst zu beheben ist", "Eine Note für den Zustand des Modells und die Regeln dahinter."],
    'ad-clash': ["Kollisionsprüfung zwischen Modellen", "Kollisionen zwischen Disziplinen, gruppiert und bereit zum Zuweisen."],
    'ad-bcf': ["Kollisionen als BCF mit einem Klick", "Probleme als BCF, jedes mit der Ansicht, die es zeigt."],
    'ad-ids': ["IDS-Prüfung im Browser", "Prüfen Sie das Modell im Browser gegen die IDS des Kunden."],
    'ad-mep': ["Jeder Kanal, jede Leitung, im Browser", "TGA-Modelle geprüft: fehlende Systeme und Typen."],
    'ad-bridge': ["Ein 31 km langes Brückenmodell im Browser", "Infrastrukturmodelle in IFC 4.3, geprüft wie Gebäude."],
    'ad-files': ["ZIP ablegen, geordnete CDE erhalten", "ZIP ablegen und Ordner, Vorschauen und Zuweisungen erhalten."],
    'ad-roles': ["Kostenlose Plätze für Prüfer", "Rollen aus Vorlagen, in klaren Worten."],
    'ad-tender': ["Ausschreibungsklauseln, am Modell geprüft", "Jede Anforderung der Ausschreibung mit Quelle und Nachweis."],
    'ad-brand': ["Deine Marke in jedem Bericht", "Ihr Logo und Ihre Farben auf jedem Bericht."],
  },
})
