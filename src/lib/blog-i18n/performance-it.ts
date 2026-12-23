// The viewer performance post in italiano. Structure comes from
// buildPerformancePosts() in blog-performance-en.ts.

import type { BlogPost } from '../blog-posts'
import { buildPerformancePosts, type PerformanceText } from '../blog-performance-en'

const T: PerformanceText = {
  lang: 'it',
  category: 'Strumenti e confronti',
  title: 'Che cosa rende veloce un visualizzatore IFC nel browser, con le nostre misurazioni',
  seoTitle: 'Visualizzatore IFC veloce nel browser: cosa provare',
  seoDescription: 'Che cosa rende veloce o lento un visualizzatore IFC nel browser: apertura, rotazione, riposo e memoria su telefono, con misure e un test di cinque minuti.',
  excerpt: 'Ogni visualizzatore IFC dice di essere veloce. Ecco di che cosa è fatto quel «veloce», che cosa abbiamo misurato nel nostro, che cosa non siamo riusciti a dimostrare e un test di cinque minuti per qualsiasi visualizzatore, con il tuo modello.',
  heroAlt: 'Modello IFC dell’Hotel Vela aperto nel browser con IFC Viewer Online',
  keywords: ['visualizzatore IFC veloce', 'visualizzatore IFC lento', 'prestazioni visualizzatore IFC', 'visualizzatore BIM online veloce', 'visualizzatore IFC modelli grandi', 'aprire IFC su iPhone', 'fast IFC viewer', 'IFC viewer performance'],
  faqs: [
    { q: 'Qual è il visualizzatore IFC più veloce?', a: 'Non abbiamo trovato un test indipendente che li confronti con gli stessi file e gli stessi computer, quindi non ci attribuiamo il titolo. Fai il test di cinque minuti di questo articolo su due o tre visualizzatori con il tuo modello più grande: quella risposta vale più di qualsiasi classifica.' },
    { q: 'Perché il mio visualizzatore IFC è lento?', a: 'Dipende da quando. Lento ad aprire: il file viene convertito in geometria 3D. Lento a ruotare: troppi pixel o troppi oggetti per il chip grafico. Lento sempre, con la ventola accesa: forse il visualizzatore disegna anche quando non si muove nulla.' },
    { q: 'Un visualizzatore IFC nel browser usa la mia scheda grafica?', a: 'Sì, tramite WebGL. Su un portatile con due chip grafici il browser può scegliere il meno potente; nelle impostazioni grafiche del sistema operativo puoi indicare quale usare. La prima conversione di un IFC dipende soprattutto dal processore e dalla memoria.' },
    { q: 'Posso aprire un file IFC grande su un iPhone?', a: 'A volte. Il limite è la memoria, non la velocità. Oltre i 120 MB il nostro visualizzatore chiede conferma prima di convertire un file su telefono o tablet, perché la pagina potrebbe chiudersi. Su un computer non lo chiede.' },
    { q: 'I miei file vengono caricati online per rendere più veloce il visualizzatore?', a: 'No. L’IFC viene convertito sul tuo dispositivo e il risultato resta lì, in uno spazio privato del browser. Per questo la seconda apertura è più veloce.' },
  ],
  refNotes: [
    'Un ingegnere di WebKit descrive un limite flessibile di circa 1,5 GB per pagina su iPhone, più basso sui modelli con meno memoria.',
    'Uno sviluppatore segnala pagine chiuse a 2 GB su un iPhone 17 Pro. Apple non ha confermato il dato.',
    'Uno sviluppatore segnala pagine che si chiudono senza l’avviso di cui un sito avrebbe bisogno per reagire.',
    'Lo spazio privato del browser in cui resta il modello convertito.',
  ],
  intro: [
    'Un visualizzatore può aprire un modello in fretta e poi andare a scatti quando lo ruoti. Un altro ruota in modo fluido, ma tiene accesa la ventola mentre leggi una proprietà. «Veloce» sono più cose diverse, e ognuna ha la sua causa.',
    'Abbiamo appena rivisto il modo in cui il nostro visualizzatore usa il chip grafico, il processore e la memoria di ogni dispositivo. Ecco che cosa abbiamo imparato, con i numeri andati bene e quelli che non hanno chiarito nulla.',
  ],
  takeaways: [
    'Aprire, ruotare, stare a riposo e la memoria sono problemi diversi. Provali separatamente.',
    'La seconda apertura dello stesso modello ha richiesto 0,70 s invece di 3,39 s nel nostro test, perché la conversione viene conservata.',
    'Su un telefono il limite è la memoria, non la velocità. Un buon visualizzatore ti avvisa prima che la pagina si chiuda.',
    'Non fidarti di chi si dice «il visualizzatore più veloce», noi compresi. Prova con il tuo modello: bastano cinque minuti.',
  ],
  partsH: 'Lento in che cosa? Cinque problemi diversi',
  partsTable: {
    headers: ['Che cosa noti', 'Che cosa c’è dietro', 'Che cosa fa un buon visualizzatore'],
    rows: [
      ['La prima apertura è lunga', 'L’IFC è testo e va convertito in geometria 3D', 'Converte in background, così la pagina continua a rispondere'],
      ['La seconda apertura è altrettanto lunga', 'La conversione è stata buttata', 'Conserva il modello convertito sul tuo dispositivo'],
      ['Va a scatti quando ruoti il modello', 'Troppi pixel o oggetti per fotogramma', 'Disegna meno pixel in movimento e tutti a riposo'],
      ['La ventola gira anche se non si muove nulla', 'La stessa immagine viene disegnata di continuo', 'Smette di disegnare finché qualcosa non cambia'],
      ['La pagina si chiude o si ricarica da sola', 'Il browser ha finito la memoria per quella pagina', 'Fissa limiti per dispositivo e chiede prima di un file rischioso'],
    ],
  },
  openH: 'Aprire: convertire una volta e riutilizzare',
  open1: ['Un file IFC descrive un edificio; non contiene triangoli pronti da disegnare. Convertirlo è la parte costosa. Il nostro visualizzatore lo fa una volta, in background, e conserva il risultato in uno ', 'spazio privato del browser', ' sul tuo dispositivo. Quando riapri lo stesso file, quel passaggio si salta.'],
  openBars: {
    title: 'Tempo prima di vedere il modello sullo schermo',
    labels: ['Un modello, prima volta', 'Un modello, seconda volta', 'Tre modelli, prima volta', 'Tre modelli, seconda volta'],
    caption: 'Modello di esempio Hotel Vela: architettura 5,2 MB, struttura 1,4 MB, impianti 0,2 MB. Mediana di tre prove in Chromium su un computer con 12 core e 16 GB, 24 settembre 2026, versione di sviluppo. Meno è meglio.',
  },
  open2: 'Sono file piccoli, quindi guarda la differenza fra prima e seconda volta, non i secondi: un modello grande richiede molto di più la prima volta. Se cancelli i dati del browser, si riparte dalla prima volta.',
  turnH: 'Ruotare: meno pixel mentre il modello si muove',
  turn1: 'Uno schermo moderno ha diversi milioni di pixel, e il chip grafico deve riempirli a ogni fotogramma. Per 60 fotogrammi al secondo ha 16,7 millisecondi per ciascuno. Ecco quanto costava un modello da 66 MB su un chip Intel integrato, senza scheda grafica dedicata:',
  turnBars: {
    title: 'Tempo grafico per fotogramma, modello da 66 MB',
    labels: ['Risoluzione piena (2×)', 'Ridotta (1,4×)', 'Di base (1×)'],
    caption: 'Misurato sul chip grafico a 1920×1080, 22 dicembre 2026. Tra parentesi, i pixel disegnati per punto dello schermo su ogni asse. Meno è meglio.',
  },
  turn2: 'Perciò, quando i fotogrammi sono lenti, il nostro visualizzatore abbassa la risoluzione solo mentre il modello si muove e lo ridisegna nitido appena ti fermi. Se una riduzione fa guadagnare meno dell’8 %, viene annullata: un’immagine più sfocata che non è più veloce non serve a nessuno.',
  turnNote: 'Questo non risolve tutto. Con un modello molto grande anche il processore limita la velocità, e lì avere meno pixel non aiuta. Nelle nostre prove il modello da 5 MB ruotava chiaramente meglio; con quello da 66 MB due prove si sono contraddette, quindi non dichiariamo alcun miglioramento.',
  restH: 'A riposo: non ridisegnare la stessa immagine',
  rest1: 'Con un modello si passa gran parte del tempo a leggere: una proprietà, un elenco, un commento. Molti programmi 3D intanto continuano a disegnare la stessa immagine. Il nostro ora disegna quando cambia la vista o il modello, con un controllo lento nel caso sia sfuggito qualcosa.',
  restBars: {
    title: 'Immagini disegnate al secondo quando non si muove nulla',
    labels: ['Modello da 5 MB, prima', 'Modello da 5 MB, ora', 'Modello da 66 MB, prima', 'Modello da 66 MB, ora'],
    caption: 'Prima di due prove su un portatile occupato con altri lavori, 22 dicembre 2026. Nella seconda: da 15 a 1 e da 10 a 2,5. Non abbiamo misurato la durata della batteria. Meno è meglio.',
  },
  phoneH: 'iPhone, iPad e Android: il limite è la memoria',
  phone1: ['Su un telefono il problema di solito non è la velocità. Un ingegnere di WebKit descrive ', 'un limite flessibile di circa 1,5 GB per pagina', ' su iPhone, e uno sviluppatore segnala ', 'pagine chiuse a 2 GB', ' su un iPhone 17 Pro. Un altro segnala che la pagina può chiudersi ', 'senza alcun avviso per il sito', '. Safari allora la ricarica, si apre lo stesso modello e può succedere di nuovo. Per questo abbiamo cambiato ciò che il visualizzatore fa su telefoni e tablet:'],
  phoneList: [
    'Tiene in memoria meno geometria che su un computer.',
    'Oltre i 60 MB non valida il file automaticamente: premi Valida quando vuoi.',
    'Oltre i 120 MB chiede prima di convertire. Puoi proseguire con «Prova comunque».',
    'Se la pagina si è chiusa con un modello aperto, torna in una modalità più leggera. Se succede di nuovo subito dopo, si ferma e decidi tu.',
    'Se il browser le toglie il chip grafico, il modello viene ricostruito con la stessa vista, gli elementi nascosti e i colori.',
  ],
  shot: {
    alt: 'Avviso di IFC Viewer Online su un telefono: il dispositivo potrebbe non avere memoria sufficiente per un file IFC da 130 MB, con il pulsante Prova comunque',
    caption: 'La domanda per un file da 130 MB, con il pulsante «Prova comunque». Visualizzatore reale con lo schermo di un iPhone 14 Pro emulato; file di prova riempito fino a quella dimensione.',
  },
  testH: 'Prova qualsiasi visualizzatore IFC in cinque minuti',
  test1: 'Usa il tuo modello più grande, lo stesso computer e lo stesso browser, con gli altri programmi chiusi. Vale per qualsiasi visualizzatore, non solo per il nostro.',
  steps: [
    { title: 'Apri il modello e cronometra', body: 'Conta fino a quando riesci a ruotare l’edificio, non fino alla fine della barra di avanzamento. Includi il caricamento se il visualizzatore invia il file a un server.' },
    { title: 'Prova a usare la pagina nel frattempo', body: 'Apri un menu mentre il modello si carica. Se nulla risponde, il visualizzatore sta lavorando nello stesso punto in cui viene disegnata la pagina.' },
    { title: 'Chiudi la scheda e riapri il modello', body: 'Se la seconda volta dura quanto la prima, la conversione non viene conservata.' },
    { title: 'Ruota tutto il modello, poi avvicinati', body: 'La vista completa è quella con più oggetti. Dentro una stanza ce ne sono meno, ma riempiono di più lo schermo. Dovrebbe seguire la tua mano in entrambi i casi.' },
    { title: 'Lascialo fermo un minuto', body: 'Guarda il monitor di sistema, oppure il task manager del browser in Chrome ed Edge. L’attività dovrebbe scendere quasi a zero.' },
    { title: 'Ripeti sul telefono', body: 'Usa il modello che apriresti davvero in cantiere. Guarda se il visualizzatore ti avvisa o se la pagina semplicemente si chiude.' },
  ],
  compare: ['Puoi anche confrontare il nostro visualizzatore con sé stesso. Apri l’', 'hotel di esempio come funziona oggi', ' e lo ', 'stesso modello senza questi miglioramenti nel disegno', '. Su un computer potente potresti non vedere differenze, e anche questo è un risultato valido.'],
  otherH: 'Quando ti conviene un altro strumento',
  otherList: [
    'Modelli federati da diverse centinaia di MB su un telefono: usa un computer, o un servizio che prepari il modello sul proprio server.',
    'Un computer con poca memoria e file molto grandi ogni giorno: un programma desktop non è frenato dai limiti di memoria di una scheda del browser.',
    'Un file più pesante del dovuto: alleggeriscilo prima. Aiuta in ogni visualizzatore.',
  ],
  otherMore: ['Se il tuo file non si apre affatto, parti da ', 'perché i file IFC grandi bloccano il browser', '.'],
  otherCompare: ['Per scegliere in base a funzioni e prezzo, guarda il ', 'confronto fra visualizzatori IFC gratuiti', '.'],
  limitsH: 'Che cosa non abbiamo dimostrato',
  limits: [
    'Non abbiamo provato su un iPhone fisico. Abbiamo usato il motore di Safari con un profilo iPhone su un computer, e questo non riproduce il limite di memoria di Apple.',
    'Non abbiamo confrontato i nostri tempi con quelli di altri visualizzatori.',
    'I nostri numeri vengono da pochi modelli e da computer Linux. I tuoi saranno diversi.',
  ],
  toolWhy: 'Apri il tuo modello più grande e fai il test. È gratis, senza account, e il file resta sul tuo dispositivo.',
}

export const PERFORMANCE_POSTS_IT: BlogPost[] = buildPerformancePosts(T)
