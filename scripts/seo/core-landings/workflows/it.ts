import type { PageCopy } from '../types'

export const workflows: PageCopy = {
  title: "Workflow e modelli BIM per cliente — da IDS o EIR",
  desc: "Conserva ciò che chiede ogni cliente come modello: requisiti, regole IDS, quality gate, checklist e workflow, proposti dal suo IDS, EIR in PDF o elenco Excel.",
  nav: "Workflow e modelli BIM per cliente",
  kicker: "IDS · EIR PDF · Excel · Quality gate · Checklist · Accesso anticipato",
  h1: ["Workflow BIM per cliente", "e modelli da riutilizzare"],
  lead: "Ogni cliente chiede le stesse cose a modo suo. Porta una volta il suo IDS, l’EIR in PDF o l’elenco Excel e ottieni un modello con i requisiti, i controlli del quality gate, una checklist e il workflow, proposti perché tu li riveda. Il progetto successivo per quel cliente parte da lì, e un workflow guidato mostra il passo successivo come un solo pulsante.",
  cta: "Partecipa all’accesso anticipato",
  cta2: '',
  note: "Parte dei piani a pagamento, in accesso anticipato. La fatturazione apre a gennaio 2027; fino ad allora modelli e workflow restano nel tuo browser e non viene addebitato nulla.",
  shots: [
    { alt: "Modelli cliente nel workspace: confronto del modello Hospitals: EIR rev C con Schools: BIM requirements 2026, parte per parte — requisiti, quality gate, checklist e passi del workflow —, con tre requisiti presenti solo nel modello ospedaliero, e incolla aggiungendo ciò che manca", cap: "Due modelli cliente confrontati parte per parte. Scegli cosa riportare e se aggiungere ciò che manca o sostituire." },
    { alt: "Un workflow guidato in corso: Prepare a tender requirement register, 2 passi su 4, i primi due spuntati da soli, e il passo successivo, Use the register in the quality gate, con un pulsante per aprirlo", cap: "Un workflow in corso. I passi si spuntano da soli quando il lavoro è fatto negli strumenti di consegna, e l’azione successiva è a un pulsante di distanza." },
  ],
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
          "Condividere ancora i modelli con il team in automatico. Oggi li copi e incolli; i modelli condivisi arrivano con il server a pagamento.",
          "Addebitare nulla prima di gennaio 2027.",
        ] },
      ],
    },
    {
      kind: 'text', label: "Prezzo", h2: "Quanto costa",
      ps: [
        "Workflow, modelli cliente, checklist e obiettivi fanno parte dei piani a pagamento. La fatturazione apre a gennaio 2027 e i prezzi sono nella [pagina dei prezzi](pricing). Iscriviti lì all’accesso anticipato e ti scriveremo all’apertura.",
        "Il registro di gara, il quality gate e il [controllo consegne](delivery) che questi workflow guidano restano gratuiti.",
      ],
    },
  ],
  faq: [
    ["Cos’è un modello cliente?", "Ciò che hai concordato con un cliente, riunito in un posto: il registro dei requisiti con le sue regole IDS, i controlli del quality gate, una checklist e il workflow. Il progetto successivo per quel cliente parte da lì invece che da una pagina bianca."],
    ["Può costruire il modello dall’EIR del cliente?", "Ne propone uno. Le frasi con un obbligo (deve, è tenuto a, shall, must…) nell’EIR in PDF diventano requisiti con clausola e pagina, un elenco Excel o CSV viene letto riga per riga e un IDS entra come regole. Rivedi tutto prima di salvare. Non viene usata l’IA."],
    ["Posso copiare un modello da un cliente a un altro?", "Sì. Duplicalo, copialo come testo e incollalo altrove, oppure confronta due modelli parte per parte (requisiti, gate, checklist, passi) e incolla aggiungendo ciò che manca o sostituendo."],
    ["Come fa un workflow a sapere che un passo è fatto?", "Alcuni passi si spuntano da soli in base a ciò che gli strumenti di consegna lasciano in questo browser: un registro salvato o rivisto, una policy del gate salvata, una decisione di consegna registrata. Gli altri li spunti tu."],
    ["È già disponibile?", "È in accesso anticipato, nell’anteprima del workspace, con tutto conservato nel tuo browser. La fatturazione apre a gennaio 2027."],
  ],
  bottom: ["Avvia il prossimo progetto di ogni cliente da un modello", "Piano a pagamento in accesso anticipato. La fatturazione apre a gennaio 2027."],
}
