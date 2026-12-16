import type { HelpCopy } from './types'

export const ca: HelpCopy = {
  ui: {
    hub: 'Ajuda: l’espai de treball de pagament',
    hubIntro: 'Guies breus de l’espai de treball de pagament: recepció de lliuraments, fitxers, fluxos de treball, l’equip, la cerca, la vostra marca, el control de lliuraments i les integracions.',
    preview: 'Vista prèvia: aquestes funcions encara no estan obertes al registre. Les guies descriuen com funcionen avui.',
    local: 'Fins que el backend de pagament estigui en marxa, el que creeu amb aquestes eines es queda en aquest navegador: no s’envia als nostres servidors i un altre navegador o dispositiu no ho veurà.',
    all: 'Totes les guies',
    home: 'IFC Viewer Online',
    pricing: 'Plans',
  },
  topics: {
    setup: {
      title: 'Configurar un projecte',
      desc: 'D’un espai de treball buit al primer lliurament comprovat, en cinc passos.',
      sections: [
        ['1. Crear el projecte', 'Un projecte és una obra o un contracte. Doneu-li un nom, un codi curt (de 2 a 6 lletres majúscules, usat a l’inici de cada nom de fitxer) i la puntuació mínima que necessita un lliurament. Ho podeu canviar tot més endavant.'],
        ['2. Definir els requisits', 'Trieu una plantilla (un perfil EIR) o pugeu el vostre propi IDS. Els proveïdors es comproven amb ell abans d’enviar, i de nou al servidor quan arriba el fitxer.'],
        ['3. Convidar els proveïdors', 'Cada proveïdor rep el seu propi enllaç de pujada; no cal compte. L’enllaç es mostra una sola vegada: copieu el missatge preparat i envieu-lo des del vostre correu.'],
        ['4. Connectar una carpeta o un webhook', 'Els lliuraments també poden arribar des d’una carpeta vigilada de SharePoint o Drive, i cada veredicte es pot enviar a les vostres eines per webhook. Totes dues opcions són opcionals.'],
        ['5. Enviar un lliurament de prova', 'La llista de primers passos envia un IFC públic petit per les mateixes comprovacions que el fitxer d’un proveïdor, de manera que veieu un veredicte a la safata abans que ningú lliuri.'],
      ],
    },
    suppliers: {
      title: 'Preparar els vostres proveïdors',
      desc: 'Què veu un proveïdor, què ha de fer bé i què significa cada error.',
      sections: [
        ['El seu enllaç', 'L’enllaç obre una pàgina amb els requisits del projecte, la regla de noms de fitxer i la propera data de lliurament. Qualsevol persona amb l’enllaç pot lliurar en nom d’aquest proveïdor, així que no s’ha de compartir. Si es filtra, creeu-ne un de nou des de la fitxa del proveïdor: l’anterior deixa de funcionar a l’instant.'],
        ['La comprovació gratuïta', 'Quan un proveïdor tria un fitxer, es comprova al seu propi navegador: si és un IFC complet, la regla de noms i la puntuació. Veu què ha de corregir, amb una guia gratuïta per a cada regla, abans d’enviar res.'],
        ['El nom del fitxer', 'Els noms segueixen ISO 19650: codi de projecte, codi propi del proveïdor, volum, nivell, tipus, funció, número, estat (S0 a S4) i revisió, per exemple `TNO-ESTRUC-ZZ-02-M3-S-0001-S2-P01.ifc`. Un nom que incompleix la regla també el rebutja el servidor.'],
        ['Quan alguna cosa falla', 'Massa gran: exporteu sense elements no usats o dividiu el model. No és un IFC: exporteu de nou com a IFC, ja que un fitxer natiu reanomenat no serveix. Malmès: el fitxer es va tallar durant l’exportació o la baixada, així que exporteu-lo de nou. Massa intents: espereu un minut; no es perd res.'],
      ],
    },
    verdict: {
      title: 'Llegir un veredicte',
      desc: 'L’estat del fitxer, el veredicte automàtic i la vostra revisió són tres coses diferents.',
      sections: [
        ['El fitxer', 'Cada lliurament rep primer un estat de fitxer: correcte, malmès (tallat o sense tancar, mai no es puntua), no és un IFC, o no és el fitxer declarat (el seu SHA-256 no coincideix).'],
        ['El veredicte automàtic', 'Un fitxer que s’obre es puntua de 0 a 100 respecte als vostres requisits. Si arriba o supera el mínim del projecte s’accepta automàticament; per sota, es rebutja amb el motiu. Aquest veredicte és del servidor i es conserva.'],
        ['La vostra revisió', 'Una persona pot acceptar o retornar qualsevol lliurament amb un motiu, i aquesta decisió queda segellada al registre amb l’empremta del fitxer. Un lliurament no es pot acceptar abans de validar-se; retornar-lo abans continua sent possible.'],
        ['El registre', 'Cada recepció i decisió es guarda en ordre, amb qui la va fer i quan. Exporteu-lo en qualsevol moment des de la pestanya del projecte, com a ZIP (JSON i CSV) o JSON.'],
      ],
    },
    api: {
      title: 'API i webhooks',
      desc: 'Lliuraments, veredictes i esdeveniments per a les vostres pròpies eines.',
      sections: [
        ['Lliuraments', 'La llista de lliuraments retorna, per a cadascun, l’estat del fitxer, el veredicte automàtic (`auto`) i la revisió d’una persona (`review`) com a camps separats. `verdict` continua sent el valor efectiu per a integracions anteriors. El contracte complet es descriu en OpenAPI.'],
        ['Webhooks', 'Trieu els esdeveniments (rebut, validat, acceptat, retornat) i una adreça https. Cada crida se signa amb HMAC-SHA256 sobre la marca de temps i el cos; el secret es mostra una sola vegada. Les adreces de xarxes privades es rebutgen.'],
        ['Carpetes vigilades', 'Una carpeta de SharePoint o Drive pot lliurar en nom d’un proveïdor. Es processen diversos fitxers alhora, i l’informe s’escriu al costat de cada model. Un fitxer que va fallar per la xarxa es reintenta a la comprovació següent.'],
        ['Límits', 'Les pàgines públiques permeten 60 peticions per minut per adreça, i l’API amb sessió iniciada en permet 600 per minut per usuari. Per sobre, la resposta és un 429 amb `Retry-After: 60`.'],
      ],
    },
    security: {
      title: 'Seguretat i les vostres dades',
      desc: 'Com es mantenen separades les dades de cada empresa i com treure-les totes.',
      sections: [
        ['Cada empresa per separat', 'Cada consulta es filtra per empresa, i la mateixa base de dades també ho imposa (seguretat a nivell de fila): una empresa mai no llegeix ni canvia les dades d’una altra, ni tan sols demanant un id conegut.'],
        ['Rols', 'Propietaris i administradors gestionen persones, enllaços de proveïdors, webhooks i l’esborrat de projectes. Els editors revisen lliuraments, els revisors comenten i els lectors consulten. Un proveïdor només veu els seus propis lliuraments.'],
        ['Registre d’auditoria', 'Convidar o revocar un proveïdor, decisions, enllaços de client, webhooks, automatitzacions, rols, el logotip, exportacions i esborrats deixen cadascun una línia amb qui ho va fer i quan.'],
        ['Treure les dades', 'Des de la pestanya del projecte, exporteu-ho tot (lliuraments amb tots dos veredictes, el registre i les incidències) o esborreu el projecte. Esborrar exigeix escriure el nom del projecte, elimina també els fitxers i deixa només una línia al registre d’auditoria.'],
      ],
    },
    files: {
      title: 'Fitxers: els fitxers del projecte en un sol lloc',
      desc: 'Pugeu fitxers, carpetes i ZIP, endreceu-los en carpetes, fixeu el que importa i passeu un fitxer a un company.',
      sections: [
        ['Afegir fitxers', 'Obriu Fitxers i feu servir Pujar fitxers, Pujar carpeta, o arrossegueu fitxers, carpetes o un ZIP sobre la llista. Un ZIP es descomprimeix en una carpeta amb el mateix nom, en aquest dispositiu. Un ZIP malmès o protegit amb contrasenya no es pot descomprimir; la resta de fitxers s’afegeix igualment. Un ZIP que ja és a la llista s’obre i es descomprimeix amb Descomprimir aquí.'],
        ['Carpetes', 'Carpeta nova en crea una on sou; la ruta sobre la llista us porta amunt. Arrossegueu elements sobre una carpeta o sobre un tram de la ruta per moure’ls, o seleccioneu-los i feu servir Moure. Color i icona dona a una carpeta un color i una icona per trobar-la d’un cop d’ull.'],
        ['Fixar, marcar i estat', 'Fixar a dalt manté un fitxer o una carpeta per sobre de la resta. Marcar com a important assenyala un fitxer, i el filtre Important mostra només aquests. Seleccioneu fitxers i feu servir Canviar l’estat per marcar-los com a WIP, Compartit, Publicat o Arxivat, com a la ISO 19650. La cerca, els filtres de tipus i responsable i Ordenar per ajuden a trobar un fitxer en una llista llarga.'],
        ['Passar un fitxer a algú', 'Assignar obre un formulari curt: la persona, un comentari amb el que ha de fer i una data límit opcional. Aquella persona el veu a Assignats a mi, amb el vostre comentari, i el tanca amb Marcar com a fet. Seleccioneu diversos fitxers per assignar-los alhora.'],
      ],
    },
    workflows: {
      title: 'Fluxos guiats i plantilles de client',
      desc: 'Feines habituals pas a pas, i una plantilla per client feta a partir del seu IDS, el seu EIR en PDF o el seu Excel.',
      sections: [
        ['Començar un flux', 'Obriu Fluxos de treball. A Comença un flux, trieu una feina habitual, com rebre el lliurament d’un subcontractista o preparar un registre de requisits del plec, i premeu Inicia. La barra mostra quants passos estan fets, i Següent obre l’eina adequada per al pas següent.'],
        ['Passos que es marquen sols', 'Els passos amb Es marca sol es marquen quan feu la feina amb les eines gratuïtes d’aquest navegador, per exemple en desar un control de qualitat o registrar una decisió. Qualsevol pas també es pot marcar a mà. Desa com a plantilla meva conserva els mateixos passos amb el vostre nom; Atura aquest flux l’elimina.'],
        ['Una plantilla per client', 'A la pestanya Plantilles de client, trieu Nova plantilla de client, escriviu el client i un nom, i afegiu el que us ha donat el client: un IDS, un EIR en PDF o una llista de requisits en Excel o CSV. També podeu partir d’una plantilla anterior. Proposa llegeix els fitxers en aquest navegador i suggereix els requisits, les comprovacions del control de qualitat, una llista i els passos del flux; reviseu-los i premeu Desa la plantilla.'],
        ['Començar un projecte amb ella', 'Comença un projecte carrega els requisits i les comprovacions al registre de /delivery/, inicia el flux i crea la llista del projecte. Si ja hi ha un registre en aquest navegador, se substitueix: exporteu-lo abans si el necessiteu.'],
        ['Copiar entre clients', 'Duplica per a un altre client ho copia tot amb un nom de client nou. Copia posa la plantilla al porta-retalls com a text; en un altre navegador o espai de treball, Enganxa una plantilla l’afegeix. Compara i enganxa mostra el que només és en una plantilla o és diferent, i permet afegir el que falta o substituir parts senceres.'],
      ],
    },
    checklists: {
      title: 'Llistes i objectius',
      desc: 'Llistes de tasques i metes mesurables, per a vós, l’equip o un projecte.',
      sections: [
        ['Crear una llista', 'Obriu Fluxos de treball, després la pestanya Llistes i objectius, i trieu Nova llista. Poseu-li nom i trieu amb qui es comparteix: Només jo, L’equip o Un projecte. Afegiu elements amb responsable i data límit, i marqueu-los quan estiguin fets.'],
        ['Fixar un objectiu', 'Nou objectiu demana un nom, una xifra objectiu, una unitat (per exemple models o requisits), amb qui es comparteix i una data límit opcional. Actualitzeu el valor actual a mesura que avanceu; la barra mostra quant falta per arribar-hi.'],
        ['La vostra llista al resum', 'La meva llista, al resum, aplega els elements oberts que són vostres: les llistes personals i els elements compartits que teniu assignats. Els endarrerits surten primer, i els podeu marcar allà mateix.'],
        ['Filtrar', 'Mostra redueix la pestanya a una sola llista, perquè una llista de projecte no es perdi entre les personals.'],
      ],
    },
    team: {
      title: 'Rols i permisos de l’equip',
      desc: 'Qui és a l’espai de treball, què pot fer cada rol i excepcions per a un projecte.',
      sections: [
        ['Convidar persones', 'Obriu Team i premeu Convidar persones. Enganxeu una o diverses adreces de correu, separades per comes o salts de línia, i trieu un rol. Un rol ocupa una plaça de pagament només si puja, publica, canvia l’estàndard o gestiona persones; revisors, clients i subcontractistes són gratuïts.'],
        ['Rols en paraules senzilles', 'La pestanya Rols llista plantilles a punt: propietari, BIM manager, coordinador BIM, modelador, revisor, client i subcontractista, cadascuna amb una frase sobre per a què serveix. Les plantilles no canvien; feu servir Duplicar per modificar-ne una, o Crear un rol i partiu d’una plantilla. Per a cada àrea (projectes, fitxers, qualitat, lliuraments, equip, facturació) trieu si el rol pot veure, editar o aprovar, i llegiu el resum del que la persona podrà i no podrà fer.'],
        ['Excepcions per a un projecte', 'A la pestanya Persones, la columna Projectes obre els projectes d’aquella persona. Doneu-li un altre rol en un projecte o amagueu-li un projecte. Qui pot fer què mostra, per a un projecte, el rol que hi té cada persona amb les excepcions aplicades.'],
        ['Canvis en bloc', 'Seleccioneu diverses persones per canviar-los el rol alhora o treure-les. L’espai de treball sempre conserva almenys un propietari, i es rebutja un canvi que necessiti més places de pagament de les que teniu.'],
      ],
    },
    search: {
      title: 'Cerca, preferits i recents',
      desc: 'Trobeu qualsevol secció, projecte, fitxer o persona amb una drecera, i tingueu a mà el que més feu servir.',
      sections: [
        ['Obrir la cerca', 'Premeu `Ctrl+K` (o `Cmd+K` en un Mac) a qualsevol lloc de l’espai de treball, o feu servir el botó de cerca de la capçalera. Escriviu part d’un nom: se cerquen alhora seccions, projectes, fitxers, persones, funcions i visites guiades.'],
        ['Amb el teclat', 'Les fletxes amunt i avall recorren els resultats, Retorn obre el ressaltat i Esc tanca el quadre. Sense res escrit, el quadre mostra els preferits i les pàgines recents.'],
        ['Preferits', 'Marqueu amb l’estrella una secció, un projecte o un fitxer per fixar-lo. Els preferits apareixen a la barra lateral en un ordinador i al resum; tornar a prémer l’estrella el treu.'],
        ['Recents i més utilitzats', 'Les pàgines que obriu apareixen a Recents, i el que obriu més apareix a Més utilitzats quan ja fa un temps que feu servir l’espai de treball. Tots dos es guarden en aquest navegador.'],
      ],
    },
    brand: {
      title: 'La vostra marca als informes',
      desc: 'El vostre logotip, nom d’empresa, color i peu als informes i enllaços que compartiu.',
      sections: [
        ['On es configura', 'Obriu Ajustos i cerqueu La teva marca al visor i a l’informe. Escriviu el nom de l’empresa, pugeu un logotip (PNG, SVG o JPG, fins a 512 KB), trieu un color d’accent i escriviu una línia de peu, com l’adreça o un avís. La vista prèvia del costat mostra com quedarà; premeu Desa.'],
        ['On apareix', 'Es configura una vegada: l’informe de validació i el certificat, l’informe del control de qualitat, la matriu de compliment, les incidències BCF i els enllaços compartits del visor la porten. Els enllaços compartits mostren una barra "Compartit per" amb el vostre nom i color.'],
        ['Colors llegibles', 'Si el text sobre el vostre color fos difícil de llegir, la pantalla ho avisa; trieu-ne un de més fosc o més clar. Sense color torna al predeterminat.'],
        ['Plans', 'La marca forma part del pla Projecte. En altres plans els informes s’imprimeixen sense marca. Treu la marca l’elimina de tot arreu.'],
      ],
    },
    delivery: {
      title: 'Lliuraments i QA i el registre de requisits del plec',
      desc: 'Comproveu els models abans que us arribin i guardeu cada requisit del plec amb el seu origen i la seva evidència.',
      sections: [
        ['El resum', 'Lliuraments i QA, a l’espai de treball, mostra per a aquest navegador quants requisits té el registre, quants es compleixen i quants no, quants de proposats esperen revisió i quantes polítiques de control hi ha desades. D’allà s’obre el control de lliuraments, el registre, la demo del control de qualitat o la comparació de revisions.'],
        ['Començar el registre', 'A /delivery/, a Registre de requisits, trieu Començar un registre. Afegiu requisits a mà o porteu-los: Llegeix el PDF del plec converteix les frases que obliguen (haurà de, ha de) en requisits proposats amb pàgina i cita; Importa Excel/CSV llegeix la columna titulada Requisit o Descripció; Importa un IDS converteix cada especificació en un requisit comprovat per aquella regla. Tot es llegeix en aquest navegador.'],
        ['Revisar el que s’ha proposat', 'Els requisits importats arriben com a proposats. Accepteu, editeu o descarteu cadascun, o premeu Accepta’ls tots. Només compten els acceptats. Cadascun conserva el document d’origen, la pàgina, la clàusula, el responsable, la data límit i com es verifica.'],
        ['Fer-lo servir i informar', 'Fes-lo servir al paquet converteix els requisits comprovables en l’IDS, la puntuació mínima i el control de qualitat del paquet. Els estats surten només de l’evidència: les comprovacions fetes sobre els fitxers indicats. Exporteu la matriu de compliment a Excel o imprimiu-la en PDF, i envieu al proveïdor una incidència BCF per cada requisit no complert. Exporta el registre desa tot el registre en un fitxer.'],
      ],
    },
    integrations: {
      title: 'Registre d’auditoria i webhooks',
      desc: 'Qui ha fet què i quan, i esdeveniments enviats al vostre xat o a les vostres automatitzacions.',
      sections: [
        ['El registre d’auditoria', 'Obriu Control de qualitat i baixeu fins a Registre d’auditoria. Cada línia diu què ha passat, qui ho ha fet i quan. Filtreu per esdeveniment i feu servir Exporta CSV per obrir-lo en un full de càlcul.'],
        ['Afegir un webhook', 'Obriu Integracions i cerqueu Afegeix un webhook. Enganxeu l’adreça d’un webhook entrant de Slack o Teams per rebre missatges al xat, o qualsevol altra adreça https (per exemple n8n, Zapier, Make o Power Automate) per rebre JSON signat. Marqueu els esdeveniments i premeu Afegeix webhook. Només s’accepten adreces https públiques.'],
        ['Els esdeveniments', 'Podeu triar `delivery.received`, `delivery.accepted`, `delivery.rejected`, `validation.completed`, `score.dropped`, `issue.created`, `issue.closed`, `link.opened` i `automation.fired`. La llista Esdeveniments de webhook indica quan s’envia cadascun.'],
        ['Comprovar la signatura', 'El secret de signatura es mostra una sola vegada, en afegir el webhook: guardeu-lo amb el receptor. Cada petició va signada amb HMAC-SHA256 a la capçalera `X-Signature`, i una crida fallida es reintenta durant uns dos dies. Treu atura un webhook a l’instant.'],
      ],
    },
  },
}
