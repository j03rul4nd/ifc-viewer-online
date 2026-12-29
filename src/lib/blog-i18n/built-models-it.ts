import type { BlogPost } from '../blog-posts'
import { buildBuiltModelPosts, type BuiltModelsText } from '../blog-built-models-en'

const IT: BuiltModelsText = {
  lang: 'it',
  category: 'Strumenti e confronti',
  posts: [
    {
      title: 'Modello BIM di un ponte: una passerella a Kyoto da aprire e smontare',
      seoTitle: 'Modello BIM di un ponte in IFC da scaricare',
      seoDescription: 'Una passerella completa in IFC 4.3: pali, appoggi, travi, impalcato e parapetti. Aprila sul fiume Kamo nel browser, smontala e scaricala.',
      excerpt: 'Kyoto annunciò qui una passerella e poi disse di no. Ne abbiamo disegnata un’altra, inventata, per vedere due cose: come si ordina un ponte in IFC e che cosa fa un ponte a una veduta.',
      heroAlt: 'Modello IFC di una sottile passerella in acciaio sul fiume Kamo a Kyoto, con le colline dietro e tetti di tegole davanti',
      keywords: ['modello bim ponte', 'ponti bim', 'ifc ponte', 'ifc 4.3 ponte', 'file ifc di esempio', 'IfcBridge', 'IfcBridgePart', 'passerella pedonale 3d', 'bim infrastrutture'],
      faqs: [
        { q: 'Quale versione di IFC serve per un ponte?', a: 'IFC 4.3. Contiene IfcBridge e le sue parti. I file IFC2x3 o IFC4 di solito tengono un ponte come edificio o come oggetti generici.' },
        { q: 'Che differenza c’è tra IfcBridge e IfcBridgePart?', a: 'IfcBridge è l’opera intera. IfcBridgePart la divide: fondazioni, spalle, pile, sovrastruttura e impalcato. Travi, solette e parapetti appartengono a una parte.' },
        { q: 'Dove posso scaricare un ponte IFC di esempio?', a: 'Qui: apri la scena e scarica il file, circa 4 MB. Anche buildingSMART pubblica ponti di esempio su GitHub.' },
        { q: 'È il ponte previsto a Kyoto negli anni Novanta?', a: 'No. È un ponte inventato in un luogo pubblico e non copia quel progetto.' },
      ],
      refNotes: ['Come la città annunciò qui una passerella nel 1996 e la ritirò nel 1998.', 'I nomi che può avere una parte di ponte: spalla, impalcato, fondazione, pila, sovrastruttura e altri.', 'Fiume, sentieri, strade ed edifici, dei suoi collaboratori (ODbL).'],
      intro: [
        'Un modello di ponte in IFC è un IfcBridge diviso in parti: fondazioni, spalle, pile, sovrastruttura e impalcato. Ogni parte contiene le sue travi, i suoi appoggi, le solette e i parapetti.',
        'Eccone uno completo, sul fiume Kamo a Kyoto. È inventato. Il fiume, le strade e le case intorno vengono dalla mappa.',
      ],
      open: ['Puoi ', 'aprire la passerella sul fiume', ' nel browser, senza account, e scaricare il file.'],
      takeaways: [
        'Un ponte non ha piani. Il suo albero va per parti, dalle fondazioni all’impalcato.',
        'Più della metà del calcestruzzo sta nelle fondazioni, dove nessuno lo vedrà.',
        'Il file risponde alle domande di quantità. La mappa risponde a quelle sul luogo.',
        'Anche ciò che nessuno ha calcolato è scritto nel file.',
      ],
      parts: [
        {
          h: 'Il ponte a cui Kyoto disse di no',
          p: [
            ['Nel 1996 il sindaco di Kyoto annunciò una passerella in questo punto, ispirata al Pont des Arts di Parigi. Molti si opposero: alla copia, alla vista perduta sulle colline, a più gente nei vicoli stretti. Il piano ', 'fu ritirato nel 1998', '.'],
            'Non prendiamo parte, e il nostro ponte non è quel progetto. Ma la domanda è buona. Che cosa farebbe un ponte a questa veduta? Un disegno su carta bianca non può rispondere. Un modello messo al suo posto almeno la mostra, e l’immagine qui sopra serve a questo: sposta il bordo.',
          ],
        },
        {
          h: 'Come si ordina un ponte in IFC',
          p: [['Un edificio va per piani. Un ponte va per parti, e IFC 4.3 ', 'ha un elenco di nomi per loro', '. Il nostro ne usa cinque tipi in sette parti:']],
          table: {
            headers: ['Parte', 'Che cosa contiene', 'Elementi'],
            rows: [
              ['Fondazioni', '20 pali trivellati, 4 plinti e le loro armature', '64'],
              ['Due spalle', 'Muri in pietra, scale, rampe ripiegate, parapetti e 2 appoggi ciascuna', '44'],
              ['Due pile', 'Fusto, pulvino e 2 appoggi ciascuna', '8'],
              ['Sovrastruttura', 'Due travi in acciaio a conci, traversi, mensole e giunti bullonati', '157'],
              ['Impalcato', 'Tavole, parapetti, luci, panchine e giunti di dilatazione', '150'],
            ],
          },
          after: 'Sono 423 elementi. Fai clic su uno qualsiasi e l’albero si apre sulla sua parte, così sai sempre dove sei.',
        },
        {
          h: 'Dal palo al corrimano',
          p: [
            'Segui il peso di una persona verso il basso. Tavole, un traverso in acciaio, una trave, un appoggio in gomma, la pila, il plinto, i pali, il terreno. Ogni passo è un oggetto con la sua classe, e puoi fare clic su ciascuno.',
            'Due cose meritano uno sguardo. La trave diventa più alta sopra le pile, da 0,65 a 1,15 metri, perché lì lavora di più. E non tocca mai la pietra: poggia su otto appoggi, quattro file da due, perché d’estate l’acciaio possa allungarsi.',
          ],
        },
        {
          h: 'Che cosa dicono le quantità',
          p: ['Il file porta con sé le sue quantità, così nessuno deve misurare il modello a mano:'],
          table: {
            headers: ['Domanda', 'Risposta nel file'],
            rows: [
              ['Lunghezza e come si divide', '68 m: 18 + 32 + 18'],
              ['Acciaio della struttura', '61,3 tonnellate'],
              ['Calcestruzzo', '582,5 m³'],
              ['Pali, tutti insieme', '252 m'],
              ['Superficie dell’impalcato', '265 m²'],
              ['Pendenza dell’impalcato e delle rampe', '1:20 e 1:12'],
            ],
          },
          after: 'Guarda il calcestruzzo. In un ponte che sembra così leggero, 332 di quei metri cubi sono pali e plinti, sotto terra, dove nessuna immagine di progetto li mostra.',
        },
        {
          h: 'Che cosa ti dice solo la mappa',
          p: ['Niente di questo è nel file IFC. Appare quando il ponte è al suo posto:'],
          list: [
            'L’estremità ovest arriva in un piccolo parco, a pochi passi da Pontochō. Quel vicolo è stretto, e ci passerebbe più gente.',
            'L’estremità est arriva accanto a una strada con un treno e un canale sotto. La mappa sa dove passano, non a che profondità. I nostri pali restano dalla parte del fiume.',
            'Il sentiero lungo il fiume continua sotto il ponte, quindi qualcuno lo guarderà dal basso. Anche il lato inferiore è una facciata.',
          ],
        },
        {
          h: 'Controlla il file del tuo ponte',
          p: [['Se il tuo ponte viene da un altro programma, guarda prima queste sei cose. Che cosa è cambiato nello standard è nella ', 'nostra guida a IFC 4.3', '.']],
          steps: [
            { title: 'La versione', body: 'IFC4X3 nell’intestazione. Nelle versioni precedenti IfcBridge non esiste.' },
            { title: 'Le parti', body: 'IfcBridgePart con il suo tipo: PIER, DECK e così via. Una sola parte chiamata «Ponte» con tutto dentro non aiuta nessuno.' },
            { title: 'Classi vere', body: 'Gli appoggi come IfcBearing, i pali come IfcPile. Se tutto è IfcBuildingElementProxy, non si può chiedere nessuna quantità per classe.' },
            { title: 'Quantità', body: 'Lunghezze, volumi e pesi nel file, non solo in un foglio a parte.' },
            { title: 'Il luogo', body: 'Una conversione cartografica con il codice giusto. Per Kyoto è EPSG:6674. Apri il file sulla mappa e guarda le due estremità.' },
            { title: 'Che cosa manca', body: 'Di’ che cosa non è stato calcolato o rilevato. Il nostro ha un gruppo di proprietà solo per questo.' },
          ],
        },
      ],
      shots: [
        { alt: 'Il fiume Kamo con la passerella in acciaio inventata da riva a riva', caption: 'Sposta il bordo: il fiume com’è oggi e con il nostro ponte inventato.', before: { alt: 'Il fiume Kamo tra Sanjō e Shijō, senza ponte', labels: ['Oggi', 'Con il ponte'] } },
        { alt: 'Passerella IFC con un colore per parte: pali in marrone, spalle in giallo, pile in verde, travi in rosso e impalcato in blu, sopra un blocco di terreno', caption: 'Lo stesso file, un colore per ogni tipo di parte. In marrone le fondazioni, sotto terra.' },
        { alt: 'Sezione del terreno in una pila della passerella: pali, plinto, fusto, appoggio, trave, impalcato e parapetto', caption: 'Sezione alla pila ovest. Le quote del terreno vengono dal rilievo; la lunghezza dei pali è ipotizzata.' },
        { alt: 'La passerella IFC da sola, di profilo, con pali, pile, spalle e lampioni', caption: 'Il ponte intero di profilo, senza niente intorno.' },
        { alt: 'La passerella dal sentiero lungo il Kamo, ad altezza d’occhio, con alberi sulla riva', caption: 'Dal sentiero del fiume, ad altezza di persona. È la veduta di cui si discusse.' },
      ],
      honest: { title: 'Un modello da guardare, non un progetto', text: 'Nessuno ha calcolato carichi, vibrazioni, piene o scalzamento, e non c’è stata un’indagine del terreno. Non abbiamo verificato nemmeno le norme giapponesi. Il file lo dice nel suo gruppo di proprietà. Non costruirci nulla.' },
      limitsH: 'Che cosa non fa',
      limits: [
        'Non ha un tracciato. Il nostro visualizzatore elenca IfcAlignment ma non lo disegna: le forme sono solidi normali.',
        'Non dice se il ponte sarebbe una buona idea. Mostra solo che cosa si vedrebbe.',
        'La profondità del treno e del canale non è nella mappa, quindi il modello non può controllare la distanza.',
      ],
      toolWhy: 'Apri il tuo ponte, in IFC 4.3 o precedente. Gratis e senza caricare nulla.',
    },
    {
      title: 'Ristrutturazione in IFC: esistente, demolito e nuovo in 3D',
      seoTitle: 'Demolizioni e ricostruzioni in IFC e 3D',
      seoDescription: 'Un solo file IFC con ciò che resta, ciò che si demolisce e ciò che è nuovo. Guarda in 3D la ristrutturazione di un appartamento a Barcellona e scaricalo.',
      excerpt: 'Un appartamento del centro storico di Barcellona prima, durante e dopo i lavori, in un solo file IFC. E una casa dove i ripostigli diventano un ascensore.',
      heroAlt: 'Appartamento nel centro storico di Barcellona visto dall’alto dopo i lavori, con cementine a motivi, piani superiori rimossi e case vicine intorno',
      keywords: ['pianta demolizioni e ricostruzioni', 'demolizioni e ricostruzioni colori', 'giallo rosso demolizione costruzione', 'ristrutturazione ifc', 'bim ristrutturazione', 'fasi revit demolizione', 'ascensore in edificio esistente', 'ifc stato esistente nuovo'],
      faqs: [
        { q: 'Come si indica in IFC un muro da demolire?', a: 'Con la proprietà Status, nel gruppo comune dell’elemento: Pset_WallCommon per i muri. Il valore è DEMOLISH. Gli altri sono EXISTING, NEW, TEMPORARY, OTHER, NOTKNOWN e UNSET.' },
        { q: 'Un solo file IFC può contenere il prima e il dopo?', a: 'Sì. Tutto è nel file, ogni elemento con il suo stato, e il visualizzatore mostra o nasconde ciò che appartiene a ogni momento.' },
        { q: 'Quali colori si usano per demolizioni e costruzioni?', a: 'Dipende dal paese. In Italia, Germania e Austria sono comuni il giallo per ciò che si demolisce e il rosso per il nuovo. Controlla la regola del luogo in cui presenti la tavola.' },
        { q: 'Anche i locali hanno uno stato?', a: 'Non nel gruppo standard. Abbiamo disegnato i locali vecchi e quelli nuovi come spazi distinti e li abbiamo segnati in un gruppo di proprietà nostro.' },
      ],
      refNotes: ['I valori che un elemento può avere secondo lo standard: da demolire, esistente, nuovo, temporaneo e altri.', 'Revit esporta una fase del progetto, l’ultima se non si indica altro.', 'Strade ed edifici intorno all’appartamento e alla casa, dei suoi collaboratori (ODbL).'],
      intro: ['Un file IFC può dire di ogni muro se resta, se si demolisce o se è nuovo. La proprietà si chiama Status e i suoi valori sono EXISTING, DEMOLISH e NEW.', 'Ecco un appartamento nel centro storico di Barcellona con tutto questo in un solo file, dentro il suo edificio e con i piani superiori rimossi. L’appartamento è inventato. La strada e le case vicine vengono dalla mappa.'],
      open: ['Puoi ', 'aprire il cantiere dell’appartamento', ' nel browser e scaricare il file, senza account.'],
      takeaways: ['Una proprietà, Status, distingue esistente, demolito, nuovo e temporaneo.', 'Il file conserva i muri che se ne vanno, quindi puoi misurare la demolizione.', 'Anche i puntelli sono oggetti: arrivano e ripartono.', 'Se mancano i muri demoliti, guarda prima l’esportazione.'],
      parts: [
        {
          h: 'Quattro stati, un file',
          p: [['Lo standard ha ', 'un breve elenco di valori', ' per ciò che succede a un elemento. Nel nostro appartamento, ogni oggetto che ha un ruolo nei lavori ne porta uno:']],
          table: {
            headers: ['Status', 'Che cos’è qui', 'Oggetti'],
            rows: [
              ['EXISTING', 'Muri portanti, travi, balconi, porta d’ingresso', '55'],
              ['DEMOLISH', '7 tramezzi, 2 aperture nel muro portante, 7 porte, 5 finestre, pavimenti, cucina e bagno', '43'],
              ['NEW', '5 tramezzi, un’apertura murata, una trave in acciaio, 4 porte, 5 finestre, pavimenti, lampade, bagno', '42'],
              ['TEMPORARY', '6 puntelli in acciaio e 4 tavoloni, mentre si apre il muro portante', '10'],
            ],
          },
          after: 'Nell’immagine il giallo se ne va, il rosso è nuovo, il blu è temporaneo e il grigio resta. Questi colori sono nostri. Le regole delle tavole cambiano da un paese all’altro, i valori nel file no.',
        },
        {
          h: 'A che cosa serve la ristrutturazione',
          p: ['Prima l’appartamento ha nove locali, e tre sono senza finestra: un’alcova, la sala da pranzo e una camera. Insieme fanno 30 metri quadrati dove la luce del giorno non arriva mai.', 'Dopo ne ha sette. Soggiorno e cucina sono un unico spazio di 32 metri quadrati che arriva ai balconi. Ciò che era buio ora fa parte del soggiorno o di una camera, oppure è una cabina armadio e un passaggio. Si può leggere in una tabella, ma mettersi in mezzo al nuovo soggiorno è più rapido.'],
        },
        {
          h: 'Che cosa si può misurare dal file',
          p: ['Gli elementi che se ne vanno sono ancora nel file, con le loro quantità. Così le prime domande dell’impresa hanno una risposta:'],
          table: {
            headers: ['Domanda', 'Risposta nel file'],
            rows: [
              ['Muri da demolire', '76,5 m², 8,4 m³ prima di romperli'],
              ['Vecchie finiture da rimuovere', '81,7 m²'],
              ['Muri nuovi', '48,2 m²'],
              ['Trave sopra la nuova apertura', 'HEB 200, su due dadi di calcestruzzo'],
              ['Puntelli da noleggiare', '6'],
            ],
          },
          after: 'I puntelli sono la parte che quasi tutte le tavole dimenticano. Un muro portante si apre in un ordine: prima i puntelli, poi la trave, infine il vano. Se sono nel modello, qualcuno ci ha pensato.',
        },
        {
          h: 'Un ascensore dove non c’era',
          p: [['Il secondo file è una casa dell’Eixample. Accanto a ogni pianerottolo c’era un ripostiglio, uno sopra l’altro. ', 'In questa scena diventano un ascensore', '.'], 'Ciò che si toglie è poco e molto preciso: sette porte, sette pezzi di muro e otto pezzi di solaio, 24,5 metri quadrati in tutto. Ciò che arriva è un vano, sette porte di piano e una cabina che sale di 19,65 metri. I 546 oggetti segnati come esistenti restano dove sono.'],
        },
        {
          h: 'Perché i muri demoliti spariscono',
          p: [['Una sorpresa frequente: il progetto ha i vecchi muri e l’IFC no. Molti programmi esportano un solo momento del progetto. In Revit scegli ', 'la fase da esportare', ', e se non dici nulla è l’ultima. A quel punto i vecchi muri non ci sono più.'], 'Le strade sono due. Esportare due file, uno per fase, e aprirli insieme. Oppure scrivere lo stato su ogni elemento ed esportare da una vista in cui si vede tutto, se il tuo programma lo permette.'],
        },
        {
          h: 'Controlla il tuo file',
          p: [['Prima di inviare una ristrutturazione, aprila e guarda queste cinque cose. Se hai due file invece di uno, ', 'confronta le due versioni', '.']],
          steps: [
            { title: 'Esiste Status?', body: 'Clicca un muro e guarda in Pset_WallCommon. Se è solo in una proprietà del tuo programma, gli altri non lo troveranno.' },
            { title: 'C’è qualcosa in DEMOLISH?', body: 'Cerca il valore. Zero risultati in una ristrutturazione significa che i vecchi muri non sono stati esportati.' },
            { title: 'È tutto NEW?', body: 'Alcune esportazioni segnano come nuovo l’intero edificio. Guarda un muro che sai essere vecchio.' },
            { title: 'Vecchio e nuovo si sovrappongono?', body: 'Un muro nuovo al posto di uno vecchio è normale. Due nuovi nello stesso punto no.' },
            { title: 'Ci sono le quantità?', body: 'Senza aree e volumi, le macerie vanno misurate a mano.' },
          ],
        },
      ],
      shots: [
        { alt: 'L’appartamento dopo i lavori, visto dall’alto: ampio soggiorno con cementine, due camere e un bagno', caption: 'Trascina il bordo: l’appartamento prima e dopo, dallo stesso punto.', before: { alt: 'L’appartamento prima dei lavori, visto dall’alto, diviso in nove piccoli locali', labels: ['Prima', 'Dopo'] } },
        { alt: 'Il cantiere visto dall’alto: tramezzi da demolire in giallo, muri nuovi in rosso, puntelli in blu e il resto in grigio', caption: 'Il cantiere. Il giallo se ne va, il rosso è nuovo, il blu è temporaneo, il grigio resta.' },
        { alt: 'Nuovo soggiorno con travi in legno, cementine, isola cucina e due porte sui balconi', caption: 'Il nuovo soggiorno, verso i balconi.' },
        { alt: 'Dettaglio del cantiere: puntelli e una trave in blu sotto un muro portante grigio, tra tramezzi gialli e muri nuovi rossi', caption: 'I puntelli blu reggono il muro portante mentre si apre.' },
        { alt: 'Sezione di una casa dell’Eixample con la scala e un nuovo vano ascensore in rosso, dal piano terra all’ultimo', caption: 'Il nuovo vano, dove c’erano i ripostigli.' },
      ],
      honest: { title: 'Un appartamento inventato, non un progetto', text: 'In questo appartamento non vive nessuno: l’abbiamo disegnato dentro il contorno di un edificio della mappa. La trave e i puntelli non sono stati calcolati, e le misure dell’ascensore sono valori dimostrativi, non una regola. Che cosa regge un muro lo decide un ingegnere.' },
      limitsH: 'Che cosa non fa',
      limits: ['Non ha date né attività. Ci sono gli stati, non il calendario.', 'Non conta i rifiuti per tipo, né lo spazio che occupano le macerie una volta rotte.', 'Non l’abbiamo verificato con le norme edilizie di Barcellona.'],
      toolWhy: 'Apri la tua ristrutturazione e cerca DEMOLISH. Gratis, senza caricare nulla.',
    },
    {
      title: 'Scavi e riporti in IFC: una casa su un pendio ripido',
      seoTitle: 'Casa in pendenza: scavi e riporti in IFC',
      seoDescription: 'Una casa su un pendio ripido con scavi, muri di sostegno e riporti, in IFC 4.3. Guarda ogni scavo in 3D sul rilievo reale e scarica i file.',
      excerpt: 'Tre livelli, un muro che regge la collina, dieci scavi e otto riporti. Una casa inventata sopra Barcellona per vedere come si scrivono i movimenti terra in IFC e dove va la terra.',
      heroAlt: 'Casa a gradoni con tetti di tegole che scende lungo un pendio ripido, con la città di Barcellona e il mare sullo sfondo',
      keywords: ['scavi e riporti', 'movimento terra bim', 'casa in pendenza', 'scavo revit', 'muro di sostegno ifc', 'ifc terreno', 'IfcEarthworksCut', 'volume di scavo', 'sezione casa in pendenza'],
      faqs: [
        { q: 'Come si modella uno scavo in IFC?', a: 'Con IfcEarthworksCut, in IFC 4.3. Lo scavo è legato al terreno da cui è tolto, di solito un IfcGeotechnicalStratum.' },
        { q: 'Perché il mio volume di scavo è troppo grande?', a: 'Spesso perché lo scavo è una semplice scatola che contiene anche aria sopra il pendio. Conta solo la parte che era dentro il terreno.' },
        { q: 'La terra occupa più spazio una volta scavata?', a: 'Sì. La terra comune cresce di circa un quarto: 100 metri cubi nel terreno sono 125 sul camion. Argilla e roccia crescono di più.' },
        { q: 'Posso usare questi muri per casa mia?', a: 'No. Hanno misure usuali e nessuno li ha calcolati. Un pendio vero richiede una relazione geologica e un ingegnere.' },
      ],
      refNotes: ['Che cos’è uno scavo, da che cosa si può togliere e che cosa lo può riempire.', 'Tabella 1-1: quanto cresce la terra quando si scava e quanto si riduce compattandola.', 'Il rilievo del pendio, dell’istituto cartografico della Catalogna (CC BY 4.0).', 'Strada, edifici e nomi intorno alla casa, dei suoi collaboratori (ODbL).'],
      intro: ['In IFC 4.3 la terra che si toglie è un IfcEarthworksCut e quella che si rimette è un IfcEarthworksFill. Ogni scavo appartiene al terreno da cui esce.', 'Questa casa mostra come stanno insieme. Si trova su un pendio ripido sopra Barcellona, sul rilievo della mappa. La casa è inventata e nessuno la progetta lì.'],
      open: ['Puoi ', 'aprire la casa sul suo pendio', ' nel browser e scaricare i file, senza account.'],
      takeaways: ['Uno scavo è un vuoto con un volume, legato al terreno da cui esce.', 'La stessa terra ha tre volumi: nel terreno, sul camion e compattata.', 'Tre gradini piccoli chiedono meno scavo in un solo punto di una grande piattaforma.', 'Tieni lo scavo in un file a parte, così nulla viene contato due volte.'],
      parts: [
        {
          h: 'Il pendio decide la casa',
          p: ['Su un terreno piano scegli una quota e disegni il resto. Su un pendio ogni quota costa terra. Se la casa è alta, il lato a valle resta sospeso. Se è bassa, il lato a monte resta sepolto.', 'Qui il terreno scende di circa sette metri sotto una casa profonda dodici. Perciò la casa scende con lui: tre livelli, ognuno mezzo piano sotto il precedente. Si arriva in auto dall’alto, e il soggiorno è in basso, con la terrazza e la vista.'],
        },
        {
          h: 'Scavare: dieci tagli',
          p: [['Lo standard dice che cos’è uno scavo: ', 'il vuoto lasciato in un pezzo di terreno', ', che poi può essere riempito da una fondazione o da altra terra. Nel nostro file sono dieci, ognuno con il suo tipo e il suo volume:']],
          table: {
            headers: ['Scavo', 'Tipo in IFC', 'Nel terreno'],
            rows: [
              ['Terreno vegetale', 'TOPSOILREMOVAL', '139 m³'],
              ['Dietro il muro a monte', 'BASE_EXCAVATION', '297 m³'],
              ['Tre gradini per i livelli', 'STEPEXCAVATION', '115 m³'],
              ['Cortile d’arrivo e scala accanto alla casa', 'CUT', '50 m³'],
              ['Trincee dei muri e piscina', 'TRENCH, EXCAVATION', '13 m³'],
              ['Totale', '', '614 m³'],
            ],
          },
          after: 'Quasi la metà è dietro il muro a monte. Quel vuoto è più largo del muro stesso, perché lì deve lavorare qualcuno senza che la terra gli cada addosso. Il disegno della casa finita non lo mostra.',
        },
        {
          h: 'Reggere: un muro, un drenaggio e un’intercapedine',
          p: ['La collina non si appoggia alla casa. Si appoggia a un muro di sostegno. Dietro il muro ci sono ghiaia, un telo filtrante e un tubo forato che porta via l’acqua. Tra il muro e la casa corre un’intercapedine ventilata, così le stanze sul retro restano asciutte e hanno una finestra.', 'In una sezione si vede tutto insieme. Ogni pezzo è un oggetto, e puoi chiedere a ognuno che cos’è.'],
        },
        {
          h: 'Riempire: che cosa torna e che cosa se ne va',
          p: [['La terra cambia volume quando la sposti. Abbiamo usato ', 'i fattori medi di un manuale dell’esercito degli Stati Uniti', ' per la terra comune: 1 metro cubo nel terreno diventa 1,25 sul camion e 0,9 una volta compattato.']],
          table: {
            headers: ['Terra', 'Sul camion'],
            rows: [
              ['Tutto ciò che si scava', '767 m³'],
              ['Ciò che torna: dietro i muri, sotto il cortile e la terrazza, terreno vegetale', '622 m³'],
              ['Ciò che se ne va per sempre', '145 m³'],
              ['Ghiaia da comprare', '77 m³'],
            ],
          },
          after: 'I camion portano via 145 metri cubi, non 614. E i 614 devono aspettare da qualche parte sul pendio mentre si costruiscono i muri. È una domanda per la prima riunione, e il modello è un buon posto per farla.',
        },
        {
          h: 'Due file, e perché',
          p: ['La casa è un IFC e lo scavo è un altro. Se gli scavi fossero nello stesso file del terreno finito, un programma che somma i volumi potrebbe contare due volte la stessa terra.', ['Separati, i file raccontano anche la storia in ordine: il pendio, gli scavi, la casa. ', 'Apri solo lo scavo', ' e togli gli scavi, passo dopo passo.']],
        },
        {
          h: 'Controlla il tuo file',
          p: [['Se ti serve solo il numero, ', 'c’è un modo per calcolare uno scavo dal modello', ' senza disegnare i tagli. Se li hai, guarda queste cose:']],
          steps: [
            { title: 'Ogni scavo ha il suo terreno?', body: 'Uno scavo da solo non è valido. Deve essere legato a uno strato o a un riporto.' },
            { title: 'C’è aria nello scavo?', body: 'Guardalo di lato. Se sporge sopra il pendio, il suo volume è troppo grande.' },
            { title: 'Quale volume è?', body: 'Nel terreno, sciolto o compattato. IFC ha una quantità diversa per ognuno.' },
            { title: 'I muri hanno un drenaggio?', body: 'Un muro di sostegno senza uscita per l’acqua è una domanda da fare.' },
            { title: 'Il riporto arriva al muro?', body: 'Un vuoto tra il riporto e il muro significa che manca qualcosa.' },
          ],
        },
      ],
      shots: [
        { alt: 'La casa finita vista dal pendio, con i tetti di tegole, la piscina e la terrazza', caption: 'Trascina il bordo: il pendio prima e la casa al suo posto.', before: { alt: 'Lo stesso pendio senza la casa, con erba e alberi', labels: ['Prima', 'Dopo'] } },
        { alt: 'Lo stesso pendio già scavato: tre gradoni per i piani e uno scavo largo dietro il muro a monte', caption: 'Trascina il bordo: ciò che si scava, un colore per ogni tipo di scavo, e ciò che resta.', before: { alt: 'Il pendio prima della casa, ogni scavo del suo colore: rosso dietro il muro, arancione per i piani, giallo per la corte', labels: ['Da scavare', 'Scavato'] } },
        { alt: 'Sezione del pendio e della casa: tre livelli che scendono a gradoni, ognuno sul suo scavo', caption: 'Sezione: tre livelli, sfalsati di mezzo piano.' },
        { alt: 'Sezione dietro il muro a monte: ghiaia, drenaggio, muro di sostegno e intercapedine ventilata accanto alla camera', caption: 'Il muro regge la collina. La casa sta accanto.' },
      ],
      honest: { title: 'Una casa inventata su un pendio vero', text: 'Il rilievo, la strada e i vicini vengono dalla mappa. La casa, il giardino e lo scavo sono inventati. Gli strati del terreno sono ipotizzati, perché nessuno ha fatto un sondaggio. I muri e le scarpate del cantiere non sono calcolati.' },
      limitsH: 'Che cosa non fa',
      limits: ['Non è un consiglio per un pendio vero. Decide il terreno, e qualcuno deve studiarlo.', 'Non mostra l’ordine dei lavori né la rampa per le macchine.', 'Il rilievo ha un punto ogni pochi metri. Un cantiere vero richiede un rilievo del lotto.'],
      toolWhy: 'Apri la tua casa e mettila sul suo pendio. Gratis, senza caricare nulla.',
    },
    {
      title: 'Da IFC a Google Earth: KMZ o GLB, al posto giusto',
      seoTitle: 'IFC in Google Earth: esportare in KMZ o GLB',
      seoDescription: 'Google Earth non apre IFC. Esporta il modello in KMZ per Earth Pro o in GLB per il web, gratis nel browser, al posto giusto e orientato a nord.',
      excerpt: 'Google Earth non apre nessun IFC. Un file va bene per Earth Pro e un altro per il web. Come creare entrambi nel browser, e i tre errori che lasciano un edificio per aria.',
      heroAlt: 'Modello IFC di una casa a gradoni sul suo pendio, con strade ed edifici di Barcellona intorno',
      keywords: ['ifc google earth', 'importare ifc in google earth', 'da ifc a kmz', 'da ifc a kml', 'convertire ifc in kml', 'revit google earth', 'archicad google earth', 'importare glb google earth', 'modello 3d kmz'],
      faqs: [
        { q: 'Google Earth può aprire un file IFC?', a: 'No. Google Earth Pro legge un KMZ con dentro un modello COLLADA. Google Earth sul web legge un GLB. Prima bisogna convertire l’IFC.' },
        { q: 'Perché il mio modello galleggia o sta sotto terra?', a: 'Un’altezza sul mare è stata letta come altezza sul terreno, o il contrario. Esporta prima sul terreno e cambia solo se ti serve la quota esatta.' },
        { q: 'Perché il mio modello è nero in Google Earth Pro?', a: 'Nella nostra prova, Earth Pro in spagnolo leggeva un colore come 0.7098 come zero, perché in spagnolo i decimali hanno la virgola, come in italiano. Il nostro KMZ scrive i colori senza punto decimale.' },
        { q: 'Le proprietà dell’IFC restano?', a: 'No. KMZ e GLB portano forme e colori. Conserva l’IFC come originale.' },
      ],
      refNotes: ['Quali file 3D accetta Google Earth sul web, e i suoi limiti. Letto il 28 dicembre 2026.', 'Come un KML colloca un modello: posizione, altezza e rotazione.', 'Strade, edifici e nomi intorno alla casa, dai suoi collaboratori (ODbL).'],
      intro: ['Google Earth non apre i file IFC. Per Google Earth Pro, il programma desktop, ti serve un KMZ. Per Google Earth sul web, un GLB.', 'Puoi creare entrambi nel browser, gratis e senza caricare il modello. Il difficile non è il formato. È il posto: posizione, altezza e nord.'],
      open: ['Per fare pratica, ', 'apri questa casa su un pendio', ' ed esportala. In pendenza si vedono tutti gli errori insieme.'],
      takeaways: ['Earth Pro legge KMZ. Earth sul web legge GLB.', 'Attiva la mappa prima di esportare: dice al file dove si trova il modello.', 'Comincia con l’altezza «Sul terreno».', 'Forme e colori viaggiano. Classi e proprietà no.'],
      parts: [
        {
          h: 'Quale file per quale Google Earth',
          p: ['Ci sono due programmi con lo stesso nome, e non leggono gli stessi file.'],
          table: {
            headers: ['', 'Google Earth Pro', 'Google Earth sul web'],
            rows: [
              ['File', 'KMZ, con un modello COLLADA', 'GLB'],
              ['Posto', 'Scritto nel file', 'Lo collochi a mano'],
              ['Nord', 'Scritto nel file', 'Già ruotato nel nostro GLB'],
              ['Per inviarlo', 'Un file per e-mail', 'Condividi il progetto'],
            ],
          },
          after: ['Sul web i modelli 3D sono ancora una funzione sperimentale. ', 'La pagina di aiuto di Google', ' dice che GLB è l’unico formato accettato, che le texture collegate e le animazioni non sono supportate e che il metallo può apparire sbagliato. Un progetto con modelli 3D non si può nemmeno esportare in KML o KMZ.'],
        },
        {
          h: 'Da IFC a KMZ o GLB, passo per passo',
          p: ['I passi sono gli stessi per un modello di Revit, Archicad, Tekla o di qualsiasi programma che salva in IFC:'],
          steps: [
            { title: 'Apri l’IFC e attiva la mappa', body: 'Se il file ha le coordinate, il modello va al suo posto. Se non le ha, cerca l’indirizzo e appoggia lì il modello.' },
            { title: 'Confrontalo con ciò che lo circonda', body: 'Strade e vicini devono combaciare con il modello. È più facile correggere qui che dopo.' },
            { title: 'Apri Esporta e cerca Google Earth', body: 'Scegli «Earth Pro (KMZ)» o «Earth web (GLB)». Tutti i modelli visibili vanno in un solo file, quindi nascondi ciò che non vuoi inviare.' },
            { title: 'Per Earth Pro, apri il KMZ', body: 'Basta un doppio clic. Il programma vola fino al modello.' },
            { title: 'Per il web, importa il GLB', body: 'In un progetto, scegli File e poi Importa file. Poi colloca il modello con le coordinate che ti dà la nostra finestra. C’è un pulsante per copiarle.' },
          ],
        },
        {
          h: 'Primo errore: l’altezza',
          p: [['Un KML può contare l’altezza in due modi: ', 'dal terreno o dal mare', '. Se il tuo piano terra è a 120 metri sul mare e il programma conta dal terreno, l’edificio resta appeso a 120 metri. Al contrario, è sepolto.'], 'Per questo, se non dici altro, mettiamo i modelli sul terreno. L’opzione «Sul livello del mare» serve per una quota rilevata. Anche così, il rilievo di Google Earth può differire dal tuo di qualche metro, e un modello corretto può sembrare un po’ alto o un po’ basso.'],
        },
        {
          h: 'Secondo errore: il nord',
          p: ['Molti modelli sono disegnati dritti sul foglio, non verso nord. Se la rotazione si perde, l’edificio finisce di traverso sulla strada.', 'C’è una versione più piccola dello stesso errore. Le griglie delle mappe non guardano esattamente a nord: la differenza può essere di uno o due gradi. In un edificio di 100 metri, due gradi spostano l’estremità di tre metri e mezzo. La nostra esportazione misura la rotazione sulla mappa, quindi comprende entrambi.'],
        },
        {
          h: 'Terzo errore: dimensione e peso',
          p: ['Se il modello esce mille volte più piccolo, qualche programma ha letto i millimetri come metri. I nostri file sono in metri. Google propone una prova per un modello che non vedi: portare la sua scala al 1000%.', 'Conta anche il peso. Un ospedale con tutti i tubi è troppo per un globo. Ci fermiamo a un milione di triangoli e lasciamo fuori prima i pezzi più piccoli. La finestra ti dice quanti. Per decidere tu, nascondi tubi e mobili prima di esportare.'],
        },
        {
          h: 'Che cosa perdi, e quando il globo non basta',
          p: ['In Google Earth un muro è una forma con un colore. Non sa più di essere un muro, a che piano sta né quanto resiste al fuoco. Per mostrare dove si trova un progetto basta. Per lavorarci, no.', ['Per quello, conserva l’IFC e ', 'guardalo su una mappa 3D', ' che legge ancora i suoi dati. Puoi fare clic su un muro, tagliare il terreno o spostare il sole.']],
        },
      ],
      shots: [
        { alt: 'La casa sul pendio al suo posto nella mappa 3D, accanto alla sua strada', caption: 'Il modello al suo posto, prima dell’esportazione. La casa è inventata; il pendio è reale.' },
        { alt: 'La stessa casa appoggiata sul pendio, alla sua altezza', caption: 'Trascina il bordo: la stessa casa con l’altezza sbagliata e con quella giusta.', before: { alt: 'La casa appesa per aria sopra il pendio per un’altezza sbagliata', labels: ['Altezza sbagliata', 'Sul terreno'] } },
        { alt: 'La casa dall’alto, orientata a nord e allineata con la strada', caption: 'Trascina il bordo: rotazione persa e rotazione giusta.', before: { alt: 'La casa dall’alto, ruotata di traverso sul pendio', labels: ['Rotazione persa', 'Nord giusto'] } },
        { alt: 'Sezione della casa sulla mappa, con le stanze, i muri e il terreno dietro', caption: 'Con l’IFC puoi ancora tagliare la casa e chiedere a ogni pezzo che cos’è.' },
      ],
      honest: { title: 'Che cosa abbiamo provato', text: 'Abbiamo aperto il nostro KMZ in Google Earth Pro 7.3, e il modello era al suo posto con i suoi colori. Non abbiamo verificato passo per passo l’importazione del GLB sul web: Google la descrive come sperimentale, e può cambiare. Le immagini vengono dalla nostra mappa, non da Google Earth. Non abbiamo legami con Google.' },
      limitsH: 'Che cosa non fa l’esportazione',
      limits: ['Non porta texture: ogni pezzo ha il suo colore uniforme.', 'Lascia fuori il terreno salvato come IfcSite, perché Google Earth ha il suo.', 'Non crea un KML con il solo contorno dell’edificio.'],
      toolWhy: 'Apri il tuo IFC, attiva la mappa e salva il KMZ. Gratis, senza caricare nulla.',
    },
  ],
}

export const BUILT_MODEL_POSTS_IT: BlogPost[] = buildBuiltModelPosts(IT)
