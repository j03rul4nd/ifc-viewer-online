import type { PageCopy } from '../types'

export const cde: PageCopy = {
  title: "CDE leggero per piccoli studi BIM — file e ruoli",
  desc: "Modelli, tavole, foto di cantiere e attività di un piccolo studio BIM in un solo posto. Tutti sanno qual è il file giusto, chi lo ha e per quando.",
  nav: "CDE leggero per piccoli studi",
  kicker: "Modelli · Tavole · Foto · Attività · Una sola ricerca",
  h1: ["CDE leggero", "per piccoli studi BIM"],
  lead: "I modelli, le tavole, le foto del cantiere e le attività in un solo posto. Basta cercare l’ultima versione nelle email o chiedere chi ha la tavola giusta: scrivi una parola e compare.",
  cta: "Lo voglio per il mio studio",
  cta2: "oppure apri il modello di esempio",
  note: "Fa parte del piano Progetto: lo avviamo con te, uno studio alla volta. Lascia la tua email e ti scriviamo.",
  sections: [
    {
      kind: 'steps', label: "Come funziona", h2: "Da cartelle sparse ed email a un progetto in ordine",
      steps: [
        ["Trascina quello che hai", "File, cartelle intere o uno ZIP. Arrivano nelle loro cartelle, così come erano."],
        ["Indica qual è quello giusto", "Ogni file dice se è una bozza, se è condiviso o se è quello definitivo, con gli stati della ISO 19650. Fissa quelli che apri ogni giorno."],
        ["Passalo", "Affidi un file a un collega con un commento e una data. Lo vede nel suo elenco, senza un’altra email."],
        ["Trovalo in pochi secondi", "Una sola ricerca guarda nell’edificio, nei problemi e dentro i documenti. Con un clic apri il modello nel [visualizzatore](viewer)."],
      ],
    },
    {
      kind: 'text', label: "Incluso", h2: "Cosa comprende lo spazio di lavoro",
      ps: [
        "File che si capiscono senza aprirli. La copertina di ognuno nasce dal contenuto: le prime righe del verbale, la tavola, il totale della bolla. Vedi la [guida ai file](helpFiles).",
        "Ognuno vede ciò che gli serve. Scegli tu chi può vedere, modificare o approvare, e lo schermo lo dice con parole semplici. Clienti e subappaltatori non occupano un posto a pagamento. Vedi la [guida al team](helpTeam).",
        "Porta il tuo nome. Il tuo logo e il tuo colore sono sui report e su ciò che apre il tuo cliente. Vedi la [guida al marchio](helpBrand) e la [guida alla ricerca](helpSearch).",
        "Nessuno ha bisogno di un corso. Ogni parte ha un breve tour, e ci sono guide per [workflow](helpWorkflows), [checklist](helpChecklists), [consegne](helpDelivery) e [integrazioni](helpIntegrations).",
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
          "Conservare già i file online per tutto il team: questa parte è in arrivo. Oggi ognuno tiene i propri nel suo browser.",
          "Caricare nulla per leggere i tuoi file: copertine, anteprima rapida ed estrazione degli ZIP avvengono nel tuo browser.",
        ] },
      ],
    },
    {
      kind: 'text', label: "Prezzo", h2: "Quanto costa",
      ps: [
        "Lo spazio di lavoro di questa pagina fa parte del piano Progetto: un prezzo per la tua azienda, con tutti i tuoi progetti. Si comincia con un’email e lo avviamo con te. Se lavori da solo, Pro si acquista già online. Entrambi sono nella [pagina dei prezzi](pricing).",
        "Il visualizzatore, il validatore e il [controllo consegne](delivery) restano gratuiti e continuano a funzionare nel tuo browser.",
      ],
    },
  ],
  faq: [
    ["Cos’è un CDE leggero?", "Un ambiente di condivisione dati tenuto semplice: un unico posto per i file di un progetto, con cartelle, stati, responsabili e permessi, senza la configurazione e la formazione di una piattaforma aziendale. È pensato per studi e piccole imprese che oggi usano un disco condiviso."],
    ["Posso caricare uno ZIP con tutto il progetto?", "Sì. Trascina lo ZIP e viene estratto nel browser in una cartella con lo stesso nome e le sue sottocartelle. Gli ZIP annidati restano file e si possono estrarre dall’anteprima rapida."],
    ["Come funzionano i ruoli?", "Ogni persona riceve un ruolo. Un ruolo è un insieme di interruttori per area (progetti, file, qualità, consegna, team, fatturazione) su tre livelli: vedere, modificare e approvare. La schermata dice in parole semplici cosa la persona potrà e non potrà fare, e se il ruolo occupa una postazione a pagamento."],
    ["È già disponibile?", "I piani a pagamento sono aperti. Pro e il report singolo si acquistano online. Questo spazio di lavoro fa parte di Progetto, che avviamo con ogni studio: lascia la tua email nella [pagina dei prezzi](pricing) e ti scriviamo. Conservare i file online per tutto il team è in arrivo."],
    ["I miei file vengono inviati da qualche parte?", "No. I file restano in questo browser e le copertine sono disegnate sul tuo computer. Quando si potranno conservare online per il team, saranno su server nell’UE."],
  ],
  bottom: ["Metti in ordine i file del tuo studio", "Raccontaci come lavori oggi e lo avviamo con te."],
}
