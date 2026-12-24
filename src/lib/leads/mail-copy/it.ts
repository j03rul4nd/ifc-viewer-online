import type { LangPack } from './types'

// Italiano. Scritto per chi legge in italiano, non tradotto parola per parola.
const it: LangPack = {
  frame: {
    reply: 'Basta rispondere. Arriva a me, e rispondo.',
    sign: 'Joel',
    place: 'Scritto di notte, come quasi tutto questo prodotto.',
    why: 'Ricevi questa email perché hai lasciato il tuo indirizzo su ifcvieweronline.eu. Niente newsletter: ti riscrivo solo quando quello che hai chiesto è pronto.',
    whyAccount: 'Ricevi questa email perché hai un account su ifcvieweronline.eu. Scrivo di rado, e solo su quello che usi.',
    unsub: 'Annulla l’iscrizione',
  },
  copy: {
    delivery_control: {
      subject: 'Il modello che arriva sbagliato il venerdì',
      pre: 'Un link che lo evita, gratis, da oggi.',
      open: [
        'Conosci il momento.',
        'Venerdì pomeriggio arriva il modello del subappaltatore, e la prima cosa che apri è sbagliata: nome file errato, nessuna classificazione, metà delle proprietà vuote.',
        'Ora il problema è tuo, e la settimana è andata.',
        'Ho costruito il controllo delle consegne proprio per questo. E la parte che lo risolve è già gratis.',
      ],
      stepsTitle: 'Cosa farei oggi:',
      steps: [
        { lead: 'Scrivi il pacchetto una volta.', text: 'Il tuo IDS se ce l’hai, un Health Score minimo e il nome file ISO 19650.', link: { label: 'Prepararlo', path: '/delivery' } },
        { lead: 'Manda un link.', text: 'Copia il link per i subappaltatori e mandalo con la prossima consegna. Uno solo, per provare.' },
        { lead: 'Che controllino prima loro.', text: 'Provano il loro IFC nel proprio browser e ti mandano il rapporto prima che il modello ti arrivi.' },
      ],
      image: { file: 'delivery-control-report-verified.jpg', alt: 'Rapporto di consegna verificato rispetto a un pacchetto di requisiti', caption: 'Quello che il subappaltatore ti rimanda. Cattura reale, non un mock-up.' },
      close: [
        'Il controllo avviene sul loro computer e non carica il modello, quindi niente discussioni con l’IT.',
        'Quello che non esiste ancora è la parte ospitata: un link di ricezione per tutte le consegne, storico per progetto, un avviso quando arriva una nuova versione. È in accesso anticipato e non è in vendita. Ti scrivo una volta quando apre.',
      ],
      ps: 'P.S. Quali consegne continuano ad arrivare sbagliate, e da chi? Sto decidendo cosa costruire dopo in base alle risposte.',
    },
    clash: {
      subject: 'Parti dal piano che fa più male',
      pre: 'Come leggo un rapporto di interferenze, e la prova gratuita.',
      open: [
        'La prima volta che ho lanciato il controllo interferenze su un vero modello di hotel, ne sono uscite centinaia.',
        'Centinaia sembra un disastro. Quasi mai lo è.',
        'La maggior parte è lo stesso errore, ripetuto su un piano tra le stesse due discipline. Lo correggi una volta e sparisce un blocco intero.',
        'Hai chiesto del controllo interferenze. Funziona già nel tuo browser, con i tuoi modelli.',
      ],
      stepsTitle: 'Provalo così:',
      steps: [
        { lead: 'Carica due discipline.', text: 'Strutture e impianti è la coppia classica.', link: { label: 'Apri il visualizzatore', path: '/' } },
        { lead: 'Resta semplice.', text: 'Apri Interferenze, lascia Rigida con la tolleranza predefinita e raggruppa per piano.' },
        { lead: 'Vai dove fa male.', text: 'Parti dal piano con più interferenze e, lì dentro, dalla coppia di discipline che si ripete.' },
      ],
      image: { file: 'clash-groups-by-storey.jpg', alt: 'Interferenze raggruppate per piano', caption: 'Interferenze raggruppate per piano su un modello di hotel. È la vista da cui parto.' },
      close: [
        'La versione gratuita mostra 20 interferenze complete e il totale reale del resto, così conosci la dimensione del problema prima di vederlo tutto. Non si carica nulla.',
        'La lista completa, le analisi salvate e l’export BCF sono Pro. Pro è in accesso anticipato e non è in vendita. Ti scrivo una volta quando apre.',
      ],
      ps: 'P.S. Cosa stai federando, e da quali software escono i modelli? Revit e Tekla si comportano in modo molto diverso qui.',
    },
    streaming: {
      subject: 'Il tuo modello era troppo pesante. Colpa mia.',
      pre: 'Tre cose che lo aprono oggi, e cosa sto costruendo.',
      open: [
        'Il tuo file non si è aperto, ed è colpa mia, non tua.',
        'Una scheda del browser ha una memoria fissa. Un IFC da 400 MB ne chiede più di quanta molti portatili ne diano.',
        'Sto costruendo lo streaming perché questo smetta di contare. Non è pronto, quindi ecco cosa apre oggi la maggior parte dei modelli pesanti.',
      ],
      stepsTitle: 'Tre impostazioni, due minuti:',
      steps: [
        { lead: 'Prestazioni, non Qualità.', text: 'L’occlusione ambientale e i bordi consumano memoria che serve al modello.', link: { label: 'Apri il visualizzatore', path: '/' } },
        { lead: 'Nascondi quello che non usi.', text: 'Spazi, arredi, annotazioni. Oppure esporta diviso per disciplina o per piano.' },
        { lead: 'Salta il 3D.', text: 'Se ti servono i dati, «Valida senza 3D» ti dà l’Health Score e tutti i problemi senza caricare la geometria.' },
      ],
      image: { file: 'ifc-model-checker-missing-material-selected.jpg', alt: 'Validare un IFC nel browser senza caricarlo', caption: 'Tutto gira sul tuo computer. È il motivo, e il limite.' },
      close: [
        'La maggior parte dei caricamenti falliti che vediamo sono file oltre i 300 MB. Per quelli, chiudi le altre schede e usa un browser desktop.',
        'Lo streaming converte il modello una volta e lo invia a pezzi, così un file di diverse centinaia di MB si apre su un portatile normale. È in accesso anticipato e non è in vendita. Ti scrivo una volta quando apre.',
      ],
      ps: 'P.S. Quanto pesa il file, e da quale software esce? Se me lo dici, provo quel caso per primo.',
    },
    report_19: {
      subject: 'Un punteggio non è un voto',
      pre: 'Come leggere l’Health Score, e le tre correzioni da fare prima.',
      open: [
        'Si apre il primo rapporto, si vede 62 su 100 e ci si sente giudicati.',
        'Non farlo. Il numero è un riassunto. La parte utile è sotto: quali regole falliscono, e su quanti elementi.',
        'Hai chiesto del rapporto di conformità. La parte che aiuta di più è già gratis.',
      ],
      stepsTitle: 'Fallo una volta, oggi:',
      steps: [
        { lead: 'Lancialo.', text: 'Apri il tuo IFC e lascia finire il validatore.', link: { label: 'Valida un modello', path: '/' } },
        { lead: 'Ordina per elementi coinvolti.', text: 'Non per gravità. La regola che tocca 800 elementi conta più di quella che ne tocca 3.' },
        { lead: 'Correggi le prime tre.', text: 'Nel software di origine; ogni regola spiega come. Nomi vuoti o duplicati si sistemano in un colpo con «Correggi». Esporta e rilancia.' },
      ],
      image: { file: 'ifc-model-checker-health-score-issue-in-3d.jpg', alt: 'Health Score con un problema evidenziato sul modello', caption: 'Clicchi su un problema e si illumina sul modello. Cattura reale.' },
      close: [
        'Il punteggio viene da 45 regole che girano nel tuo browser. Il controllo non carica il file.',
        'Il rapporto a pagamento aggiunge un documento firmato per il cliente, la verifica rispetto ai tuoi requisiti e uno storico per consegna. È in accesso anticipato e non è in vendita. Ti scrivo una volta quando apre.',
      ],
      ps: 'P.S. Per chi controlli i modelli: un cliente, un BEP, il tuo controllo qualità? Cambia quali regole contano.',
    },
    project_plan: {
      subject: 'Una consegna, dall’inizio alla fine',
      pre: 'Tre passi da provare oggi, e i numeri del piano.',
      open: [
        'Hai chiesto del piano Progetto, quindi salto il discorso e ti mostro il flusso.',
        'Tre passi. Tutti e tre funzionano oggi, gratis. Giudica prima che apra.',
      ],
      stepsTitle: 'Il flusso:',
      steps: [
        { lead: 'Un pacchetto per consegna.', text: 'IDS, Health Score minimo e regola sul nome file.', link: { label: 'Apri la demo', path: '/delivery' } },
        { lead: 'Un link per subappaltatore.', text: 'Controllano il loro IFC nel browser prima di mandarlo.' },
        { lead: 'Decidi tu.', text: 'Il rapporto arriva con il modello e, per ogni problema, accetti, rimandi o concedi una deroga.' },
      ],
      image: { file: 'delivery-control-receiver-summary.jpg', alt: 'Tabella riepilogativa con quattro file IFC, il loro Health Score, gli esiti su IDS e nome file e i pulsanti accetta e respingi', caption: 'Quattro invii rispetto a un solo pacchetto: uno lo rispetta, due falliscono l’IDS, uno fallisce il nome file.' },
      close: [
        'Il piano aggiunge il progetto ospitato: link condiviso, storico delle versioni e 5 postazioni, a {{price.project.monthly}} al mese ({{price.project.perMonthYearly}} al mese con l’annuale). I primi 10 clienti hanno il 30 % di sconto per 12 mesi.',
        'È in accesso anticipato e non è in vendita. Ti scrivo una volta quando apre, con queste condizioni.',
      ],
      ps: 'P.S. Quanti subappaltatori ti mandano modelli in un progetto tipico? Quel numero decide se ti conviene.',
    },
    pro: {
      subject: 'Prima di pagarmi qualsiasi cosa',
      pre: 'Cosa funziona già gratis, e cosa aggiunge Pro.',
      open: [
        'Hai chiesto di Pro. I pagamenti non sono ancora aperti e, sinceramente, per ora preferisco così.',
        'Preferisco che usi la parte gratuita finché non ti dà fastidio che manchi qualcosa. Lì Pro ha senso.',
      ],
      stepsTitle: 'Cosa puoi fare oggi, gratis:',
      steps: [
        { lead: 'Apri e federa.', text: 'Misura, seziona e carica più modelli insieme.', link: { label: 'Apri il visualizzatore', path: '/' } },
        { lead: 'Controlla.', text: 'Health Score e le tue regole IDS.' },
        { lead: 'Consegna.', text: 'Esporta il rapporto di consegna, o i problemi in BCF per il tuo strumento di coordinamento.' },
      ],
      image: { file: 'clash-detection-coordination-report.jpg', alt: 'Rapporto di coordinamento esportato dal visualizzatore', caption: 'Un rapporto di coordinamento, esportato con un clic.' },
      close: [
        'Tutto gira nel tuo browser. I tuoi file non vengono caricati, a meno che tu non lo scelga.',
        'Pro è in accesso anticipato e non è in vendita. Ti scrivo una volta quando apre, con le condizioni da fondatore.',
      ],
      ps: 'P.S. Cosa ti farebbe pagare per questo domani? Basta una frase.',
    },
    welcome: {
      subject: 'Sei dentro. Ecco cosa ricorda.',
      pre: 'Cosa fa oggi il tuo account, senza giri di parole, e da dove partire.',
      open: [
        'Grazie per aver fatto l’accesso e prenotato Pro. Sei tra i primi, e lo dico alla lettera.',
        'Voglio essere chiaro su cosa fa oggi l’account, perché quasi nessuna email di questo tipo lo è.',
        'Conserva ciò che scegli di conservare: profili di regole e certificati. E ora ogni progetto ha il suo storico dell’Health Score nel tuo account, che ti segue su qualsiasi dispositivo. Lo storico conserva solo i punteggi; i tuoi file non vengono caricati, a meno che tu non lo scelga.',
      ],
      photo: { file: 'joel-kibune.jpg', caption: 'Kibune, Kyoto, gennaio 2025. Certe salite vanno fatte piano.' },
      stepsTitle: 'Da dove partirei:',
      steps: [
        { lead: 'Prendi il tuo punto di partenza.', text: 'Apri un modello, lascia finire il validatore e annota l’Health Score.', link: { label: 'Valida un modello', path: '/' } },
        { lead: 'Scrivi le tue regole una volta.', text: 'Un pacchetto (IDS, punteggio minimo, nome file) per la prossima consegna.', link: { label: 'Definisci il pacchetto', path: '/delivery' } },
        { lead: 'Oppure guardiamo insieme.', text: '15 minuti, il tuo modello vero, il mio schermo.', link: { label: 'Prenota una chiamata', path: '/call' } },
      ],
      image: { file: 'ifc-model-checker-open-ifc-file-health-score.jpg', alt: 'Un IFC aperto nel visualizzatore con il suo Health Score', caption: 'Il tuo primo punteggio non è né buono né cattivo. È la linea da cui migliori.' },
      close: [
        'Tutto questo gira nel tuo browser. I tuoi file non vengono caricati, a meno che tu non lo scelga.',
        'Pro è riservato per te; i pagamenti non sono aperti. Ti scrivo una volta quando lo saranno, con le condizioni da fondatore. Nient’altro fino ad allora.',
      ],
      ps: 'P.S. Per cosa controlli i modelli? Rispondi con una riga e ti dico cosa configurerei per primo.',
    },
    other: {
      subject: 'Ricevuto. Una cosa da provare.',
      pre: 'Mentre quello che hai chiesto non è pronto.',
      open: [
        'Ricevuto, grazie per aver lasciato la tua email.',
        'Quello che hai chiesto non è ancora pronto. Invece di farti aspettare a mani vuote, ecco cosa funziona già, gratis.',
      ],
      stepsTitle: 'Due minuti:',
      steps: [
        { lead: 'Apri il tuo IFC.', text: 'Della dimensione che il tuo portatile regge.', link: { label: 'Apri il visualizzatore', path: '/' } },
        { lead: 'Leggi la lista, non il numero.', text: 'Quali regole falliscono, e su quanti elementi.' },
        { lead: 'Portalo con te.', text: 'Esporta il rapporto, o i problemi in BCF.' },
      ],
      image: { file: 'ifc-validation-errors-list-fix-guide.jpg', alt: 'Elenco dei problemi di un IFC con come correggere ciascuno', caption: 'Ogni problema arriva con come correggerlo nel tuo software.' },
      close: [
        'Tutto gira nel tuo browser. I tuoi file non vengono caricati, a meno che tu non lo scelga.',
        'Ti scrivo una volta quando quello che hai chiesto sarà pronto.',
      ],
      ps: 'P.S. Cosa volevi fare con il tuo modello? Una risposta sincera mi aiuta più di quanto pensi.',
    },
    signin_welcome: {
      subject: 'Il tuo account, e cosa conserva',
      pre: 'Cosa si salva oggi, senza giri di parole, e tre primi passi.',
      open: [
        'Grazie per aver fatto l’accesso. Sono Joel, quello che costruisce tutto questo.',
        'Voglio essere chiaro su cosa fa oggi l’account.',
        'Conserva lo storico dell’Health Score di ogni progetto, e quello storico ti segue su qualsiasi dispositivo. Anche profili di regole e certificati.',
        'Lo storico conserva solo i punteggi; i tuoi file non vengono caricati, a meno che tu non lo scelga. I modelli si aprono ancora nel tuo browser.',
      ],
      stepsTitle: 'Da dove partirei:',
      steps: [
        { lead: 'Prendi il tuo punto di partenza.', text: 'Apri un modello, lascia finire il validatore e annota l’Health Score.', link: { label: 'Valida un modello', path: '/' } },
        { lead: 'Salva un profilo di regole.', text: 'Tieni le regole che contano per il tuo cliente, così il prossimo controllo parte da lì.' },
        { lead: 'Controlla una consegna prima che arrivi.', text: 'Un pacchetto (IDS, punteggio minimo, nome file) per la prossima consegna.', link: { label: 'Definisci il pacchetto', path: '/delivery' } },
      ],
      image: { file: 'screens/proof/certificate-crop.jpg', alt: 'Rapporto di qualità verificabile di un modello IFC', caption: 'Il certificato di un controllo. Una delle cose che il tuo account conserva.' },
      close: [
        'Tutto questo è gratis e gira nel tuo browser.',
        'Apri lo stesso progetto su un altro computer e i punteggi precedenti sono lì. Niente da configurare.',
      ],
      ps: 'P.S. Cosa ti ha fatto entrare oggi? Basta una riga, e mi dice cosa costruire dopo.',
    },
    first_upload: {
      subject: 'Il tuo primo punteggio, e cosa fare ora',
      pre: 'Leggere l’Health Score in due minuti, e le tre correzioni da fare prima.',
      open: [
        'Hai appena validato il tuo primo modello qui. Grazie per averlo provato su un file vero.',
        'Il numero in alto è un riassunto, non un voto. Viene da 45 regole che sono girate sul tuo modello, nel tuo browser.',
        'La parte utile è sotto: quali regole falliscono, e su quanti elementi.',
      ],
      stepsTitle: 'Due minuti, oggi:',
      steps: [
        { lead: 'Ordina per elementi coinvolti.', text: 'Non per gravità. La regola che tocca 800 elementi conta più di quella che ne tocca 3.' },
        { lead: 'Clicca su un problema.', text: 'Si illumina sul modello e vedi dove si trova.' },
        { lead: 'Correggi le prime tre.', text: 'Nel software di origine; ogni regola spiega come. Poi esporta e rilancia.', link: { label: 'Valida di nuovo', path: '/' } },
      ],
      image: { file: 'ifc-model-checker-health-score-issue-in-3d.jpg', alt: 'Health Score con un problema evidenziato sul modello', caption: 'Clicchi su un problema e si illumina sul modello. Cattura reale.' },
      close: [
        'Rilancia dopo le correzioni e confronta i due punteggi. Quella differenza è ciò che puoi mostrare a un cliente.',
        'Il controllo non carica il file, e non lo farà nemmeno al secondo giro.',
      ],
      ps: 'P.S. Quale regola è fallita sul maggior numero di elementi? Dimmelo e ti spiego come la correggerei nel tuo software.',
    },
    performance_tips: {
      subject: 'Modello pesante? Tre impostazioni utili',
      pre: 'Cosa apre oggi la maggior parte degli IFC grandi nel browser.',
      open: [
        'Il tuo modello sembrava in difficoltà. È il browser che resta senza memoria, non un tuo errore.',
        'Una scheda ha una memoria fissa, e un IFC grande ne chiede tanta.',
        'Ecco cosa apre oggi la maggior parte dei modelli pesanti.',
      ],
      stepsTitle: 'Tre impostazioni, due minuti:',
      steps: [
        { lead: 'Prestazioni, non Qualità.', text: 'L’occlusione ambientale e i bordi consumano memoria che serve al modello.', link: { label: 'Apri il visualizzatore', path: '/' } },
        { lead: 'Nascondi categorie intere.', text: 'Spazi, arredi, annotazioni. Ciò che è nascosto smette di costare.' },
        { lead: 'Salta il 3D.', text: 'Se ti servono i dati, «Valida senza 3D» ti dà l’Health Score e tutti i problemi senza caricare la geometria.' },
      ],
      image: { file: 'ifc-model-checker-missing-material-selected.jpg', alt: 'Validare un IFC nel browser senza caricarlo', caption: 'Tutto gira sul tuo computer. È il motivo, e il limite.' },
      close: [
        'La maggior parte dei caricamenti falliti che vediamo sono file oltre i 300 MB. Per quelli, chiudi le altre schede, usa un browser desktop o esporta il modello diviso per disciplina o per piano.',
        'Sto costruendo un modo per aprire file di diverse centinaia di MB su un portatile normale. Non è pronto, e non lo venderò prima che lo sia.',
      ],
      ps: 'P.S. Quanto pesava il file, e quale software l’ha esportato? Provo prima i casi reali.',
    },
    error_tips: {
      subject: 'Tanti errori? Parti dal più grande',
      pre: 'Ordina per elementi coinvolti, segui la guida del tuo software, sistema i nomi in un colpo.',
      open: [
        'Il tuo ultimo controllo ha mostrato una lunga lista di problemi. Sembra peggio di quello che è.',
        'Una lista lunga di solito è una manciata di regole ripetute su tanti elementi. Correggi la regola una volta nel software di origine e spariscono centinaia di righe.',
      ],
      stepsTitle: 'In quest’ordine:',
      steps: [
        { lead: 'Ordina per elementi coinvolti.', text: 'Le prime tre regole sono dove il tuo tempo rende.', link: { label: 'Apri il validatore', path: '/' } },
        { lead: 'Segui la guida del tuo software.', text: 'Ogni regola spiega la correzione per il software da cui viene il modello: Revit, Archicad, Tekla e altri.' },
        { lead: '«Correggi» per i nomi.', text: 'Nomi vuoti o duplicati si sistemano con un clic, senza toccare il modello di origine.' },
      ],
      image: { file: 'ifc-validation-errors-how-to-fix-per-tool.jpg', alt: 'Problema di validazione IFC con la correzione per ogni software', caption: 'La correzione, scritta per il software da cui viene il modello.' },
      close: [
        'Poi esporta di nuovo e rilancia il controllo, per vedere cosa si è mosso.',
        'Tutto gira nel tuo browser. Il controllo non carica il file.',
      ],
      ps: 'P.S. Quale regola aveva più elementi? Rispondi con il nome e il tuo software, e ci guardo.',
    },
    checkout_abandoned: {
      subject: 'Ti sei fermato al pagamento. Va bene.',
      pre: 'Nessuna pressione. Cosa avresti, e una linea aperta per i dubbi.',
      open: [
        'Hai iniziato a pagare e ti sei fermato. Qui niente conto alla rovescia e niente trucchi con gli sconti.',
        'Preferisco sapere perché. Forse il prezzo, forse un dubbio su cosa è incluso, forse semplicemente non oggi. Sono tutte buone risposte.',
      ],
      stepsTitle: 'Se ti aiuta a decidere:',
      steps: [
        { lead: 'Guarda cosa è incluso.', text: 'La pagina dei prezzi dice cosa è pronto e cosa è ancora segnato come in arrivo.', link: { label: 'Vedi i piani', path: '@pricing' } },
        { lead: 'Tieni la parte gratuita.', text: 'Visualizzatore, Health Score, IDS e BCF restano gratis, con o senza piano.' },
        { lead: 'Chiedimi.', text: 'Rispondi con il dubbio. Rispondo io.' },
      ],
      image: { file: 'delivery-control-report-html.jpg', alt: 'Rapporto di consegna generato nel visualizzatore', caption: 'Un rapporto di consegna dalla versione che funziona. I piani a pagamento partono da qui.' },
      close: [
        'Non è stato addebitato nulla.',
        'È l’unica email su questo. Non ti inseguirò.',
      ],
      ps: 'P.S. Cosa ti ha frenato? Basta una parola: prezzo, dubbio o momento.',
    },
    purchase_receipt: {
      subject: 'Grazie. Ecco cosa si sblocca.',
      pre: 'Cosa aggiunge il tuo piano, come avere la fattura e come trovarmi.',
      open: [
        'Grazie. Stai pagando uno strumento costruito da una sola persona, quasi sempre di notte, e non lo prendo alla leggera.',
        'Ecco cosa cambia da oggi, e come avere le carte.',
      ],
      stepsTitle: 'Tre cose da sapere:',
      steps: [
        { lead: 'Cosa si sblocca.', text: 'Il tuo piano compare nel tuo account. Ciò che è segnato come accesso anticipato è attivo; ciò che è segnato come in arrivo arriva man mano che viene costruito.', link: { label: 'Apri il visualizzatore', path: '/' } },
        { lead: 'La tua fattura.', text: 'Rispondi con ragione sociale, indirizzo e partita IVA, e te la mando.' },
        { lead: 'Se qualcosa non funziona.', text: 'Rispondi e dimmelo. Quello che hai pagato si sistema per primo.' },
      ],
      image: { file: 'ifc-validation-report-export-formats.jpg', alt: 'Formati di esportazione dei rapporti nel visualizzatore', caption: 'Rapporti che puoi consegnare. Cattura reale.' },
      close: [
        'La parte gratuita resta gratuita. Il tuo piano aggiunge; non toglie nulla.',
        'Se un giorno vuoi disdire, rispondi a questa email. Niente moduli.',
      ],
      ps: 'P.S. Cosa ti ha fatto decidere di pagare? La tua risposta decide cosa costruisco dopo.',
    },
    payments_open: {
      subject: 'I piani a pagamento sono aperti',
      pre: 'I prezzi, le condizioni da fondatore e niente da fare da parte tua.',
      open: [
        'Tempo fa mi hai chiesto di scriverti quando i piani a pagamento avrebbero aperto. Ora sono aperti.',
        'Questa è l’unica email che ti avevo promesso. Non segue nessuna sequenza.',
      ],
      stepsTitle: 'Cosa c’è:',
      steps: [
        { lead: 'Pro, {{price.pro.monthly}} al mese.', text: 'Per una persona. Oppure {{price.pro.yearly}} all’anno, cioè {{price.pro.perMonthYearly}} al mese.' },
        { lead: 'Progetto, {{price.project.monthly}} al mese.', text: 'Per tutta l’azienda: tutti i progetti e 5 postazioni inclusi, subappaltatori gratis. {{price.project.perMonthYearly}} al mese con l’annuale.' },
        { lead: 'Condizioni da fondatore.', text: 'I primi 10 clienti di Progetto o Organizzazione hanno il 30 % di sconto per 12 mesi.', link: { label: 'Vedi i piani', path: '@pricing' } },
      ],
      image: { file: 'delivery-control-receiver-summary.jpg', alt: 'Tabella riepilogativa con quattro file IFC, il loro Health Score, gli esiti su IDS e nome file e i pulsanti accetta e respingi', caption: 'Quattro invii rispetto a un solo pacchetto: uno lo rispetta, due falliscono l’IDS, uno fallisce il nome file.' },
      close: [
        'Il visualizzatore, l’Health Score, IDS e BCF restano gratis. Niente finisce dietro un paywall.',
        'Se niente di questo fa per te, ignora questa email. Non te ne scriverò più.',
      ],
      ps: 'P.S. Se sei indeciso, qual è l’unica cosa che manca? Rispondi e dimmelo.',
    },
  },
}

export default it
