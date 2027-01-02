import type { PageCopy } from '../types'

export const workflows: PageCopy = {
  title: "Workflow e modelli BIM per cliente — da IDS o EIR",
  desc: "Conserva ciò che chiede ogni cliente come modello: requisiti, regole IDS, quality gate, checklist e workflow, proposti dal suo IDS, EIR in PDF o elenco Excel.",
  nav: "Workflow e modelli BIM per cliente",
  kicker: "IDS · EIR PDF · Excel · Quality gate · Checklist",
  h1: ["Workflow BIM per cliente", "e modelli da riutilizzare"],
  lead: "Ogni cliente chiede le stesse cose a modo suo. Porta una volta il suo IDS, l’EIR in PDF o l’elenco Excel e ottieni un modello con i requisiti, i controlli del quality gate, una checklist e il workflow, proposti perché tu li riveda. Il progetto successivo per quel cliente parte da lì, e un workflow guidato mostra il passo successivo come un solo pulsante.",
  cta: "Lo voglio per il mio studio",
  cta2: "oppure apri il modello di esempio",
  note: "Fa parte del piano Progetto: lo avviamo con te, uno studio alla volta. Lascia la tua email e ti scriviamo.",
  sections: [
    {
      kind: 'steps', label: "Come funziona", h2: "Dai documenti del cliente a un progetto che va avanti da sé, in quattro passi",
      steps: [
        ["Porta ciò che ti ha dato il cliente", "Il suo IDS, l’EIR in PDF, un elenco di requisiti Excel o CSV, o un modello precedente. Vengono letti nel tuo browser: le frasi che impongono un obbligo diventano requisiti proposti, con clausola e pagina, e le regole IDS entrano come controlli."],
        ["Rivedi il modello", "Il registro, i controlli del quality gate, una checklist e i passi del workflow vengono mostrati prima di salvare qualsiasi cosa. Tieni, modifica o scarta ogni parte."],
        ["Avvia un progetto da lì", "Il registro viene caricato nel [controllo consegne](delivery), i suoi controlli sono pronti a diventare le regole del pacchetto, il workflow parte e la checklist del progetto viene creata."],
        ["Riutilizzalo", "Duplica un modello per un cliente simile, copialo come testo e incollalo in un altro browser, oppure confronta due modelli parte per parte e incolla solo ciò che ti serve."],
      ],
    },
    {
      kind: 'cols', label: "Cosa fa", h2: "Cosa fa, e cosa non fa",
      cols: [
        { h: "Fa", items: [
          "Include quattro workflow per i lavori abituali: ricevere una consegna di un subappaltatore, preparare un registro dei requisiti di gara, consegnare un modello al cliente e il giro di coordinamento settimanale.",
          "Spunta i passi da solo in base a ciò che gli strumenti di consegna gratuiti registrano in questo browser, come un registro salvato o una consegna decisa.",
          "Salva qualsiasi workflow eseguito come tuo modello.",
          "Tiene checklist per te, il team o un progetto, con assegnatario e scadenza, e obiettivi con traguardo e avanzamento.",
          "Permette a un revisore di vedere e approvare senza modificare, con un ruolo descritto in parole semplici, e Ctrl+K porta a qualsiasi sezione, progetto o file.",
        ] },
        { h: "Non fa", items: [
          "Leggere i documenti del cliente con l’IA. Le proposte nascono da regole sulle frasi e dall’IDS stesso, e una persona le rivede.",
          "Caricare i documenti. Tutto viene letto nel tuo browser.",
          "Condividere già da solo i modelli con il team. Oggi si copiano e si incollano; la condivisione online è in arrivo.",
        ] },
      ],
    },
    {
      kind: 'text', label: "Prezzo", h2: "Quanto costa",
      ps: [
        "Workflow, modelli cliente, checklist e obiettivi fanno parte del piano Progetto: un prezzo per la tua azienda, con tutti i tuoi progetti. Si comincia con un’email e lo avviamo con te. I prezzi sono nella [pagina dei prezzi](pricing).",
        "Il registro di gara, il quality gate e il [controllo consegne](delivery) che questi workflow guidano restano gratuiti.",
      ],
    },
  ],
  faq: [
    ["Cos’è un modello cliente?", "Ciò che hai concordato con un cliente, riunito in un posto: il registro dei requisiti con le sue regole IDS, i controlli del quality gate, una checklist e il workflow. Il progetto successivo per quel cliente parte da lì invece che da una pagina bianca."],
    ["Può costruire il modello dall’EIR del cliente?", "Ne propone uno. Le frasi con un obbligo (deve, è tenuto a, shall, must…) nell’EIR in PDF diventano requisiti con clausola e pagina, un elenco Excel o CSV viene letto riga per riga e un IDS entra come regole. Rivedi tutto prima di salvare. Non viene usata l’IA."],
    ["Posso copiare un modello da un cliente a un altro?", "Sì. Duplicalo, copialo come testo e incollalo altrove, oppure confronta due modelli parte per parte (requisiti, gate, checklist, passi) e incolla aggiungendo ciò che manca o sostituendo."],
    ["Come fa un workflow a sapere che un passo è fatto?", "Alcuni passi si spuntano da soli in base a ciò che gli strumenti di consegna lasciano in questo browser: un registro salvato o rivisto, una policy del gate salvata, una decisione di consegna registrata. Gli altri li spunti tu."],
    ["È già disponibile?", "I piani a pagamento sono aperti. Pro e il report singolo si acquistano online. Questo spazio di lavoro fa parte di Progetto, che avviamo con ogni studio: lascia la tua email nella [pagina dei prezzi](pricing) e ti scriviamo. Oggi i tuoi modelli e workflow restano nel tuo browser."],
  ],
  bottom: ["Avvia il prossimo progetto di ogni cliente da un modello", "Raccontaci come lavori oggi e lo avviamo con te."],
}
