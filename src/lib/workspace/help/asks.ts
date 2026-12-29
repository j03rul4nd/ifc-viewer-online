// ─── What people ask each entry with ─────────────────────────────────────────
// Only the search reads this (./match): nobody sees it. One block for each
// language, one line for each entry, and between commas what a person says: the
// word, the sentence, how it is said on a site. A line is a way of asking, and
// not a list of words: "a wall is wrong" is about an issue because of all of it.
// In Japanese, Chinese and Thai, the piece of the word that does not change; with
// a space, both pieces have to be there. questions-fixture.ts is the test.

const SHEET: Record<string, string> = {
  en: `
today|what do I do now, what is waiting for me, pending, what do I have to do today, things to do, my list for today, notifications
first-steps|how do I start, begin, get set up, new here, where do I begin
projects|upload a model, open an IFC, bring a file, new version, new project, upload a file, upload the file, bring the model, add a model
review|see what is wrong in my model, errors, decide, accept, is it fixed
work|give a task to somebody, assign, write down, finish, close, board, timeline, change the date, move to another day, who does it, task, new task, finish a task, mark as done, tick it off, it is done, close a task, who has it, who has this, who is doing it, who is responsible, who takes care of it, calendar, dates, deadline, finished, done with it, give this job to somebody, whose turn is it, whose job is this, who has to do this, who does what
rules|check what the client asks, requirements, IDS, create a rule, new rule, what the client wants, contract
team|invite a subcontractor, who has a lot of work, workload, invite a colleague, share a project, late people, my people, my workers, my crew, colleagues, add a person, add a worker, who is late, who is behind, who has more work, who has the most work, who has too much work, who is overloaded, who is busy, who is free, who has less work, how much work each one has, remove a worker, take somebody off the team
compare|see what changed, differences between two versions, what changed, what has changed, what is new, what is different, changes since last week
options|two options, alternatives, variants, two proposals of the same thing, the team does not agree, choose between two solutions, go back to the other one, options, option, two solutions, which option is better, choose an option, decide between two
clashes|collisions, pipes and beams, coordination, a pipe hits a beam, two things in the same place, it hits, crossing
photos|upload photos, site photo, put a photo on the plan, photo, photos, picture, pictures, camera, take a photo, where are my photos, find a photo, add a photo, attach a photo, camera, open the camera, take a picture
documents|attach a PDF, link a file, drawings, Excel, plans, blueprints, drawing, where are the drawings, invoice of the material, delivery note
built|what is already built, which pieces are built, how far is the site, progress of the site, mark as built, already standing
issues|report a problem, incident, defect, something is wrong, a wall is wrong, it is badly done, it is broken, report a fault, issue, close an issue, something broke, the glass is broken, it is crooked, it is not straight, it leaks, it is cracked, in the wrong place, damaged
minutes|report for the client, PDF, weekly report, print, print it, printer, make a report, report, save as PDF, show it to the client, print the photos, print the list, report with photos, tell the owner how it is going, tell the client how it is going, how is the job going for the client
copies|save my data, change computer, restore, lose everything, backup, I lost everything, everything is gone, new computer, another computer
undo|undo, take it back, I made a mistake, I got it wrong, it was a mistake, by mistake, wrong button, put it back as it was, I deleted it by mistake, go back one step, revert, I deleted something by accident, by accident, accidentally deleted, I deleted it, I deleted something, get it back, I pressed the wrong thing, oops, recycle bin, trash
delete|delete a task, delete a project, delete a photo, delete, remove, erase, throw away, get rid of, 30 days, how long is it kept after deleting
kept|where is my stuff, where are my things, where is it saved, is it saved, does it save, where is my data, open it on my phone, on my phone, on the mobile, on another computer, on the tablet, does it work on a phone, who can see my data, is it uploaded, on my iPad, on the iPad, is my data safe, is it safe, is it secure, who sees my files, privacy, are my files private, do you see my files, does my file leave my computer
no-internet|without internet, no internet, offline, no signal, no connection, no coverage
excel|Excel, take it to Excel, export to Excel, spreadsheet, CSV, download the list, export the list
graphs|graph, chart, how is it going over time, trend, how many issues each week, compare two graphs, statistics, figures
theme|dark mode, dark, night mode, black background, light theme, change the colours, it dazzles me
language|language, change the language, put it in English, put it in Spanish, translate, another language, speak my language
files|see my building in 3D, measure a wall, a distance, an area, cut the building, walk inside, measure, measure something, section, 3D viewer, folder
send|tell somebody, ask somebody for something, send the list, paste an answer, mail, link without an account, send a message, send, message, WhatsApp, SMS, email, write to somebody, tell somebody to do something, send a photo to somebody, they say it is done, he says it is done, she answered, they answered me, how do I tell someone, pass this to somebody, pass it on, give this to somebody, forward, forward it, send this to somebody, how do I pass this on, send to a colleague, send to the client, send to the boss, send it by mail, notices on my phone, notifications on my phone, send an email from here, does it send emails
meeting|daily, stand-up, show it on a big screen, how the team is doing, meeting, hold a meeting, prepare a meeting, weekly meeting
agenda|agenda, clash meeting, coordination meeting, prepare the meeting, agenda of the meeting, what do we have to decide, points of the meeting
link|copy a link, share with a colleague, Teams, Google Chat, share, share it, share on Teams, link, copy the link
hours|book hours, log time, timesheet, how long it took, subcontractor, hours of my workers, hours worked, how many hours, overtime, enter my hours, put in my hours, write my hours, fill in my hours, how long I worked
repeat|repeat a task, recurring, weekly, every monday, daily, monthly
score|score, mark, grade, points of a model, 91 out of 100
lod|lod 200, lod 300, lod 350, lod 400, level of detail, level of development, loin
iso-19650|iso, bep, cde, bim standard
class-code|classification, uniclass, omniclass, code of a piece
load-bearing|load bearing, structural wall, loadbearing
no-kind|generic element, proxy, IfcBuildingElementProxy
video-360|360, 360 camera, panorama
my-name|my name, change my name, my name is wrong, how do I sign, my signature, my profile, rename me
quantities|quantities, square metres, square meters of wall, cubic metres of concrete, how many metres, surface area, floor area, volume, bill of quantities, take-off
day|yesterday, where is what I did yesterday, what did we do yesterday, what happened yesterday, last week, what we did last week, another day, how it was before, history, what was done on Monday
say-it|do it from the search, write an order, type a command, commands, keyboard shortcuts, all the shortcuts, what can I write in the search
ready-task|prepare a task to give it, what is missing in the task, ready to be given, definition of done, how do I know it is well done, accept the work, send it back
`,
  es: `
today|qué hago ahora, qué me espera, pendiente, qué tengo que hacer hoy, qué hay que hacer, cosas que hacer, qué me toca, avisos
first-steps|cómo empiezo, por dónde empiezo, empezar, primeros pasos, soy nuevo
projects|subir un modelo, subo un modelo, abrir un IFC, traer un archivo, versión nueva, proyecto nuevo, subir un archivo, subir el archivo, subir el modelo, traer un modelo
review|ver qué falla en mi modelo, errores, decidir, aceptar, saber si está arreglado
work|dar una tarea a alguien, asignar, apuntar, terminar, cerrar, tablero, plazos, cambiar la fecha, mover a otro día, quién lo hace, tarea, tarea nueva, terminar una tarea, dar algo por terminado, dar por hecho, marcar como hecho, marcar como terminado, ya está hecho, acabar, cerrar una tarea, quién lo tiene, quién tiene esto, quién se encarga, quién lo lleva, responsable, decirle a alguien que haga algo, calendario, fechas, doy algo por terminado, terminado, poner una tarea, tarea para mañana, quién lo tiene que hacer, a quién le toca, a quién le toca esto, quién hace qué, a quién se lo he dado
rules|comprobar lo que pide el cliente, requisitos, IDS, crear una regla, regla nueva, lo que pide el cliente, pliego, contrato
team|invitar a una subcontrata, invitar a un subcontratista, quién tiene mucho trabajo, carga de trabajo, invitar a un compañero, compartir un proyecto, quién va tarde, mis hombres, mis trabajadores, mi gente, mi cuadrilla, mis compañeros, personal, añadir a una persona, dar de alta a un trabajador, quién va retrasado, quién va con retraso, quién va atrasado, invitar a alguien, socio, encargado, quién tiene más trabajo, quién tiene demasiado trabajo, quién tiene menos trabajo, quién está sobrecargado, quién va cargado, quién está saturado, quién está libre, quién está más ocupado, cuánto trabajo tiene cada uno, quitar a un trabajador, quitar a alguien del equipo, dar de baja a alguien
compare|ver qué ha cambiado, diferencias entre dos versiones, qué ha cambiado, cambios, qué hay de nuevo, qué es distinto, novedades de la versión, comparar
options|dos opciones, alternativas, variantes, dos propuestas de lo mismo, el equipo no se pone de acuerdo, elegir entre dos soluciones, volver a la otra, opciones, opción, dos soluciones, qué opción es mejor, elegir una opción, decidir entre dos, cuál elegimos
clashes|colisiones, interferencias, tuberías y vigas, coordinación, el tubo choca con la viga, choca, chocan, se cruzan, dos cosas en el mismo sitio, atraviesa
photos|subir fotos, foto de la obra, poner una foto en el plano, foto, fotos, imagen de la obra, cámara, hacer una foto, sacar una foto, dónde están mis fotos, no encuentro mis fotos, buscar una foto, añadir una foto, adjuntar una foto, cámara, abrir la cámara, sacar una foto
documents|adjuntar un PDF, unir un archivo, planos, Excel, plano, dónde veo los planos, planos de la obra, papeles, albarán, documento, subir un PDF
built|qué piezas están construidas, ya construido, qué está hecho en la obra, avance de la obra, marcar como construido, ya montado, colocado, marcar como puesta, ya está puesta
issues|informar de un problema, incidencia, defecto, algo está mal, está mal, está mal hecho, está roto, hay un fallo, avisar de un fallo, cerrar una incidencia, desperfecto, reclamación, se me ha roto algo, se ha roto un cristal, se ha roto algo, está torcido, no está recto, gotea, hay una grieta, está en mal sitio, está dañado
minutes|informe para el cliente, PDF, informe semanal, imprimir, impresora, sacar en papel, hacer un informe, informe, guardar como PDF, enseñárselo al cliente, imprimir las fotos, imprimir la lista, informe con fotos, contarle al dueño cómo va, decirle al cliente cómo va la obra, contar al cliente cómo va
copies|guardar mis datos, cambiar de ordenador, restaurar, perderlo todo, copia de seguridad, lo he perdido todo, ha desaparecido todo, ordenador nuevo, otro ordenador, hacer una copia
undo|deshacer, volver atrás, me he equivocado, me equivoqué, equivocado al borrar, sin querer, por error, dejarlo como estaba, recuperar lo borrado, he borrado algo, ha sido un error, anular, lo he puesto mal, he puesto mal, he borrado algo sin querer, he borrado sin querer, lo he borrado, borré algo, le he dado sin querer, recuperar algo, volver a como estaba, he pulsado mal, papelera, cubo de la basura
delete|borrar una tarea, borrar un proyecto, borrar una foto, borrar, eliminar, quitar un proyecto, quitar una tarea, quitar una foto, tirar a la basura, suprimir, 30 días, cuánto se guarda lo borrado
kept|dónde están mis cosas, dónde se guarda, se guarda, se guarda en algún sitio, dónde están mis datos, abrirlo en el móvil, en el móvil, en el teléfono, en la tableta, en otro ordenador, verlo en el teléfono, no veo mis proyectos, quién ve mis datos, se sube a internet, están seguros mis datos, es seguro, mis datos están a salvo, quién ve mis archivos, privacidad, son privados mis archivos, veis mis archivos, sale el archivo de mi ordenador
no-internet|sin internet, trabajar sin internet, sin conexión, sin cobertura, sin wifi, no hay cobertura en la obra
excel|Excel, pasarlo a Excel, exportar a Excel, sacar un Excel, hoja de cálculo, CSV, descargar la lista, exportar la lista
graphs|gráfica, gráfico, cómo va con el tiempo, tendencia, cuántas incidencias por semana, comparar gráficas, estadísticas
theme|modo oscuro, tema oscuro, modo noche, fondo negro, ponerlo oscuro, cambiar los colores, me deslumbra
language|idioma, cambiar el idioma, cambiar de idioma, ponerlo en inglés, ponerlo en español, ponerlo en catalán, traducir, lengua, otro idioma, ponerlo en castellano
files|ver mi edificio en 3D, medir un muro, una distancia, un área, cortar el edificio, caminar por dentro, medir, cuánto mide, ver en 3D, visor 3D, sección, carpeta, archivos
send|avisar a alguien, pedir algo a alguien, le pido algo a alguien, enviar la lista, pegar una respuesta, correo, enlace sin cuenta, enviar un mensaje, enviar, mandar, mandar un mensaje, mensaje, WhatsApp, guasap, SMS, correo electrónico, escribir a alguien, decirle algo a alguien, mandar una foto a alguien, dice que está hecho, dice que ya está, me ha contestado, me ha respondido, le digo a alguien, digo a alguien que haga, mandar algo al cliente, pasar esto a alguien, le paso esto a alguien, pasárselo a alguien, mandar esto a alguien, reenviar, hacérselo llegar, darle esto a alguien, mandar a un compañero, mandar al cliente, mandar al jefe, mandar por correo, avisos en el móvil, notificaciones en el móvil, enviar correo desde aquí, envía correos
meeting|reunión diaria, daily, enseñarlo en una pantalla grande, cómo va el equipo, reunión, hacer una reunión, preparar una reunión, reunión semanal
agenda|orden del día, reunión de choques, reunión de coordinación, preparar la reunión, orden del día de la reunión, qué hay que decidir, puntos de la reunión
link|copiar un enlace, compartir con un compañero, Teams, Google Chat, compartir, compartir en Teams, enlace, copiar el enlace, pasar el enlace
hours|apuntar horas, imputar horas, parte de horas, cuánto se ha tardado, subcontrata, horas de mis trabajadores, horas trabajadas, cuántas horas, horas extra, fichar, apuntar horas, meter las horas, poner las horas, rellenar las horas, escribir las horas, cuánto he trabajado
repeat|repetir una tarea, periódica, semanal, cada lunes, diaria, mensual
score|nota, puntuación, puntos de un modelo, 91 de 100
lod|lod 200, lod 300, lod 350, lod 400, nivel de detalle, nivel de desarrollo, loin
iso-19650|iso, bep, cde, norma bim
class-code|clasificación, uniclass, omniclass, guBIMclass, código de una pieza
load-bearing|muro portante, muro de carga, estructural, loadbearing
no-kind|elementos genéricos, proxy, IfcBuildingElementProxy
video-360|360, cámara 360, panorámica
my-name|mi nombre, cambiar mi nombre, poner mi nombre, mi nombre está mal, cómo me llamo, mi perfil, mi firma, con qué nombre firmo
quantities|mediciones, cantidades, metros cuadrados, metros cuadrados de muro, metros cúbicos, metros cúbicos de hormigón, m2 de muro, superficie, volumen, cuántos metros hay
day|ayer, dónde está lo de ayer, lo de ayer, qué hicimos ayer, qué pasó ayer, la semana pasada, lo de la semana pasada, otro día, cómo estaba antes, historial, lo que hice ayer
say-it|hacerlo desde el buscador, escribir una orden, comandos, atajos de teclado, todos los atajos, qué puedo escribir en el buscador
ready-task|preparar una tarea para darla, qué le falta a la tarea, lista para darla, cómo sé que está bien hecho, aceptar el trabajo, devolver el trabajo
`,
  ca: `
today|què faig ara, què m’espera, pendent, què he de fer avui, què cal fer, coses a fer, què em toca, avisos
first-steps|com començo, per on començo, començar, primers passos, soc nou
projects|pujar un model, pujo un model, obrir un IFC, portar un fitxer, versió nova, projecte nou, pujar un fitxer, pujar el model, portar un model
review|veure què falla al meu model, errors, decidir, acceptar, saber si està arreglat
work|donar una tasca a algú, assignar, apuntar, acabar, tancar, tauler, terminis, canviar la data, moure a un altre dia, qui ho fa, tasca, tasca nova, acabar una tasca, donar una cosa per acabada, donar per fet, marcar com a fet, ja està fet, tancar una tasca, qui ho té, qui té això, qui se n’encarrega, qui ho porta, responsable, calendari, dates, dono una cosa per acabada, acabada, acabat, qui ho ha de fer, a qui li toca, a qui li toca això, qui fa què
rules|comprovar el que demana el client, requisits, IDS, crear una regla, regla nova, el que demana el client, plec, contracte
team|convidar una subcontracta, qui té molta feina, càrrega de feina, convidar un company, compartir un projecte, qui va tard, els meus homes, els meus treballadors, la meva gent, la meva colla, companys, afegir una persona, donar d’alta un treballador, qui va endarrerit, qui té més feina, qui té massa feina, qui té menys feina, qui va carregat, qui està sobrecarregat, qui està lliure, quanta feina té cadascú, treure un treballador, treure algú de l’equip
compare|veure què ha canviat, diferències entre dues versions, què ha canviat, canvis, què hi ha de nou, què és diferent, comparar
options|dues opcions, alternatives, variants, dues propostes del mateix, l’equip no es posa d’acord, triar entre dues solucions, tornar a l’altra, opcions, opció, dues solucions, quina opció és millor, triar una opció
clashes|col·lisions, interferències, canonades i bigues, coordinació, el tub xoca amb la biga, xoca, es creuen, travessa
photos|pujar fotos, foto de l’obra, posar una foto al plànol, foto, fotos, càmera, fer una foto, imatge de l’obra, on són les meves fotos, no trobo les meves fotos, afegir una foto, adjuntar una foto, càmera, obrir la càmera, fer una foto
documents|adjuntar un PDF, unir un fitxer, plànols, Excel, plànol, on veig els plànols, papers, albarà, document, pujar un PDF
built|quines peces estan construïdes, ja construït, avenç de l’obra, marcar com a construït, ja muntat
issues|informar d’un problema, incidència, defecte, una cosa està malament, està malament, està mal fet, està trencat, hi ha un error, tancar una incidència, desperfecte, se m’ha trencat alguna cosa, s’ha trencat un vidre, està tort, no està recte, goteja, hi ha una esquerda, està en mal lloc, està malmès
minutes|informe per al client, PDF, informe setmanal, imprimir, impressora, fer un informe, informe, desar com a PDF, ensenyar-ho al client, imprimir les fotos, imprimir la llista, informe amb fotos, explicar al propietari com va, dir al client com va l’obra
copies|desar les meves dades, canviar d’ordinador, restaurar, perdre-ho tot, còpia de seguretat, ho he perdut tot, ha desaparegut tot, ordinador nou, un altre ordinador
undo|desfer, tornar enrere, m’he equivocat, em vaig equivocar, sense voler, per error, deixar-ho com estava, recuperar el que he esborrat, ha estat un error, he esborrat alguna cosa sense voler, ho he esborrat, he esborrat sense voler, recuperar alguna cosa, he premut malament, paperera
delete|esborrar una tasca, esborrar un projecte, esborrar una foto, esborrar, eliminar, treure un projecte, suprimir, 30 dies, quant es guarda el que s’ha esborrat
kept|on són les meves coses, on es guarda, es guarda, on es desa, on són les meves dades, obrir-ho al mòbil, al mòbil, al telèfon, en un altre ordinador, qui veu les meves dades, se’n va a internet, estan segures les meves dades, és segur, qui veu els meus fitxers, privadesa, són privats els meus fitxers
no-internet|sense internet, treballar sense internet, sense connexió, sense cobertura, sense wifi
excel|Excel, passar-ho a Excel, exportar a Excel, full de càlcul, CSV, baixar la llista
graphs|gràfica, gràfic, com va amb el temps, tendència, quantes incidències per setmana, comparar gràfiques, estadístiques
theme|mode fosc, tema fosc, mode nit, fons negre, posar-ho fosc
language|idioma, canviar l’idioma, llengua, posar-ho en català, posar-ho en castellà, posar-ho en anglès, traduir
files|veure el meu edifici en 3D, mesurar un mur, una distància, una àrea, tallar l’edifici, caminar per dins, mesurar, quant fa, veure en 3D, visor 3D, secció, carpeta, fitxers
send|avisar algú, demanar una cosa a algú, li demano una cosa a algú, enviar la llista, enganxar una resposta, correu, enllaç sense compte, enviar un missatge, enviar, missatge, WhatsApp, SMS, correu electrònic, escriure a algú, dir una cosa a algú, enviar una foto a algú, diu que està fet, m’ha contestat, m’ha respost, li dic a algú, passar això a algú, li passo això a algú, enviar això a algú, reenviar, fer-li arribar, donar això a algú, enviar a un company, enviar al client, enviar al cap, enviar per correu, avisos al mòbil, notificacions al mòbil, enviar correu des d’aquí
meeting|reunió diària, daily, ensenyar-ho en una pantalla gran, com va l’equip, reunió, fer una reunió, preparar una reunió, reunió setmanal
agenda|ordre del dia, reunió de xocs, reunió de coordinació, preparar la reunió, què cal decidir, punts de la reunió
link|copiar un enllaç, compartir amb un company, Teams, Google Chat, compartir, compartir a Teams, enllaç, copiar l’enllaç
hours|apuntar hores, imputar hores, full d’hores, quant s’ha trigat, subcontracta, hores dels meus treballadors, hores treballades, quantes hores, hores extra, fitxar, apuntar les hores, posar les hores, omplir les hores, escriure les hores, quant he treballat
repeat|repetir una tasca, periòdica, setmanal, cada dilluns, diària, mensual
score|nota, puntuació, punts d’un model, 91 de 100
lod|lod 200, lod 300, lod 350, lod 400, nivell de detall, nivell de desenvolupament, loin
iso-19650|iso, bep, cde, norma bim
class-code|classificació, uniclass, omniclass, guBIMclass, codi d’una peça
load-bearing|mur portant, mur de càrrega, estructural, loadbearing
no-kind|elements genèrics, proxy, IfcBuildingElementProxy
video-360|360, càmera 360, panoràmica
my-name|el meu nom, canviar el meu nom, posar el meu nom, el meu nom està malament, el meu perfil, la meva signatura
quantities|amidaments, quantitats, metres quadrats, metres quadrats de mur, metres cúbics, metres cúbics de formigó, m2 de mur, superfície, volum, quants metres hi ha
day|ahir, on és el d’ahir, el d’ahir, què vam fer ahir, què va passar ahir, la setmana passada, un altre dia, com estava abans, historial
say-it|fer-ho des del cercador, escriure una ordre, ordres escrites, dreceres de teclat, totes les dreceres, què puc escriure al cercador
ready-task|preparar una tasca per donar-la, què li falta a la tasca, a punt per donar-la, com sé que està ben fet, acceptar la feina, tornar la feina
`,
  fr: `
today|que faire maintenant, ce qui m’attend, en attente, que dois-je faire aujourd’hui, qu’est-ce que je dois faire, choses à faire, notifications
first-steps|comment commencer, par où commencer, débuter, premiers pas, je suis nouveau
projects|importer un modèle, ouvrir un IFC, apporter un fichier, nouvelle version, nouveau projet, envoyer un fichier, importer un fichier, ajouter une maquette
review|voir ce qui ne va pas dans mon modèle, erreurs, décider, accepter, savoir si c’est corrigé
work|donner une tâche à quelqu’un, attribuer, noter, terminer, fermer, tableau, délais, changer la date, déplacer à un autre jour, qui le fait, tâche, nouvelle tâche, terminer une tâche, marquer comme terminé, marquer comme fait, c’est fait, fermer une tâche, qui s’en occupe, qui l’a, qui s’en charge, responsable, calendrier, dates, terminée, terminé, qui doit le faire, à qui le tour, à qui est-ce de le faire, qui fait quoi
rules|vérifier ce que demande le client, exigences, IDS, créer une règle, nouvelle règle, ce que veut le client, cahier des charges, contrat
team|inviter un sous-traitant, qui a beaucoup de travail, charge de travail, inviter un collègue, partager un projet, qui est en retard, mes hommes, mes ouvriers, mes gars, mon équipe, collègues, ajouter une personne, ajouter un ouvrier, qui a du retard, qui a le plus de travail, qui a trop de travail, qui a moins de travail, qui est surchargé, qui est débordé, qui est disponible, qui est occupé, combien de travail a chacun, retirer un ouvrier, enlever quelqu’un de l’équipe
compare|voir ce qui a changé, différences entre deux versions, qu’est-ce qui a changé, qu’est-ce qui change, changements, quoi de neuf, comparer
options|deux options, alternatives, variantes, deux propositions, l’équipe n’est pas d’accord, choisir entre deux solutions, revenir à l’autre, options, option, deux solutions, quelle option est la meilleure, choisir une option
clashes|collisions, interférences, tuyaux et poutres, coordination, le tuyau traverse la poutre, ça se croise, ça touche, deux choses au même endroit
photos|importer des photos, photo du chantier, mettre une photo sur le plan, photo, photos, appareil photo, prendre une photo, image du chantier, où sont mes photos, je ne trouve pas mes photos, ajouter une photo, joindre une photo, appareil photo, ouvrir l’appareil photo
documents|joindre un PDF, lier un fichier, plans, Excel, plan, où voir les plans, papiers, bon de livraison, document
built|quelles pièces sont construites, déjà construit, avancement du chantier, marquer comme construit, déjà posé
issues|signaler un problème, incident, défaut, quelque chose ne va pas, c’est mal fait, c’est cassé, malfaçon, réserve, fermer un problème, un mur est mal fait, quelque chose s’est cassé, une vitre est cassée, c’est de travers, n’est pas droit, ça fuit, il y a une fissure, au mauvais endroit, abîmé
minutes|rapport pour le client, PDF, rapport hebdomadaire, imprimer, imprimante, faire un rapport, rapport, enregistrer en PDF, montrer au client, imprimer les photos, imprimer la liste, rapport avec photos, dire au propriétaire où en est le chantier, dire au client où ça en est
copies|sauvegarder mes données, changer d’ordinateur, restaurer, tout perdre, sauvegarde, j’ai tout perdu, tout a disparu, nouvel ordinateur, un autre ordinateur
undo|annuler, revenir en arrière, je me suis trompé, je me suis trompée, par erreur, remettre comme avant, récupérer ce que j’ai supprimé, c’est une erreur, j’ai supprimé quelque chose par erreur, j’ai effacé par erreur, je l’ai supprimé, récupérer quelque chose, j’ai mal cliqué, sans faire exprès, corbeille
delete|supprimer une tâche, supprimer un projet, supprimer une photo, supprimer, effacer, enlever un projet, jeter, 30 jours, combien de temps garde-t-on ce qui est supprimé
kept|où sont mes affaires, où est-ce enregistré, est-ce enregistré, où sont mes données, ouvrir sur mon téléphone, sur mon téléphone, sur le portable, sur la tablette, sur un autre ordinateur, qui voit mes données, mes données sont-elles en sécurité, est-ce sûr, est-ce sécurisé, qui voit mes fichiers, confidentialité, mes fichiers sont-ils privés
no-internet|sans internet, travailler sans internet, hors ligne, sans connexion, sans réseau
excel|Excel, passer sur Excel, exporter vers Excel, tableur, CSV, télécharger la liste
graphs|graphique, courbe, évolution dans le temps, tendance, combien d’issues par semaine, comparer des graphiques, statistiques
theme|mode sombre, thème sombre, mode nuit, fond noir
language|langue, changer la langue, changer de langue, mettre en français, mettre en anglais, traduire
files|voir mon bâtiment en 3D, mesurer un mur, une distance, une surface, couper le bâtiment, marcher à l’intérieur, mesurer, quelle longueur, voir en 3D, visionneuse, coupe, dossier, fichiers
send|prévenir quelqu’un, demander quelque chose à quelqu’un, envoyer la liste, coller une réponse, e-mail, lien sans compte, envoyer un message, envoyer, message, WhatsApp, SMS, courriel, mail, écrire à quelqu’un, dire à quelqu’un de faire, envoyer une photo à quelqu’un, il dit que c’est fait, il m’a répondu, je dis à quelqu’un, passer ça à quelqu’un, transmettre, transférer, faire suivre, donner ça à quelqu’un, envoyer ça à quelqu’un, envoyer à un collègue, envoyer au client, envoyer au chef, envoyer par mail, notifications sur mon téléphone, notifications sur le portable, envoyer un e-mail d’ici
meeting|réunion quotidienne, point du matin, montrer sur grand écran, où en est l’équipe, réunion, faire une réunion, préparer une réunion, réunion hebdomadaire
agenda|ordre du jour, réunion de conflits, réunion de coordination, préparer la réunion, ce qu’il faut décider, points de la réunion
link|copier un lien, partager avec un collègue, Teams, Google Chat, partager, partager sur Teams, lien, copier le lien
hours|noter des heures, saisir le temps, feuille d’heures, combien de temps, sous-traitant, heures de mes ouvriers, heures travaillées, combien d’heures, heures supplémentaires, pointer, noter les heures, saisir mes heures, entrer mes heures, remplir mes heures, combien j’ai travaillé
repeat|répéter une tâche, récurrente, hebdomadaire, chaque lundi, quotidienne, mensuelle
score|note, score, points d’un modèle, 91 sur 100
lod|lod 200, lod 300, lod 350, lod 400, niveau de détail, niveau de développement, loin
iso-19650|iso, bep, cde, norme bim
class-code|classification, uniclass, omniclass, code d’une pièce
load-bearing|mur porteur, structurel, loadbearing
no-kind|éléments génériques, proxy, IfcBuildingElementProxy
video-360|360, caméra 360, panoramique
my-name|mon nom, changer mon nom, mettre mon nom, mon nom est faux, modifier mon prénom, mon profil, ma signature
quantities|quantités, métré, mètres carrés, mètres carrés de mur, mètres cubes, mètres cubes de béton, m2 de mur, surface, volume, combien de mètres
day|hier, où est ce que j’ai fait hier, le travail d’hier, qu’avons-nous fait hier, que s’est-il passé hier, la semaine dernière, un autre jour, comment c’était avant, historique
say-it|le faire depuis la recherche, écrire un ordre, commandes écrites, raccourcis clavier, tous les raccourcis, que puis-je écrire dans la recherche
ready-task|préparer une tâche à confier, ce qui manque à la tâche, prête à être confiée, comment savoir que c’est bien fait, accepter le travail, renvoyer le travail
`,
  de: `
today|was mache ich jetzt, was wartet auf mich, offen, was muss ich heute tun, was ist zu tun, was steht an, Benachrichtigungen
first-steps|wie fange ich an, anfangen, womit beginnen, erste Schritte, neu hier
projects|Modell hochladen, IFC öffnen, Datei bringen, neue Version, neues Projekt, Datei hochladen, Modell hinzufügen
review|sehen, was in meinem Modell falsch ist, Fehler, entscheiden, annehmen, ist es behoben
work|jemandem eine Aufgabe geben, zuweisen, notieren, abschließen, schließen, Tafel, Termine, Datum ändern, auf einen anderen Tag verschieben, wer macht es, Aufgabe, neue Aufgabe, Aufgabe abschließen, als erledigt markieren, erledigt, fertig melden, fertig, Aufgabe schließen, wer macht das, wer hat das, wer kümmert sich, wer ist zuständig, verantwortlich, Kalender, Termin, wer soll das machen, wer muss das machen, wer ist dran, wer macht was, wem habe ich das gegeben
rules|prüfen, was der Kunde verlangt, Anforderungen, IDS, Regel erstellen, neue Regel, was der Kunde will, Lastenheft, Vertrag
team|Nachunternehmer einladen, Subunternehmer einladen, wer hat viel Arbeit, Auslastung, Kollegen einladen, Projekt teilen, wer ist im Verzug, meine Leute, meine Arbeiter, meine Mannschaft, Kollegen, Person hinzufügen, Mitarbeiter hinzufügen, Mitarbeiter, wer hinkt hinterher, wer ist spät dran, wer hat mehr Arbeit, wer hat die meiste Arbeit, wer hat am meisten zu tun, wer hat zu viel Arbeit, wer ist überlastet, wer ist frei, wer hat Zeit, wer hat weniger Arbeit, einen Mitarbeiter entfernen, jemanden aus dem Team nehmen
compare|sehen, was sich geändert hat, Unterschiede zwischen zwei Versionen, was hat sich geändert, Änderungen, was ist neu, was ist anders, vergleichen
options|zwei Optionen, Alternativen, Varianten, zwei Vorschläge, das Team ist sich nicht einig, zwischen zwei Lösungen wählen, zur anderen zurück, Optionen, Option, zwei Lösungen, welche Option ist besser, eine Option wählen
clashes|Kollisionen, Rohre und Träger, Koordination, Rohr geht durch den Träger, stößt an, kreuzen sich, Kollision
photos|Fotos hochladen, Baustellenfoto, Foto auf den Plan setzen, Foto, Fotos, Bild, Bilder, Kamera, Foto machen, wo sind meine Fotos, ich finde meine Fotos nicht, Foto hinzufügen, Foto anhängen, Kamera, Kamera öffnen, Foto machen
documents|PDF anhängen, Datei verknüpfen, Pläne, Excel, Plan, wo sind die Pläne, Bauplan, Zeichnungen, Lieferschein, Unterlagen
built|was ist schon gebaut, schon gebaut, Baufortschritt, als gebaut markieren, schon montiert
issues|Problem melden, Mangel, Fehler am Bau, etwas stimmt nicht, falsch gebaut, schlecht gemacht, kaputt, Baumangel, Mängel, Mangel schließen, etwas ist kaputtgegangen, eine Scheibe ist kaputt, schief, nicht gerade, undicht, es tropft, Riss, an der falschen Stelle, beschädigt
minutes|Bericht für den Kunden, PDF, Wochenbericht, drucken, ausdrucken, Drucker, Bericht erstellen, Bericht, als PDF speichern, dem Kunden zeigen, Fotos drucken, Liste drucken, Bericht mit Fotos, dem Bauherrn sagen wie es läuft, dem Kunden sagen wie es steht
copies|meine Daten sichern, Computer wechseln, wiederherstellen, alles verlieren, Sicherung, Backup, alles verloren, alles ist weg, neuer Computer, anderer Computer
undo|rückgängig machen, zurücknehmen, ich habe mich vertan, ich habe mich geirrt, aus Versehen, versehentlich gelöscht, falsch gemacht, war ein Fehler, wiederherstellen was gelöscht ist, ich habe etwas aus Versehen gelöscht, ich habe es gelöscht, zurückholen, falsch geklickt, falsch gedrückt, Papierkorb
delete|Aufgabe löschen, Projekt löschen, Foto löschen, löschen, entfernen, wegwerfen, loswerden, 30 Tage, wie lange bleibt Gelöschtes
kept|wo sind meine Sachen, wo wird es gespeichert, wird es gespeichert, wo werden meine Daten gespeichert, wo sind meine Daten, wo liegen meine Daten, auf dem Handy öffnen, auf dem Handy, auf dem Telefon, auf dem Tablet, auf einem anderen Computer, wer sieht meine Daten, sind meine Daten sicher, ist das sicher, wer sieht meine Dateien, Datenschutz, sind meine Dateien privat
no-internet|ohne Internet, offline, ohne Internet arbeiten, kein Netz, ohne Verbindung, ohne WLAN
excel|Excel, nach Excel ausgeben, in Excel exportieren, Tabelle ausgeben, CSV, Liste herunterladen
graphs|Diagramm, Grafik, Verlauf, Trend, wie viele Issues pro Woche, Diagramme vergleichen, Statistik
theme|Dunkelmodus, dunkler Modus, dunkel stellen, Nachtmodus, schwarzer Hintergrund, dunkles Design
language|Sprache, Sprache ändern, Sprache umstellen, auf Deutsch stellen, auf Englisch stellen, übersetzen
files|mein Gebäude in 3D sehen, eine Wand messen, einen Abstand, eine Fläche, das Gebäude schneiden, hindurchgehen, messen, wie lang ist, in 3D ansehen, Schnitt, Ordner, Dateien
send|jemandem Bescheid geben, jemanden um etwas bitten, Liste senden, Antwort einfügen, E-Mail, Link ohne Konto, Nachricht schicken, schicken, senden, verschicken, Nachricht, WhatsApp, SMS, Mail, jemandem schreiben, jemandem sagen, Foto an jemanden schicken, er sagt es ist fertig, hat geantwortet, an jemanden weitergeben, weiterleiten, weitergeben, das jemandem geben, jemandem das schicken, einem Kollegen schicken, dem Kunden schicken, dem Chef schicken, per Mail schicken, Benachrichtigungen auf dem Handy, Benachrichtigungen auf dem Telefon, E-Mail von hier senden
meeting|tägliche Besprechung, Daily, auf großem Bildschirm zeigen, wie steht das Team, Besprechung, Besprechung machen, Besprechung vorbereiten, wöchentliche Besprechung
agenda|Tagesordnung, Kollisionsbesprechung, Koordinationsbesprechung, Besprechung vorbereiten, was zu entscheiden ist, Punkte der Besprechung
link|Link kopieren, mit Kollegen teilen, Teams, Google Chat, teilen, in Teams teilen, Link
hours|Stunden buchen, Zeit erfassen, Stundenzettel, wie lange es gedauert hat, Subunternehmer, Stunden meiner Leute, Arbeitsstunden, Arbeitszeit, wie viele Stunden, Überstunden, Stunden eintragen, Stunden aufschreiben, Stunden erfassen, Zeiterfassung, wie lange habe ich gearbeitet, ich trage Stunden ein, Stunden tragen
repeat|Aufgabe wiederholen, wiederkehrend, wöchentlich, jeden Montag, täglich, monatlich
score|Note, Bewertung, Punkte eines Modells, 91 von 100
lod|lod 200, lod 300, lod 350, lod 400, detaillierungsgrad, ausarbeitungsgrad, loin
iso-19650|iso, bep, cde, bim-norm
class-code|klassifikation, uniclass, omniclass, code eines bauteils
load-bearing|tragende wand, tragwerk, loadbearing
no-kind|generische bauteile, proxy, IfcBuildingElementProxy
video-360|360, 360-grad-kamera, panorama
my-name|mein Name, meinen Namen ändern, Namen ändern, mein Name ist falsch, mein Profil, meine Unterschrift
quantities|Mengen, Massen, Mengenermittlung, Aufmaß, Quadratmeter, Quadratmeter Wand, Kubikmeter, Kubikmeter Beton, m2 Wand, Fläche, Volumen, wie viele Meter
day|gestern, wo ist das von gestern, was haben wir gestern gemacht, was war gestern, letzte Woche, ein anderer Tag, wie war es vorher, Verlauf
say-it|aus der Suche erledigen, einen Befehl schreiben, Befehle, Tastenkürzel, alle Tastenkürzel, was kann ich in die Suche schreiben
ready-task|eine Aufgabe zum Weitergeben vorbereiten, was fehlt der Aufgabe, bereit zum Weitergeben, woran erkenne ich dass es gut gemacht ist, die Arbeit annehmen, die Arbeit zurückgeben
`,
  it: `
today|che cosa faccio adesso, che cosa mi aspetta, in sospeso, che cosa devo fare oggi, cose da fare, che cosa mi tocca, avvisi
first-steps|come comincio, da dove comincio, iniziare, primi passi, sono nuovo
projects|caricare un modello, aprire un IFC, portare un file, nuova versione, nuovo progetto, caricare un file, caricare il modello, aggiungere un modello
review|vedere che cosa non va nel mio modello, errori, decidere, accettare, sapere se è corretto
work|dare un’attività a qualcuno, assegnare, annotare, finire, chiudere, bacheca, scadenze, cambiare la data, spostare a un altro giorno, chi lo fa, attività, lavoro, nuova attività, finire un’attività, segnare come finito, segnare come fatto, è fatto, chiudere un’attività, chi se ne occupa, chi ce l’ha, responsabile, calendario, date, segno come finito, finito, chi deve farlo, a chi tocca, a chi tocca questo, chi fa che cosa
rules|verificare ciò che chiede il cliente, requisiti, IDS, creare una regola, nuova regola, che cosa vuole il cliente, capitolato, contratto
team|invitare un subappaltatore, chi ha molto lavoro, carico di lavoro, invitare un collega, condividere un progetto, chi è in ritardo, i miei uomini, i miei operai, la mia squadra, colleghi, aggiungere una persona, aggiungere un operaio, chi è indietro, chi ha più lavoro, chi ha troppo lavoro, chi ha meno lavoro, chi è sovraccarico, chi è libero, chi è più occupato, quanto lavoro ha ciascuno, togliere un operaio, togliere qualcuno dalla squadra
compare|vedere che cosa è cambiato, differenze tra due versioni, che cosa è cambiato, cosa cambia, modifiche, che cosa c’è di nuovo, confrontare
options|due opzioni, alternative, varianti, due proposte, il team non è d’accordo, scegliere tra due soluzioni, tornare all’altra, opzioni, opzione, due soluzioni, quale opzione è migliore, scegliere un’opzione
clashes|collisioni, interferenze, tubi e travi, coordinamento, il tubo attraversa la trave, si scontrano, si incrociano
photos|caricare foto, foto del cantiere, mettere una foto sulla pianta, foto, fotografie, fotocamera, fare una foto, immagini del cantiere, dove sono le mie foto, non trovo le mie foto, aggiungere una foto, allegare una foto, fotocamera, aprire la fotocamera
documents|allegare un PDF, collegare un file, disegni, Excel, disegno, dove vedo i disegni, carte, bolla di consegna, documento
built|quali pezzi sono costruiti, già costruito, avanzamento dei lavori, segnare come costruito, già montato
issues|segnalare un problema, difetto, qualcosa non va, è fatto male, è rotto, c’è un errore in cantiere, chiudere un problema, si è rotto qualcosa, si è rotto un vetro, è storto, non è dritto, perde acqua, c’è una crepa, nel posto sbagliato, danneggiato
minutes|rapporto per il cliente, PDF, rapporto settimanale, stampare, stampante, fare un rapporto, rapporto, salvare in PDF, mostrarlo al cliente, stampare le foto, stampare l’elenco, rapporto con foto, dire al proprietario come va, dire al cliente come va
copies|salvare i miei dati, cambiare computer, ripristinare, perdere tutto, backup, ho perso tutto, è sparito tutto, computer nuovo, un altro computer
undo|annullare, tornare indietro, ho sbagliato, mi sono sbagliato, per errore, per sbaglio, rimettere come prima, recuperare quello che ho cancellato, ho cancellato qualcosa per sbaglio, ho cancellato per errore, l’ho cancellato, recuperare qualcosa, ho premuto male, senza volere, cestino
delete|eliminare un’attività, eliminare un progetto, cancellare una foto, cancellare, eliminare, togliere un progetto, buttare, 30 giorni, quanto resta quello che si elimina
kept|dove sono le mie cose, dove viene salvato, si salva, dove sono salvate le mie cose, dove sono i miei dati, aprirlo sul telefono, sul telefono, sul cellulare, sul tablet, su un altro computer, chi vede i miei dati, i miei dati sono al sicuro, è sicuro, chi vede i miei file, privacy, i miei file sono privati
no-internet|senza internet, lavorare senza internet, offline, senza connessione, senza rete
excel|Excel, portare in Excel, esportare in Excel, foglio di calcolo, CSV, scaricare l’elenco
graphs|grafico, grafici, andamento nel tempo, tendenza, quante issue a settimana, confrontare i grafici, statistiche
theme|modalità scura, tema scuro, modalità notte, sfondo nero
language|lingua, cambiare lingua, mettere in italiano, mettere in inglese, tradurre
files|vedere il mio edificio in 3D, misurare un muro, una distanza, un’area, tagliare l’edificio, camminare dentro, misurare, quanto misura, vedere in 3D, sezione, cartella, file
send|avvisare qualcuno, chiedere una cosa a qualcuno, chiedo una cosa a qualcuno, inviare l’elenco, incollare una risposta, e-mail, link senza account, mandare un messaggio, inviare un messaggio, inviare, mandare, messaggio, WhatsApp, SMS, posta, scrivere a qualcuno, dire a qualcuno, mandare una foto a qualcuno, dice che è fatto, mi ha risposto, dico a qualcuno, passare questo a qualcuno, passo questo a qualcuno, inoltrare, girare a qualcuno, dare questo a qualcuno, far avere, mandare a un collega, mandare al cliente, mandare al capo, mandare per mail, avvisi sul telefono, notifiche sul telefono, inviare una e-mail da qui
meeting|riunione quotidiana, daily, mostrarlo su uno schermo grande, come va la squadra, riunione, fare una riunione, preparare una riunione, riunione settimanale
agenda|ordine del giorno, riunione sulle interferenze, riunione di coordinamento, preparare la riunione, cosa bisogna decidere, punti della riunione
link|copiare un link, condividere con un collega, Teams, Google Chat, condividere, condividere su Teams, link, copiare il link
hours|registrare ore, foglio ore, quanto tempo ci è voluto, subappaltatore, ore dei miei operai, ore lavorate, quante ore, straordinari, segnare le ore, inserire le ore, scrivere le ore, compilare le ore, quanto ho lavorato
repeat|ripetere un’attività, ricorrente, settimanale, ogni lunedì, giornaliera, mensile
score|voto, punteggio, punti di un modello, 91 su 100
lod|lod 200, lod 300, lod 350, lod 400, livello di dettaglio, livello di sviluppo, loin
iso-19650|iso, bep, cde, norma bim
class-code|classificazione, uniclass, omniclass, codice di un pezzo
load-bearing|muro portante, strutturale, loadbearing
no-kind|elementi generici, proxy, IfcBuildingElementProxy
video-360|360, telecamera 360, panoramica
my-name|il mio nome, cambiare il mio nome, mettere il mio nome, il mio nome è sbagliato, il mio profilo, la mia firma
quantities|quantità, computo, metri quadri, metri quadrati di muro, metri cubi, metri cubi di calcestruzzo, m2 di muro, superficie, volume, quanti metri
day|ieri, dov’è quello di ieri, il lavoro di ieri, che cosa abbiamo fatto ieri, che cosa è successo ieri, la settimana scorsa, un altro giorno, com’era prima, cronologia
say-it|farlo dalla ricerca, scrivere un ordine, comandi scritti, scorciatoie da tastiera, tutte le scorciatoie, che cosa posso scrivere nella ricerca
ready-task|preparare un’attività da affidare, che cosa manca all’attività, pronta da affidare, come so che è fatto bene, accettare il lavoro, rimandare il lavoro
`,
  pt: `
today|o que faço agora, o que me espera, pendente, o que tenho de fazer hoje, o que tenho que fazer hoje, coisas para fazer, avisos
first-steps|como começo, por onde começo, começar, primeiros passos, sou novo
projects|carregar um modelo, abrir um IFC, trazer um ficheiro, nova versão, novo projeto, carregar um ficheiro, enviar o arquivo, adicionar um modelo
review|ver o que está mal no meu modelo, erros, decidir, aceitar, saber se está corrigido
work|dar uma tarefa a alguém, atribuir, anotar, terminar, fechar, quadro, prazos, mudar a data, mover para outro dia, quem faz, tarefa, nova tarefa, terminar uma tarefa, marcar como feita, marcar como concluída, já está feito, concluir uma tarefa, fechar uma tarefa, quem tem isto, quem tem isso, quem trata disto, quem está fazendo, responsável, calendário, datas, concluído, terminado, feita, quem deve fazer, a quem cabe, de quem é a vez, quem faz o quê
rules|verificar o que o cliente pede, requisitos, IDS, criar uma regra, nova regra, o que o cliente quer, caderno de encargos, contrato
team|convidar um subempreiteiro, quem tem muito trabalho, carga de trabalho, convidar um colega, partilhar um projeto, quem está atrasado, os meus homens, os meus trabalhadores, a minha equipa, minha equipe, colegas, adicionar uma pessoa, adicionar um trabalhador, quem está em atraso, quem tem mais trabalho, quem tem trabalho a mais, quem tem menos trabalho, quem está sobrecarregado, quem está livre, quem está mais ocupado, quanto trabalho tem cada um, tirar um trabalhador, tirar alguém da equipa, remover alguém da equipe
compare|ver o que mudou, diferenças entre duas versões, o que mudou, mudanças, alterações, o que há de novo, comparar
options|duas opções, alternativas, variantes, duas propostas, a equipa não concorda, escolher entre duas soluções, voltar à outra, opções, opção, duas soluções, qual opção é melhor, escolher uma opção
clashes|colisões, interferências, tubos e vigas, coordenação, o tubo bate na viga, choca com, cruzam-se, atravessa
photos|carregar fotos, foto da obra, pôr uma foto na planta, foto, fotos, câmara, câmera, tirar uma foto, imagem da obra, onde estão as minhas fotos, não encontro as minhas fotos, adicionar uma foto, anexar uma foto, câmara, câmera, abrir a câmara
documents|anexar um PDF, ligar um ficheiro, desenhos, Excel, desenho, onde vejo os desenhos, papéis, guia de remessa, documento, onde vejo as plantas, plantas da obra, ver as plantas
built|que peças estão construídas, já construído, andamento da obra, avanço da obra, marcar como construído, já montado
issues|comunicar um problema, incidência, defeito, algo está mal, algo está errado, está mal feito, está partido, está quebrado, fechar um problema, ocorrência, partiu-se algo, quebrou alguma coisa, um vidro partido, está torto, está torta, não está direito, pinga, tem uma fissura, tem uma rachadura, no lugar errado, danificado
minutes|relatório para o cliente, PDF, relatório semanal, imprimir, impressora, fazer um relatório, relatório, guardar em PDF, mostrar ao cliente, imprimir as fotos, imprimir a lista, relatório com fotos, dizer ao dono como vai a obra, dizer ao cliente como vai
copies|guardar os meus dados, mudar de computador, restaurar, perder tudo, cópia de segurança, backup, perdi tudo, desapareceu tudo, computador novo, outro computador
undo|desfazer, anular, voltar atrás, enganei-me, errei, me enganei, por engano, sem querer, deixar como estava, recuperar o que apaguei, foi um erro, apaguei algo sem querer, apaguei por engano, apaguei sem querer, excluí sem querer, recuperar algo, carreguei mal, cliquei errado, lixeira, reciclagem
delete|apagar uma tarefa, apagar um projeto, apagar uma foto, apagar, eliminar, excluir, remover, tirar um projeto, deletar, 30 dias, quanto tempo fica o que se apaga
kept|onde estão as minhas coisas, onde fica guardado, fica guardado, onde fica salvo, onde estão os meus dados, abrir no telemóvel, no telemóvel, no celular, no tablet, noutro computador, em outro computador, quem vê os meus dados, os meus dados estão seguros, meus dados estão seguros, é seguro, quem vê os meus ficheiros, privacidade, os meus ficheiros são privados
no-internet|sem internet, trabalhar sem internet, offline, sem ligação, sem conexão, sem rede, sem sinal
excel|Excel, passar para Excel, exportar para Excel, folha de cálculo, planilha, CSV, descarregar a lista, baixar a lista
graphs|gráfico, gráficos, evolução no tempo, tendência, quantas issues por semana, comparar gráficos, estatísticas
theme|modo escuro, tema escuro, modo noite, fundo preto
language|idioma, língua, mudar o idioma, trocar o idioma, pôr em português, colocar em português, pôr em inglês, traduzir
files|ver o meu edifício em 3D, medir uma parede, uma distância, uma área, cortar o edifício, andar por dentro, medir, quanto mede, ver em 3D, corte, pasta, ficheiros, arquivos
send|avisar alguém, pedir algo a alguém, peço algo a alguém, enviar a lista, colar uma resposta, e-mail, ligação sem conta, enviar uma mensagem, mandar uma mensagem, enviar, mandar, mensagem, WhatsApp, zap, SMS, correio, escrever a alguém, dizer a alguém, mandar uma foto a alguém, diz que está feito, respondeu-me, me respondeu, digo a alguém, passar isto a alguém, passo isto a alguém, passar isso para alguém, reencaminhar, encaminhar, dar isto a alguém, mandar para um colega, enviar a um colega, enviar ao cliente, enviar ao chefe, enviar por e-mail, avisos no telemóvel, notificações no telemóvel, enviar e-mail daqui
meeting|reunião diária, daily, mostrar num ecrã grande, como está a equipa, reunião, fazer uma reunião, preparar uma reunião, reunião semanal
agenda|ordem de trabalhos, reunião de conflitos, reunião de coordenação, preparar a reunião, o que é preciso decidir, pontos da reunião
link|copiar uma ligação, partilhar com um colega, Teams, Google Chat, partilhar, compartilhar, partilhar no Teams, ligação, link, copiar o link
hours|registar horas, imputar horas, folha de horas, quanto tempo demorou, subempreiteiro, horas dos meus trabalhadores, horas trabalhadas, quantas horas, horas extra, pôr as horas, ponho as horas, registar as horas, registrar as horas, lançar as horas, preencher as horas, quanto trabalhei
repeat|repetir uma tarefa, periódica, semanal, cada segunda-feira, diária, mensal
score|nota, pontuação, pontos de um modelo, 91 em 100
lod|lod 200, lod 300, lod 350, lod 400, nível de detalhe, nível de desenvolvimento, loin
iso-19650|iso, bep, cde, norma bim
class-code|classificação, uniclass, omniclass, código de uma peça
load-bearing|parede portante, estrutural, loadbearing
no-kind|elementos genéricos, proxy, IfcBuildingElementProxy
video-360|360, câmara 360, panorâmica
my-name|o meu nome, meu nome, mudar o meu nome, alterar o meu nome, trocar meu nome, o meu nome está errado, o meu perfil, a minha assinatura
quantities|quantidades, medições, metros quadrados, metros quadrados de parede, metros cúbicos, metros cúbicos de betão, metros cúbicos de concreto, m2 de parede, área, volume, quantos metros
day|ontem, onde está o de ontem, o trabalho de ontem, o que fizemos ontem, o que aconteceu ontem, a semana passada, outro dia, como estava antes, histórico
say-it|fazer a partir da pesquisa, escrever uma ordem, comandos escritos, atalhos de teclado, todos os atalhos, o que posso escrever na pesquisa
ready-task|preparar uma tarefa para entregar, o que falta na tarefa, pronta para entregar, como sei que está bem feito, aceitar o trabalho, devolver o trabalho
`,
  ja: `
today|次に何をする, 自分を待っているもの, 未対応, 今日やること, 今日の仕事, 通知
first-steps|始め方, どこから始める, 使い始め, 初めて
projects|モデルをアップロード, IFCを開く, ファイルを追加, 新しいバージョン, 新しいプロジェクト, ファイルをアップロード, モデルを追加
review|モデルの問題を見る, エラー, 決める, 承認する, 直ったか確認する
work|誰かにタスクを渡す, 割り当てる, 書き留める, 完了する, 閉じる, ボード, 日程, 日付を変える, 別の日に移す, 担当者, 作業, タスク, 終わりに, 終わった, 完了, 終了, 担当, 誰がやる, 誰が持って, カレンダー, 締め切り, 誰の番, 誰の仕事, 担当は誰
rules|発注者の要求を確認する, 要件, IDS, ルールを作る, 新しいルール, 仕様書, 契約
team|協力会社を招待する, 仕事が多い人, 作業量, 同僚を招待する, プロジェクトを共有する, 遅れている人, 作業員, 部下, 仲間, 人を追加, 遅れている, 誰が忙しい, 誰が一番忙しい, 仕事を抱えすぎ, 手が空いて, 仕事量, 作業員を外, メンバーを外
compare|変更点を見る, 2つのバージョンの違い, 何が変わ, 変わった, 変更点, 違い, 比べ
options|2 つの案, 代替案, バリエーション, 意見 合わない, 案 選, 別の案, どの案
clashes|衝突, 干渉, 配管と梁, 調整, ぶつか, 当たって, 交差
photos|写真をアップロード, 現場の写真, 写真を図面に置く, 写真, カメラ, 写真を撮, 写真はどこ, 写真 追加, 写真 添付, カメラ
documents|PDFを添付する, ファイルをつなぐ, 図面, Excel, 図面はどこ, 書類, 納品書
built|できた部分, 施工済み, 工事の進み, 進捗
issues|問題を報告する, 不具合, 欠陥, おかしい, 壊れて, 不良, 問題を報告, 施工ミス, 壊れた, 割れた, 曲がって, 傾いて, 水漏れ, ひび, 場所が違, 傷
minutes|発注者への報告書, PDF, 週報, 印刷, プリント, 報告書, PDFで保存, 発注者に見せ, 写真を印刷, 一覧を印刷, 写真付き 報告, 施主に進み具合を伝える
copies|データを保存する, パソコンを変える, 復元する, 全部失う, バックアップ, 全部消えた, 新しいパソコン, データが消え
undo|元に戻, 取り消し, 間違え, 間違い, やり直, 誤って 削除, 戻したい, うっかり消, 間違って消, 消してしま, 誤って消, 押し間違え, 復元, 間違って 消し, うっかり 消し, 誤って 消し, ごみ箱
delete|削除, 消したい, 消す, 消去, 写真 削除, タスク 削除, プロジェクト 削除, 30日
kept|保存されて, どこに保存, 保存先, 自分のデータ, スマホ, 携帯, 電話で開, タブレット, 別のパソコン, データは安全, 安全ですか, 誰に見える, プライバシー, 個人情報, スマホで開く, 携帯で開く
no-internet|インターネットなし, オフライン, 圏外, ネットなし, 電波
excel|Excel, エクセル, CSV, 表計算, 一覧 ダウンロード
graphs|グラフ, 推移, 傾向, 統計
theme|ダークモード, 暗くする, 背景 黒
language|言語, 言葉 変え, 日本語にする, 英語にする, 日本語, 英語, 翻訳
files|建物を3Dで見る, 壁を測る, 距離, 面積, 断面, 中を歩く, 測る, 計測, 3Dで見, フォルダ, ファイル
send|誰かに知らせる, 誰かに頼む, リストを送る, 返事を貼り付ける, メール, アカウント不要のリンク, 送りたい, 送信, メッセージ, LINE, WhatsApp, 伝えたい, 知らせたい, 写真を送, 返事, に渡し, 渡したい, 転送, に送る, に見せたい, 同僚に送, お客さんに送, メールで送, スマホ 通知, ここから メール
meeting|朝会, デイリー, 大きな画面で見せる, チームの状況, 会議, 打ち合わせ, ミーティング
agenda|議題, 干渉 打ち合わせ, 調整会議, 会議の準備
link|リンクをコピー, 同僚と共有, Teams, Google Chat, 共有, リンク, Teamsで共有
hours|時間を記録する, 工数, 勤務表, かかった時間, 下請け, 労働時間, 作業時間, 残業, 何時間, 時間を入力, 時間を記入, 勤務時間, 時間をつけ
repeat|タスクを繰り返す, 定期, 毎週, 毎週月曜日, 毎日, 毎月
score|点数, スコア, モデルの評価, 100点中91点
lod|lod 200, lod 300, lod 350, lod 400, 詳細度, loin
iso-19650|iso, bep, cde, bim 規格
class-code|分類, uniclass, omniclass, 部材のコード
load-bearing|耐力壁, 構造壁, loadbearing
no-kind|汎用部材, proxy, IfcBuildingElementProxy
video-360|360, 360度カメラ, パノラマ
my-name|自分の名前, 名前を変え, 名前 変更, 名前が違, プロフィール
quantities|数量, 数量拾い, 積算, 平米, 平方メートル, 立方メートル, 面積, 体積, 壁の面積
day|昨日, 昨日の分, 昨日やったこと, 先週, 別の日, 前の様子, 履歴
say-it|検索から実行, コマンド, ショートカット, 検索 書ける
ready-task|任せる 準備, タスク 足りない, 任せられる, 仕事 承認, 差し戻
`,
  zh: `
today|现在做什么, 等我处理的, 待办, 今天做什么, 今天要做, 通知
first-steps|怎么开始, 从哪里开始, 入门, 新手
projects|上传模型, 打开 IFC, 添加文件, 新版本, 新项目, 上传文件, 添加模型
review|查看模型哪里有问题, 错误, 决定, 接受, 是否已修复
work|把任务交给某人, 分配, 记下, 完成, 关闭, 看板, 时间表, 更改日期, 移到另一天, 谁来做, 任务, 新任务, 标记为完成, 完成任务, 做完了, 谁负责, 谁在负责, 谁在做, 负责人, 日历, 截止日期, 轮到谁, 该谁做, 谁做什么
rules|检查客户的要求, 需求, IDS, 创建规则, 新规则, 客户的要求, 招标文件, 合同
team|邀请分包商, 谁的工作多, 工作量, 邀请同事, 共享项目, 谁延误了, 我的工人, 工人, 同事, 添加人员, 添加成员, 谁落后, 谁的工作最多, 谁最忙, 谁太忙, 谁有空, 谁的活最多, 负担过重, 移除成员, 把工人去掉
compare|查看有什么变化, 两个版本的差异, 变化, 改了什么, 变了什么, 不同, 比较, 对比
options|两个方案, 备选方案, 变体, 意见不一, 方案 选, 另一个方案, 哪个方案
clashes|碰撞, 冲突, 管道和梁, 协调, 撞到, 相撞, 交叉, 穿过
photos|上传照片, 工地照片, 把照片放到平面图上, 照片, 图片, 相机, 拍照, 照片在哪, 添加照片, 照片 添加, 相机
documents|附加 PDF, 关联文件, 图纸, Excel, 图纸在哪, 资料, 送货单
built|已经建好, 已建成, 工程进度, 施工进度, 进度
issues|报告问题, 缺陷, 有问题, 坏了, 做得不好, 不对, 施工问题, 玻璃碎了, 东西坏了, 歪了, 不直, 漏水, 裂缝, 位置不对, 损坏
minutes|给客户的报告, PDF, 周报, 打印, 打印机, 做报告, 报告, 存为 PDF, 给客户看, 打印照片, 打印清单, 带照片的报告, 告诉业主进度
copies|保存我的数据, 更换电脑, 恢复, 丢失一切, 备份, 全丢了, 都不见了, 新电脑, 换电脑
undo|撤销, 弄错, 搞错, 做错, 误删, 恢复原样, 后悔, 错了, 不小心删了, 不小心删除, 误操作, 点错, 按错, 找回删除, 不小心, 不小心 删, 误 删除, 弄错 删, 回收站
delete|删除, 删掉, 去掉, 清除, 照片 删除, 任务 删除, 项目 删除, 30天
kept|保存在哪, 存在哪, 我的东西 在哪, 我的数据, 手机, 平板, 另一台电脑, 会保存吗, 数据安全, 安全吗, 谁能看到我的文件, 隐私, 会泄露吗, 在手机上打开, 手机上打开, 东西保存在哪里, 数据保存在哪里
no-internet|没有网络, 离线, 断网, 没网, 没有信号
excel|Excel, 导出表格, 电子表格, CSV, 下载列表, 导出
graphs|图表, 趋势, 统计, 曲线
theme|深色模式, 夜间模式, 黑色背景
language|语言, 切换语言, 改成中文, 改成英文, 中文, 英文, 翻译
files|在 3D 中查看我的建筑, 测量墙体, 距离, 面积, 剖切建筑, 在内部行走, 测量, 量一下, 3D 查看, 剖面, 文件夹, 文件
send|通知某人, 请别人做, 发送清单, 粘贴回复, 邮件, 无需账户的链接, 发送, 发消息, 消息, 微信, WhatsApp, 短信, 告诉别人, 发照片给, 他说做完了, 回复, 转给, 转发, 发给, 交给, 传给, 发给同事, 发给客户, 发给老板, 用邮件发, 手机 通知, 从这里 发邮件
meeting|每日例会, 站会, 在大屏幕上展示, 团队进展, 会议, 开会, 例会
agenda|议程, 碰撞会议, 协调会议, 准备会议
link|复制链接, 与同事共享, Teams, Google Chat, 分享, 共享, 链接, 在 Teams 分享
hours|登记工时, 记录时间, 工时表, 花了多长时间, 分包商, 工人的工时, 工作时间, 多少小时, 加班, 填工时, 记录工时, 输入工时
repeat|重复任务, 定期, 每周, 每星期一, 每天, 每月
score|分数, 评分, 模型得分, 100 分中的 91 分
lod|lod 200, lod 300, lod 350, lod 400, 精细度, 细节层次, loin
iso-19650|iso, bep, cde, bim 标准
class-code|分类, uniclass, omniclass, 构件编码
load-bearing|承重墙, 结构墙, loadbearing
no-kind|通用构件, proxy, IfcBuildingElementProxy
video-360|360, 全景相机, 全景
my-name|我的名字, 改名字, 修改姓名, 改我的名字, 名字错了, 个人资料
quantities|工程量, 算量, 平方米, 立方米, 面积, 体积, 墙的面积, 多少平米
day|昨天, 昨天做的, 昨天的在哪, 上周, 另一天, 以前是什么样, 历史记录
say-it|从搜索框执行, 命令, 快捷键, 搜索框 写什么
ready-task|准备 交给别人, 任务 缺什么, 可以交出, 接受工作, 退回工作
`,
  th: `
today|ตอนนี้ต้องทำอะไร, สิ่งที่รอฉันอยู่, ค้างอยู่, วันนี้ต้องทำอะไร, สิ่งที่ต้องทำวันนี้, การแจ้งเตือน
first-steps|เริ่มต้นอย่างไร, เริ่มจากตรงไหน, เริ่มใช้, มือใหม่
projects|อัปโหลดโมเดล, เปิด IFC, นำไฟล์เข้ามา, เวอร์ชันใหม่, โครงการใหม่, อัปโหลดไฟล์, เพิ่มโมเดล
review|ดูว่าโมเดลผิดตรงไหน, ข้อผิดพลาด, ตัดสินใจ, ยอมรับ, แก้ไขแล้วหรือยัง
work|มอบงานให้ใครสักคน, มอบหมาย, จดไว้, ทำเสร็จ, ปิดงาน, บอร์ด, กำหนดการ, เปลี่ยนวันที่, ย้ายไปวันอื่น, ใครทำ, งาน, งานใหม่, งานเสร็จ, ทำเสร็จแล้ว, ทำเครื่องหมาย, ใครรับผิดชอบ, ผู้รับผิดชอบ, ปฏิทิน, กำหนดส่ง, ถึงตาใคร, ใครทำอะไร
rules|ตรวจสิ่งที่ลูกค้าขอ, ข้อกำหนด, IDS, สร้างกฎ, กฎใหม่, สิ่งที่ลูกค้าต้องการ, สัญญา
team|เชิญผู้รับเหมาช่วง, ใครมีงานเยอะ, ปริมาณงาน, เชิญเพื่อนร่วมงาน, แชร์โครงการ, ใครล่าช้า, คนงาน, ลูกน้อง, ทีมของฉัน, เพิ่มคน, เพื่อนร่วมงาน, ใครช้า, ใครงานเยอะ, ใครงานมากที่สุด, ใครยุ่งที่สุด, ใครว่าง, ใครงานล้น, ปริมาณงานของแต่ละคน, เอาคนออกจากทีม
compare|ดูว่าอะไรเปลี่ยนไป, ความแตกต่างระหว่างสองเวอร์ชัน, อะไรเปลี่ยน, เปลี่ยนไป, การเปลี่ยนแปลง, อะไรใหม่, เปรียบเทียบ
options|สองทางเลือก, ทางเลือก, ทีมเห็นไม่ตรงกัน, เลือก แบบ, กลับไปอีกแบบ
clashes|การชนกัน, ท่อและคาน, การประสานงาน, ชนกัน, ชน, ตัดกัน
photos|อัปโหลดรูป, รูปหน้างาน, วางรูปบนแบบ, รูป, รูปถ่าย, ถ่ายรูป, กล้อง, รูปอยู่ที่ไหน, เพิ่มรูป, แนบรูป, กล้อง
documents|แนบ PDF, เชื่อมไฟล์, แบบ, Excel, แบบก่อสร้าง, แบบอยู่ที่ไหน, เอกสาร, ใบส่งของ
built|สร้างแล้ว, สร้างเสร็จ, ความคืบหน้า, ติดตั้งแล้ว
issues|แจ้งปัญหา, ข้อบกพร่อง, มีปัญหา, เสีย, ทำไม่ดี, พัง, แตก, กระจกแตก, เอียง, ไม่ตรง, รั่ว, ร้าว, ผิดที่, เสียหาย
minutes|รายงานสำหรับลูกค้า, PDF, รายงานประจำสัปดาห์, พิมพ์, เครื่องพิมพ์, รายงาน, ทำรายงาน, ให้ลูกค้าดู, พิมพ์รูป, พิมพ์รายการ, รายงานพร้อมรูป, บอกเจ้าของว่างานไปถึงไหน
copies|บันทึกข้อมูลของฉัน, เปลี่ยนคอมพิวเตอร์, กู้คืน, ข้อมูลหายหมด, สำรองข้อมูล, แบ็กอัป, ข้อมูลหาย, คอมพิวเตอร์ใหม่
undo|เลิกทำ, ทำผิด, กดผิด, ย้อนกลับ, ลบผิด, เอากลับ, พลาด, เผลอลบ, ลบโดยไม่ตั้งใจ, ลบไปแล้ว, กู้คืน, กดพลาด, เผลอ ลบ, พลาด ลบ, ผิด ลบไป, ถังขยะ
delete|ลบ, ลบงาน, ลบรูป, ลบโครงการ, เอาออก, รูป ลบ, 30 วัน
kept|เก็บไว้ที่ไหน, บันทึกไว้ที่ไหน, ของฉันอยู่ที่ไหน, มือถือ, โทรศัพท์, แท็บเล็ต, คอมพิวเตอร์เครื่องอื่น, ข้อมูลปลอดภัย, ปลอดภัยไหม, ใครเห็นไฟล์, ความเป็นส่วนตัว, เปิดในมือถือ, ข้อมูลเก็บไว้ที่ไหน, ข้อมูลอยู่ที่ไหน
no-internet|ไม่มีอินเทอร์เน็ต, ออฟไลน์, ไม่มีเน็ต, ไม่มีสัญญาณ
excel|Excel, เอ็กเซล, ส่งออก, ตาราง, CSV, ดาวน์โหลดรายการ
graphs|กราฟ, แนวโน้ม, สถิติ, แผนภูมิ
theme|โหมดมืด, ธีมมืด, พื้นหลังดำ
language|ภาษา, เปลี่ยนภาษา, ภาษาไทย, ภาษาอังกฤษ, แปล
files|ดูอาคารของฉันแบบ, 3D, วัดผนัง, ระยะทาง, พื้นที่, ตัดอาคาร, เดินข้างใน, วัด, วัดขนาด, ดู 3D, ตัดขวาง, โฟลเดอร์, ไฟล์
send|แจ้งใครสักคน, ขอให้ใครทำ, ส่งรายการ, วางคำตอบ, อีเมล, ลิงก์ที่ไม่ต้องมีบัญชี, ส่งข้อความ, ส่ง, ข้อความ, ไลน์, LINE, WhatsApp, บอกใครสักคน, ส่งรูปให้, ตอบกลับ, ส่งต่อ, ส่งให้, ให้คนอื่น, ฝากให้, ส่งให้เพื่อนร่วมงาน, ส่งให้ลูกค้า, ส่งให้หัวหน้า, ส่งทางอีเมล, แจ้งเตือน โทรศัพท์, ส่งอีเมล จากที่นี่
meeting|ประชุมประจำวัน, สแตนด์อัป, แสดงบนจอใหญ่, ทีมเป็นอย่างไร, ประชุม, จัดประชุม
agenda|วาระประชุม, ประชุม การชน, ประชุมประสานงาน, เตรียมประชุม
link|คัดลอกลิงก์, แชร์กับเพื่อนร่วมงาน, Teams, Google, Chat, แชร์, ลิงก์
hours|บันทึกชั่วโมง, ลงเวลา, ใบลงเวลา, ใช้เวลานานเท่าไร, ผู้รับเหมาช่วง, ชั่วโมงทำงาน, กี่ชั่วโมง, ล่วงเวลา, กรอกชั่วโมง, บันทึกเวลา
repeat|ทำงานซ้ำ, ประจำ, รายสัปดาห์, ทุกวันจันทร์, รายวัน, รายเดือน
score|คะแนน, ผลคะแนนของโมเดล, 91, จาก, 100
lod|lod 200, lod 300, lod 350, lod 400, ระดับรายละเอียด, loin
iso-19650|iso, bep, cde, มาตรฐาน bim
class-code|การจำแนก, uniclass, omniclass, รหัสชิ้นส่วน
load-bearing|ผนังรับน้ำหนัก, โครงสร้าง, loadbearing
no-kind|ชิ้นส่วนทั่วไป, proxy, IfcBuildingElementProxy
video-360|360, กล้อง 360, พาโนรามา
my-name|ชื่อของฉัน, เปลี่ยนชื่อ, แก้ชื่อ, ชื่อฉันผิด, โปรไฟล์
quantities|ปริมาณ, ถอดแบบ, ตารางเมตร, ลูกบาศก์เมตร, พื้นที่ผนัง, ปริมาตร, กี่เมตร
day|เมื่อวาน, งานเมื่อวาน, เมื่อวานทำอะไร, สัปดาห์ที่แล้ว, วันอื่น, ก่อนหน้านี้เป็นอย่างไร, ประวัติ
say-it|สั่งจากช่องค้นหา, คำสั่ง, ปุ่มลัด, คีย์ลัด, ช่องค้นหา เขียนอะไร
ready-task|เตรียมงาน มอบ, งาน ขาดอะไร, พร้อมมอบ, ยอมรับงาน, ส่งงานกลับ
`,
}
/** The ways of asking for each entry, in this language. */
export function asksOf(lang: string): ReadonlyMap<string, string[]> {
  return new Map((SHEET[lang.slice(0, 2)] ?? SHEET.en).trim().split('\n').map((l) => { const [id, all] = l.split('|'); return [id, all.split(', ')] }))
}
export const ASK_LANGS = Object.keys(SHEET)
