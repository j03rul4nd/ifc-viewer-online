// I sei articoli sul gemello del comprensorio sciistico (Grandvalira) in italiano.
// Struttura in buildSkiPosts() di blog-ski-twin-en.ts.

import type { BlogPost } from '../blog-posts'
import { buildSkiPosts, type SkiText } from '../blog-ski-twin-en'

const T: SkiText = {
  lang: 'it',
  category: 'Gemelli digitali',
  previewTitle: 'Disponibile ora',
  preview: ['I livelli sci gratuiti — piste e impianti sul terreno, il sorvolo, il visualizzatore di acquisizioni 3D, i segnaposto 360 e l’identificazione delle cime — sono aperti nel visualizzatore: ', 'apri Grandvalira in 3D', '. Le funzioni server (feed dello stato degli impianti, meteo per settore, video in 3D) sono a pagamento e disponibili su richiesta. I video si girano a Grandvalira dopo il viaggio di acquisizione; fino ad allora ognuno mostra un fotogramma provvisorio.'],
  pending: 'Video in produzione.',
  tiersH: 'Cosa è gratuito e cosa è a pagamento',
  tiersHeaders: ['Funzione', 'Gratis, nel tuo browser', 'A pagamento, elaborato sui nostri server'],
  tiersRows: [
    ['Piste e impianti in 3D', 'Sì: dati OpenSkiMap sul terreno', '—'],
    ['Ombreggiatura per pendenza', 'Sì: calcolata dal modello di elevazione', '—'],
    ['Riconoscere le cime da una foto', 'Sì: l’orizzonte è calcolato sul tuo dispositivo', '—'],
    ['Vedere acquisizioni 3D e foto 360 pubblicate', 'Sì', '—'],
    ['Dal video al 3D (gaussian splat, nuvole di punti)', '—', 'Elaborazione GPU dei tuoi video e foto'],
    ['Georeferenziare le acquisizioni con GPS e terreno', 'Posizionamento manuale con tre punti, per vedere', 'Allineamento automatico e adattamento al terreno'],
    ['Stato di impianti e piste', '—', 'Connettore al feed del comprensorio'],
    ['Meteo e neve per settore', 'Link a previsioni pubbliche', 'Previsione con licenza o stazioni del comprensorio'],
    ['Copertura nevosa da satellite', '—', 'Elaborazione Sentinel-2 per data'],
  ],
  tiersCaption: 'Le funzioni gratuite girano nel browser del lettore e non caricano nulla. Quelle a pagamento richiedono elaborazione sulla nostra infrastruttura e sono disponibili su richiesta.',
  creditsTitle: 'Dati e crediti',
  credits: 'Piste, impianti, piloni e cime: © contributori di OpenStreetMap, disponibile con Open Database Licence (ODbL), tramite OpenSkiMap. Terreno: Copernicus DEM GLO-30, © DLR e.V. e © Airbus Defence and Space GmbH, fornito nell’ambito di COPERNICUS dall’Unione europea e dall’ESA. Copertura nevosa: contiene dati Copernicus Sentinel-2 modificati. Meteo: Open-Meteo, CC BY 4.0. Grandvalira indica solo il luogo; questo lavoro non è affiliato né approvato dal comprensorio.',
  cta: ['Gestisci un comprensorio sciistico, impianti di risalita o una società di ingegneria funiviaria? ', 'Iscriviti alla lista d’attesa', ' e ti apriremo per primo i livelli a pagamento, sul tuo dominio.'],
  articles: {
    day: {
      title: 'Da una giornata sugli sci a un gemello 3D: Grandvalira con una camera 360',
      seoTitle: 'Da una giornata sugli sci a un gemello 3D con camera 360',
      seoDescription: 'Come una giornata di video 360 a Grandvalira diventa un’acquisizione 3D georeferenziata sul terreno reale: fotogrammi, structure from motion, gaussian splat.',
      excerpt: 'Una giornata in pista con una Insta360 X4, un iPhone e una Osmo Pocket 3, trasformata in gaussian splat posati sul terreno reale di Grandvalira, accanto a piste e impianti.',
      keywords: ['modello 3D comprensorio sciistico', 'gaussian splatting camera 360', 'ricostruzione 3D Insta360 X4', 'gemello digitale comprensorio sciistico', 'gaussian splat terreno'],
      faqs: [
        { q: 'Quali camere avete usato?', a: 'Una Insta360 X4 per il video 360 con GPS, un iPhone per foto con il GPS nel file e una DJI Osmo Pocket 3 per video stabilizzato senza GPS.' },
        { q: 'Posso vedere il risultato sul telefono?', a: 'Sì. Le acquisizioni pubblicate restano intorno al milione di splat per aprirsi su un iPhone recente. Quelle più grandi sono pensate per il desktop.' },
        { q: 'Trasformare un video in 3D è gratis?', a: 'No. Vedere un’acquisizione pubblicata è gratis. Trasformare un video in 3D richiede elaborazione GPU sui nostri server e fa parte dei piani a pagamento, disponibili su richiesta.' },
      ],
      intro: 'Un comprensorio sciistico è qualche centinaio di ettari di terreno, una rete di piste e decine di impianti. Quasi tutte le sue viste 3D sono disegnate a mano per una mappa delle piste. Volevamo vedere quanto lontano porta una sola giornata di riprese: cosa può acquisire uno sciatore con tre camere consumer e come appare una volta posato sul terreno reale.',
      takeaways: [
        'Tre camere, un giorno: video 360 con GPS, foto da telefono con GPS, video da gimbal senza GPS.',
        'I fotogrammi si scelgono per distanza percorsa e nitidezza, poi si ricostruiscono con structure from motion.',
        'Il risultato è un gaussian splat posato sul modello del terreno, accanto a piste e impianti di OpenStreetMap.',
        'Guardare è gratis nel browser; trasformare il video in 3D è un lavoro a pagamento sul server.',
      ],
      sections: [
        { h: 'Cosa abbiamo ripreso', p: ['La camera 360 era su un’asta lungo le piste di Grau Roig e Pas de la Casa, con video equirettangolare 8K e GPS. L’iPhone ha scattato foto da belvedere e stazioni degli impianti. La Osmo Pocket 3 ha filmato passaggi fluidi lungo le linee degli impianti. Un telefono ha registrato anche la traccia GPX dell’intera giornata.'] },
        { h: 'Dal video a fotogrammi nitidi', p: ['Una ricostruzione ha bisogno di immagini nitide che si sovrappongono, non di 30 fotogrammi al secondo. Scegliamo i fotogrammi per distanza percorsa, usando la velocità GPS, e scartiamo quelli mossi con un test di nitidezza. Ogni fotogramma 360 viene diviso in otto viste normali, e sciatore e asta vengono mascherati.'] },
        { h: 'Structure from motion', p: ['COLMAP trova i punti corrispondenti tra i fotogrammi e GLOMAP risolve le posizioni delle camere e una nuvola di punti sparsa del pendio. La neve complica le cose: le grandi superfici bianche hanno pochi dettagli. Rocce, alberi, reti, piloni e paline reggono la ricostruzione.'] },
        { h: 'Gaussian splat sul terreno reale', p: ['La nuvola sparsa e le posizioni delle camere addestrano un gaussian splat: milioni di piccoli ellissoidi colorati che restituiscono la scena com’era. Dopo la pulizia viene compresso e posato sul modello del terreno con la trasformazione calcolata dal GPS, così combacia con piste e impianti di OpenStreetMap.'] },
        { h: 'Quanto si avvicina alla realtà', p: ['Lungo il percorso della camera uno splat somiglia molto al video. Lontano da esso il dettaglio cala in fretta e i campi di neve senza dettagli restano morbidi. Per viste di marketing e contesto as-built di impianti e stazioni funziona; per misurare, il riferimento resta un rilievo topografico.'] },
      ],
      shots: [
        { title: 'Video 360 grezzo', caption: 'Otto secondi del video equirettangolare della Insta360 X4, così come registrato.' },
        { title: 'Scegliere i fotogrammi', caption: 'Fotogrammi tenuti per distanza e nitidezza; quelli mossi sono in grigio.' },
        { title: 'La ricostruzione sparsa', caption: 'Posizioni delle camere e punti compaiono man mano che i fotogrammi vengono registrati.' },
        { title: 'Sorvolo a Grau Roig', caption: 'Lo splat sul modello del terreno, con piste e impianti di OpenStreetMap.' },
        { title: 'Video e splat affiancati', caption: 'Il video originale e lo stesso percorso nella ricostruzione.' },
      ],
    },
    peaks: {
      title: 'Che cima è quella? Riconoscere le vette dei Pirenei da una foto del telefono con dati di elevazione aperti',
      seoTitle: 'Riconoscere le cime da una foto con dati aperti',
      seoDescription: 'Dai un nome alle vette dei Pirenei in una foto del telefono: GPS della foto, orizzonte calcolato da un modello di elevazione aperto, allineamento del profilo.',
      excerpt: 'Una foto dal Pic Blanc e il visualizzatore dà un nome alle vette all’orizzonte. GPS della foto, un orizzonte calcolato da dati di elevazione aperti e un allineamento del profilo. Gratis, nel browser.',
      keywords: ['riconoscere montagne da foto', 'trova cime Pirenei', 'profilo orizzonte DEM', 'orizzonte montagne da dati di elevazione', 'nomi delle montagne in una foto'],
      faqs: [
        { q: 'La mia foto lascia il dispositivo?', a: 'No. L’orizzonte è calcolato nel tuo browser da tasselli di elevazione, e anche l’allineamento. La foto non viene mai caricata.' },
        { q: 'E se la foto non ha il GPS?', a: 'Posizioni tu il punto di vista sulla mappa. Tutto il resto funziona allo stesso modo.' },
        { q: 'Quanto sono precise le etichette?', a: 'Entro una frazione di grado quando il profilo è libero. Nuvole basse, alberi in primo piano o una foto dietro un vetro possono far fallire l’allineamento; il visualizzatore lo segnala invece di tirare a indovinare.' },
      ],
      intro: 'Dalla cima di un impianto in Andorra si vedono decine di vette, e nel gruppo nessuno è d’accordo sui nomi. La risposta è nel terreno: da una posizione nota, un modello di elevazione dice esattamente come deve essere l’orizzonte. Allinealo alla foto e ogni cima ha un nome.',
      takeaways: [
        'La foto fornisce la posizione (GPS nel file); direzione e campo visivo si ricavano allineando il profilo.',
        'L’orizzonte atteso è calcolato da un modello di elevazione aperto, in un thread in background del browser.',
        'Nomi e quote delle cime da OpenStreetMap, verificati con Wikidata.',
        'Gratis: non si carica nulla.',
      ],
      sections: [
        { h: 'La posizione dalla foto, l’orizzonte dal terreno', p: ['Un iPhone scrive la posizione GPS in ogni foto. Da quel punto il visualizzatore lancia raggi sul modello di elevazione in tutte le direzioni e registra l’angolo più alto che ciascuno raggiunge. Il risultato è l’orizzonte a 360 gradi che vedresti da lì, montagna per montagna.'] },
        { h: 'Allineare il profilo', p: ['Nella foto il profilo è la linea tra cielo e terra. La prima versione la trova con soglie di luminosità e bordi, senza modelli addestrati. Poi il visualizzatore sposta e scala l’orizzonte calcolato finché combacia con quella linea, ottenendo direzione, inclinazione e campo visivo della foto. Quando combacia, le cime di OpenStreetMap vengono etichettate dove cadono.'] },
        { h: 'Dove fallisce', p: ['Una cresta a 200 metri può nascondere la cima dietro, e il modello lo sa: una cima nascosta non viene etichettata. Nuvole sul profilo, alberi in primo piano e obiettivi molto grandangolari rendono l’allineamento più difficile. Conta anche il modello di elevazione: a 30 metri le piccole guglie rocciose spariscono.'] },
      ],
      shots: [
        { title: 'L’orizzonte va al suo posto', caption: 'Una foto dal Pic Blanc con la linea dell’orizzonte calcolato che scivola sul profilo.' },
        { title: 'Cime etichettate', caption: 'Nomi e quote da OpenStreetMap sulla foto allineata.' },
        { title: 'L’orizzonte completo a 360 gradi', caption: 'Tutto ciò che è visibile dal punto della foto, calcolato dal modello di elevazione.' },
      ],
    },
    pistes: {
      title: 'Tutte le piste e gli impianti di Grandvalira in 3D da dati aperti',
      seoTitle: 'Piste e impianti da sci in 3D da dati aperti',
      seoDescription: 'Tutte le piste e gli impianti di Grandvalira sul terreno reale con i dati OpenSkiMap: piste per difficoltà, linee con piloni, ombreggiatura per pendenza.',
      excerpt: 'Piste colorate per difficoltà, linee degli impianti con piloni e funi, pendenze per classi: tutto il comprensorio di Grandvalira in 3D con OpenSkiMap e un modello di elevazione aperto.',
      keywords: ['mappa piste 3D', 'OpenSkiMap 3D', 'modello 3D seggiovia', 'mappa pendenze sci', 'comprensorio sciistico 3D dati aperti'],
      faqs: [
        { q: 'Da dove vengono le piste?', a: 'Da OpenSkiMap, che pubblica le piste e gli impianti mappati in OpenStreetMap. Teniamo un’istantanea del comprensorio e la citiamo con licenza ODbL.' },
        { q: 'L’ombreggiatura per pendenza è una mappa valanghe?', a: 'No. Mostra la ripidità del terreno dal modello di elevazione. Non sostituisce il bollettino valanghe né una valutazione professionale.' },
        { q: 'Un comprensorio può correggere i dati?', a: 'Sì, modificando OpenStreetMap, a vantaggio di tutti; oppure, con un piano a pagamento, sovrapponendo i propri dati di impianti e piste.' },
      ],
      intro: 'Ogni mappa delle piste è un dipinto: bella, leggibile e non in scala. I dati sotto sono aperti. Volontari hanno mappato piste e impianti della maggior parte dei comprensori in OpenStreetMap, e OpenSkiMap li raccoglie per comprensorio. Su un modello di elevazione diventano una mappa 3D misurabile.',
      takeaways: [
        'Le piste sono drappeggiate sul terreno e colorate per difficoltà.',
        'Gli impianti sono disegnati come funi tra i piloni, con la catenaria tra un sostegno e l’altro.',
        'Le pendenze sono ombreggiate in classi di 30, 35, 40 e 45 gradi.',
        'Gratis, da dati aperti, nel browser.',
      ],
      sections: [
        { h: 'Il comprensorio da dati aperti', p: ['L’istantanea di Grandvalira contiene piste, impianti e perimetro del comprensorio da OpenSkiMap, scaricati una volta e filtrati. Le piste diventano nastri che seguono il terreno, in verde, blu, rosso o nero. Gli impianti diventano linee tra le stazioni con il loro tipo: seggiovia, cabinovia, skilift.'] },
        { h: 'Angoli di pendenza', p: ['Il modello di elevazione dà la ripidità di ogni cella. Ombreggiarla in classi di 30, 35, 40 e 45 gradi mostra a colpo d’occhio dove il terreno è abbastanza ripido da contare per battitura, innevamento e pianificazione valanghe. È una lettura del terreno, non una mappa di pericolo.'] },
        { h: 'Piloni e funi', p: ['I piloni degli impianti sono spesso mappati come punti isolati. Dove lo sono, il visualizzatore traccia la linea attraverso di essi e fa scendere la fune tra i sostegni, così un impianto si legge come un impianto. Confrontare quella linea con un video dell’impianto reale è il controllo più rapido dei dati.'] },
      ],
      shots: [
        { title: 'Tutto il comprensorio', caption: 'Piste per difficoltà e linee degli impianti sul terreno.' },
        { title: 'Classi di pendenza', caption: 'Classi di 30, 35, 40 e 45 gradi calcolate dal modello di elevazione.' },
        { title: 'Una seggiovia, mappata e filmata', caption: 'La linea dei piloni da OpenStreetMap, poi lo stesso impianto in video.' },
      ],
    },
    ops: {
      title: 'Neve, vento e quota dello zero termico per settore: una vista operativa per i comprensori sciistici',
      seoTitle: 'Neve, vento e zero termico per settore del comprensorio',
      seoDescription: 'Vista operativa per comprensori sciistici: altezza neve, vento e zero termico per settore, stato impianti dal feed del comprensorio e neve da satellite in 3D.',
      excerpt: 'Altezza della neve, vento all’altezza degli impianti e zero termico per settore, stato degli impianti dal feed del comprensorio e copertura nevosa da satellite, tutto sul terreno 3D.',
      keywords: ['dashboard operativa comprensorio sciistico', 'mappa stato impianti', 'zero termico comprensorio sciistico', 'copertura nevosa satellite sci', 'gemello digitale comprensorio operazioni'],
      faqs: [
        { q: 'Lo stato degli impianti nel video è in diretta?', a: 'No. È un’istantanea registrata una volta per la demo e indicata come tale. Presso un cliente lo stato arriva dal feed del comprensorio.' },
        { q: 'Che fonte meteo usate?', a: 'I video mostrano valori di previsione registrati una volta da Open-Meteo, citati con CC BY 4.0. Un’installazione in diretta usa una previsione con licenza o le stazioni del comprensorio.' },
        { q: 'Ogni quanto si aggiorna la copertura nevosa?', a: 'Ogni volta che Sentinel-2 passa con cielo sereno, nel migliore dei casi ogni pochi giorni. È una vista di pianificazione, non in diretta.' },
      ],
      intro: 'Un comprensorio funziona con pochi numeri per settore: quanta neve, quanto vento in cima a ogni impianto, dove sta lo zero termico e quali impianti sono aperti. Di solito vivono in strumenti separati. Qui stanno sul terreno, settore per settore.',
      takeaways: [
        'Altezza della neve, neve fresca, vento a 80 metri e zero termico per quota di settore.',
        'Stato di impianti e piste dal feed del comprensorio, tramite un connettore documentato.',
        'Copertura nevosa da Sentinel-2, nuvole mascherate, sul terreno.',
        'Tutte e tre sono a pagamento: richiedono elaborazione o dati con licenza da parte nostra.',
      ],
      sections: [
        { h: 'Meteo per settore', p: ['Ogni settore, da Encamp a Grau Roig, ha una scheda alla propria quota: altezza della neve, neve fresca, vento all’altezza degli impianti e zero termico. Nei video i valori sono stati registrati una volta da Open-Meteo. Un’installazione li sostituisce con una previsione con licenza o con le stazioni del comprensorio, con la stessa interfaccia.'] },
        { h: 'Lo zero termico come piano', p: ['Un numero come 2150 m dice di più quando lo vedi: un piano traslucido che taglia il terreno mostra quali piste stanno sopra e quali prendono pioggia. Muoverlo lungo la giornata mostra quando le piste basse si ammorbidiranno.'] },
        { h: 'Stato degli impianti dal feed del comprensorio', p: ['Il connettore legge un feed semplice controllato dal comprensorio: una voce per impianto e pista con lo stato (aperto, chiuso, in attesa, programmato) e l’ora dell’aggiornamento. Impianti e piste si colorano di conseguenza. Il video usa un’istantanea registrata una volta per la demo; in produzione non facciamo scraping dei comprensori.'], li: ['Formati: JSON o CSV, via URL o webhook.', 'Abbinamento per nome dell’impianto o riferimento OpenStreetMap.', 'Avvisi quando un feed smette di aggiornarsi.'] },
        { h: 'Copertura nevosa da satellite', p: ['Sentinel-2 vede chiaramente la neve in due bande, il verde e l’infrarosso a onde corte. La loro differenza normalizzata, l’NDSI, indica neve sopra 0,4. Elaborata sui nostri server con le nuvole mascherate, diventa un livello per data: utile per confrontare le stagioni e vedere dove l’innevamento programmato regge il comprensorio.'] },
      ],
      shots: [
        { title: 'Schede per settore', caption: 'Neve, vento e zero termico per settore, valori registrati.' },
        { title: 'Lo zero termico in una giornata', caption: 'Un piano alla quota dello zero termico che scorre lungo le ore registrate.' },
        { title: 'Impianti per stato', caption: 'Colori da un’istantanea demo registrata una volta, non da un feed in diretta.' },
        { title: 'Copertura nevosa in due date', caption: 'Copertura nevosa NDSI di Sentinel-2, nuvole mascherate, sul terreno.' },
      ],
    },
    georef: {
      title: 'Georeferenziare video 360 e da gimbal senza strumenti topografici',
      seoTitle: 'Georeferenziare video 360 senza strumenti topografici',
      seoDescription: 'Porta sulla mappa ricostruzioni 3D da video 360 e da gimbal senza GNSS topografico: GPS della camera, allineamento, adattamento al terreno, punti di controllo.',
      excerpt: 'Niente stazione totale, niente RTK, niente punti d’appoggio: come il GPS della camera, un passaggio di allineamento e un adattamento al modello di elevazione mettono al posto giusto una ricostruzione da video sugli sci.',
      keywords: ['georeferenziare video 360', 'georeferenziare gaussian splat', 'COLMAP model_aligner GPS', 'allineare nuvola di punti al DEM', 'allineamento ICP terreno'],
      faqs: [
        { q: 'Quanto è preciso?', a: 'Il GPS di telefono e camera è preciso a pochi metri in orizzontale, meno in verticale. L’adattamento al terreno corregge gran parte dell’errore verticale. Aspettati un posizionamento metrico, non topografico.' },
        { q: 'Che sistema di coordinate usate?', a: 'ETRS89 / UTM fuso 31N (EPSG:25831) per Andorra, salvato con l’acquisizione come origine e trasformazione 4×4.' },
        { q: 'Posso posizionare un’acquisizione da solo?', a: 'Sì. Il posizionamento con tre punti è gratuito da vedere e regolare nel browser. L’allineamento automatico gira sui nostri server ed è a pagamento.' },
      ],
      intro: 'Una ricostruzione esce dallo structure from motion nel proprio sistema: forma corretta, scala, posizione e orientamento sconosciuti. Per metterla sulla mappa accanto a piste e impianti serve una trasformazione. Su una pista da sci non c’è una squadra di topografi, quindi la trasformazione deve venire da ciò che hanno registrato le camere.',
      takeaways: [
        'La Insta360 X4 e l’iPhone registrano il GPS; la Osmo Pocket 3 no.',
        'Un allineamento a sette parametri sul GPS della camera dà scala, rotazione e posizione.',
        'Adattare i punti del suolo al modello di elevazione corregge la quota.',
        'Per video senza GPS bastano tre punti di controllo segnati sul terreno.',
      ],
      sections: [
        { h: 'Il GPS delle camere', p: ['La camera 360 salva il GPS nei suoi file video; l’iPhone lo scrive in ogni foto; un telefono registra la traccia GPX della giornata. Ogni fotogramma riceve una posizione interpolata tra i punti più vicini, convertita in UTM fuso 31N.'] },
        { h: 'Allineare la ricostruzione', p: ['Il model aligner di COLMAP prende le posizioni delle camere ricostruite e le loro posizioni GPS e risolve la trasformazione di similitudine tra le due: scala, rotazione e traslazione. Una soglia robusta di pochi metri scarta i punti sbagliati che ogni telefono dà sotto il tetto di una stazione.'] },
        { h: 'Adattare al terreno', p: ['La quota GPS è il dato più debole. I punti del suolo della ricostruzione vengono adattati al modello di elevazione con ICP, e lo spostamento verticale viene riportato. Un’acquisizione che galleggia due metri sopra la neve si scopre qui.'] },
        { h: 'Video senza GPS', p: ['La Osmo Pocket 3 non registra la posizione. La sua ricostruzione si posiziona con tre o più punti segnati su elementi riconoscibili, il piede di un pilone, un angolo di stazione, una roccia, abbinati sul terreno. Si può anche coregistrare con una ricostruzione con GPS della stessa zona.'] },
      ],
      shots: [
        { title: 'La traccia della giornata', caption: 'La traccia GPX sulla mappa, con le posizioni delle camere come punti.' },
        { title: 'Prima e dopo l’allineamento', caption: 'La ricostruzione nel proprio sistema, poi sulla mappa.' },
        { title: 'Adattamento al terreno', caption: 'I punti del suolo si agganciano al modello di elevazione; lo spostamento verticale in metri.' },
        { title: 'Tre punti per una clip da gimbal', caption: 'Posizionare una ricostruzione della Osmo Pocket 3 con tre punti di controllo.' },
      ],
    },
    b2b: {
      title: 'Gemelli digitali per comprensori sciistici e ingegneria funiviaria',
      seoTitle: 'Gemelli digitali per comprensori sciistici e funivie',
      seoDescription: 'Un gemello digitale nel browser per comprensori sciistici e ingegneri funiviari: piste e impianti in 3D, acquisizioni as-built, meteo e stato per settore.',
      excerpt: 'Terreno, piste e impianti da dati aperti, acquisizioni di impianti e stazioni come costruiti, meteo e stato per settore: un gemello di un comprensorio che si apre nel browser.',
      keywords: ['gemello digitale comprensorio sciistico', 'impianto a fune as-built', 'ingegneria funiviaria 3D', 'software gestione impianti montagna', 'GIS 3D comprensorio sciistico'],
      faqs: [
        { q: 'A chi è rivolto?', a: 'Ai team operativi e marketing dei comprensori, ai gestori di montagna con più comprensori e alle società di ingegneria che progettano, installano o ispezionano impianti.' },
        { q: 'Bisogna installare qualcosa?', a: 'No. Si apre nel browser, su desktop o telefono. Le acquisizioni sono elaborate sui nostri server; i livelli gratuiti girano sul dispositivo del visitatore.' },
        { q: 'Possiamo usare i nostri dati?', a: 'Sì: il vostro feed di stato di impianti e piste, le vostre stazioni meteo, il vostro rilievo o CAD di impianti e stazioni. I piani a pagamento li collegano; nulla di vostro viene condiviso.' },
      ],
      intro: 'Un comprensorio sciistico è infrastruttura distribuita su una montagna: impianti con decine di piloni, stazioni, reti di innevamento, piste che cambiano ogni inverno. Chi lo gestisce e lo costruisce lavora con mappe delle piste, disegni CAD e fogli di calcolo. Una vista 3D condivisa del terreno reale aiuta tutti.',
      takeaways: [
        'Operazioni: meteo, neve, stato di impianti e piste per settore, sul terreno.',
        'Ingegneria funiviaria: acquisizioni as-built di piloni e stazioni, posizionate sulla mappa.',
        'Marketing: sorvoli 3D e foto 360 fissate dove sono state scattate.',
        'Livelli gratuiti nel browser; elaborazione delle acquisizioni e feed in diretta nei piani a pagamento.',
      ],
      sections: [
        { h: 'Una vista per tutta la montagna', p: ['Terreno da un modello di elevazione aperto, piste e impianti da OpenStreetMap tramite OpenSkiMap, cime con nome, classi di pendenza ombreggiate. Sopra, le acquisizioni di una giornata di riprese, georeferenziate. Meteo per settore, copertura nevosa e stato degli impianti dal feed del comprensorio la completano. Tutto si apre nel browser, senza installare nulla.'] },
        { h: 'Impianti come costruiti', p: ['Per una società di ingegneria funiviaria conta la linea stessa: posizione e altezza dei piloni, franchi sul terreno, ingombri delle stazioni. Un’acquisizione da video non sostituisce un rilievo, ma dà a tutte le parti la stessa immagine di ciò che c’è, posata sul terreno, prima che qualcuno salga in montagna.'], li: ['Linea dei piloni confrontata con la linea mappata e il profilo del terreno.', 'Stazioni e piloni acquisiti in 3D con camere consumer.', 'I modelli di progetto (IFC) possono stare accanto all’acquisizione nello stesso visualizzatore.'] },
      ],
      shots: [
        { title: 'Cinque livelli, una montagna', caption: 'Acquisizioni, piste, cime, meteo e copertura nevosa in un’unica vista.' },
        { title: 'Un impianto come costruito', caption: 'Piloni e stazione di monte acquisiti da video, posati sul terreno.' },
      ],
    },
  },
}

export const SKI_TWIN_POSTS_IT: BlogPost[] = buildSkiPosts(T)
