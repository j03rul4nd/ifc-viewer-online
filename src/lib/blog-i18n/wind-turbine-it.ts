import { buildWindTurbinePost, type WindTurbineText } from '../blog-wind-turbine-en'

const IT: WindTurbineText = {
  lang: 'it',
  category: 'Strumenti e confronti',
  post: {
    title: 'Turbina eolica in IFC: 40 torri vecchie e una nuova',
    seoTitle: 'Turbina eolica: modello IFC da aprire e tagliare',
    seoDescription: 'Una turbina eolica IFC su un crinale vero, accanto a quelle degli anni ’90. Scopri quali classi IFC usare, guardala in sezione e confronta le dimensioni.',
    excerpt: 'Su un crinale della Navarra ci sono 40 turbine eoliche degli anni ’90. Accanto ne abbiamo messa una delle dimensioni di oggi, in un file IFC che puoi aprire, tagliare e guardare dentro.',
    heroAlt: 'Una grande turbina eolica moderna su un crinale nella luce calda della sera, con dietro una fila di turbine molto più piccole degli anni ’90',
    keywords: ['turbina eolica IFC', 'turbina eolica BIM', 'pala eolica modello 3D', 'parco eolico BIM', 'quanto è alta una pala eolica', 'impatto visivo parco eolico', 'fondazione turbina eolica', 'IFC 4.3', 'IfcElectricGenerator'],
    faqs: [
      { q: 'Quale classe IFC ha una turbina eolica?', a: 'IFC 4.3 non ne ha una apposita. Usiamo un IfcFacility per l’insieme e classi generali per le parti, e ogni parte dice nel suo tipo che cos’è.' },
      { q: 'Quanto è alta una turbina eolica moderna rispetto a una degli anni ’90?', a: 'In questo esempio 199,5 metri alla punta della pala, contro 59,5 metri.' },
      { q: 'È prevista una nuova turbina sulla Sierra del Perdón?', a: 'Non ci risulta alcun progetto del genere. Il modello è inventato e sta lì solo per confrontare le dimensioni.' },
      { q: 'Posso usare queste immagini in una richiesta di autorizzazione?', a: 'No. Servono fotomontaggi verificati, realizzati con il metodo richiesto dall’ente competente.' },
    ],
    refNotes: ['La pagina del proprietario sul parco eolico: 40 turbine da 500 kW con il mozzo a 40 metri, le prime sei da dicembre 1994.', 'Una domanda del 2022 su quali classi usare per una turbina eolica, con opinioni diverse.', 'La classe per una macchina che trasforma l’energia meccanica in elettricità.', 'Le vecchie turbine, la strada e i sentieri, a cura dei collaboratori della mappa (ODbL).'],
    intro: [
      'È difficile capire quanto è grande una turbina eolica. Su un disegno è un numero, e su un crinale non c’è niente accanto con cui confrontarla.',
      'Qui invece c’è. La Sierra del Perdón, vicino a Pamplona, ha 40 turbine dagli anni ’90. Accanto ne abbiamo messa una delle dimensioni di oggi, in un file IFC.',
    ],
    open: ['Puoi ', 'aprire il crinale con la turbina', ' nel browser, senza account. Quelle vecchie vengono dalla mappa. Quella nuova è inventata, e nessuno la progetta lì.'],
    takeaways: [
      'IFC 4.3 non ha una classe per le turbine eoliche. Si compongono con classi generali, dicendo che cos’è ogni parte.',
      'Tre turbine delle dimensioni di oggi hanno tanta potenza nominale quanto le 40 vecchie.',
      'Da 3,4 chilometri quella nuova sembra alta come una vecchia da 1 chilometro.',
      'Gran parte di ciò che la sostiene sta sotto l’erba: un plinto largo 24 metri.',
    ],
    parts: [
      {
        h: 'Due dimensioni, a trent’anni di distanza',
        p: [['Le prime sei turbine di questo crinale sono entrate in funzione a dicembre 1994. ', 'Il proprietario le descrive', ' come le più grandi del mondo in quel momento. Accanto a una di oggi sembrano modellini.']],
        table: {
          headers: ['', 'Sul crinale', 'Quella nuova'],
          rows: [
            ['Altezza del mozzo', '40 m', '118 m'],
            ['Rotore', '39 m', '163 m'],
            ['Punta della pala', '59,5 m', '199,5 m'],
            ['Potenza nominale', '500 kW', '6.800 kW'],
          ],
        },
        after: 'Il rotore delle vecchie è una nostra ipotesi, in base alle dimensioni abituali di quella classe. Quaranta per 500 chilowatt fa 20 megawatt. Tre per 6,8 fa 20,4.',
      },
      {
        h: 'IFC non ha una classe per le turbine eoliche',
        p: [
          ['Ponti, strade e ferrovie hanno classi proprie in IFC 4.3. Le turbine eoliche no. ', 'Qualcuno l’ha chiesto nel forum dello standard', ' nel 2022, e non si è arrivati a una risposta unica.'],
          ['Questo è quindi un modo ragionevole di farlo, non l’unico. Non classificare l’intera turbina come generatore: ', 'quella classe è per la macchina', ' che produce l’elettricità, e la macchina sta dentro.'],
        ],
        table: {
          headers: ['Parte', 'Classe', 'Tipo'],
          rows: [
            ['L’intera turbina', 'IfcFacility', 'Turbina eolica'],
            ['Plinto', 'IfcFooting', 'PAD_FOOTING'],
            ['128 tirafondi', 'IfcMechanicalFastener', 'ANCHORBOLT'],
            ['Torre in cinque tronchi', 'IfcElementAssembly', 'MAST'],
            ['Rotore e le sue tre pale', 'IfcElementAssembly, IfcMember', 'Nomi scelti da noi'],
            ['Generatore', 'IfcElectricGenerator', 'Nome scelto da noi'],
            ['Trasformatore', 'IfcTransformer', 'VOLTAGE'],
            ['Ascensore', 'IfcTransportElement', 'ELEVATOR'],
            ['Luci rosse', 'IfcAlarm', 'LIGHT'],
          ],
        },
        after: 'I numeri dell’insieme, come l’altezza del mozzo e l’area spazzata, sono in un gruppo di proprietà nostro. Un altro programma può leggerlo, ma non lo riconoscerà dal nome.',
      },
      {
        h: 'La sala macchine in sezione',
        p: ['A 118 metri di altezza c’è una sala lunga come un autobus. Il percorso ne toglie un lato e vedi come il vento diventa elettricità, da sinistra a destra:'],
        steps: [
          { title: 'Rotore e albero principale', body: 'Le tre pale girano piano e con molta forza.' },
          { title: 'Moltiplicatore', body: 'Trasforma la rotazione lenta in veloce, come il cambio di una bicicletta.' },
          { title: 'Generatore', body: 'Produce l’elettricità, a 690 volt.' },
          { title: 'Trasformatore', body: 'La porta a 30.000 volt, così può viaggiare in cavi più sottili.' },
        ],
      },
      {
        h: 'Giù per la torre e sotto l’erba',
        p: [
          'La torre è un tubo d’acciaio largo 4,3 metri alla base. Dentro ci sono una scala che sale fino a 113 metri, un ascensore per due persone e i cavi che scendono.',
          'Quello che nessuno vede passeggiando è il plinto. In questo modello è un blocco rotondo di calcestruzzo, largo 24 metri, di 582 metri cubi. Sopra si rimette la terra, e l’erba ricresce.',
          'Non l’abbiamo calcolato. Un plinto reale dipende dal terreno, e prima qualcuno deve fare i sondaggi.',
        ],
      },
      {
        h: 'Quanto sembra grande da lontano?',
        p: ['Dipende dall’angolo, e l’angolo si può calcolare. La luna piena è larga circa mezzo grado. Confronta:'],
        table: {
          headers: ['Da', 'Una vecchia', 'Quella nuova'],
          rows: [['1 km', '3,4°', '11,3°'], ['5 km', '0,7°', '2,3°'], ['15 km', '0,2°', '0,8°']],
        },
        after: 'Sono altezze su terreno piano, dalla base alla punta. Le colline ne nascondono una parte, e la foschia ne nasconde di più. L’immagine la mostra a 5 chilometri, con una parte ingrandita.',
      },
      {
        h: 'La luce rossa di notte',
        p: ['Sul tetto ci sono due luci rosse che avvertono gli aerei. Nel file sono oggetti come gli altri, e la vista notturna del visualizzatore le accende.'],
      },
      {
        h: 'Fallo con la tua turbina',
        p: ['Funziona allo stesso modo con il modello di un produttore o con il tuo:'],
        steps: [
          { title: 'Esportala in IFC', body: 'IFC 4.3 è la scelta migliore se vuoi includere infrastrutture e movimenti terra. Si aprono anche le versioni precedenti.' },
          { title: 'Dalle il suo posto', body: 'Se il file contiene le coordinate, va sul suo crinale, alla quota del terreno.' },
          { title: 'Guardala da dove vive la gente', body: 'Vai al paese più vicino sulla mappa e girati.' },
        ],
        after: ['Se finisce nel posto sbagliato, ', 'controlla prima le coordinate', '.'],
      },
    ],
    shots: [
      { alt: 'Lo stesso crinale con una nuova turbina eolica, molto più alta della fila di vecchie alle sue spalle', caption: 'Trascina il bordo: il crinale oggi e con una turbina delle dimensioni attuali.', before: { alt: 'Il crinale della Sierra del Perdón con la sua fila di vecchie turbine eoliche', labels: ['Oggi', 'Con una nuova'] } },
      { alt: 'Vista frontale di una nuova turbina molto alta accanto a una vecchia e piccola, con un dettaglio ingrandito di una persona alla base', caption: 'La nuova e la vecchia, fianco a fianco. Nel riquadro, ingrandita: una persona ai piedi della torre.' },
      { alt: 'Sala macchine della turbina in sezione, con albero, moltiplicatore, generatore e trasformatore', caption: 'La sala macchine in sezione. Misure e disposizione sono ipotizzate.' },
      { alt: 'Base della torre in sezione, con quadri elettrici, la cabina gialla dell’ascensore, una scala e i cavi', caption: 'L’ingresso: quadri, ascensore e scala.' },
      { alt: 'Il terreno tagliato sotto la torre, con il plinto largo e rotondo in marrone scuro', caption: 'Ciò che resta sotto l’erba. La superficie di taglio del calcestruzzo è disegnata in marrone scuro.' },
      { alt: 'Una persona con una giacca gialla accanto alla scaletta e alla torre bianca', caption: 'Una persona di 1,75 metri davanti alla porta.' },
      { alt: 'Paesaggio visto da cinque chilometri, con il crinale ingrandito in un riquadro dove la nuova turbina supera le vecchie', caption: 'Da 5 chilometri. Il riquadro ingrandisce tre volte il centro dell’immagine.' },
      { alt: 'La cima della turbina di notte, con due luci rosse accese e le vecchie turbine dietro', caption: 'Le luci rosse di notte.' },
    ],
    honest: { title: 'Inventata e non calcolata', text: 'La nuova turbina non è un progetto e non copia nessun produttore. Non abbiamo verificato vento, carichi, suolo o rete elettrica. La mappa disegna le vecchie turbine vicine al modello, non tutte e 40, e con una dimensione stimata, perché OpenStreetMap ne indica solo la potenza.' },
    limitsH: 'Che cosa non fa',
    limits: [
      'Le pale sono ferme. Un file IFC non contiene movimento, e la scena non ha dati sul vento.',
      'Non dice nulla sul rumore né sullo sfarfallio delle ombre.',
      'Non è un fotomontaggio verificato. L’ente competente ne chiederà uno.',
    ],
    toolWhy: 'Apri l’IFC della tua turbina o del tuo edificio e mettilo sulla sua collina. Gratis, e non si carica nulla.',
  },
}

export const WIND_TURBINE_POST_IT = buildWindTurbinePost(IT)
