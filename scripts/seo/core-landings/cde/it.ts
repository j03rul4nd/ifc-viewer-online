import type { PageCopy } from '../types'

export const cde: PageCopy = {
  title: "CDE leggero per piccoli studi BIM — file e ruoli",
  desc: "File, cartelle, pin e assegnazioni per un piccolo team BIM, con ruoli in linguaggio semplice e ricerca Ctrl+K. Piano a pagamento in accesso anticipato.",
  nav: "CDE leggero per piccoli studi",
  kicker: "File · ZIP · Stato ISO 19650 · Ruoli · Ricerca Ctrl+K · Accesso anticipato",
  h1: ["CDE leggero", "per piccoli studi BIM"],
  lead: "Un unico posto per i file di progetto di un piccolo studio: trascina uno ZIP e viene estratto in cartelle, fissa ciò che conta, segnala ciò che è urgente e passa un file a un collega con un commento e una scadenza. I ruoli dicono in parole semplici chi può vedere, modificare o approvare, e Ctrl+K trova qualsiasi file, persona o schermata.",
  cta: "Partecipa all’accesso anticipato",
  cta2: '',
  note: "Parte dei piani a pagamento, in accesso anticipato. La fatturazione apre a gennaio 2027; fino ad allora l’anteprima tiene i tuoi file su questo dispositivo e non viene addebitato nulla.",
  shots: [
    { alt: "Sezione File del workspace: la cartella 02 Shared di un progetto ospedaliero, un modello IFC segnalato come importante e assegnato a Marta Soler con il commento «Clashes with structure on level 2 — please review before Friday» e una scadenza, e un foglio di calcolo, entrambi con stato ISO 19650 Shared", cap: "Una cartella condivisa di un progetto: il modello MEP è segnalato, assegnato con commento e scadenza, ed entrambi i file riportano il loro stato ISO 19650." },
    { alt: "Finestra Crea un ruolo: aree Progetti, File, Qualità, Consegna, Team e Fatturazione con interruttori vedere, modificare e approvare, un riepilogo di ciò che la persona potrà e non potrà fare, la postazione a pagamento occupata e un avviso sull’eliminazione", cap: "Un ruolo costruito con interruttori. Il riepilogo dice in parole semplici cosa la persona può e non può fare, e quale postazione occupa." },
  ],
  sections: [
    {
      kind: 'steps', label: "Come funziona", h2: "Da uno ZIP a un progetto ordinato, in quattro passi",
      steps: [
        ["Trascina i file", "File, cartelle intere o archivi ZIP. Uno ZIP diventa una cartella con la sua struttura, estratta nel browser; i file di sistema superflui e i percorsi che cercano di uscire dalla cartella vengono saltati."],
        ["Mettili in ordine", "Cartelle con un colore e un’icona, file con uno stato ISO 19650 (in lavorazione, condiviso, pubblicato, archiviato), pin per ciò che apri ogni giorno e un contrassegno di importanza. Trascina per spostare, selezionane diversi per agire su tutti."],
        ["Passali a chi deve lavorarci", "Assegna un file a un collega con un commento e una scadenza. Ogni persona ha una vista «Assegnati a me» con ciò che la aspetta."],
        ["Trova e apri", "Ogni file ha una copertina ricavata dal suo contenuto e un’anteprima rapida: pagine di un PDF, righe di un foglio di calcolo, contenuto di uno ZIP o dati chiave di un IFC. Apri porta l’IFC nel [visualizzatore](viewer). Ctrl+K (Cmd+K su Mac) cerca file, progetti, persone e schermate, con preferiti ed elementi recenti."],
      ],
    },
    {
      kind: 'text', label: "Incluso", h2: "Cosa comprende lo spazio di lavoro",
      ps: [
        "File: archivi ZIP decompressi nel browser, cartelle con colore e icona, file fissati, contrassegno di importante, un file assegnato con commento e scadenza, e un’anteprima rapida che funziona anche sul telefono. Vedi la [guida ai file](helpFiles).",
        "Team: ruoli in parole semplici, un editor dei ruoli con interruttori vedere, modificare e approvare per area, e un ruolo diverso per una persona su un singolo progetto. Vedi la [guida al team](helpTeam).",
        "Ricerca e marchio: Ctrl+K (Cmd+K su Mac) trova file, progetti, persone, schermate e guide, con preferiti e recenti. Con il piano Progetto, logo, nome e colore del tuo studio compaiono su report, certificato, report del gate, matrice di conformità, issue BCF e link condivisi del visualizzatore. Vedi la [guida alla ricerca](helpSearch) e la [guida al marchio](helpBrand).",
        "Ogni sezione ha un breve tour guidato, e il centro assistenza ha guide su [workflow](helpWorkflows), [checklist](helpChecklists), [consegne](helpDelivery) e [integrazioni](helpIntegrations), con il registro di audit, l’esportazione CSV e webhook firmati con HMAC-SHA256. Nell’accesso anticipato tutto resta in questo browser.",
      ],
    },
    {
      kind: 'cols', label: "Cosa fa", h2: "Cosa fa, e cosa non fa",
      cols: [
        { h: "Fa", items: [
          "Tiene i file di ogni progetto in cartelle che un piccolo team segue senza formazione.",
          "Offre ruoli in linguaggio semplice: modelli per BIM manager, coordinatore, modellatore, revisore, cliente e subappaltatore, oppure un ruolo tuo costruito con interruttori vedere, modificare e approvare per area.",
          "Cambia il ruolo di una persona su un solo progetto, modifica o rimuove più persone insieme e mantiene sempre un proprietario.",
          "Conta le postazioni che un ruolo occupa: revisori, clienti e subappaltatori sono postazioni gratuite.",
        ] },
        { h: "Non fa", items: [
          "Sostituire un grande CDE aziendale con transmittal e flussi di approvazione tra aziende. È pensato per i file di uno studio.",
          "Condividere ancora i file con il team. Nell’accesso anticipato tutto resta su questo dispositivo; lo spazio condiviso arriva con il server a pagamento.",
          "Caricare nulla per leggere i tuoi file: copertine, anteprima rapida ed estrazione degli ZIP avvengono nel tuo browser.",
          "Addebitare nulla prima di gennaio 2027.",
        ] },
      ],
    },
    {
      kind: 'text', label: "Prezzo", h2: "Quanto costa",
      ps: [
        "File e ricerca fanno parte dei piani a pagamento; i ruoli per un team fanno parte del piano Progetto. La fatturazione apre a gennaio 2027 e i prezzi sono nella [pagina dei prezzi](pricing). Iscriviti lì all’accesso anticipato e ti scriveremo all’apertura.",
        "Il visualizzatore, il validatore e il [controllo consegne](delivery) restano gratuiti e continuano a funzionare nel tuo browser.",
      ],
    },
  ],
  faq: [
    ["Cos’è un CDE leggero?", "Un ambiente di condivisione dati tenuto semplice: un unico posto per i file di un progetto, con cartelle, stati, responsabili e permessi, senza la configurazione e la formazione di una piattaforma aziendale. È pensato per studi e piccole imprese che oggi usano un disco condiviso."],
    ["Posso caricare uno ZIP con tutto il progetto?", "Sì. Trascina lo ZIP e viene estratto nel browser in una cartella con lo stesso nome e le sue sottocartelle. Gli ZIP annidati restano file e si possono estrarre dall’anteprima rapida."],
    ["Come funzionano i ruoli?", "Ogni persona riceve un ruolo. Un ruolo è un insieme di interruttori per area (progetti, file, qualità, consegna, team, fatturazione) su tre livelli: vedere, modificare e approvare. La schermata dice in parole semplici cosa la persona potrà e non potrà fare, e se il ruolo occupa una postazione a pagamento."],
    ["È già disponibile?", "È in accesso anticipato: puoi provarlo nell’anteprima del workspace, dove i file restano su questo dispositivo. La fatturazione apre a gennaio 2027 e la condivisione con il team arriva con il server a pagamento."],
    ["I miei file vengono inviati da qualche parte?", "Non nell’accesso anticipato. I file sono conservati nello spazio di questo browser e le copertine sono generate in locale. Quando aprirà lo spazio condiviso, i piani a pagamento terranno i progetti su server nell’UE."],
  ],
  bottom: ["Metti in ordine i file del tuo studio", "Piano a pagamento in accesso anticipato. La fatturazione apre a gennaio 2027."],
}
