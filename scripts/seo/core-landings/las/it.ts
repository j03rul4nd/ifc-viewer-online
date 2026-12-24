import type { PageCopy } from '../types'

export const las: PageCopy = {
  title: 'Visualizzatore LAS, LAZ e COPC online — gratis nel browser',
  desc: 'Apri nuvole di punti LAS, LAZ e COPC nel browser: colore per classe, altezza o intensità, coordinate e modello IFC. La scansione non viene caricata.',
  nav: 'Visualizzatore LAS e LAZ',
  kicker: 'LAS da 1.0 a 1.4 · LAZ · COPC · Senza account · Gratis',
  h1: ['Visualizzatore LAS e LAZ', 'nel browser, con il tuo IFC accanto alla scansione'],
  lead: 'Sì, puoi aprire un file LAS, LAZ o COPC senza installare nulla: aggiungilo al visualizzatore e coloralo per classe, altezza o intensità. Clicca un punto per leggerne le coordinate, poi aggiungi il modello IFC per confrontarli. La scansione viene letta nella scheda del browser e non viene caricata su un server.',
  cta: 'Apri il visualizzatore',
  cta2: 'o apri una scansione di esempio con il suo IFC',
  note: 'Senza account. L’IFC che aggiungi accanto alla scansione può arrivare a 1,5 GB.',
  shots: [
    { alt: 'Nuvola di punti COPC di Notre-Dame e delle strade vicine nel visualizzatore del browser, colorata per classificazione: edifici in salmone, vegetazione in verde e terreno in marrone, con il pannello della nuvola di punti e i pulsanti del colore a destra', cap: 'Un file COPC su Notre-Dame, a Parigi, colorato per classificazione. Il file contiene 1.498.742 punti; il pannello conta quelli già caricati. Fonte della scansione:' },
    { alt: 'Rilievo LAS di un lotto con alberi e facciate vicine, con il modello IFC strutturale al suo posto nella scansione; la scheda Posizione indica la georeferenziazione in EPSG:25831', cap: 'Il nostro rilievo di esempio (sintetico, 150.000 punti) e l’IFC strutturale dello stesso lotto. Entrambi dichiarano EPSG:25831, quindi la scansione si posa da sola sul modello.' },
  ],
  sections: [
    {
      kind: 'steps', label: 'Come aprirlo', h2: 'Dal file alla scansione con il suo IFC, in quattro passi',
      steps: [
        ['Aggiungi la scansione', '[Apri il visualizzatore](viewer), premi «Apri un file IFC» e poi «Aggiungi dati», e scegli il file LAS, LAZ o COPC. Una volta nel visualizzatore puoi anche trascinare i file sulla vista 3D.'],
        ['Colorala', 'Nella scheda Aspetto scegli Colore della scansione, Intensità, Altezza o Classificazione. Una modalità per cui il file non ha dati è in grigio.'],
        ['Leggi un punto', 'Nella scheda Analizza premi «Clicca un punto» per vedere le coordinate come sono nel file, con classe e intensità se esistono. Puoi anche tenere solo una fascia di altezza.'],
        ['Aggiungi l’IFC', 'Trascina il modello sulla vista. Se la scansione c’era già, premi «Ricalcola l’allineamento» nella scheda Posizione. Con un IFC caricato, distanze, aree e angoli si agganciano ai punti della scansione.'],
      ],
    },
    {
      kind: 'table', label: 'Formati', h2: 'Che cosa legge il visualizzatore da ogni formato',
      head: ['Formato', 'Che cosa aspettarsi'],
      rows: [
        ['LAS', 'Versioni da 1.0 a 1.4, formati di punto da 0 a 10.'],
        ['LAZ', 'Decompresso nel browser. L’intero file deve stare in memoria, quindi il limite è di 600 MB.'],
        ['COPC', 'Letto a pezzi, prima i punti più radi, con più dettaglio quando ti avvicini. È la scelta migliore per un rilievo grande.'],
        ['Più di 20 milioni di punti', 'Da un LAS o LAZ il visualizzatore tiene i primi 20 milioni di punti del file, e il pannello dice quanti ne mostra sul totale.'],
      ],
    },
    { kind: 'shot', label: 'Con il modello', h2: 'La scansione e l’IFC nello stesso punto', sub: 'Quando i due file dichiarano lo stesso sistema di coordinate, il visualizzatore posa la scansione sul modello. Puoi [aprire questa scena](scanScene) o [scaricare il LAS di esempio](scanFile) (3,9 MB) e ripetere i passi.' },
    {
      kind: 'cols', label: 'Limiti', h2: 'Che cosa fa e che cosa no',
      cols: [
        { h: 'Fa', items: [
          'Mostra più scansioni insieme, ognuna con la propria visibilità.',
          'Posiziona la scansione in base al suo sistema di coordinate, oppure te la fa spostare, ruotare e scalare a mano nella scheda Posizione.',
          'Nasconde delle classi, per esempio la vegetazione, se il file è classificato.',
          'Disegna curve di livello e limita la scansione a una fascia di altezza.',
        ] },
        { h: 'Non fa', items: [
          'Modificare, classificare o esportare la nuvola di punti.',
          'Misurare una distanza, un’area o un angolo finché non c’è un IFC nella scena. Leggere le coordinate di un punto funziona anche senza.',
          'Sapere dove va una scansione senza sistema di coordinate: la centra sul modello, con un avviso.',
          'Aprire progetti RCP, RCS o FARO. Esportali prima in [E57](e57), LAS o LAZ.',
        ] },
      ],
    },
  ],
  faq: [
    ['La mia scansione viene caricata su un server?', 'No. I file LAS, LAZ e COPC vengono letti nella scheda del browser. L’IFC che aggiungi accanto non viene caricato, a meno che tu non scelga di inviarlo o convertirlo.'],
    ['Posso aprire un LAZ senza convertirlo in LAS?', 'Sì, fino a 600 MB. Oltre, salvalo come COPC, che viene letto a pezzi. Alcuni vecchi LAZ usano una compressione che il visualizzatore non può leggere; te lo dice, e basta salvarli di nuovo come LAS o COPC.'],
    ['Posso aprire una scansione senza un IFC?', 'Sì. La scansione viene posizionata da sola, e puoi colorarla, tagliarla in altezza e leggere le coordinate. Per misurare le distanze serve un IFC nella scena.'],
    ['Perché il pannello mostra meno punti del mio file?', 'Un COPC carica più punti quando ti avvicini. Un LAS o LAZ con più di 20 milioni di punti viene letto fino a quel numero.'],
    ['È gratis?', 'Sì. Aprire, colorare e allineare le scansioni è gratis e non richiede un account.'],
  ],
  bottom: ['Apri il tuo file LAS o LAZ', 'Nel browser, senza account.'],
}
