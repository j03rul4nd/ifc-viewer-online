import type { BlogPost } from '../blog-posts'
import { buildLivingModelPosts, type LivingModelsText } from '../blog-living-models-en'

const IT: LivingModelsText = {
  lang: 'it',
  category: 'Gemelli digitali',
  posts: [
    {
      title: 'Modello BIM di una galleria: ventilatori, luci e sensori al lavoro',
      seoTitle: 'Galleria in BIM: ventilazione e sensori',
      seoDescription: 'Sei file IFC di una galleria che lavorano insieme: i sensori sentono l’aria viziata e i ventilatori partono. Aprila nel browser.',
      excerpt: 'Una galleria stradale è una macchina. Ne abbiamo divisa una in sei file IFC, collegato i sensori ai ventilatori e fatto passare una giornata simulata, dalla coda del mattino al fumo nella piazzola.',
      heroAlt: 'Interno di una galleria stradale in IFC, con ventilatori blu in funzione sotto la volta, lampade, cartelli e un sensore con la sua lettura',
      keywords: ['galleria BIM', 'modello BIM galleria', 'ventilazione galleria', 'ventilazione longitudinale galleria', 'ventilatori a getto galleria', 'gemello digitale galleria', 'IfcSensor', 'IfcFan', 'BIM IoT'],
      faqs: [
        { q: 'Un file IFC può contenere le letture dei sensori?', a: 'Può contenerne lo storico. Le letture dal vivo è meglio tenerle fuori e collegarle al sensore con il suo GlobalId. Il file dice quale sensore è e dove si trova; la fonte dice che cosa legge adesso.' },
        { q: 'Che classe IFC ha un ventilatore a getto?', a: 'IfcFan. Nel nostro file è di tipo TUBEAXIAL, e il gruppo di proprietà Pset_FanTypeCommon contiene portata, velocità e potenza.' },
        { q: 'Un file per tutta la galleria o uno per disciplina?', a: 'Uno per disciplina, tutti con la stessa conversione cartografica. Ogni studio risponde del proprio file e tutti vanno a posto quando li apri insieme.' },
        { q: 'I valori sono di una galleria reale?', a: 'No. La galleria, il traffico, i limiti e i carichi sono inventati. Il tracciato della strada e la montagna sono reali.' },
      ],
      refNotes: ['La relazione che unisce due porte: qui, un sensore al suo controllore e il controllore a un ventilatore.', 'La classe per la registrazione di come qualcosa ha funzionato nel tempo, misurata o simulata.', 'Il tracciato della strada e i dintorni, dei loro collaboratori (ODbL).'],
      intro: [
        'Una galleria stradale è una macchina. Quando l’aria peggiora, i sensori avvisano un controllore, il controllore avvia i ventilatori e i ventilatori spingono fuori l’aria. Quasi tutti i modelli di gallerie mostrano solo le pareti.',
        'Questo mostra la macchina. Struttura, strada, impianto elettrico, ventilazione, sicurezza e drenaggio sono sei file IFC, e una giornata simulata li attraversa in quattro minuti.',
      ],
      open: ['Puoi ', 'aprire la galleria al lavoro', ' nel browser, senza account. La giornata è simulata e la galleria è inventata; la montagna intorno è reale.'],
      takeaways: [
        'Ogni valore appartiene a un oggetto: la lettura al suo sensore, la marcia al suo ventilatore, il carico al trasformatore.',
        'L’IFC dice che cosa è collegato a che cosa. Il valore dal vivo resta fuori e si unisce con il GlobalId.',
        'Le 136 lampade della galleria insieme consumano meno di metà di un solo ventilatore.',
        'Puoi mettere le tue letture sul tuo modello allo stesso modo.',
      ],
      parts: [
        {
          h: 'Sei file, una galleria',
          p: ['Nessuno consegna una galleria in un pezzo solo. Ogni disciplina consegna il suo file, e la macchina funziona solo se vanno d’accordo. I nostri sono 340 metri dello stesso tubo, con la stessa conversione cartografica.'],
          table: {
            headers: ['File', 'Che cosa contiene', 'Elementi'],
            rows: [
              ['Struttura', 'Rivestimento, muro frontale, porte, ringhiere e bulloni dei pannelli', '91'],
              ['Strada', 'Pavimentazione, cordoli, segnaletica e cartelli', '94'],
              ['Impianto elettrico', '184 lampade, 9 quadri, un trasformatore, passerelle e tubi', '471'],
              ['Ventilazione', '10 ventilatori a getto, 16 sensori, 4 serrande fumi, una condotta e un controllore', '52'],
              ['Sicurezza', 'Rete antincendio, idranti, segnali di corsia, telecamere e punti di emergenza', '128'],
              ['Drenaggio', 'Caditoie, pozzetti e tubazioni', '71'],
            ],
          },
        },
        {
          h: 'L’aria: chi se ne accorge e chi agisce',
          p: [
            'Sulla parete ci sono quattro gruppi di sensori. Ognuno misura monossido di carbonio, biossido di azoto, visibilità e velocità dell’aria. Il traffico peggiora l’aria mano a mano che entra, quindi l’ultimo gruppo legge più del primo.',
            ['Nel file non sono scatole isolate. Ogni sensore ha una porta ', 'unita a una porta del controllore', ', e il controllore è unito ai dieci ventilatori e alle quattro serrande. Trenta segnali in tutto. Se selezioni un ventilatore, puoi sapere chi gli dà ordini.'],
          ],
        },
        {
          h: 'Una coda alle otto del mattino',
          p: ['È la parte da guardare. L’orologio parte da mezzanotte e un’ora dura dieci secondi.'],
          steps: [
            { title: 'Il traffico rallenta', body: 'Poco prima delle otto le auto vanno a passo d’uomo. I segnali di corsia diventano ambra. Un’auto lenta resta di più nel tubo e sporca di più l’aria.' },
            { title: 'I sensori salgono, uno dopo l’altro', body: 'Quello all’imbocco resta verde. Più dentro diventano ambra, e il più profondo rosso. La lettura galleggia accanto a ciascuno.' },
            { title: 'I ventilatori rispondono a gradini', body: 'Prima quattro, poi sei, e tutti e dieci quando non basta. In funzione sono blu, e con loro sale la velocità dell’aria.' },
            { title: 'Il controllore aspetta', body: 'Quando l’aria torna buona, i ventilatori non si fermano subito. Altrimenti si accenderebbero e spegnerebbero tutta la mattina.' },
          ],
        },
        {
          h: 'Dove va l’energia',
          p: [
            'Il trasformatore porta la somma di tutto il resto, e puoi controllarla. Nel file una lampada della galleria consuma 60 watt e ce ne sono 136: 8,2 kilowatt a piena luce. Un ventilatore consuma 22 kilowatt e ce ne sono dieci: 220.',
            'Quindi non sono le lampade a decidere la taglia di questo trasformatore. Sono i ventilatori, nei pochi momenti della giornata in cui girano tutti. Un elenco di apparecchi direbbe lo stesso, ma qui lo vedi succedere.',
            'Le lampade hanno la loro giornata. Vicino all’imbocco seguono la luce di fuori, così l’occhio si abitua al buio. Più dentro non serve.',
          ],
        },
        {
          h: 'Le due e mezza: fumo nella piazzola',
          p: ['Un furgone si ferma con del fumo dal motore. Ora quattro file devono andare d’accordo nello stesso momento.'],
          list: [
            'Ventilazione: girano tutti e dieci i ventilatori e si aprono le serrande sopra la piazzola.',
            'Sicurezza: le corsie chiudono e i cartelli dei punti di emergenza si accendono in verde.',
            'Impianto elettrico: ogni lampada va al massimo, a qualunque ora.',
            'Struttura: le porte sono dove dicono i cartelli. Meglio controllarlo prima che qualcuno la costruisca.',
          ],
          after: 'È uno schema dell’idea, non uno studio antincendio. Mostra quali oggetti devono reagire, non se il fumo se ne andrebbe.',
        },
        {
          h: 'Quale oggetto porta quale valore',
          p: ['I gruppi di proprietà sono quelli dello standard, quindi anche un altro programma può leggerli.'],
          table: {
            headers: ['Oggetto', 'Classe', 'Fisso, nel file', 'Cambia durante il giorno'],
            rows: [
              ['Ventilatore', 'IfcFan', 'Portata, velocità e potenza', 'In funzione o fermo'],
              ['Sensori dell’aria', 'IfcSensor', 'Che cosa misura e dove si trova', 'La lettura'],
              ['Controllore', 'IfcController', 'I suoi tre limiti, inventati', 'Livello da 0 a 3'],
              ['Serranda fumi', 'IfcDamper', 'Quando si apre', 'Aperta o chiusa'],
              ['Lampada', 'IfcLightFixture', 'Watt', 'Quota di piena luce'],
              ['Trasformatore', 'IfcTransformer', 'Tensioni e potenza, 400 kVA', 'Carico'],
            ],
          },
          after: ['Lo standard ha anche una classe per ', 'la registrazione di un funzionamento nel tempo', '. Il nostro visualizzatore non la legge ancora, perciò i valori che cambiano arrivano da fuori del file.'],
        },
        {
          h: 'Fallo con i tuoi sensori',
          p: ['Servono una fonte, una regola e un elemento. Per farlo il visualizzatore non manda il tuo modello da nessuna parte.'],
          steps: [
            { title: 'Apri il tuo IFC', body: 'I tuoi sensori dovrebbero avere una classe e un nome. Se sono tutti IfcBuildingElementProxy, puoi comunque sceglierli a mano.' },
            { title: 'Aggiungi la fonte', body: 'Un indirizzo che risponde con le tue letture in JSON o CSV, oppure un server MQTT. Indica ogni quanto chiedere.' },
            { title: 'Unisci una lettura a un elemento', body: 'Scegli il dispositivo nella fonte e l’elemento nel modello.' },
            { title: 'Scrivi la regola', body: 'Per esempio: sopra questo valore, ambra. Da quel momento il colore cambia da solo, e la lettura può galleggiare accanto all’elemento.' },
          ],
        },
      ],
      shots: [
        { alt: 'Interno della galleria IFC di notte, con lampade sotto la volta e sensori verdi', caption: 'Mezzanotte in galleria. Poco traffico, aria buona, luce bassa. Valori simulati.' },
        { alt: 'Sensori sulla parete della galleria con la lettura accanto: 14 ppm in verde vicino all’imbocco, 26 ppm in ambra più all’interno', caption: 'I sensori durante la coda, ognuno con la sua lettura. Valori simulati su apparecchi inventati.' },
        { alt: 'Ventilatori blu sotto la volta della galleria IFC mentre i segnali di corsia ambra indicano traffico lento', caption: 'I ventilatori in funzione sono blu. Valori simulati.' },
        { alt: 'Trasformatore e quadri della galleria IFC nella loro stanza accanto al tubo, con il carico che galleggia sopra', caption: 'La stanza del trasformatore. Il carico è la somma di lampade, ventilatori e resto. Valori simulati.' },
        { alt: 'Piazzola della galleria IFC con le serrande fumi aperte in ambra e i cartelli di emergenza accesi in verde', caption: 'Fumo nella piazzola: serrande aperte, corsie chiuse, cartelli accesi. Uno schema dell’idea, non uno studio antincendio.' },
      ],
      honest: { title: 'Una galleria inventata e una giornata inventata', text: 'Sotto questo passo c’è una galleria, e non è questa. La nostra l’abbiamo disegnata con misure usuali, inventando traffico, limiti e carichi. Non usare nessuno di questi numeri in un progetto.' },
      limitsH: 'Che cosa non fa',
      limits: [
        'Non è uno studio di ventilazione. L’aria è una somma semplice per quattro tratti di tubo.',
        'I ventilatori cambiano colore, ma non girano.',
        'Il visualizzatore mostra letture. Non manda ordini a nessun apparecchio.',
      ],
      toolWhy: 'Apri la tua galleria, o uno dei suoi file. Gratis e senza caricare nulla.',
    },
    {
      title: 'Treni dal vivo in una stazione IFC: Tokyo sotto la strada',
      seoTitle: 'Stazione in BIM con i treni di Tokyo dal vivo',
      seoDescription: 'Una stazione IFC sotto una strada di Tokyo, con treni che seguono quelli veri. Che cosa è dal vivo, che cosa è calcolato e come reagiscono i binari.',
      excerpt: 'Abbiamo aperto una strada di Shinjuku e messo sotto una stazione IFC. I treni ai binari seguono quelli veri, grazie ai dati aperti, e pavimento e schermi reagiscono quando ne arriva uno.',
      heroAlt: 'Una strada di Shinjuku aperta sul modello IFC di una stazione, con un treno in banchina e le torri sopra',
      keywords: ['BIM ferroviario', 'modello BIM stazione', 'gemello digitale ferrovia', 'mappa metro Tokyo 3D', 'treni Tokyo tempo reale', 'mappa treni dal vivo', 'stazione IFC', 'ODPT'],
      faqs: [
        { q: 'I treni sono esattamente dove li vedo?', a: 'Non al metro. La fonte dice in quale stazione si trova un treno, o tra quali due. Il visualizzatore calcola il movimento nel mezzo, con il treno che accelera e frena come fanno i treni.' },
        { q: 'Perché la stazione è vuota?', a: 'Forse a Tokyo è notte e la metropolitana è chiusa. Premi il pulsante che riproduce la mattina registrata. L’etichetta dice allora che è una registrazione, e di quale giorno.' },
        { q: 'Serve una chiave per i dati?', a: 'Per questa fonte di Toei no. Altri operatori giapponesi chiedono prima di registrarsi.' },
        { q: 'È la stazione vera?', a: 'Il luogo, i binari e le banchine vengono dalla mappa. Le stanze e le profondità sono valori tipici, disegnati da noi. Non è un rilievo.' },
      ],
      refNotes: ['In quale stazione si trova ogni treno, o tra quali due. CC BY 4.0.', 'Strade, binari, banchine ed edifici, dei loro collaboratori (ODbL).'],
      intro: [
        'I treni di questa stazione seguono quelli veri. Toei pubblica dove si trova ogni treno della sua metropolitana, e il visualizzatore lo muove lungo la banchina del nostro modello IFC.',
        'Sopra c’è una strada di Shinjuku, ai piedi delle torri del Governo metropolitano. L’abbiamo aperta perché tu possa guardare dentro.',
      ],
      open: ['Puoi ', 'aprire la stazione e aspettare un treno', '. Funziona nel browser, senza account.'],
      takeaways: [
        'Basta una riga di dati aperti per muovere un treno dentro un edificio.',
        'La fonte dà una stazione o un tratto. Il movimento nel mezzo è calcolato, e lo diciamo.',
        'Pavimento e schermi sono oggetti IFC, quindi una regola può farli reagire a un treno.',
        'Quando Tokyo dorme puoi riprodurre una mattina registrata, con la sua data sullo schermo.',
      ],
      parts: [
        {
          h: 'Una stazione è un edificio sotto una strada',
          p: [
            'In quasi tutte le mappe una stazione della metropolitana è un punto con un nome. Qui ha quattro livelli: la strada, i corridoi, l’atrio e le banchine. Il modello ha circa 1.300 oggetti, dai tornelli agli ascensori.',
            'Il suolo si apre solo dove c’è la stazione, così non perdi mai di vista la strada. È la parte utile per chi progetta sottoterra: vedi che cosa hai sopra.',
          ],
        },
        {
          h: 'Che cosa è dal vivo e che cosa è calcolato',
          p: [['Ogni 30 secondi il visualizzatore interroga ', 'la fonte aperta di Toei', '. Sullo schermo si incontrano informazioni di tipo diverso, e non sono tutte ugualmente sicure.']],
          table: {
            headers: ['Che cosa vedi', 'Da dove viene'],
            rows: [
              ['Quali treni circolano, su quale linea e in che direzione', 'Dal vivo, dalla fonte'],
              ['Quanto ritardo ha un treno', 'Dal vivo, dalla fonte'],
              ['In quale stazione è, o tra quali due', 'Dal vivo, dalla fonte'],
              ['Il suo punto sul binario tra due stazioni', 'Calcolato dal visualizzatore'],
              ['La banchina che usa', 'Dedotta dalla direzione e dai binari della mappa'],
              ['La profondità dei binari e la forma delle stanze', 'Valore dimostrativo, tipico'],
            ],
          },
        },
        {
          h: 'La stazione risponde',
          p: ['Vedere passare un treno è piacevole. Diventa utile quando l’edificio lo sa. Perciò abbiamo unito il pavimento tattile e gli schermi delle partenze di ogni banchina al binario accanto.'],
          list: [
            'Arancione: sta arrivando un treno a questa banchina.',
            'Verde: c’è un treno fermo qui.',
            'Senza colore: il binario è libero.',
          ],
          after: 'In un tuo progetto potrebbe essere l’ascensore che serve quella banchina, la ventilazione dell’atrio o il turno delle pulizie. La regola è la stessa.',
        },
        {
          h: 'Quando Tokyo dorme',
          p: ['Di notte la metropolitana chiude, e una stazione vuota non spiega nulla. Così abbiamo registrato una mattina, quella di lunedì 28 dicembre 2026, e puoi riprodurla quando vuoi. Conserva la sua ora e la sua data, e l’etichetta dice Registrato. Non si spaccia mai per diretta.'],
        },
        {
          h: 'Fallo con la tua stazione',
          p: [['Questo articolo non spiega la fonte dei dati. Per quello leggi ', 'come abbiamo collegato i dati dei trasporti di Tokyo', '. Con il tuo modello i passi sono quattro:']],
          steps: [
            { title: 'Metti la stazione al suo posto', body: 'Con la sua conversione cartografica, o a mano. I binari della mappa dovrebbero correre lungo le tue banchine.' },
            { title: 'Accendi i treni', body: 'Scegli una fonte dal vivo se c’è per la tua città. Se non c’è, sui binari della mappa circolano treni simulati, e l’etichetta lo dice.' },
            { title: 'Dai ai binari la loro quota', body: 'Una mappa non sa quanto è profondo un binario. Il tuo modello sì.' },
            { title: 'Unisci una banchina al suo binario', body: 'Scegli gli elementi che devono reagire e il colore di ogni stato.' },
          ],
        },
      ],
      shots: [
        { alt: 'Shinjuku dall’alto, con il suolo aperto sopra una stazione IFC e le torri intorno', caption: 'La stazione sotto la sua strada. Luogo e contorni dalla mappa; stanze e profondità sono valori tipici.' },
        { alt: 'Banchina della stazione IFC con un treno della metropolitana fermo accanto', caption: 'In banchina. Il treno segue uno vero; la stazione è il nostro modello.' },
        { alt: 'Pavimento tattile e schermi delle partenze della banchina IFC in arancione mentre si avvicina un treno', caption: 'Arancione: sta arrivando un treno a questa banchina.' },
        { alt: 'La stessa banchina con pavimento e schermi in verde e un treno fermo', caption: 'Verde: il treno è qui.' },
        { alt: 'La stessa stazione durante la mattina registrata, con l’etichetta che lo dice', caption: 'La mattina registrata del 28 dicembre 2026, con la sua etichetta.' },
      ],
      honest: { title: 'Dati aperti, modello nostro', text: 'Toei e ODPT pubblicano i dati dei treni e non hanno nulla a che fare con questa pagina. La stazione è una dimostrazione disegnata sui binari della mappa. Non usarla per orientarti né per prendere un treno.' },
      limitsH: 'Che cosa non fa',
      limits: [
        'Non è un orario. Per il tuo viaggio usa il servizio dell’operatore.',
        'Mostra solo i treni pubblicati da Toei. A Shinjuku circolano anche altre compagnie.',
        'Non dice quante persone ci sono a bordo. La fonte che usiamo non lo fornisce.',
      ],
      toolWhy: 'Apri l’IFC della tua stazione o del tuo edificio. Gratis e senza caricare nulla.',
    },
  ],
}

export const LIVING_MODEL_POSTS_IT: BlogPost[] = buildLivingModelPosts(IT)
