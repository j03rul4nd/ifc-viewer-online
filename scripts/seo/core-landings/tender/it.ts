import type { PageCopy } from '../types'

export const tender: PageCopy = {
  title: "Registro dei requisiti di gara BIM — dall’EIR all’evidenza",
  desc: "Trasforma il bando o l’EIR in un registro di requisiti, con clausola e verifica, compilato dai modelli IFC che controlli. Gratis, nel browser.",
  nav: "Registro dei requisiti di gara",
  kicker: "EIR · Documenti di gara · IDS · ISO 19650 · Gratis, nel browser",
  h1: ["Registro dei requisiti di gara", "con l’evidenza dai modelli"],
  lead: "Ogni clausola scritta dal committente diventa una riga: da dove viene, chi ne risponde, la scadenza e come si verifica. Controlla un IFC e le righe che copre si compilano con il risultato. In ogni momento sai cosa è soddisfatto, cosa no, e puoi dimostrarlo.",
  cta: "Apri il registro",
  cta2: '',
  note: "Senza account. Il registro resta nel tuo browser e si esporta come file; né i documenti di gara né i modelli vengono caricati.",
  shots: [
    { alt: "Registro dei requisiti di un EIR ospedaliero: otto clausole con numero di paragrafo, modalità di verifica (regola IDS, nome file, firma manuale, documento) e stato: soddisfatto, non soddisfatto, aperto o non applicabile", cap: "Un registro creato da un EIR. Ogni riga conserva la clausola, la verifica e uno stato che deriva dall’evidenza, non da una spunta." },
    { alt: "Un requisito aperto: la citazione da pagina 12 dell’EIR, la regola IDS IfcWall Pset_WallCommon FireRating e l’evidenza dall’IFC controllato: fallito, 9 muri su 57", cap: "Il requisito non soddisfatto, aperto: la frase del documento, la regola IDS che lo verifica e il risultato sull’ultimo modello controllato, con i muri che falliscono." },
  ],
  sections: [
    {
      kind: 'steps', label: "Come funziona", h2: "Dal bando all’evidenza, in quattro passi",
      steps: [
        ["Porta i requisiti", "Leggi il PDF del bando: le frasi che obbligano (deve, dovrà, shall, must…) vengono proposte come requisiti, con clausola e pagina. Oppure importa l’elenco Excel o CSV del committente, o un IDS. Nulla conta finché una persona non lo accetta."],
        ["Indica come si verifica ciascuno", "Una regola IDS sul modello, il nome file ISO 19650, un controllo del quality gate, una firma manuale o un documento consegnato. I primi tre si verificano da soli."],
        ["Controlla i modelli", "Usa il registro come requisiti di un [controllo consegne](delivery): ogni IFC controllato aggiunge evidenza alle righe che copre, con file, data ed elementi che falliscono."],
        ["Rendiconta", "Esporta la matrice di conformità in Excel o stampala, e invia una issue BCF per ogni requisito non soddisfatto, con gli elementi che falliscono selezionati, allo strumento BIM dell’autore."],
      ],
    },
    {
      kind: 'cols', label: "Cosa fa", h2: "Cosa fa il registro, e cosa no",
      cols: [
        { h: "Fa", items: [
          "Conserva l’origine di ogni requisito: documento, pagina, clausola e frase citata.",
          "Ricava lo stato dall’evidenza: soddisfatto, non soddisfatto, aperto. Una persona può esentare un requisito o segnarlo come non applicabile, sempre con motivo e nome.",
          "Dà precedenza alle revisioni nuove dello stesso modello, così un vecchio errore non nasconde una correzione.",
          "Esporta il registro come file da condividere, importare e conservare con il progetto.",
          "Mette logo, nome e colore del tuo studio sulla matrice di conformità, con il piano Progetto.",
        ] },
        { h: "Non fa", items: [
          "Leggere il bando con l’IA. Le proposte nascono da regole sulle frasi e ognuna attende che una persona la accetti.",
          "Caricare il bando o i modelli. Tutto funziona nel browser; il registro resta in questo browser finché non lo esporti.",
          "Decidere cosa è accettabile per te: requisiti ed evidenze sono tuoi, e un’esenzione resta registrata come decisione, non come superamento.",
          "Condividere il registro con un team in tempo reale. È previsto nei piani a pagamento.",
        ] },
      ],
    },
    {
      kind: 'text', label: "Prezzo", h2: "Quanto costa",
      ps: [
        "Niente. Registro, matrice, export BCF e controllo consegne funzionano nel tuo browser: non ci costano nulla e restano gratuiti. I piani a pagamento con un server condiviso sono nella [pagina dei prezzi](pricing).",
      ],
    },
  ],
  faq: [
    ["Cos’è un registro dei requisiti di gara?", "L’elenco di ogni requisito del bando o dell’EIR, con origine, responsabile, scadenza, modalità di verifica e l’evidenza che è soddisfatto. È ciò che mostri al committente quando chiede se la consegna è conforme."],
    ["Può leggere i requisiti dal PDF del bando?", "Li propone: le frasi con un obbligo (deve, shall, must, deberá, muss…) in dieci lingue diventano requisiti proposti con clausola e pagina. Ogni proposta deve essere accettata da una persona prima di contare. Non si usa IA e il PDF non viene caricato."],
    ["Come diventa soddisfatto un requisito?", "Con l’evidenza. Un requisito verificato da una regola IDS, un nome file o un controllo del gate è soddisfatto quando l’ultimo modello controllato lo supera. Quelli manuali li firma una persona con il suo nome. Nessuno mette una spunta."],
    ["Posso inviare i requisiti non soddisfatti all’autore del modello?", "Sì. L’export BCF scrive una issue per ogni requisito non soddisfatto, con clausola, responsabile, scadenza ed elementi che falliscono selezionati, e si apre in Revit, Archicad o qualsiasi altro strumento BCF."],
    ["Dove viene salvato il registro?", "Nel tuo browser. Esportalo come file per conservarlo con il progetto o inviarlo, e importalo su un altro computer."],
  ],
  bottom: ["Trasforma il bando in un registro", "Gratis, nel browser, senza caricare nulla."],
}
