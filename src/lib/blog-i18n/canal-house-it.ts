import { buildCanalHousePost, type CanalHouseText } from '../blog-canal-house-en'

const IT: CanalHouseText = {
  lang: 'it',
  category: 'Strumenti e confronti',
  post: {
    title: 'Scarica da sola? Una casa in IFC sopra la vera fognatura della sua strada',
    seoTitle: 'Scarichi di una casa e quota della fognatura, in IFC',
    seoDescription: 'La tua cantina è più bassa della fognatura? Guarda una casa in IFC sopra la rete vera della sua strada, ogni tubo alla sua quota, da un WFS.',
    excerpt: 'Una casa con cantina a Delft, in un file IFC, sopra la vera fognatura della sua strada. Il piano terra scarica da solo. La cantina no.',
    heroAlt: 'Una casa in mattoni tagliata a metà sopra una strada di vetro, con scarichi verdi, rossi e blu e la fognatura arancione accanto',
    keywords: ['cantina sotto la fognatura', 'quota di scorrimento', 'fognatura 3D', 'sottoservizi 3D', 'visualizzatore WFS 3D', 'WFS e IFC', 'fognature BIM', 'IfcPipeSegment', 'IfcDistributionSystem', 'pompa di sollevamento cantina'],
    faqs: [
      { q: 'Che cos’è la quota di scorrimento di una fognatura?', a: 'L’altezza del fondo interno del tubo, dove corre l’acqua. Si misura dal livello zero del paese, non dalla strada.' },
      { q: 'Come capisco se una cantina può scaricare da sola?', a: 'Confronta le quote. Lo scarico deve arrivare in strada sopra la fognatura, e gli apparecchi devono stare sopra il livello della strada. Altrimenti serve una pompa o una protezione contro il riflusso, secondo le regole locali.' },
      { q: 'Posso aprire un WFS insieme a un file IFC?', a: 'Sì. Incolla l’indirizzo del WFS nei livelli di dati del visualizzatore. Il livello finisce nello stesso posto del modello, senza account.' },
      { q: 'Posso usare questa mappa per scavare?', a: 'No. Chiedi prima l’avviso ufficiale del tuo paese. Nei Paesi Bassi si chiama KLIC.' },
    ],
    refNotes: [
      'Una lista di controllo per gli scarichi, in olandese. Chiede una pompa o una protezione contro il riflusso sotto i 150 mm sopra la strada, e cita la NEN 3215, articolo 4.1.4.',
      'La guida di un produttore, con l’ansa del tubo in pressione sopra il livello di riflusso.',
      'Il registro delle fognature che i comuni olandesi condividono, con i suoi servizi web.',
      'La classe che unisce tubi, pozzetti e apparecchi in un sistema con uno scopo.',
      'Il servizio olandese che dice dove passano cavi e tubi prima di scavare.',
      'Gli edifici, le strade e gli alberi, dei loro contributori (ODbL).',
    ],
    intro: [
      'Una cantina con bagno sembra facile. Poi qualcuno chiede a che altezza sta la fognatura, e nessuno lo sa.',
      'Nei Paesi Bassi si può consultare. Così abbiamo disegnato una casa a Delft in un file IFC, l’abbiamo messa sulla mappa e abbiamo fatto arrivare accanto la vera fognatura della strada.',
    ],
    open: ['Puoi ', 'aprire la casa con la sua fognatura', ' nel browser, senza account. La casa è inventata. La fognatura no.'],
    takeaways: [
      'Conta la quota del fondo della fognatura, non quanto sembra profonda.',
      'Il piano terra arriva in strada 49 centimetri sopra la fognatura e scarica da solo.',
      'Lo scarico della cantina finisce 1,11 metri più in basso, quindi una pompa deve sollevare l’acqua.',
      'I tubi arrivano da un WFS pubblico. La tua rete si può disegnare allo stesso modo.',
    ],
    parts: [
      {
        h: 'Otto quote raccontano tutta la storia',
        p: ['Tutte le altezze sono in metri sopra il NAP, il livello zero olandese. Leggi la tabella dall’alto in basso, come farebbe l’acqua:'],
        table: {
          headers: ['Che cosa', 'Quota', 'Fonte'],
          rows: [
            ['Punto più alto del tubo in pressione', '+0,85', 'Casa'],
            ['Piano terra', '+0,60', 'Casa'],
            ['Strada', '+0,30', 'Rilievo laser'],
            ['Scarico verde, dove incontra la fognatura', '−0,63', 'Casa'],
            ['Parte alta della fognatura', '−1,13', 'Registro'],
            ['Fondo della fognatura', '−1,53', 'Registro'],
            ['Pavimento della cantina', '−2,00', 'Casa'],
            ['Scarico rosso, dove entra nel pozzetto', '−2,64', 'Casa'],
          ],
        },
        after: 'Quello che sta sopra la fognatura può caderci dentro. Quello che sta sotto no.',
      },
      {
        h: 'Il piano terra scarica da solo',
        p: [
          'La cucina, il gabinetto e il bagno di sopra condividono il tubo verde. Scende di un centimetro al metro e arriva con margine.',
          ['C’è una seconda regola. Dopo una pioggia forte una fognatura può riempirsi fino alla strada. Nei Paesi Bassi, ', 'quello che sta a meno di 15 centimetri sopra la strada', ' ha bisogno di una pompa o di una protezione contro il riflusso. Questo pavimento sta a 30.'],
        ],
      },
      {
        h: 'La cantina ha bisogno di una pompa',
        p: [
          'La doccia, il gabinetto e la lavatrice di sotto scaricano in un pozzetto sotto il pavimento. Un galleggiante avvia la pompa quando l’acqua sale.',
          ['Il tubo arancione fa una cosa che sembra strana: sale ', 'sopra il livello della strada', ' e poi ridiscende. Quell’ansa serve perché una fognatura piena non possa tornare in casa. Una valvola aiuta, ma l’ansa non dipende da lei.'],
        ],
      },
      {
        h: 'La pioggia ha il suo tubo fino alla strada',
        p: ['Il blu è pioggia. Il registro mostra una sola fognatura in questa strada per le due acque, quindi oggi i due tubi finiscono nello stesso posto. La casa le tiene separate lo stesso. Se un giorno il comune posa un tubo per la pioggia, nessuno dovrà aprire il pavimento.'],
      },
      {
        h: 'Da dove viene la fognatura',
        p: [
          ['I comuni olandesi scrivono i loro tubi in ', 'un registro comune', ', aperto a tutti. Risponde con un WFS, un servizio che consegna dati di mappa con tutti i loro campi. La scena li chiede quando si apre.'],
          'In questa parte di Delft ha restituito 363 tubi il 28 dicembre 2026, e 362 avevano la quota. Non è così dappertutto. Nelle zone di Utrecht e Leida che abbiamo guardato, nessuno l’aveva. Lì il visualizzatore disegna il tubo piatto sulla strada e non inventa nulla.',
        ],
        table: {
          headers: ['Campo del registro', 'Che cosa dà'],
          rows: [
            ['breedteLeiding', 'Larghezza del tubo, in millimetri'],
            ['bobBeginpuntLeiding', 'Quota del fondo all’inizio'],
            ['bobEindpuntLeiding', 'Quota del fondo alla fine'],
            ['maaiveldhoogte', 'Quota del terreno a un pozzetto'],
            ['hoogtePut', 'Profondità del pozzetto'],
          ],
        },
      },
      {
        h: 'Come sono scritti gli scarichi nell’IFC',
        p: [['Un tubo da solo dice poco. ', 'Un sistema', ' dice a che cosa serve, e in questo file ce ne sono tre:']],
        table: {
          headers: ['Che cosa', 'Classe', 'Tipo'],
          rows: [
            ['Scende da sola', 'IfcDistributionSystem', 'WASTEWATER'],
            ['Sollevata dalla pompa', 'IfcDistributionSystem', 'SEWAGE'],
            ['Pioggia', 'IfcDistributionSystem', 'RAINWATER'],
            ['Tubi', 'IfcPipeSegment', 'RIGIDSEGMENT'],
            ['Pozzetto della pompa', 'IfcDistributionChamberElement', 'SUMP'],
            ['Pompa', 'IfcPump', 'SUBMERSIBLEPUMP'],
            ['Galleggiante', 'IfcSensor', 'LEVELSENSOR'],
          ],
        },
        after: 'Ogni tubo sdraiato porta anche la pendenza e la quota ai due capi. Cliccane uno per leggerle.',
      },
      {
        h: 'Fallo con il tuo edificio',
        p: ['Funziona con qualsiasi rete che scriva le sue quote: fognatura, acqua, gas o teleriscaldamento.'],
        steps: [
          { title: 'Apri il tuo IFC sulla mappa', body: 'Con le coordinate nel file finisce al suo posto e alla sua altezza.' },
          { title: 'Aggiungi la rete', body: 'Nei Paesi Bassi scegli le fognature dall’elenco dei dati pubblici. Altrove incolla l’indirizzo di un WFS o trascina un GeoJSON o uno Shapefile.' },
          { title: 'Spunta «Disegna come tubi»', body: 'È nello stile del livello. Indica quale campo è il diametro e quali sono le quote.' },
          { title: 'Rendi il suolo di vetro', body: 'Con il pulsante con la freccia in giù, sul bordo destro della mappa.' },
        ],
        after: ['Se i tubi galleggiano o affondano, ci sono due livelli zero mescolati. ', 'Controlla prima coordinate e altezze', '.'],
      },
    ],
    shots: [
      { alt: 'Casa in mattoni con cantina sopra una strada di vetro, con una fognatura arancione lungo il canale', caption: 'Trascina il bordo: la strada, e la stessa strada diventata vetro. In arancione la vera fognatura; i cilindri scuri sono i suoi pozzetti.', before: { alt: 'La stessa casa in mattoni nella sua strada sul canale, con alberi e vicini', labels: ['Strada', 'Sotto'] } },
      { alt: 'Casa tagliata a metà, con uno scarico verde che va verso la fognatura arancione della strada', caption: 'La casa tagliata a metà. Il tubo verde scende da solo.' },
      { alt: 'Cantina tagliata, con uno scarico rosso sotto il pavimento che finisce in un pozzetto nero con una pompa blu', caption: 'Il tubo rosso finisce nel pozzetto, più in basso della fognatura a destra. Il tubo arancione sale dalla pompa.' },
      { alt: 'Scavo davanti alla casa con un tubo blu per la pioggia e uno verde per le acque nere che arrivano alla fognatura pubblica', caption: 'La strada aperta: pioggia in blu, acque nere in verde, fognatura pubblica in arancione.' },
      { alt: 'Quartiere di Delft visto in trasparenza, con fognature arancioni sotto tutte le strade', caption: 'Tutto il quartiere. Clicca un tubo per leggerne la scheda.' },
    ],
    honest: { title: 'Casa inventata, fognatura vera', text: 'Nessuno progetta questa casa. Sta su un parcheggio. I suoi tubi hanno misure comuni che nessuno ha calcolato, e il punto in cui incontrano la fognatura l’abbiamo scelto noi. Le quote della fognatura sono quelle scritte dal comune, e non le abbiamo misurate.' },
    limitsH: 'Che cosa non fa',
    limits: [
      'Non calcola quanta acqua può portare un tubo.',
      'Non conosce le tue regole locali. È il comune a decidere come ti allacci.',
      'Non vale come avviso prima di scavare. Qui mancano allacci, cavi e gas.',
    ],
    toolWhy: 'Apri il tuo edificio e metti sotto i tubi della sua strada. Gratis, e il tuo file IFC non viene caricato.',
  },
}

export const CANAL_HOUSE_POST_IT = buildCanalHousePost(IT)
