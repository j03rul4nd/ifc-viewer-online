import type { TerrainCopy } from './types'

export const it: TerrainCopy = {
  title: 'IFC su terreno 3D — Il tuo modello in un paesaggio vivo',
  desc: 'Apri un IFC nel browser e posalo sul vero rilievo 3D: prati fioriti, alberi, roccia sui pendii e foschia sui crinali lontani. Gratis, senza caricare nulla.',
  nav: 'IFC su terreno 3D',
  kicker: 'Mappa · Vista Presentazione',
  h1: ['Il tuo modello IFC su un vero terreno 3D', 'in un paesaggio di montagna vivo, nel browser'],
  lead: 'Trascina un file IFC e il visualizzatore lo posa sul rilievo reale del suo lotto, con il paese di OpenStreetMap intorno. Passa la mappa a Presentazione e il versante si anima: alberi, sottobosco in fiore, prati di fiori selvatici, roccia dove la pendenza è forte e foschia azzurra sui crinali lontani. Gratis, e il tuo file non viene caricato, a meno che non lo scelga tu.',
  cta: 'Apri la scena dal vivo',
  cta2: 'Apri il visualizzatore IFC gratuito',
  hero: {
    alt: 'Casa IFC FZK-Haus del KIT su un prato di montagna fiorito sopra Vielha, Pirenei, su terreno 3D, con il paese e la foschia della valle dietro, in IFC Viewer Online',
    cap: 'FZK-Haus (KIT) su un versante sopra Vielha, nei Pirenei: quote IGN, paese da OpenStreetMap, vista Presentazione.',
  },
  compare: {
    label: 'Semplice o Presentazione',
    h2: 'La stessa valle, due viste',
    sub: 'Trascina il cursore. Semplice tiene la mappa leggera e veloce per lavorare; Presentazione disegna il paesaggio per l’immagine da mandare al cliente.',
    before: 'Semplice',
    after: 'Presentazione',
    range: 'Sposta il divisore tra la vista Semplice e la vista Presentazione',
    alt: [
      'Valle di Vielha su terreno 3D nella vista Semplice: alberi tondi lisci e versanti verdi uniformi, con la casa IFC FZK-Haus su un versante',
      'La stessa valle nella vista Presentazione: latifoglie e conifere fatte di foglie, prati e foschia azzurra sui crinali lontani',
    ],
  },
  features: {
    label: 'Cosa aggiunge Presentazione',
    h2: 'Un paesaggio, non un tappeto verde',
    items: [
      { h: 'Alberi con chiome vere', p: 'Chiome di latifoglie e conifere fatte di carte di foglie, attraversate dalla luce. In montagna il mix segue la quota e l’esposizione di ogni versante.' },
      { h: 'Sottobosco e prati in fiore', p: 'Arbusti ed erba ai piedi degli alberi e prati di fiori selvatici intorno all’edificio, limitati alla zona vicina al modello perché la scena resti fluida.' },
      { h: 'Roccia dove il pendio è ripido', p: 'Le pareti ripide diventano roccia nuda e il terreno dolce resta verde, in base alla pendenza del rilievo stesso.' },
      { h: 'Foschia sui crinali lontani', p: 'Le montagne lontane sfumano nell’aria azzurra, come all’aperto, e lo sguardo trova prima l’edificio.' },
    ],
  },
  gallery: {
    label: 'Galleria',
    h2: 'Catturato nel visualizzatore, senza ritocchi',
    shots: [
      { alt: 'Crinali sopra Vielha, Pirenei, con roccia sulle pareti ripide, versanti boscosi e foschia azzurra sulle cime, su terreno 3D in IFC Viewer Online', cap: 'Dall’alto della valle: versanti boscosi, roccia sulle pareti ripide, foschia sulle cime.' },
      { alt: 'Casa IFC FZK-Haus del KIT in un prato di fiori selvatici su un versante dei Pirenei, con alberi dietro, su terreno 3D in IFC Viewer Online', cap: 'La casa nel suo prato, con alberi sul versante alle spalle.' },
      { alt: 'Casa IFC FZK-Haus del KIT su un versante ai margini di Vielha su terreno IGN, con la fonte delle quote, la licenza e il datum nel pannello mappa', cap: 'Il pannello mappa indica la fonte delle quote, la licenza e il datum.' },
    ],
  },
  live: {
    label: 'Provalo',
    h2: 'Esplora la scena da solo',
    p: 'Un clic carica qui il visualizzatore con la FZK-Haus sul suo versante sopra Vielha. Ruota, avvicinati al prato o aprila a [schermo intero](live).',
    button: 'Carica la scena 3D dal vivo',
    note: 'Scarica circa 3 MB di modello più le tessere di terreno e mappa. Più fluido su un computer con scheda grafica; sul telefono, Semplice è la vista migliore.',
    title: 'Modello IFC FZK-Haus su terreno 3D sopra Vielha, dal vivo in IFC Viewer Online',
  },
  steps: {
    label: 'Come',
    h2: 'Tre passi, un minuto',
    items: [
      { h: 'Apri il tuo IFC', p: 'Trascina il file nel [visualizzatore](viewer). Viene letto nel browser, non caricato.' },
      { h: 'Attiva la mappa', p: 'Il modello si posiziona con la propria [georeferenziazione](georef); se manca, scegli il punto sulla mappa. Attiva terreno ed edifici.' },
      { h: 'Scegli Presentazione', p: 'Nel pannello mappa scegli Presentazione. Con Clip Studio registri un sorvolo o un’immagine fissa.' },
    ],
  },
  honest: {
    label: 'Cosa è misurato e cosa è disegnato',
    h2: 'Suolo reale, vegetazione illustrativa',
    ps: [
      'Il rilievo, le strade e gli edifici sono dati: quote da modelli pubblici (IGN in Spagna, ICGC in Catalogna, GSI in Giappone, un modello mondiale altrove) e il paese da OpenStreetMap.',
      'La vegetazione è disegnata per l’immagine. Boschi e alberi compaiono dove OpenStreetMap li mappa, ma la specie e la dimensione di ogni albero e i fiori del prato sono illustrativi, non un rilievo. Usa Semplice quando ti serve una vista di lavoro sobria.',
    ],
  },
  faqLabel: 'FAQ',
  faqTitle: 'Domande',
  faq: [
    ['È gratis?', 'Sì. Aprire un IFC, la mappa 3D, il terreno e la vista Presentazione fanno parte del [visualizzatore](viewer) gratuito. Nessun account.'],
    ['Il mio IFC viene caricato da qualche parte?', 'No. Il file viene letto nel browser. Si scaricano solo tessere di mappa, quote e dati OpenStreetMap per disegnare il sito.'],
    ['Da dove viene il terreno?', 'Da modelli altimetrici pubblici: MDT dell’IGN in Spagna, ICGC in Catalogna, GSI in Giappone e un modello mondiale ovunque altrove. Il pannello mappa indica la fonte in uso e la licenza.'],
    ['Il mio modello non ha coordinate. Posso posizionarlo?', 'Sì. Se l’IFC non ha georeferenziazione, il visualizzatore ti chiede il punto sulla mappa, e poi puoi spostare e ruotare il modello.'],
    ['Funziona sul mio portatile?', 'Presentazione disegna qualche milione di triangoli vicino al modello. Un portatile recente con scheda grafica lo regge; su telefoni e computer datati usa Semplice, più sobria e molto più veloce.'],
  ],
  credits: { label: 'Crediti', p: 'Modello IFC FZK-Haus © IAI / Karlsruhe Institute of Technology (KIT), di libero uso · quote MDT © Instituto Geográfico Nacional (CC BY 4.0) · dati mappa © contributori di OpenStreetMap (ODbL).' },
  home: 'IFC Viewer Online',
  georef: 'Come funziona la georeferenziazione IFC',
  related: 'Correlati',
  bottom: ['Metti il tuo progetto sul suo versante', 'Apri un IFC, attiva la mappa e scegli Presentazione. Gratis, nel browser.'],
}
