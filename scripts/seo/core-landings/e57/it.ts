import type { PageCopy } from '../types'

export const e57: PageCopy = {
  title: 'Visualizzatore E57 online — gratis, con il tuo IFC',
  desc: 'Apri scansioni laser E57 nel browser: tutte le scansioni nella loro posizione e a colori. Leggi le coordinate, aggiungi l’IFC. L’E57 non viene caricato.',
  nav: 'Visualizzatore E57',
  kicker: 'E57 (ASTM E2807) · Tutte le scansioni del file · Senza account · Gratis',
  h1: ['Visualizzatore E57', 'nel browser, con il tuo IFC accanto alla scansione'],
  lead: 'Sì, puoi aprire un E57 senza installare nulla: aggiungilo al visualizzatore e vedi tutte le scansioni del file nella loro posizione, con il loro colore. Clicca un punto per leggerne le coordinate, misura le distanze sulla scansione, poi aggiungi il modello IFC. L’E57 viene letto nella scheda del browser e non viene caricato su un server.',
  cta: 'Apri il visualizzatore',
  cta2: 'o apri una scansione di esempio (LAS) con il suo IFC',
  note: 'Senza account. L’IFC che aggiungi accanto alla scansione può arrivare a 1,5 GB.',
  shots: [
    { alt: 'Scansione laser E57 di una sala prove industriale nel visualizzatore del browser: bracci robotici, scrivanie, schermi e sedie nel loro colore reale, con il pannello della nuvola di punti che indica 4,9 milioni di punti, E57 e i pulsanti del colore', cap: 'Un E57 da 73,8 MB di una Leica BLK360 con 4.896.310 punti. Intensità e Classificazione sono in grigio perché questo file non le contiene. Fonte della scansione:' },
    { alt: 'Vista ravvicinata di un banco con robot in una scansione E57, con la scheda Analizza aperta a destra: posizione nella scena, coordinate del file e distanza dalla camera di un punto cliccato', cap: 'Un punto del banco del robot: la sua posizione nella scena, le sue coordinate nel file e la sua distanza dalla camera. Fonte della scansione:' },
  ],
  sections: [
    {
      kind: 'steps', label: 'Come aprirlo', h2: 'Dall’E57 alla scansione con il suo IFC, in quattro passi',
      steps: [
        ['Aggiungi la scansione', 'Trascina il file E57 sulla [pagina iniziale](viewer), oppure premi lì «Apri un file IFC» e sceglilo. Il visualizzatore si apre con la scansione.'],
        ['Colorala', 'Nella scheda Aspetto scegli Colore della scansione, Intensità, Altezza o Classificazione. Una modalità per cui il file non ha dati è in grigio.'],
        ['Leggi e misura', 'Nella scheda Analizza premi «Clicca un punto» per vederne le coordinate. Nella stessa scheda puoi tenere solo una fascia di altezza, per esempio per vedere la pianta della sala. Distanza, area e angolo si agganciano ai punti della scansione.'],
        ['Aggiungi l’IFC', 'Trascina il modello sulla vista. Se la scansione c’era già, premi «Ricalcola l’allineamento» nella scheda Posizione.'],
      ],
    },
    {
      kind: 'cols', label: 'Che cosa legge', h2: 'Che cosa legge il visualizzatore da un E57, e che cosa salta',
      cols: [
        { h: 'Legge', items: [
          'Tutte le scansioni del file, ognuna con la propria posizione e rotazione.',
          'Punti in coordinate cartesiane o sferiche.',
          'Colore, intensità e classificazione, se il file li contiene. I punti senza colore sono disegnati in grigio.',
          'Il sistema di coordinate, se il file lo dichiara. L’unità è il metro e Z punta verso l’alto, come fissa lo standard.',
        ] },
        { h: 'Salta', items: [
          'Le foto salvate nell’E57. Si vedono solo i punti.',
          'I punti che lo scanner ha segnato come non validi.',
          'Parte dei punti oltre i 20 milioni: vengono sfoltiti in modo uniforme su tutte le scansioni, e il pannello dice quanti ne mostra.',
          'I file danneggiati: il visualizzatore controlla il file mentre lo legge e ti dice se è danneggiato o incompleto.',
        ] },
      ],
    },
    { kind: 'shot', label: 'Coordinate', h2: 'Leggi le coordinate di qualsiasi punto', sub: 'Funziona con la sola scansione, senza alcun modello caricato. Puoi copiare le coordinate o tagliare la scansione a quell’altezza.' },
    {
      kind: 'text', label: 'Con il modello', h2: 'Metti insieme l’IFC e l’E57',
      ps: [
        'Se l’E57 dichiara lo stesso sistema di coordinate dell’IFC, la scansione si posa sul modello. Molti E57 non ne dichiarano nessuno: allora la scansione viene centrata sul modello con un avviso, e la sposti e la ruoti nella scheda Posizione.',
        'Puoi misurare distanze, aree e angoli sulla scansione, con o senza IFC. Lo strumento prende il punto della scansione più vicino al cursore, quindi avvicinati prima di cliccare: da lontano può prendere un punto dietro a quello che volevi.',
        'Se il tuo file è LAS, LAZ o COPC, vedi il [visualizzatore LAS e LAZ](las).',
      ],
    },
  ],
  faq: [
    ['Il mio E57 viene caricato su un server?', 'No. Viene letto nella scheda del browser. L’IFC che aggiungi accanto non viene caricato, a meno che tu non scelga di inviarlo o convertirlo.'],
    ['Quanto può essere grande l’E57?', 'Il visualizzatore tiene fino a 20 milioni di punti e sfoltisce il resto in modo uniforme. Lo abbiamo provato con un E57 da 73,8 MB e 4.896.310 punti. Un file molto grande dipende dalla memoria del tuo computer.'],
    ['Mostra le foto panoramiche?', 'No. Legge i punti e il loro colore, e ignora le immagini salvate nel file.'],
    ['Posso aprire un progetto ReCap o FARO?', 'Non direttamente. Esportalo in E57, LAS o LAZ da ReCap o FARO SCENE e apri quel file.'],
    ['È gratis?', 'Sì. Aprire, colorare e allineare le scansioni è gratis e non richiede un account.'],
  ],
  bottom: ['Apri il tuo file E57', 'Nel browser, senza account.'],
}
