import type { HelpCopy } from './types'

export const it: HelpCopy = {
  ui: {
    hub: 'Aiuto: l’area di lavoro a pagamento',
    hubIntro: 'Guide brevi per l’area di lavoro a pagamento: ricevere consegne, i file, i flussi di lavoro, il team, la ricerca, il vostro marchio, il controllo delle consegne e le integrazioni.',
    preview: 'Anteprima: queste funzioni non sono ancora aperte all’iscrizione. Le guide descrivono come funzionano oggi.',
    local: 'Finché il backend a pagamento non è attivo, ciò che create con questi strumenti resta in questo browser: nulla viene inviato ai nostri server, e un altro browser o dispositivo non lo vedrà.',
    all: 'Tutte le guide',
    home: 'IFC Viewer Online',
    pricing: 'Piani',
  },
  topics: {
    setup: {
      title: 'Configurare un progetto',
      desc: 'Da un’area di lavoro vuota alla prima consegna verificata, in cinque passaggi.',
      sections: [
        ['1. Creare il progetto', 'Un progetto è un cantiere o un contratto. Assegnategli un nome, un codice breve (da 2 a 6 lettere maiuscole, usato all’inizio di ogni nome file) e il punteggio minimo che una consegna deve raggiungere. Potete modificare tutto in seguito.'],
        ['2. Definire i requisiti', 'Scegliete un modello (un profilo EIR) o caricate il vostro IDS. I fornitori vengono verificati rispetto a esso prima dell’invio, e di nuovo sul server quando il file arriva.'],
        ['3. Invitare i fornitori', 'Ogni fornitore riceve un proprio link di caricamento; non serve un account. Il link viene mostrato una sola volta: copiate il messaggio pronto e inviatelo dalla vostra e-mail.'],
        ['4. Collegare una cartella o un webhook', 'Le consegne possono arrivare anche da una cartella SharePoint o Drive monitorata, e ogni verdetto può essere inviato ai vostri strumenti tramite webhook. Entrambi sono facoltativi.'],
        ['5. Inviare una consegna di prova', 'L’elenco iniziale fa passare un piccolo IFC pubblico attraverso gli stessi controlli del file di un fornitore, così vedete un verdetto nella posta in arrivo prima che qualcuno consegni.'],
      ],
    },
    suppliers: {
      title: 'Preparare i fornitori',
      desc: 'Cosa vede un fornitore, cosa deve rispettare e cosa significa ogni errore.',
      sections: [
        ['Il loro link', 'Il link apre una pagina con i requisiti del progetto, la regola per i nomi dei file e la prossima scadenza. Chiunque abbia il link può consegnare a nome di quel fornitore, quindi non va condiviso. Se viene divulgato, createne uno nuovo dalla scheda del fornitore: quello vecchio smette subito di funzionare.'],
        ['Il controllo gratuito', 'Quando un fornitore sceglie un file, questo viene verificato nel suo browser: se è un IFC completo, la regola del nome e il punteggio. Vede cosa correggere, con una guida gratuita per ogni regola, prima che venga inviato qualcosa.'],
        ['Il nome del file', 'I nomi seguono la ISO 19650: codice del progetto, codice proprio del fornitore, volume, livello, tipo, ruolo, numero, stato (da S0 a S4) e revisione, per esempio `TNO-ESTRUC-ZZ-02-M3-S-0001-S2-P01.ifc`. Un nome che viola la regola viene rifiutato anche dal server.'],
        ['Quando qualcosa non va', 'Troppo grande: esportate senza elementi inutilizzati o dividete il modello. Non è un IFC: esportate di nuovo in IFC, un file nativo rinominato non funziona. Danneggiato: il file è stato troncato durante l’esportazione o il download, quindi esportatelo di nuovo. Troppi tentativi: attendete un minuto; non si perde nulla.'],
      ],
    },
    verdict: {
      title: 'Leggere un verdetto',
      desc: 'Lo stato del file, il verdetto automatico e la vostra revisione sono tre cose diverse.',
      sections: [
        ['Il file', 'Ogni consegna riceve prima uno stato del file: ok, danneggiato (troncato o non chiuso, mai valutato), non è un IFC, oppure non è il file dichiarato (il suo SHA-256 è diverso).'],
        ['Il verdetto automatico', 'Un file che si apre riceve un punteggio da 0 a 100 rispetto ai vostri requisiti. Pari o superiore al minimo del progetto viene accettato automaticamente; al di sotto, viene respinto con la motivazione. Questo verdetto è del server e viene conservato.'],
        ['La vostra revisione', 'Una persona può accettare o restituire qualsiasi consegna con una motivazione, e la decisione viene sigillata nel registro con l’impronta del file. Una consegna non può essere accettata prima di essere stata validata; restituirla prima resta possibile.'],
        ['Il registro', 'Ogni ricezione e decisione viene conservata in ordine, con chi l’ha fatta e quando. Esportatelo in qualsiasi momento dalla scheda del progetto, come ZIP (JSON e CSV) o JSON.'],
      ],
    },
    api: {
      title: 'API e webhook',
      desc: 'Consegne, verdetti ed eventi per i vostri strumenti.',
      sections: [
        ['Consegne', 'L’elenco delle consegne restituisce, per ciascuna, lo stato del file, il verdetto automatico (`auto`) e la revisione di una persona (`review`) in campi separati. `verdict` resta il valore effettivo per le integrazioni precedenti. Il contratto completo è descritto in OpenAPI.'],
        ['Webhook', 'Scegliete gli eventi (ricevuta, validata, accettata, restituita) e un indirizzo https. Ogni chiamata è firmata con HMAC-SHA256 su timestamp e corpo; il segreto viene mostrato una sola volta. Gli indirizzi su reti private vengono rifiutati.'],
        ['Cartelle monitorate', 'Una cartella SharePoint o Drive può consegnare per conto di un fornitore. Più file vengono gestiti contemporaneamente e il rapporto viene scritto accanto a ogni modello. Un file non riuscito per problemi di rete viene ritentato al controllo successivo.'],
        ['Limiti', 'Le pagine pubbliche consentono 60 richieste al minuto per indirizzo e l’API autenticata 600 al minuto per utente. Oltre, la risposta è un 429 con `Retry-After: 60`.'],
      ],
    },
    security: {
      title: 'Sicurezza e i vostri dati',
      desc: 'Come i dati di ogni azienda restano separati e come esportarli tutti.',
      sections: [
        ['Ogni azienda separata', 'Ogni query è filtrata per azienda, e anche il database stesso lo impone (sicurezza a livello di riga): un’azienda non legge né modifica mai i dati di un’altra, nemmeno chiedendo un id noto.'],
        ['Ruoli', 'Proprietari e amministratori gestiscono persone, link dei fornitori, webhook ed eliminazione dei progetti. Gli editor esaminano le consegne, i revisori commentano e i lettori consultano. Un fornitore vede sempre e solo le proprie consegne.'],
        ['Registro di audit', 'Invitare o revocare un fornitore, decisioni, link per i clienti, webhook, automazioni, ruoli, il logo, esportazioni ed eliminazioni lasciano ciascuno una riga con chi e quando.'],
        ['Portare via i dati', 'Dalla scheda del progetto, esportate tutto (consegne con entrambi i verdetti, il registro e le segnalazioni) oppure eliminate il progetto. L’eliminazione richiede di digitare il nome del progetto, rimuove anche i file e lascia solo una riga nel registro di audit.'],
      ],
    },
    files: {
      title: 'File: i file del progetto in un unico posto',
      desc: 'Caricate file, cartelle e archivi ZIP, ordinateli in cartelle, fissate ciò che conta e passate un file a un collega.',
      sections: [
        ['Aggiungere file', 'Aprite File e usate Carica file, Carica cartella, oppure trascinate file, cartelle o uno ZIP sull’elenco. Uno ZIP viene estratto in una cartella con lo stesso nome, su questo dispositivo. Uno ZIP danneggiato o protetto da password non si può estrarre; gli altri file vengono comunque aggiunti. Uno ZIP già nell’elenco si apre e si estrae con Estrai qui.'],
        ['Cartelle', 'Nuova cartella ne crea una dove vi trovate; il percorso sopra l’elenco vi riporta in alto. Trascinate gli elementi su una cartella o su un tratto del percorso per spostarli, oppure selezionateli e usate Sposta. Colore e icona dà a una cartella un colore e un’icona per riconoscerla a colpo d’occhio.'],
        ['Fissare, segnare e stato', 'Fissa in alto tiene un file o una cartella sopra gli altri. Segna come importante evidenzia un file, e il filtro Importante mostra solo quelli. Selezionate dei file e usate Imposta stato per segnarli come WIP, Condiviso, Pubblicato o Archiviato, come nella ISO 19650. La ricerca, i filtri per tipo e assegnatario e Ordina per aiutano a trovare un file in un elenco lungo.'],
        ['Passare un file a qualcuno', 'Assegna apre un breve modulo: la persona, un commento su cosa deve fare e una scadenza facoltativa. La persona lo vede in Assegnati a me, con il vostro commento, e lo chiude con Segna come fatto. Selezionate più file per assegnarli insieme.'],
      ],
    },
    workflows: {
      title: 'Flussi guidati e modelli cliente',
      desc: 'I lavori tipici passo dopo passo, e un modello per cliente costruito dal suo IDS, dal suo capitolato informativo in PDF o dal suo Excel.',
      sections: [
        ['Avviare un flusso', 'Aprite Flussi di lavoro. In Avvia un flusso, scegliete un lavoro tipico, come ricevere la consegna di un subappaltatore o preparare un registro dei requisiti di gara, e premete Avvia. La barra mostra quanti passi sono fatti, e Avanti apre lo strumento giusto per il passo successivo.'],
        ['Passi che si spuntano da soli', 'I passi con Si spunta da solo vengono spuntati quando fate il lavoro negli strumenti gratuiti di questo browser, per esempio salvando un controllo qualità o registrando una decisione. Ogni passo si può anche spuntare a mano. Salva come mio modello conserva gli stessi passi con il vostro nome; Interrompi questo flusso lo rimuove.'],
        ['Un modello per cliente', 'Nella scheda Modelli cliente, scegliete Nuovo modello cliente, inserite il cliente e un nome, e aggiungete ciò che vi ha dato il cliente: un IDS, un capitolato informativo in PDF o un elenco di requisiti in Excel o CSV. Potete anche partire da un modello precedente. Proponi legge i file in questo browser e suggerisce i requisiti, i controlli del controllo qualità, una checklist e i passi del flusso; verificateli e premete Salva modello.'],
        ['Avviare un progetto da un modello', 'Avvia un progetto carica i requisiti e i controlli nel registro di /delivery/, avvia il flusso e crea la checklist del progetto. Se in questo browser c’è già un registro, viene sostituito: esportatelo prima se vi serve.'],
        ['Copiare tra clienti', 'Duplica per un altro cliente copia tutto con un nuovo nome di cliente. Copia mette il modello negli appunti come testo; in un altro browser o area di lavoro, Incolla un modello lo aggiunge. Confronta e incolla mostra ciò che è solo in un modello o è diverso, e permette di aggiungere ciò che manca o sostituire parti intere.'],
      ],
    },
    checklists: {
      title: 'Checklist e obiettivi',
      desc: 'Elenchi di cose da fare e traguardi misurabili, per voi, il team o un progetto.',
      sections: [
        ['Creare una checklist', 'Aprite Flussi di lavoro, poi la scheda Checklist e obiettivi, e scegliete Nuova checklist. Datele un nome e scegliete con chi è condivisa: Solo io, Il team o Un progetto. Aggiungete voci con assegnatario e scadenza, e spuntatele quando sono fatte.'],
        ['Fissare un obiettivo', 'Nuovo obiettivo chiede un nome, un valore da raggiungere, un’unità (per esempio modelli o requisiti), con chi è condiviso e una scadenza facoltativa. Aggiornate il valore attuale man mano; la barra mostra quanto manca al traguardo.'],
        ['La vostra lista nella panoramica', 'La mia checklist, nella panoramica, raccoglie le voci aperte che vi riguardano: le vostre liste personali e le voci condivise assegnate a voi. Quelle scadute vengono prima, e potete spuntarle lì stesso.'],
        ['Filtrare', 'Mostra limita la scheda a una sola lista, così una lista di progetto non si perde tra quelle personali.'],
      ],
    },
    team: {
      title: 'Ruoli e permessi del team',
      desc: 'Chi è nell’area di lavoro, cosa può fare ogni ruolo ed eccezioni per un progetto.',
      sections: [
        ['Invitare persone', 'Aprite Team e premete Invita persone. Incollate uno o più indirizzi e-mail, separati da virgole o a capo, e scegliete un ruolo. Un ruolo occupa un posto a pagamento solo se carica, pubblica, cambia lo standard o gestisce persone; revisori, clienti e subappaltatori sono gratuiti.'],
        ['Ruoli in parole semplici', 'La scheda Ruoli elenca modelli pronti: proprietario, BIM manager, coordinatore BIM, modellatore, revisore, cliente e subappaltatore, ognuno con una frase su a cosa serve. I modelli restano come sono; usate Duplica per modificarne uno, o Crea un ruolo partendo da un modello. Per ogni area (progetti, file, qualità, consegne, team, fatturazione) scegliete se il ruolo può vedere, modificare o approvare, e leggete il riepilogo di ciò che la persona potrà e non potrà fare.'],
        ['Eccezioni per un progetto', 'Nella scheda Persone, la colonna Progetti apre i progetti di quella persona. Datele un altro ruolo in un progetto, o nascondetele un progetto. Chi può fare cosa mostra, per un progetto, il ruolo di ciascuno lì, con le eccezioni applicate.'],
        ['Modifiche in blocco', 'Selezionate più persone per cambiare il ruolo a tutte insieme o per rimuoverle. L’area di lavoro mantiene sempre almeno un proprietario, e una modifica che richiede più posti a pagamento di quelli disponibili viene rifiutata.'],
      ],
    },
    search: {
      title: 'Ricerca, preferiti e recenti',
      desc: 'Trovate qualsiasi sezione, progetto, file o persona con una scorciatoia, e tenete a portata di mano ciò che usate.',
      sections: [
        ['Aprire la ricerca', 'Premete `Ctrl+K` (o `Cmd+K` su Mac) in qualsiasi punto dell’area di lavoro, oppure usate il pulsante di ricerca nell’intestazione. Scrivete parte di un nome: sezioni, progetti, file, persone, funzioni e tour guidati vengono cercati insieme.'],
        ['Con la tastiera', 'Le frecce su e giù scorrono i risultati, Invio apre quello evidenziato ed Esc chiude la casella. Senza testo, la casella mostra i vostri preferiti e le pagine recenti.'],
        ['Preferiti', 'Fate clic sulla stella di una sezione, un progetto o un file per fissarlo. I preferiti compaiono nella barra laterale su computer e nella panoramica; un nuovo clic sulla stella lo toglie.'],
        ['Recenti e più usati', 'Le pagine che aprite compaiono in Recenti, e ciò che aprite di più compare in Più usati dopo un po’ di utilizzo. Entrambi sono conservati in questo browser.'],
      ],
    },
    brand: {
      title: 'Il vostro marchio sui report',
      desc: 'Il vostro logo, nome aziendale, colore e piè di pagina sui report e sui link che condividete.',
      sections: [
        ['Dove si imposta', 'Aprite Impostazioni e cercate Il tuo marchio su visualizzatore e report. Inserite il nome dell’azienda, caricate un logo (PNG, SVG o JPG, fino a 512 KB), scegliete un colore d’accento e scrivete una riga di piè di pagina, come l’indirizzo o un’avvertenza. L’anteprima accanto mostra il risultato; premete Salva.'],
        ['Dove compare', 'Si imposta una volta: il report di validazione e il certificato, il report del controllo qualità, la matrice di conformità, le segnalazioni BCF e i link condivisi del visualizzatore lo riportano. I link condivisi mostrano una barra "Condiviso da" con il vostro nome e colore.'],
        ['Colori leggibili', 'Se il testo sul vostro colore fosse difficile da leggere, la schermata lo segnala; sceglietene uno più scuro o più chiaro. Nessun colore torna a quello predefinito.'],
        ['Piani', 'Il marchio fa parte del piano Progetto. Negli altri piani i report vengono stampati senza marchio. Rimuovi il marchio lo toglie ovunque.'],
      ],
    },
    delivery: {
      title: 'Consegne e QA e il registro dei requisiti di gara',
      desc: 'Controllate i modelli prima che vi arrivino, e tenete ogni requisito di gara con la sua fonte e la sua evidenza.',
      sections: [
        ['La panoramica', 'Consegne e QA, nell’area di lavoro, mostra per questo browser quanti requisiti ha il registro, quanti sono soddisfatti e quanti no, quanti proposti attendono revisione e quante policy di controllo sono salvate. Da lì aprite il controllo consegne, il registro, la demo del controllo qualità o il confronto revisioni.'],
        ['Creare il registro', 'In /delivery/, sotto Registro dei requisiti, scegliete Crea un registro. Aggiungete requisiti a mano, o importateli: Leggi il PDF di gara trasforma le frasi che obbligano (deve, dovrà) in requisiti proposti con pagina e citazione; Importa Excel/CSV legge la colonna intitolata Requisito o Descrizione; Importa IDS trasforma ogni specifica in un requisito verificato da quella regola. Tutto viene letto in questo browser.'],
        ['Rivedere le proposte', 'I requisiti importati arrivano come proposti. Accettate, modificate o scartate ciascuno, oppure premete Accetta tutti. Contano solo quelli accettati. Ognuno conserva documento di origine, pagina, clausola, responsabile, scadenza e metodo di verifica.'],
        ['Usarlo e rendicontare', 'Usa nel pacchetto trasforma i requisiti verificabili in IDS, punteggio minimo e controllo qualità del pacchetto. Gli stati derivano solo dalle evidenze: i controlli eseguiti sui file indicati. Esportate la matrice di conformità in Excel o stampatela in PDF, e inviate al fornitore una segnalazione BCF per ogni requisito non soddisfatto. Esporta registro salva l’intero registro in un file.'],
      ],
    },
    integrations: {
      title: 'Registro di audit e webhook',
      desc: 'Chi ha fatto cosa e quando, ed eventi inviati alla vostra chat o alle vostre automazioni.',
      sections: [
        ['Il registro di audit', 'Aprite Controllo qualità e scorrete fino a Registro di audit. Ogni riga dice cosa è successo, chi l’ha fatto e quando. Filtrate per evento e usate Esporta CSV per aprirlo in un foglio di calcolo.'],
        ['Aggiungere un webhook', 'Aprite Integrazioni e cercate Aggiungi un webhook. Incollate l’indirizzo di un webhook in ingresso di Slack o Teams per ricevere messaggi in chat, o qualsiasi altro indirizzo https (per esempio n8n, Zapier, Make o Power Automate) per ricevere JSON firmato. Spuntate gli eventi e premete Aggiungi webhook. Sono accettati solo indirizzi https pubblici.'],
        ['Gli eventi', 'Potete scegliere `delivery.received`, `delivery.accepted`, `delivery.rejected`, `validation.completed`, `score.dropped`, `issue.created`, `issue.closed`, `link.opened` e `automation.fired`. L’elenco Eventi webhook dice quando viene inviato ciascuno.'],
        ['Verificare la firma', 'Il segreto di firma viene mostrato una sola volta, quando aggiungete il webhook: conservatelo presso il ricevente. Ogni richiesta è firmata con HMAC-SHA256 nell’intestazione `X-Signature`, e una chiamata non riuscita viene ritentata per circa due giorni. Rimuovi ferma subito un webhook.'],
      ],
    },
  },
}
