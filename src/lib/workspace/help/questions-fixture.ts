// What people ask, as they say it, and what has to be answered. Written thinking
// of who asks and before looking at what came out: this list is the test, and not
// a copy of what the code does. Marked with the question first: language|question|answer.
//   a/b       any of these entries, the first one of the answer
//   @WINDOW   the pieces of the model of that kind;  @WALL:1  the ones of floor 1
//   -         nothing answers it: it is said, and nothing near is shown
// The first eighteen in Spanish, and the seven after, are Omar's (a window fitter, 27 Dec).

const SHEET = `
es|como mando una foto a marta|photos/send
es|cuantas ventanas hay|@WINDOW
es|me he equivocado|undo
es|quiero borrar una tarea|delete
es|como lo abro en el movil|kept
es|donde estan mis cosas|kept
es|se guarda en algun sitio|kept
es|cuanto cuesta|-
es|pasarlo a excel|excel
es|que es un ifc|ifc
es|que ha cambiado|compare/review
es|como doy algo por terminado|work
es|imprimir|minutes
es|cambiar el idioma|language
es|trabajar sin internet|no-internet
es|mis hombres|team
es|las horas de mis trabajadores|hours
es|whatsapp|send
es|ventanas|@WINDOW
es|deshacer|undo
es|marta dice que esta hecho|send
es|foto|photos
es|un muro esta mal|issues
es|quien lo tiene|work/team
es|enviar|send/link
es|DONDE ESTAN MIS VENTANAS|@WINDOW
es|cuántas puertas hay|@DOOR
es|muros de la planta 1|@WALL:1
es|bentanas|@WINDOW
es|cuantas puretas ay|@DOOR
es|bigas de la planta baja|@BEAM:0
es|habitaciones|@SPACE
es|escaleras de la segunda planta|@STAIR:2
es|tejado|@ROOF
es|como le digo a alguien que haga algo|send/work
es|quitar un proyecto|delete
es|ponerlo en inglés|language
es|qué tengo que hacer hoy|today
es|como invito a un compañero|team
es|el tubo choca con la viga|clashes/clash
es|que es un muro portante|load-bearing
es|he perdido todo|copies/kept/undo
es|hacer un informe para el cliente|minutes
es|cerrar una insidencia|issues/work
es|medir un muro|files
es|quien va retrasado|team
es|que piezas estan ya construidas|built
es|compartir en Teams|link
es|ME EQUIVOQUE AL BORRAR|undo
es|cuanto hormigon hay|-
es|que tiempo hace mañana|-
es|receta de paella|-
es|cambiar la contraseña|-
es|para que sirve esto|-
es|el archivo no se abre|-
en|I made a mistake|undo
en|how do I finish a task|work
en|change the language|language
en|who has this|work/team
en|windows|@WINDOW
en|how many doors are there|@DOOR
en|walls on level 1|@WALL:1
en|print|minutes
en|send it on whatsapp|send
en|delete a photo|delete
en|open it on my phone|kept
en|where is my stuff saved|kept
en|what changed since last week|compare/review
en|what's the weather tomorrow|-
en|how much does it cost|-
en|I forgot my password|-
ca|m'he equivocat|undo
ca|com dono una cosa per acabada|work
ca|canviar l'idioma|language
ca|quantes finestres hi ha|@WINDOW
ca|murs de la planta 1|@WALL:1
ca|portes|@DOOR
ca|imprimir|minutes
ca|qui ho té|work/team
ca|esborrar una tasca|delete
ca|enviar-ho per whatsapp|send
ca|on es guarda tot|kept
ca|què ha canviat|compare/review
ca|quin temps farà demà|-
ca|quant costa|-
fr|je me suis trompé|undo
fr|comment marquer une tâche comme terminée|work
fr|changer la langue|language
fr|combien de fenêtres y a-t-il|@WINDOW
fr|murs du premier étage|@WALL:1
fr|portes|@DOOR
fr|imprimer|minutes
fr|qui s'en occupe|work/team
fr|supprimer une photo|delete
fr|envoyer un message à Paul|send
fr|où sont mes affaires|kept
fr|qu'est-ce qui a changé|compare/review
fr|combien ça coûte|-
fr|quel temps fera-t-il demain|-
de|Ich habe mich vertan|undo
de|Wie schließe ich eine Aufgabe ab|work
de|Sprache ändern|language
de|Wie viele Fenster gibt es|@WINDOW
de|Wände im 1. OG|@WALL:1
de|Innentüren|@DOOR
de|Außenwände|@WALL
de|ausdrucken|minutes
de|Wer macht das|work/team
de|Foto löschen|delete
de|Baustellenfotos|photos
de|Stundenzettel|hours
de|per WhatsApp schicken|send
de|Wo werden meine Daten gespeichert|kept
de|Was hat sich geändert|compare/review
de|Was kostet das|-
de|Wie wird das Wetter morgen|-
it|ho sbagliato|undo
it|come segno un lavoro come finito|work
it|cambiare lingua|language
it|quante finestre ci sono|@WINDOW
it|muri del piano 1|@WALL:1
it|porte|@DOOR
it|stampare|minutes
it|chi se ne occupa|work/team
it|cancellare una foto|delete
it|mandare un messaggio a Luca|send
it|dove sono salvate le mie cose|kept
it|che cosa è cambiato|compare/review
it|quanto costa|-
it|che tempo fa domani|-
pt|enganei-me|undo
pt|errei|undo
pt|como marco uma tarefa como feita|work
pt|mudar o idioma|language
pt|quantas janelas há|@WINDOW
pt|paredes do piso 1|@WALL:1
pt|portas|@DOOR
pt|imprimir|minutes
pt|quem tem isto|work/team
pt|apagar uma foto|delete
pt|enviar pelo whatsapp|send
pt|onde ficam guardadas as minhas coisas|kept
pt|o que mudou|compare/review
pt|quanto custa|-
pt|que tempo vai fazer amanhã|-
ja|間違えました|undo
ja|作業を終わりにするには|work
ja|言語を変えたい|language
ja|窓はいくつありますか|@WINDOW
ja|1階の壁|@WALL:1
ja|ドア|@DOOR
ja|印刷したい|minutes
ja|担当は誰ですか|work/team
ja|写真を削除する|delete
ja|LINEで送りたい|send
ja|どこに保存されていますか|kept
ja|スマホで開きたい|kept
ja|何が変わりましたか|compare/review
ja|いくらですか|-
ja|明日の天気は|-
zh|我弄错了|undo
zh|怎么把任务标记为完成|work
zh|切换语言|language
zh|有多少扇窗户|@WINDOW
zh|一层的墙|@WALL:1
zh|门|@DOOR
zh|打印|minutes
zh|谁在负责|work/team
zh|删除照片|delete
zh|用微信发送|send
zh|我的东西保存在哪里|kept
zh|手机上怎么打开|kept
zh|有什么变化|compare/review
zh|部门电话|-
zh|多少钱|-
zh|明天天气怎么样|-
th|ฉันทำผิด|undo
th|ทำเครื่องหมายว่างานเสร็จแล้ว|work
th|เปลี่ยนภาษา|language
th|มีหน้าต่างกี่บาน|@WINDOW
th|ผนังชั้น 1|@WALL:1
th|ประตู|@DOOR
th|พิมพ์|minutes
th|ใครรับผิดชอบ|work/team
th|ลบรูป|delete
th|ส่งทางไลน์|send
th|ข้อมูลเก็บไว้ที่ไหน|kept
th|อะไรเปลี่ยนไป|compare/review
th|ราคาเท่าไร|-
th|พรุ่งนี้อากาศเป็นอย่างไร|-
`
// Written when the search was already done, to see what it does with what it was not
// made for: 58 of 69 were right the first time. Ten of the eleven were left without an answer, and one was wrong.
const AFTER = `
es|no encuentro mis fotos|photos/kept
es|como pongo una tarea para mañana|work
es|quiero mandarle esto al cliente|send/link/minutes
es|como invito a mi socio|team
es|apuntar las horas de ayer|hours
es|he puesto mal una hora|undo/hours
es|donde subo el plano|documents/photos
es|como quito a un trabajador|team
es|quien ha terminado|work/built
es|marcar una ventana como puesta|built
es|cuantas ventanas faltan|@WINDOW
es|se me ha roto un cristal|issues
es|poner en castellano|language
es|me puedes ayudar|-
es|cuanto mide la fachada|files
es|puertas de la primera|-
es|numero de puertas|@DOOR
es|hay ascensor|-
es|comprar mas espacio|-
en|undo the last thing|undo
en|how do I get rid of an old project|delete
en|give this job to Peter|work
en|tell Peter to come tomorrow|-
en|can I use it on my iPad|kept
en|print the photos|minutes/photos
en|how many beams on the second floor|@BEAM:2
en|show me the stairs|@STAIR
en|book a hotel|-
en|the file won't open|-
ca|vull esborrar una foto|delete
ca|on poso les hores|hours
ca|quantes portes hi ha a la planta baixa|@DOOR:0
ca|receptes de cuina|-
fr|je veux supprimer une photo|delete
fr|où noter mes heures|hours
fr|combien de portes au rez-de-chaussée|@DOOR:0
fr|changer de mot de passe|-
fr|envoyer à un collègue|send
fr|qui doit le faire|work
de|Ich will eine Aufgabe löschen|delete
de|Wo trage ich meine Stunden ein|hours
de|Wie viele Türen im Erdgeschoss|@DOOR:0
de|Passwort vergessen|-
de|einem Kollegen schicken|send
de|Treppen|@STAIR
de|Mittagessen bestellen|-
it|voglio cancellare un'attività|delete
it|dove scrivo le ore|hours
it|quante porte al piano terra|@DOOR:0
it|ho dimenticato la password|-
it|mandare a un collega|send
pt|quero apagar uma foto|delete
pt|onde ponho as horas|hours
pt|quantas portas no rés-do-chão|@DOOR:0
pt|esqueci a senha|-
pt|mandar para um colega|send
ja|タスクを削除したい|delete
ja|2階の窓|@WINDOW:2
ja|パスワードを忘れた|-
ja|時間を記録する|hours
zh|删除任务|delete
zh|二楼的窗户|@WINDOW:2
zh|忘记密码|-
zh|怎么记录工时|hours
th|ลบงาน|delete
th|หน้าต่างชั้น 2|@WINDOW:2
th|ลืมรหัสผ่าน|-
th|บันทึกชั่วโมงทำงาน|hours
`
// The third turn (27 Dec). The first ones were asked by another person and failed.
// The next fifty were written before they were run: 37 were right the first time,
// 11 were left without an answer and 2 were wrong. The last ones are traps, with a
// word of ours in a question of something else: 7 of 47 were answered.
const THIRD = `
es|quien tiene mas trabajo|team
en|change my name|my-name
es|donde esta lo de ayer|day
es|como le paso esto a marta|send
es|no me deja subir el archivo|-
es|cuanto cuesta esto|-
es|cambiar mi nombre|my-name
es|metros cuadrados de muro|quantities
en|i deleted something by accident|undo
en|is my data safe|kept
de|wer ist überlastet|team
de|Stunden eintragen|hours
zh|不小心删了|undo
es|cuantas ventanas faltan|@WINDOW
en|how many doors are missing|@DOOR
de|wie viele Fenster fehlen noch|@WINDOW
en|make a phone call|-
es|a quien le toca esto|work
es|donde apunto que he terminado una ventana|built/work
es|quiero ver el plano del baño|documents
es|me lo puedes explicar por telefono|-
es|he cerrado la pagina sin querer|-
es|cuantos enchufes quedan por poner|@OUTLET
en|who is on holiday|-
en|where did my photos go|photos
en|send it to my boss|send
en|how many windows still to fit|@WINDOW
en|the wall is in the wrong place|issues
en|make it bigger|-
ca|qui ha de fer això|work
ca|quantes portes queden per posar|@DOOR
ca|vull canviar de llengua|language
ca|on són els plànols|documents
ca|obrir una porta amb clau|-
fr|qui travaille aujourd’hui|today/team
fr|combien de portes reste-t-il à poser|@DOOR
fr|je veux l’envoyer au patron|send
fr|mon mur n’est pas droit|issues
fr|où sont les plans|documents
de|Wer macht was|work/team
de|Wie viele Türen sind schon eingebaut|@DOOR
de|Ich habe etwas falsches gelöscht|undo
de|Das Fenster ist kaputt|issues
de|Wo finde ich die Pläne|documents
de|Ich will Urlaub nehmen|-
it|chi deve fare questo|work
it|quante porte restano da montare|@DOOR
it|ho cancellato una cosa per sbaglio|undo
it|voglio mandarlo al mio capo|send
it|come si cucina la pasta|-
pt|quem está a fazer isto|work
pt|quantas portas falta colocar|@DOOR
pt|quero mandar isto ao patrão|send
pt|a parede está torta|issues
pt|onde vejo as plantas|documents
ja|誰がこれをやりますか|work
ja|ドアはあと何枚残っていますか|@DOOR
ja|間違って写真を消してしまった|undo
ja|おすすめのレストラン|-
zh|这个谁来做|work
zh|还剩几扇门没装|@DOOR
zh|我想发给老板|send
zh|附近的餐厅|-
th|ใครต้องทำอันนี้|work
th|เหลือประตูอีกกี่บาน|@DOOR
th|อยากส่งให้หัวหน้า|send
th|ร้านอาหารใกล้ๆ|-
en|make a coffee|-
en|what is my name in chinese|my-name
en|I work in Madrid|-
en|name of the president|-
en|who are you|-
en|open the door|-
en|what time is it|-
en|paint the kitchen|-
en|call my mother|-
en|move the wall|-
en|buy more windows|-
en|does this work|-
es|quien eres|-
es|cuanto trabajo cuesta aprender esto|-
es|hacer una puerta nueva|-
es|se busca albañil|-
es|poner musica|-
es|cambiar la bombilla|-
es|mover un muro|-
es|cambiar una ventana|-
es|que hora es|-
es|el nombre de la calle|-
es|cambiar el cliente|-
ca|canviar la roda del cotxe|-
ca|qui ets|-
fr|changer une ampoule|-
fr|déplacer un mur|-
fr|quelle heure est-il|-
de|Wand verschieben|-
de|Glühbirne wechseln|-
de|Wer bist du|-
de|Name der Straße|-
it|cambiare la lampadina|-
it|spostare un muro|-
it|che ore sono|-
pt|mudar a parede de lugar|-
pt|trocar o pneu|-
pt|que horas são|-
ja|壁を動かす|-
ja|今何時ですか|-
ja|電球を交換する|-
zh|移动墙|-
zh|现在几点|-
zh|换灯泡|-
th|ย้ายผนัง|-
th|กี่โมงแล้ว|-
th|เปลี่ยนหลอดไฟ|-
`
export interface Asked { lang: string; q: string; /** Entries that answer it; none: nothing does. */ answers: string[]; /** Pieces of the model: their class, and the number of the floor. */ kind?: string; floor?: string }
export const ASKED: readonly Asked[] = `${SHEET.trim()}\n${AFTER.trim()}\n${THIRD.trim()}`.split('\n').map((l) => {
  const [lang, q, a] = l.split('|'), [kind, floor] = a.startsWith('@') ? a.slice(1).split(':') : []
  return { lang, q, answers: kind || a === '-' ? [] : a.split('/'), ...(kind ? { kind: `IFC${kind}` } : {}), ...(floor ? { floor } : {}) }
})
