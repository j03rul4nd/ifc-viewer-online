import type { LangPack } from './types'

// Català. Escrit per a qui llegeix en català, no traduït paraula per paraula.
const ca: LangPack = {
  frame: {
    reply: 'Només cal respondre. M’arriba a mi i contesto.',
    sign: 'Joel',
    place: 'Escrit de nit, com gairebé tot aquest producte.',
    why: 'Reps això perquè vas deixar el teu correu a ifcvieweronline.eu. No hi ha butlletí: només et torno a escriure quan el que vas demanar estigui a punt.',
    whyAccount: 'Reps això perquè tens compte a ifcvieweronline.eu. Escric poc, i només sobre el que fas servir.',
    unsub: 'Donar-se de baixa',
  },
  copy: {
    delivery_control: {
      subject: 'El model que arriba malament el divendres',
      pre: 'Un enllaç que ho evita, gratis, avui.',
      open: [
        'Coneixes el moment.',
        'Divendres a la tarda arriba el model de la subcontracta i el primer que obres està malament: nom de fitxer incorrecte, sense classificació, la meitat de les propietats buides.',
        'Ara el problema és teu, i la setmana se n’ha anat.',
        'Vaig fer el control d’entregues justament per això. I la part que ho arregla ja és gratis.',
      ],
      stepsTitle: 'El que jo faria avui:',
      steps: [
        { lead: 'Escriu el paquet un cop.', text: 'El teu IDS si en tens, un Health Score mínim i el nom de fitxer ISO 19650.', link: { label: 'Preparar-lo', path: '/delivery' } },
        { lead: 'Envia un enllaç.', text: 'Copia l’enllaç per a subcontractes i envia’l amb la seva propera entrega. Només un, per provar.' },
        { lead: 'Que comprovin ells primer.', text: 'Proven el seu IFC al seu navegador i t’envien l’informe abans que el model t’arribi.' },
      ],
      image: { file: 'delivery-control-report-verified.jpg', alt: 'Informe d’entrega comprovat contra un paquet de requisits', caption: 'El que et retorna la subcontracta. Captura real, no una maqueta.' },
      close: [
        'La revisió es fa al seu ordinador i no puja el model, així que no cal parlar amb informàtica.',
        'El que encara no existeix és la part allotjada: un enllaç de recepció per a totes les entregues, historial per projecte i avís quan arriba una versió nova. És en accés anticipat i no es ven. T’escric un cop quan obri.',
      ],
      ps: 'P.D. Quines entregues et continuen arribant malament, i de qui? Estic decidint què construir després amb les respostes.',
    },
    clash: {
      subject: 'Comença per la planta que fa més mal',
      pre: 'Com llegeixo un informe de col·lisions, i la prova gratis.',
      open: [
        'La primera vegada que vaig passar col·lisions a un model real d’hotel, en van sortir centenars.',
        'Centenars sona a desastre. Gairebé mai no ho és.',
        'La majoria són el mateix error repetit en una planta entre les mateixes dues disciplines. El corregeixes un cop i desapareix un bloc sencer.',
        'Vas preguntar per la detecció de col·lisions. La comprovació ja funciona al teu navegador, amb els teus models.',
      ],
      stepsTitle: 'Prova-ho així:',
      steps: [
        { lead: 'Carrega dues disciplines.', text: 'Estructura i instal·lacions és la parella clàssica.', link: { label: 'Obrir el visor', path: '/' } },
        { lead: 'Sense complicar-te.', text: 'Obre Col·lisions, deixa Dura amb la tolerància per defecte i agrupa per planta.' },
        { lead: 'Vés on fa mal.', text: 'Comença per la planta amb més col·lisions i, dins, per la parella de disciplines que es repeteix.' },
      ],
      image: { file: 'clash-groups-by-storey.jpg', alt: 'Col·lisions agrupades per planta', caption: 'Col·lisions agrupades per planta en un model d’hotel. És la vista des d’on començo.' },
      close: [
        'L’execució gratuïta ensenya 20 col·lisions completes i el total real de la resta, així saps la mida del problema abans de veure’l sencer. No es puja res.',
        'La llista completa, les execucions desades i l’exportació BCF són de Pro. Pro és en accés anticipat i no es ven. T’escric un cop quan obri.',
      ],
      ps: 'P.D. Què estàs federant i de quines eines surten els models? Revit i Tekla es comporten molt diferent aquí.',
    },
    streaming: {
      subject: 'El teu model pesava massa. Culpa meva.',
      pre: 'Tres coses que l’obren avui, i el que estic construint.',
      open: [
        'El teu fitxer no es va obrir, i és culpa meva, no teva.',
        'Una pestanya del navegador té una memòria fixa. Un IFC de 400 MB en demana més del que molts portàtils li donen.',
        'Estic construint l’streaming perquè això deixi d’importar. No està a punt, així que t’explico el que obre avui la majoria de models pesats.',
      ],
      stepsTitle: 'Tres ajustos, dos minuts:',
      steps: [
        { lead: 'Rendiment, no Qualitat.', text: 'L’oclusió ambiental i les vores gasten memòria que el model necessita.', link: { label: 'Obrir el visor', path: '/' } },
        { lead: 'Amaga el que no facis servir.', text: 'Espais, mobiliari, anotacions. O exporta dividit per disciplina o planta.' },
        { lead: 'Salta’t el 3D.', text: 'Si el que necessites són les dades, «Validar sense 3D» et dona el Health Score i totes les incidències sense carregar geometria.' },
      ],
      image: { file: 'ifc-model-checker-missing-material-selected.jpg', alt: 'Validar un IFC al navegador sense pujar-lo', caption: 'Tot corre al teu ordinador. Aquesta és la raó, i també el límit.' },
      close: [
        'La majoria de càrregues que fallen són fitxers de més de 300 MB. Per a aquests, tanca altres pestanyes i fes servir un navegador d’escriptori.',
        'L’streaming converteix el model un cop i l’envia per parts, així un fitxer de diversos centenars de MB s’obre en un portàtil normal. És en accés anticipat i no es ven. T’escric un cop quan obri.',
      ],
      ps: 'P.D. Quant pesa el fitxer i de quina eina surt? Si m’ho dius, provo aquest cas primer.',
    },
    report_19: {
      subject: 'Una puntuació no és una nota',
      pre: 'Com llegir el Health Score i les tres correccions que cal fer primer.',
      open: [
        'La gent obre el primer informe, veu un 62 sobre 100 i se sent jutjada.',
        'No ho facis. El número és un resum. El que és útil és a sota: quines regles fallen i en quants elements.',
        'Vas preguntar per l’informe de conformitat. El que més ajuda ja és gratis.',
      ],
      stepsTitle: 'Fes-ho un cop, avui:',
      steps: [
        { lead: 'Passa’l.', text: 'Obre el teu IFC i deixa que el validador acabi.', link: { label: 'Validar un model', path: '/' } },
        { lead: 'Ordena per elements afectats.', text: 'No per gravetat. La regla que toca 800 elements importa més que la que en toca 3.' },
        { lead: 'Corregeix les tres primeres.', text: 'A l’eina d’origen; cada regla explica com. Els noms buits o duplicats s’arreglen d’un cop amb «Corregeix». Exporta i torna a passar-lo.' },
      ],
      image: { file: 'ifc-model-checker-health-score-issue-in-3d.jpg', alt: 'Health Score amb una incidència marcada al model', caption: 'Prems una incidència i s’il·lumina al model. Captura real.' },
      close: [
        'La puntuació surt de 45 regles que corren al teu navegador. La revisió no puja el fitxer.',
        'L’informe de pagament afegeix un document signat per al client, la comprovació contra els teus propis requisits i historial per entrega. És en accés anticipat i no es ven. T’escric un cop quan obri.',
      ],
      ps: 'P.D. Per a qui revises models: un client, un BEP, el teu propi control de qualitat? Canvia quines regles importen.',
    },
    project_plan: {
      subject: 'Com flueix una entrega, de cap a peus',
      pre: 'Tres passos que pots provar avui, i els números del pla.',
      open: [
        'Vas preguntar pel pla Projecte, així que em salto el discurs i t’ensenyo el flux.',
        'Tres passos. Tots tres funcionen avui, gratis. Jutja’l abans que obri.',
      ],
      stepsTitle: 'El flux:',
      steps: [
        { lead: 'Un paquet per entrega.', text: 'IDS, Health Score mínim i regla de nom de fitxer.', link: { label: 'Obrir la demo', path: '/delivery' } },
        { lead: 'Un enllaç per subcontracta.', text: 'Comproven el seu IFC al navegador abans d’enviar-lo.' },
        { lead: 'Tu decideixes.', text: 'L’informe arriba amb el model i, a cada incidència, acceptes, retornes o dispenses.' },
      ],
      image: { file: 'delivery-control-receiver-summary.jpg', alt: 'Taula resum amb quatre fitxers IFC, el seu Health Score, els resultats d’IDS i de nom de fitxer i botons d’acceptar o rebutjar', caption: 'Quatre enviaments davant d’un mateix paquet: un el compleix, dos fallen l’IDS i un falla el nom del fitxer.' },
      close: [
        'El pla afegeix el projecte allotjat: enllaç compartit, historial de versions i 5 llocs, a {{price.project.monthly}} al mes ({{price.project.perMonthYearly}} al mes en anual). Els 10 primers clients tenen un 30 % de descompte durant 12 mesos.',
        'És en accés anticipat i no es ven. T’escric un cop quan obri, amb aquestes condicions.',
      ],
      ps: 'P.D. Quantes subcontractes t’envien models en un projecte normal? Aquest número decideix si et compensa.',
    },
    pro: {
      subject: 'Abans de pagar-me res',
      pre: 'El que ja funciona gratis, i el que afegeix Pro.',
      open: [
        'Vas preguntar per Pro. Els pagaments encara no estan oberts i, sincerament, de moment ho prefereixo així.',
        'M’estimo més que facis servir la part gratuïta fins que et molesti que hi falti alguna cosa. Aleshores Pro té sentit.',
      ],
      stepsTitle: 'El que pots fer avui, gratis:',
      steps: [
        { lead: 'Obre i federa.', text: 'Mesura, secciona i carrega diversos models alhora.', link: { label: 'Obrir el visor', path: '/' } },
        { lead: 'Comprova-ho.', text: 'Health Score i les teves pròpies regles IDS.' },
        { lead: 'Lliura-ho.', text: 'Exporta l’informe d’entrega, o les incidències en BCF per a la teva eina de coordinació.' },
      ],
      image: { file: 'clash-detection-coordination-report.jpg', alt: 'Informe de coordinació exportat des del visor', caption: 'Un informe de coordinació, exportat amb un clic.' },
      close: [
        'Tot corre al teu navegador. Els teus fitxers no es pugen tret que tu ho triïs.',
        'Pro és en accés anticipat i no es ven. T’escric un cop quan obri, amb les condicions de fundador.',
      ],
      ps: 'P.D. Què faria que paguessis per això demà? Amb una frase n’hi ha prou.',
    },
    welcome: {
      subject: 'Ja hi ets. Això és el que recorda.',
      pre: 'Què fa avui el teu compte, sense ornaments, i per on començar.',
      open: [
        'Gràcies per entrar i reservar Pro. Ets dels primers, i ho dic literalment.',
        'Deixa’m ser clar amb el que fa avui el compte, perquè gairebé cap correu d’aquest tipus no ho és.',
        'Guarda el que tu decideixes guardar: perfils de regles i certificats. I ara cada projecte té el seu historial de Health Score al teu compte, que et segueix a qualsevol dispositiu. L’historial guarda només les puntuacions; els teus fitxers no es pugen tret que tu ho triïs.',
      ],
      photo: { file: 'joel-kibune.jpg', caption: 'Kibune, Kyoto, gener del 2025. Hi ha pujades que val més fer a poc a poc.' },
      stepsTitle: 'Per on començaria jo:',
      steps: [
        { lead: 'Treu el teu punt de partida.', text: 'Obre un model, deixa que el validador acabi i apunta el Health Score.', link: { label: 'Validar un model', path: '/' } },
        { lead: 'Escriu les teves regles un cop.', text: 'Un paquet (IDS, puntuació mínima, nom de fitxer) per a la propera entrega.', link: { label: 'Definir el paquet', path: '/delivery' } },
        { lead: 'O ho mirem junts.', text: '15 minuts, el teu model real, la meva pantalla.', link: { label: 'Reservar una trucada', path: '/call' } },
      ],
      image: { file: 'ifc-model-checker-open-ifc-file-health-score.jpg', alt: 'Un IFC obert al visor amb el seu Health Score', caption: 'La primera puntuació no és bona ni dolenta. És la línia des d’on millores.' },
      close: [
        'Tot l’anterior corre al teu navegador. Els teus fitxers no es pugen tret que tu ho triïs.',
        'Pro queda reservat per a tu; els pagaments no estan oberts. T’escric un cop quan ho estiguin, amb les condicions de fundador. Res més fins aleshores.',
      ],
      ps: 'P.D. Per a què revises models? Respon-me amb una línia i et dic què configuraria jo primer.',
    },
    other: {
      subject: 'Rebut. Una cosa per provar.',
      pre: 'Mentre el que vas demanar no està a punt.',
      open: [
        'Rebut, gràcies per deixar el teu correu.',
        'El que vas demanar encara no està a punt. En lloc de fer-te esperar amb res, t’explico el que ja funciona, gratis.',
      ],
      stepsTitle: 'Dos minuts:',
      steps: [
        { lead: 'Obre el teu IFC.', text: 'La mida que aguanti el teu portàtil.', link: { label: 'Obrir el visor', path: '/' } },
        { lead: 'Llegeix la llista, no el número.', text: 'Quines regles fallen i en quants elements.' },
        { lead: 'Emporta-te’l.', text: 'Exporta l’informe o les incidències en BCF.' },
      ],
      image: { file: 'ifc-validation-errors-list-fix-guide.jpg', alt: 'Llista d’incidències d’un IFC amb com corregir cadascuna', caption: 'Cada incidència ve amb com corregir-la a la teva eina.' },
      close: [
        'Tot corre al teu navegador. Els teus fitxers no es pugen tret que tu ho triïs.',
        'T’escric un cop quan el que vas demanar estigui a punt.',
      ],
      ps: 'P.D. Què volies fer amb el teu model? La resposta sincera m’ajuda més del que creus.',
    },
    signin_welcome: {
      subject: 'El teu compte, i el que guarda',
      pre: 'Què es guarda avui, sense ornaments, i tres primers passos.',
      open: [
        'Gràcies per entrar. Soc en Joel, qui construeix això.',
        'Deixa’m ser clar amb el que fa avui el compte.',
        'Guarda l’historial de Health Score de cada projecte, i aquest historial et segueix a qualsevol dispositiu. També perfils de regles i certificats.',
        'L’historial guarda només les puntuacions; els teus fitxers no es pugen tret que tu ho triïs. Els models s’obren igualment al teu navegador.',
      ],
      stepsTitle: 'Per on començaria jo:',
      steps: [
        { lead: 'Treu el teu punt de partida.', text: 'Obre un model, deixa que el validador acabi i apunta el Health Score.', link: { label: 'Validar un model', path: '/' } },
        { lead: 'Desa un perfil de regles.', text: 'Queda’t amb les regles que importen al teu client i la propera revisió comença des d’allà.' },
        { lead: 'Revisa una entrega abans que arribi.', text: 'Un paquet (IDS, puntuació mínima, nom de fitxer) per a la propera entrega.', link: { label: 'Definir el paquet', path: '/delivery' } },
      ],
      image: { file: 'screens/proof/certificate-crop.jpg', alt: 'Informe de qualitat verificable d’un model IFC', caption: 'El certificat d’una revisió. Una de les coses que guarda el teu compte.' },
      close: [
        'Tot l’anterior és gratis i corre al teu navegador.',
        'Obre el mateix projecte en un altre ordinador i les puntuacions anteriors hi seran. Res a configurar.',
      ],
      ps: 'P.D. Què et va fer entrar avui? Amb una línia n’hi ha prou, i em diu què construir després.',
    },
    first_upload: {
      subject: 'La teva primera puntuació, i què fer ara',
      pre: 'Com llegir el Health Score en dos minuts i les tres correccions que cal fer primer.',
      open: [
        'Acabes de validar el teu primer model aquí. Gràcies per provar-ho amb un fitxer real.',
        'El número de dalt és un resum, no una nota. Surt de 45 regles que han corregut sobre el teu model, al teu navegador.',
        'El que és útil és a sota: quines regles fallen i en quants elements.',
      ],
      stepsTitle: 'Dos minuts, avui:',
      steps: [
        { lead: 'Ordena per elements afectats.', text: 'No per gravetat. La regla que toca 800 elements importa més que la que en toca 3.' },
        { lead: 'Prem una incidència.', text: 'S’il·lumina al model i veus on és el problema.' },
        { lead: 'Corregeix les tres primeres.', text: 'A l’eina d’origen; cada regla explica com. Després exporta i torna a passar-lo.', link: { label: 'Validar de nou', path: '/' } },
      ],
      image: { file: 'ifc-model-checker-health-score-issue-in-3d.jpg', alt: 'Health Score amb una incidència marcada al model', caption: 'Prems una incidència i s’il·lumina al model. Captura real.' },
      close: [
        'Torna’l a passar després de les correccions i compara les dues puntuacions. Aquesta diferència és el que pots ensenyar a un client.',
        'La revisió no puja el fitxer, i la segona passada tampoc no ho farà.',
      ],
      ps: 'P.D. Quina regla va fallar en més elements? Digues-m’ho i t’explico com la corregiria jo a la teva eina.',
    },
    performance_tips: {
      subject: 'Model pesat? Tres ajustos que ajuden',
      pre: 'El que obre avui la majoria d’IFC grans al navegador.',
      open: [
        'El teu model semblava anar amb dificultats. És el navegador quedant-se sense memòria, no res que hagis fet malament.',
        'Una pestanya té una memòria fixa, i un IFC gran en demana molta.',
        'Això és el que obre avui la majoria de models pesats.',
      ],
      stepsTitle: 'Tres ajustos, dos minuts:',
      steps: [
        { lead: 'Rendiment, no Qualitat.', text: 'L’oclusió ambiental i les vores gasten memòria que el model necessita.', link: { label: 'Obrir el visor', path: '/' } },
        { lead: 'Amaga categories senceres.', text: 'Espais, mobiliari, anotacions. El que està amagat deixa de costar.' },
        { lead: 'Salta’t el 3D.', text: 'Si el que necessites són les dades, «Validar sense 3D» et dona el Health Score i totes les incidències sense carregar geometria.' },
      ],
      image: { file: 'ifc-model-checker-missing-material-selected.jpg', alt: 'Validar un IFC al navegador sense pujar-lo', caption: 'Tot corre al teu ordinador. Aquesta és la raó, i també el límit.' },
      close: [
        'La majoria de càrregues que fallen són fitxers de més de 300 MB. Per a aquests, tanca altres pestanyes, fes servir un navegador d’escriptori o exporta el model dividit per disciplina o planta.',
        'Estic construint una manera d’obrir fitxers de diversos centenars de MB en un portàtil normal. No està a punt, i no la vendré abans que ho estigui.',
      ],
      ps: 'P.D. Quant pesava el fitxer i de quina eina surt? Provo primer els casos reals.',
    },
    error_tips: {
      subject: 'Molts errors? Comença pel més gran',
      pre: 'Ordena per elements afectats, segueix la guia de la teva eina i arregla els noms d’un cop.',
      open: [
        'La teva última revisió va mostrar una llista llarga d’incidències. Sembla pitjor del que és.',
        'Una llista llarga sol ser un grapat de regles repetides en molts elements. Corregeixes la regla un cop a l’eina d’origen i desapareixen centenars de línies.',
      ],
      stepsTitle: 'En aquest ordre:',
      steps: [
        { lead: 'Ordena per elements afectats.', text: 'Les tres primeres regles són on el teu temps rendeix.', link: { label: 'Obrir el validador', path: '/' } },
        { lead: 'Segueix la guia de la teva eina.', text: 'Cada regla explica la correcció per a l’eina d’on surt el model: Revit, Archicad, Tekla i altres.' },
        { lead: '«Corregeix» per als noms.', text: 'Els noms buits o duplicats s’arreglen d’un clic, sense tocar el model d’origen.' },
      ],
      image: { file: 'ifc-validation-errors-how-to-fix-per-tool.jpg', alt: 'Incidència de validació IFC amb la correcció per a cada eina', caption: 'La correcció, escrita per a l’eina d’on surt el model.' },
      close: [
        'Després exporta un altre cop i passa la revisió, per veure què s’ha mogut.',
        'Tot corre al teu navegador. La revisió no puja el fitxer.',
      ],
      ps: 'P.D. Quina regla tenia més elements? Respon-me amb el nom i la teva eina, i la miro.',
    },
    checkout_abandoned: {
      subject: 'Et vas aturar al pagament. Cap problema.',
      pre: 'Sense pressió. El que tindries i una línia oberta per als dubtes.',
      open: [
        'Vas començar a pagar i et vas aturar. Aquí no hi ha compte enrere ni truc de descompte.',
        'M’estimo més saber per què. Potser el preu, potser un dubte sobre el que inclou, potser simplement avui no. Totes són bones respostes.',
      ],
      stepsTitle: 'Per si t’ajuda a decidir:',
      steps: [
        { lead: 'Mira què inclou.', text: 'La pàgina de preus diu què està a punt i què continua marcat com a properament.', link: { label: 'Veure els plans', path: '@pricing' } },
        { lead: 'Queda’t amb el gratuït.', text: 'Visor, Health Score, IDS i BCF continuen gratis, amb pla o sense.' },
        { lead: 'Pregunta’m.', text: 'Respon amb el dubte. Contesto jo.' },
      ],
      image: { file: 'delivery-control-report-html.jpg', alt: 'Informe d’entrega generat al visor', caption: 'Un informe d’entrega de la versió que funciona. Els plans de pagament parteixen d’aquí.' },
      close: [
        'No s’ha cobrat res.',
        'És l’únic correu sobre això. No et perseguiré.',
      ],
      ps: 'P.D. Què et va frenar? Amb una paraula n’hi ha prou: preu, dubte o moment.',
    },
    purchase_receipt: {
      subject: 'Gràcies. Això és el que es desbloqueja.',
      pre: 'Què afegeix el teu pla, com demanar factura i com trobar-me.',
      open: [
        'Gràcies. Pagues per una eina que fa una sola persona, gairebé sempre de nit, i no m’ho prenc a la lleugera.',
        'T’explico què canvia des d’avui i com aconseguir la paperassa.',
      ],
      stepsTitle: 'Tres coses que cal saber:',
      steps: [
        { lead: 'Què es desbloqueja.', text: 'El teu pla apareix al teu compte. El que està marcat com a accés anticipat ja funciona; el que està marcat com a properament arriba a mesura que es construeix.', link: { label: 'Obrir el visor', path: '/' } },
        { lead: 'La teva factura.', text: 'Respon amb el nom de la teva empresa, l’adreça i el NIF, i te l’envio.' },
        { lead: 'Si alguna cosa no funciona.', text: 'Respon-me i explica-m’ho. El que has pagat s’arregla primer.' },
      ],
      image: { file: 'ifc-validation-report-export-formats.jpg', alt: 'Formats d’exportació d’informes al visor', caption: 'Informes que pots lliurar. Captura real.' },
      close: [
        'El gratuït continua sent gratuït. El teu pla suma; no treu res.',
        'Si algun dia vols cancel·lar, respon a aquest correu. Sense formularis.',
      ],
      ps: 'P.D. Què et va fer decidir a pagar? La teva resposta decideix el que construeixo després.',
    },
    payments_open: {
      subject: 'Els plans de pagament ja són oberts',
      pre: 'Els preus, les condicions de fundador i res que hagis de fer.',
      open: [
        'Fa un temps em vas demanar que t’escrivís quan obrissin els plans de pagament. Ja són oberts.',
        'Aquest és l’únic correu que et vaig prometre. No ve cap seqüència al darrere.',
      ],
      stepsTitle: 'El que hi ha:',
      steps: [
        { lead: 'Pro, {{price.pro.monthly}} al mes.', text: 'Per a una persona. O {{price.pro.yearly}} l’any, que són {{price.pro.perMonthYearly}} al mes.' },
        { lead: 'Projecte, {{price.project.monthly}} al mes.', text: 'Per a tota l’empresa: tots els projectes i 5 llocs inclosos, subcontractes gratis. {{price.project.perMonthYearly}} al mes en anual.' },
        { lead: 'Condicions de fundador.', text: 'Els 10 primers clients de Projecte o Organització tenen un 30 % de descompte durant 12 mesos.', link: { label: 'Veure els plans', path: '@pricing' } },
      ],
      image: { file: 'delivery-control-receiver-summary.jpg', alt: 'Taula resum amb quatre fitxers IFC, el seu Health Score, els resultats d’IDS i de nom de fitxer i botons d’acceptar o rebutjar', caption: 'Quatre enviaments davant d’un mateix paquet: un el compleix, dos fallen l’IDS i un falla el nom del fitxer.' },
      close: [
        'El visor, el Health Score, IDS i BCF continuen gratis. Res no passa darrere d’un mur de pagament.',
        'Si res d’això no t’encaixa, ignora aquest correu. No t’hi tornaré a escriure.',
      ],
      ps: 'P.D. Si dubtes, quina és l’única cosa que hi falta? Respon-me i explica-m’ho.',
    },
  },
}

export default ca
