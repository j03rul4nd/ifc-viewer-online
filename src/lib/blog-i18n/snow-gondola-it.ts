import { buildSnowGondolaPost, type SnowGondolaText } from '../blog-snow-gondola-en'

const IT: SnowGondolaText = {
  lang: 'it',
  category: 'Gemelli digitali',
  post: {
    title: 'Mappa piste 3D con neve misurata e una cabinovia in IFC',
    seoTitle: 'Mappa piste 3D con neve misurata e cabinovia',
    seoDescription: 'Apri una mappa piste 3D nel browser: piste e impianti della mappa, altezza della neve misurata e una stazione di cabinovia in IFC con le cabine in moto.',
    excerpt: 'Un piccolo comprensorio sciistico dell’Alto Adige, disegnato dalla mappa aperta. L’altezza della neve l’hanno misurata persone sulla montagna. La stazione della cabinovia è un file IFC, e le cabine della mappa ci passano dentro.',
    heroAlt: 'Stazione di cabinovia in IFC all’imbrunire con le luci accese, cabine sulla fune e una pista rossa che sale sulla montagna innevata alle spalle',
    keywords: ['mappa piste 3D', 'mappa sci 3D', 'comprensorio sciistico 3D', 'mappa altezza neve', 'altezza neve Alto Adige', 'API stato impianti di risalita', 'stazione cabinovia', 'IfcSensor', 'gemello digitale'],
    faqs: [
      { q: 'Lo stato degli impianti su questa mappa è dal vivo?', a: 'No. Gli impianti seguono una giornata simulata, e lo schermo lo dice. Tra i valori che cambiano, solo l’altezza della neve viene da una fonte reale.' },
      { q: 'Da dove viene l’altezza della neve?', a: 'Da tre punti di misura a San Martino (Reinswald), pubblicati dall’Open Data Hub South Tyrol con licenza CC0. Ogni valore compare con la data in cui è stato misurato.' },
      { q: 'Esiste un’API aperta con lo stato degli impianti di risalita?', a: 'Non ne abbiamo trovata una con una licenza aperta chiara. Se gestisci un comprensorio, il tuo sistema può alimentare la stessa scena.' },
      { q: 'Posso mettere la mia stazione sulla mappa?', a: 'Sì, con un IFC che contenga le sue coordinate. Se ha un elemento chiamato “Drive wheel”, la fune della mappa arriva fin lì.' },
    ],
    refNotes: ['Altezza della neve, neve fresca e temperatura in punti di tutto l’Alto Adige, con licenza CC0. Alcuni dati hanno diversi anni, quindi controlla la data.', 'L’elenco dei tipi di sensore dell’IFC. L’altezza della neve è uno di questi.', 'Impianti, piste, edifici e strade della zona, dei loro collaboratori (ODbL).'],
    intro: [
      'Una mappa delle piste ti dice dove sono le piste. Di rado ti dice quanta neve c’è, e non ti fa entrare nella stazione dove comincia la giornata.',
      'Questa fa entrambe le cose. È Reinswald, in italiano San Martino, un piccolo comprensorio dell’Alto Adige. Piste e impianti vengono dalla mappa aperta, la neve è stata misurata sul posto e la stazione della cabinovia è un file IFC.',
    ],
    open: ['Puoi ', 'aprire la montagna', ' nel browser, senza account. Le altezze della neve sono reali e hanno una data. La stazione è inventata e la giornata degli impianti è simulata.'],
    takeaways: [
      'L’altezza della neve vale qualcosa solo con la sua data. Dopo 48 ore questa mappa smette di mostrarla come attuale.',
      'In IFC un nivometro è un IfcSensor. La lettura resta fuori dal file e lo trova con il suo GlobalId.',
      'Le cabine della mappa attraversano l’edificio del file e girano intorno alla sua puleggia motrice.',
      'Non abbiamo trovato una fonte aperta con lo stato degli impianti, quindi qui seguono una giornata simulata.',
    ],
    parts: [
      {
        h: 'Neve che puoi verificare',
        p: [
          ['La mattina del 27 dicembre 2026 qualcuno ha misurato la neve in tre punti di questa montagna. ', 'La provincia pubblica le misure come dati aperti', ', di uso libero, e la scena le richiede quando la apri.'],
        ],
        table: {
          headers: ['Punto', 'Quota', 'Neve', 'Neve fresca', 'Misurato'],
          rows: [
            ['Stazione a valle', '1.570 m', '30 cm', '20 cm', '27 dic 2026, 07:54'],
            ['Arrivo della cabinovia', '2.130 m', '40 cm', '25 cm', '27 dic 2026, 07:54'],
            ['Arrivo della seggiovia Sattele', '2.460 m', '40 cm', '25 cm', '27 dic 2026, 07:54'],
          ],
        },
        after: 'Quando la apri ricevi l’ultima misura, quindi i tuoi numeri possono essere diversi. La parte blu della scala è l’altezza della neve, e la data è sempre accanto.',
      },
      {
        h: 'Perché la data conta più del numero',
        p: [
          'La stessa fonte aperta contiene anche un dato del 2017. È identico, nell’aspetto, a quelli nuovi. Una mappa che lo mostra senza data ti dice che c’è neve quando forse non ce n’è.',
          'Perciò la regola è semplice: una misura di più di 48 ore fa non viene mostrata come attuale. Il nivometro allora non segna nulla, ed è la risposta giusta.',
          'Anche il bianco a terra segue i tre punti. Tra un punto e l’altro si calcola in base alla quota, e sotto il più basso supponiamo 5 cm in meno ogni 100 metri di discesa. È un disegno, non un rilievo.',
        ],
      },
      {
        h: 'Una fune che attraversa un edificio',
        p: [
          'La mappa sa dove passa la cabinovia, ma non conosce l’edificio da cui parte. Quell’edificio l’abbiamo disegnato noi: 208 oggetti, con il piano d’imbarco, cinque tornelli per lo skipass, una sala di comando e un tetto in legno.',
          ['La fune della mappa arriva sulla puleggia motrice del file, e le cabine le girano intorno. Accanto alla stazione c’è il nivometro, ', 'un sensore del tipo standard per l’altezza della neve', '. Un secondo file mette lo stesso nivometro in cima.'],
        ],
      },
      {
        h: 'Una giornata sugli impianti',
        p: ['L’orologio percorre una giornata intera in 24 secondi. È simulata, e una scritta sullo schermo lo dice per tutto il tempo.'],
        steps: [
          { title: 'Gli impianti aprono', body: 'Le luci sopra il piano d’imbarco diventano verdi, la puleggia gira e partono le prime cabine.' },
          { title: 'Si alza il vento', body: 'Prima delle 13:00 due impianti vengono messi in attesa. Le loro luci diventano arancioni e le cabine aspettano.' },
          { title: 'Tutto chiude', body: 'Nel tardo pomeriggio le luci diventano rosse e sulle piste compaiono le strisce di chiusura.' },
        ],
      },
      {
        h: 'Dalla stazione a tutta la montagna',
        p: [
          'Il percorso sale con le cabine, da 1.570 a 2.130 metri. I piloni stanno dove li ha la mappa; la loro altezza e la curva della fune sono stimate.',
          ['Alla fine vedi tutte le piste della mappa con il loro colore. Come piste e impianti passano dalla mappa aperta al 3D ', 'è spiegato in un altro articolo', '.'],
        ],
      },
      {
        h: 'Che cosa chiederebbe chi gestisce la stazione',
        p: ['Fai clic sul motore, nel piano d’imbarco. La risposta è nel file, non in una cartella da un’altra parte:'],
        table: {
          headers: ['Oggetto', 'Che cosa dice', 'Tipo di valore'],
          rows: [
            ['Motore principale', '520 kW, 690 V', 'Valore dimostrativo'],
            ['Puleggia motrice', 'Fune a 6 m/s, guarnizione usurata al 18%', 'Valore dimostrativo'],
            ['Prossima ispezione', '10 maggio 2027', 'Valore dimostrativo'],
            ['Nivometro', 'Altezza della neve e data', 'Misurato'],
            ['Luci sopra il piano d’imbarco', 'In funzione, in attesa, chiuso', 'Simulato'],
          ],
        },
        after: 'Tre tipi di valore in un solo edificio. Ognuno dice di che tipo è, così nessuno scambia un numero dimostrativo per uno reale.',
      },
      {
        h: 'Fallo con la tua montagna',
        p: ['Serve meno di quanto sembri:'],
        steps: [
          { title: 'Apri la mappa sul tuo comprensorio', body: 'Piste e impianti compaiono ovunque OpenStreetMap li abbia.' },
          { title: 'Aggiungi l’IFC della tua stazione', body: 'Se il file contiene le coordinate, va al suo posto da solo. Altrimenti cerca l’indirizzo e mettilo lì.' },
          { title: 'Collega le tue letture', body: 'Basta un elenco sul web o un server MQTT. Indica al visualizzatore quale lettura appartiene a quale sensore.' },
        ],
        after: ['Il terzo passo è uguale per un edificio. ', 'Questa autostazione è collegata così', ', un passo alla volta.'],
      },
    ],
    shots: [
      { alt: 'La stazione della cabinovia alle 17:19 della giornata simulata, con luci rosse e piste chiuse a strisce rosse', caption: 'Trascina il bordo: la giornata simulata alle 11:29, con quattro impianti in funzione, e alle 17:19, con tutti chiusi.', before: { alt: 'La stessa stazione alle 11:29 della giornata simulata, con luci verdi e piste aperte', labels: ['11:29', '17:19'] } },
      { alt: 'Nivometro IFC accanto alla stazione della cabinovia, con la scala blu fino a 30 centimetri e la data della lettura', caption: 'Il nivometro a valle: 30 cm, misurati il 27 dicembre 2026 alle 07:54.' },
      { alt: 'Lo stesso nivometro sulla neve aperta vicino alla stazione a monte, blu fino a 40 centimetri', caption: 'Il nivometro in cima: 40 cm. Si trova vicino all’impianto, non nel vero punto di misura.' },
      { alt: 'Piano d’imbarco della stazione di cabinovia in IFC, con cabine rosse che girano intorno alla puleggia motrice sotto un tetto in legno', caption: 'Il piano d’imbarco. L’edificio viene dal file; la fune e le sue cabine vengono dalla mappa.' },
      { alt: 'Vista durante la salita, con cabine sulla fune, un pilone e piste in rosso sulla neve', caption: 'La salita. I piloni vengono dalla mappa, la loro altezza è stimata.' },
      { alt: 'Tutto il comprensorio di Reinswald dall’alto, con piste in rosso e tre altezze della neve con la data', caption: 'Tutta la montagna, con i tre punti misurati.' },
    ],
    honest: { title: 'Neve reale, stazione inventata', text: 'Il comprensorio, la provincia e la società degli impianti non hanno nulla a che fare con questa pagina. La stazione è nostra e non somiglia a quella vera. Non usare questa mappa per decidere se andare a sciare: chiedi al comprensorio e leggi il bollettino valanghe.' },
    limitsH: 'Che cosa non fa',
    limits: [
      'Non ti dice quali impianti sono aperti oggi.',
      'Non dà informazioni sulle valanghe né sulla qualità della neve.',
      'La montagna è disegnata da un rilievo mondiale, quindi mancano i piccoli dossi e avvallamenti.',
    ],
    toolWhy: 'Apri l’IFC della tua stazione o del tuo edificio e mettilo sulla sua montagna. Gratis, e non si carica nulla.',
  },
}

export const SNOW_GONDOLA_POST_IT = buildSnowGondolaPost(IT)
