// Words of the 3D scenes (src/lib/blog-scenes.ts) in this language.
import { registerSceneCopy } from '../blog-scenes'

registerSceneCopy('it', {
  clips: {
    breaks: ["Cosa fa una cattiva esportazione a un buon modello", "Un edificio per uffici separato piano per piano: 36 arredi finiscono al piano di sotto, mancano 21 muri, un piano intero diventa IfcBuildingElementProxy e il modello finisce lontano dal suo lotto."],
    storeys: ["Come IFC organizza un edificio in piani", "I quattro piani si separano e mostrano l’albero dentro il file. Se i 36 arredi del piano 02 vengono assegnati allo 01, spariscono da un computo e gonfiano l’altro."],
    classes: ["Ogni oggetto di un file IFC ha una classe", "Lo stesso edificio ordinato per classe: 167 IfcWindow, 88 IfcWall, 144 IfcFurniture, 11 IfcSlab, 49 IfcDoor e 6 IfcStairFlight. È la classe che permette di filtrare, contare e controllare."],
    guid: ["Due oggetti con lo stesso GlobalId", "Due tavoli portano lo stesso identificativo. Un commento BCF che cita quel GlobalId punta a entrambi e può aprirsi su quello sbagliato."],
    revisions: ["GlobalId stabili e rigenerati tra due revisioni", "Finché gli identificativi restano, ogni finestra della revisione 2 si ritrova nella 3. Se l’esportazione li rigenera, tutti i legami si spezzano e tutto sembra nuovo."],
    coords: ["Come la conversione in mappa colloca un modello IFC", "Il modello è esportato in 0, 0, 0 e sta fuori dal suo lotto. IfcMapConversion lo porta al punto topografico, qui E 292082,40, N 5630531,30."],
    severity: ["Tanti piccoli avvisi contro un errore strutturale", "Finestre e porte con avvisi lasciano un modello utilizzabile. Un solo piano che perde il suo posto nella struttura rende il file non consegnabile."],
    lighten: ["Un IFC più leggero: togli ciò che nessuno ha chiesto", "144 arredi e 49 porte escono dal modello. Restano struttura e involucro, e chi lo riceve apre un file più leggero."],
    wallpset: ["Cosa sa un file IFC di un solo muro", "Un muro esterno esce dall’edificio con le sue proprietà. IsExternal e LoadBearing arrivano dal tipo; FireRating non c’è."],
  },
  stills: {
    'ifc-export-missing-walls': ["Edificio per uffici con i piani separati; mancano i muri del piano 01 e un’etichetta dice IfcWall", "I 21 muri di un piano si sono persi nell’esportazione. Senza un conteggio per classe è facile non accorgersene."],
    'ifc-model-far-from-plot': ["Edificio per uffici lontano dal contorno verde che segna il suo lotto", "Il modello è intero, ma è stato scritto con l’origine sbagliata: si trova lontano dal suo lotto."],
    'ifc-storey-building-element-proxy': ["Ultimo piano di un edificio per uffici in grigio uniforme con l’etichetta IfcBuildingElementProxy", "La geometria c’è, la classe no: come IfcBuildingElementProxy questo piano esce dai computi e dalle regole."],
    'ifc-structural-error-storey': ["Un piano in rosso spostato fuori da un edificio per uffici, con l’etichetta IfcRelAggregates", "Una relazione IfcRelAggregates interrotta lascia un piano intero fuori dall’edificio. Questo solo errore pesa più di cento nomi vuoti."],
    'ifc-duplicate-globalid-two-desks': ["Piano terra con due tavoli sollevati sotto lo stesso GlobalId e un commento BCF arancione collegato a entrambi", "Un GlobalId su due tavoli: il commento non può sapere a quale si riferisce."],
    'ifc-spatial-structure-four-storeys': ["Edificio per uffici separato in quattro piani con etichette da Piano 00 a Piano 03", "La struttura spaziale di un file IFC: ogni elemento appartiene a un piano e i piani dipendono dall’edificio."],
    'ifc-desks-in-wrong-storey': ["Arredi in rosso al piano 01 di un edificio per uffici, con il piano 02 vuoto", "I 36 arredi sono stati modellati per il piano 02 ma risultano assegnati allo 01. Le quantità di entrambi i piani sono sbagliate."],
    'ifc-wall-property-set-fire-rating-missing': ["Muro esterno davanti a un edificio con una scheda: IsExternal TRUE, LoadBearing TRUE, FireRating manca", "Due valori arrivano al muro tramite il suo tipo. La resistenza al fuoco non è né nel muro né nel tipo, quindi il controllo antincendio non ha nulla da leggere."],
    'ifc-revisions-stable-globalids': ["Due revisioni di un edificio per uffici unite da linee verdi da finestra a finestra", "Con GlobalId stabili ogni finestra viene riconosciuta nella revisione successiva: commenti e confronti restano validi."],
    'ifc-revisions-changed-globalids': ["Due revisioni di un edificio per uffici con le linee tra le finestre rosse e spezzate", "Con GlobalId nuovi non si riconosce nulla: il confronto segna tutto come eliminato e tutto come aggiunto."],
    'ifc-classes-sorted-office-building': ["Edificio per uffici separato in sei gruppi: finestre, muri, arredi, solai, porte e rampe di scale, ciascuno con il suo numero", "537 elementi ordinati per classe IFC. È la struttura che leggono un filtro, un computo o uno script."],
    'ifc-export-structure-only-lighter': ["Edificio per uffici separato per piani, senza arredi né porte, ridotto a struttura e involucro", "Ciò che resta togliendo 144 arredi e 49 porte: abbastanza per coordinare la struttura, con molti meno oggetti da caricare."],
    'ifc-health-score-small-warnings': ["Edificio per uffici con finestre e porte in ambra su tutti e quattro i piani", "In ambra gli elementi con piccoli avvisi, come un nome vuoto. Abbassano il punteggio, ma il modello funziona ancora."],
  },
  ads: {
    'ad-health': ["Health Score: cosa correggere per primo", "Un voto per la salute del modello e le regole dietro."],
    'ad-clash': ["Rilevamento interferenze tra modelli", "Interferenze tra discipline, raggruppate e pronte da assegnare."],
    'ad-bcf': ["Dalle interferenze al BCF in un clic", "Problemi in BCF, ognuno con la vista che lo mostra."],
    'ad-ids': ["Controllo IDS nel browser", "Controlla il modello con l’IDS del cliente nel browser."],
    'ad-mep': ["Ogni canale e tubo, nel browser", "Modelli impiantistici controllati: sistemi e tipi mancanti."],
    'ad-bridge': ["Un ponte di 31 km, nel browser", "Modelli infrastrutturali in IFC 4.3, controllati come gli edifici."],
    'ad-files': ["Trascina uno ZIP, ottieni un CDE ordinato", "Trascina uno ZIP e ottieni cartelle, anteprime e assegnazioni."],
    'ad-roles': ["Posti gratuiti per i revisori", "Ruoli da modelli, in parole semplici."],
    'ad-tender': ["Clausole di gara, verificate sul modello", "Ogni requisito della gara con la sua fonte e la sua prova."],
    'ad-brand': ["Il tuo marchio in ogni report", "Il tuo logo e i tuoi colori su ogni report."],
  },
})
