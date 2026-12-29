// ─── Words of the people on the bar ──────────────────────────────────────────
// The key is the English text. Rows: en|es|ca|fr|de|it|pt|ja|zh|th. Where the text
// has "one/many", each language has its own two. strings.test.ts looks at every row.

import { own } from '../../../../../lib/workspace/theirs/words'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { isoDay } from '../../../../../lib/workspace/build/days'
import { LANGS } from '../../projects/strings'
import { many as manyOf } from '../../round/strings'
import { shortDay, spanText } from '../say'

const SHEET = `
Issues|Incidencias|Incidències|Problèmes|Issues|Problemi|Ocorrências|課題|问题|ประเด็น
Stages|Etapas|Etapes|Étapes|Etappen|Fasi|Etapas|段階|阶段|ช่วงงาน
Photos of the ground|Fotos del terreno|Fotos del terreny|Photos du terrain|Fotos vom Gelände|Foto del terreno|Fotos do terreno|土地の写真|地面照片|ภาพถ่ายพื้นที่
Maps with days|Mapas con fecha|Mapes amb data|Cartes datées|Karten mit Datum|Mappe con data|Mapas com data|日付のある地図|带日期的地图|แผนที่ที่มีวันที่
Notes and tasks|Notas y tareas|Notes i tasques|Notes et tâches|Notizen und Aufgaben|Note e attività|Notas e tarefas|メモと作業|备注和任务|บันทึกและงาน
Task|Tarea|Tasca|Tâche|Aufgabe|Attività|Tarefa|作業|任务|งาน
A review|Revisión|Revisió|Relecture|Prüfung|Revisione|Revisão|レビュー|复核|การตรวจทาน
To find out|Por averiguar|Per esbrinar|À éclaircir|Zu klären|Da chiarire|Por apurar|要確認|待查明|ต้องหาคำตอบ
Note|Nota|Nota|Note|Notiz|Nota|Nota|メモ|备注|บันทึก
Issue|Incidencia|Incidència|Problème|Issue|Problema|Ocorrência|課題|问题|ประเด็น
Stage|Etapa|Etapa|Étape|Etappe|Fase|Etapa|段階|阶段|ช่วงงาน
What it is|Qué es|Què és|Ce que c’est|Was es ist|Che cos’è|O que é|種類|类型|ประเภท
Write what has to be done here|Escribe qué hay que hacer aquí|Escriu què cal fer aquí|Écrivez ce qu’il faut faire ici|Schreiben Sie, was hier zu tun ist|Scrivi che cosa c’è da fare qui|Escreva o que há a fazer aqui|ここでやることを書く|写下这里要做什么|เขียนสิ่งที่ต้องทำตรงนี้
What has to be looked at?|¿Qué hay que mirar?|Què cal mirar?|Que faut-il regarder ?|Was ist anzusehen?|Che cosa c’è da guardare?|O que é preciso ver?|何を見ますか|要看什么？|ต้องดูอะไร
What has to be found out?|¿Qué hay que averiguar?|Què cal esbrinar?|Que faut-il éclaircir ?|Was ist zu klären?|Che cosa c’è da chiarire?|O que é preciso apurar?|何を確認しますか|要查明什么？|ต้องหาคำตอบเรื่องใด
A note on {{day}}|Una nota el {{day}}|Una nota el {{day}}|Une note le {{day}}|Eine Notiz am {{day}}|Una nota il {{day}}|Uma nota em {{day}}|{{day}}のメモ|{{day}}的备注|บันทึกของวันที่ {{day}}
Name of the stage|Nombre de la etapa|Nom de l’etapa|Nom de l’étape|Name der Etappe|Nome della fase|Nome da etapa|段階の名前|阶段名称|ชื่อช่วงงาน
Attach a file|Adjuntar un archivo|Adjuntar un arxiu|Joindre un fichier|Datei anhängen|Allega un file|Anexar um ficheiro|ファイルを添付|附上文件|แนบไฟล์
Without {{name}}|Sin {{name}}|Sense {{name}}|Sans {{name}}|Ohne {{name}}|Senza {{name}}|Sem {{name}}|{{name}} を外す|去掉 {{name}}|ไม่เอา {{name}}
In the way|En el camino|Pel mig|Ce qui bloque|Was im Weg steht|Di ostacolo|No caminho|妨げになるもの|有妨碍的|สิ่งที่ขวางอยู่
Nothing is in the way|No hay nada en el camino|No hi ha res pel mig|Rien ne bloque|Nichts steht im Weg|Nulla è di ostacolo|Não há nada no caminho|妨げになるものはありません|没有妨碍|ไม่มีอะไรขวางอยู่
Of what begins in the 14 days from {{day}}|De lo que empieza en los 14 días desde el {{day}}|Del que comença en els 14 dies des del {{day}}|De ce qui commence dans les 14 jours à partir du {{day}}|Von dem, was in den 14 Tagen ab {{day}} beginnt|Di ciò che comincia nei 14 giorni dal {{day}}|Do que começa nos 14 dias a partir de {{day}}|{{day}}から14日間に始まるもの|从{{day}}起14天内开始的|ของงานที่จะเริ่มใน 14 วันนับจาก {{day}}
{{name}} and {{n}} more/{{name}} and {{n}} more|{{name}} y {{n}} más/{{name}} y {{n}} más|{{name}} i {{n}} més/{{name}} i {{n}} més|{{name}} et {{n}} autre/{{name}} et {{n}} autres|{{name}} und {{n}} weiteres/{{name}} und {{n}} weitere|{{name}} e un altro ({{n}})/{{name}} e altri {{n}}|{{name}} e mais {{n}}/{{name}} e mais {{n}}|{{name}} ほか {{n}} 件|{{name}} 等另外 {{n}} 件|{{name}} และอีก {{n}} ชิ้น
A piece|Una pieza|Una peça|Une pièce|Ein Bauteil|Un pezzo|Uma peça|部材|一个构件|ชิ้นส่วน
{{n}} open issue/{{n}} open issues|{{n}} incidencia abierta/{{n}} incidencias abiertas|{{n}} incidència oberta/{{n}} incidències obertes|{{n}} problème ouvert/{{n}} problèmes ouverts|{{n}} offenes Issue/{{n}} offene Issues|{{n}} problema aperto/{{n}} problemi aperti|{{n}} ocorrência aberta/{{n}} ocorrências abertas|未対応の課題 {{n}} 件|{{n}} 个未解决的问题|{{n}} ประเด็นที่เปิดอยู่
{{n}} thing to find out/{{n}} things to find out|{{n}} cosa por averiguar/{{n}} cosas por averiguar|{{n}} cosa per esbrinar/{{n}} coses per esbrinar|{{n}} point à éclaircir/{{n}} points à éclaircir|{{n}} Punkt zu klären/{{n}} Punkte zu klären|{{n}} cosa da chiarire/{{n}} cose da chiarire|{{n}} coisa por apurar/{{n}} coisas por apurar|要確認 {{n}} 件|{{n}} 件待查明|ต้องหาคำตอบ {{n}} เรื่อง
{{n}} review waiting/{{n}} reviews waiting|{{n}} revisión pendiente/{{n}} revisiones pendientes|{{n}} revisió pendent/{{n}} revisions pendents|{{n}} relecture en attente/{{n}} relectures en attente|{{n}} Prüfung offen/{{n}} Prüfungen offen|{{n}} revisione in attesa/{{n}} revisioni in attesa|{{n}} revisão pendente/{{n}} revisões pendentes|レビュー待ち {{n}} 件|{{n}} 个待复核|รอตรวจทาน {{n}} เรื่อง
begins that day|empieza ese día|comença aquell dia|commence ce jour-là|beginnt an diesem Tag|comincia quel giorno|começa nesse dia|その日に始まります|当天开始|เริ่มวันนั้น
begin that day|empiezan ese día|comencen aquell dia|commencent ce jour-là|beginnen an diesem Tag|cominciano quel giorno|começam nesse dia|その日に始まります|当天开始|เริ่มวันนั้น
begins in {{n}} day/begins in {{n}} days|empieza en {{n}} día/empieza en {{n}} días|comença en {{n}} dia/comença en {{n}} dies|commence dans {{n}} jour/commence dans {{n}} jours|beginnt in {{n}} Tag/beginnt in {{n}} Tagen|comincia tra {{n}} giorno/comincia tra {{n}} giorni|começa em {{n}} dia/começa em {{n}} dias|{{n}} 日後に始まります|{{n}} 天后开始|เริ่มในอีก {{n}} วัน
begin in {{n}} day/begin in {{n}} days|empiezan en {{n}} día/empiezan en {{n}} días|comencen en {{n}} dia/comencen en {{n}} dies|commencent dans {{n}} jour/commencent dans {{n}} jours|beginnen in {{n}} Tag/beginnen in {{n}} Tagen|cominciano tra {{n}} giorno/cominciano tra {{n}} giorni|começam em {{n}} dia/começam em {{n}} dias|{{n}} 日後に始まります|{{n}} 天后开始|เริ่มในอีก {{n}} วัน
Nobody has it|No la tiene nadie|No la té ningú|Personne ne s’en charge|Niemand hat es|Nessuno ce l’ha|Ninguém a tem|担当なし|无人负责|ยังไม่มีผู้รับผิดชอบ
See all {{n}}|Ver las {{n}}|Veure-les totes ({{n}})|Tout voir ({{n}})|Alle {{n}} ansehen|Vedi tutti ({{n}})|Ver todas ({{n}})|{{n}} 件すべて見る|查看全部 {{n}} 个|ดูทั้งหมด {{n}}
The plan has moved {{n}} thing that was on it/The plan has moved {{n}} things that were on it|El plan ha movido {{n}} cosa que estaba puesta en él/El plan ha movido {{n}} cosas que estaban puestas en él|El pla ha mogut {{n}} cosa que hi havia posada/El pla ha mogut {{n}} coses que hi havia posades|Le planning a déplacé {{n}} élément qui y était posé/Le planning a déplacé {{n}} éléments qui y étaient posés|Der Plan hat {{n}} Eintrag verschoben/Der Plan hat {{n}} Einträge verschoben|Il programma ha spostato {{n}} cosa che vi era messa/Il programma ha spostato {{n}} cose che vi erano messe|O plano moveu {{n}} coisa que lá estava/O plano moveu {{n}} coisas que lá estavam|計画の変更で {{n}} 件が動きました|计划变动影响了 {{n}} 项|แผนทำให้ {{n}} รายการเลื่อนไป
What the plan has moved|Lo que ha movido el plan|El que ha mogut el pla|Ce que le planning a déplacé|Was der Plan verschoben hat|Che cosa ha spostato il programma|O que o plano moveu|計画の変更で動いたもの|计划变动影响的内容|สิ่งที่แผนทำให้เลื่อน
Its piece is not there any more|Su pieza ya no está|La seva peça ja no hi és|Sa pièce n’y est plus|Sein Bauteil ist nicht mehr da|Il suo pezzo non c’è più|A sua peça já não está|部材はもうありません|其构件已不存在|ชิ้นส่วนไม่อยู่แล้ว
What it was put on is not in the model any more. It stays on its day.|Aquello en lo que se puso ya no está en el modelo. Se queda en su día.|Allò on es va posar ja no és al model. Es queda al seu dia.|Ce sur quoi il était posé n’est plus dans la maquette. Il reste à son jour.|Worauf es sich bezog, ist nicht mehr im Modell. Es bleibt an seinem Tag.|Ciò su cui era messo non è più nel modello. Resta nel suo giorno.|Aquilo em que foi posto já não está no modelo. Fica no seu dia.|付けられていた部材はもうモデルにありません。日付はそのままです。|所依附的构件已不在模型中，日期保持不变。|สิ่งที่ผูกไว้ไม่อยู่ในโมเดลแล้ว แต่ยังอยู่ที่วันเดิม
The plan has moved: what it is on begins {{n}} day later, on {{day}} and not on {{was}}./The plan has moved: what it is on begins {{n}} days later, on {{day}} and not on {{was}}.|El plan ha cambiado: aquello en lo que está empieza {{n}} día más tarde, el {{day}} y no el {{was}}./El plan ha cambiado: aquello en lo que está empieza {{n}} días más tarde, el {{day}} y no el {{was}}.|El pla ha canviat: allò on és comença {{n}} dia més tard, el {{day}} i no el {{was}}./El pla ha canviat: allò on és comença {{n}} dies més tard, el {{day}} i no el {{was}}.|Le planning a changé : ce sur quoi il est posé commence {{n}} jour plus tard, le {{day}} et non le {{was}}./Le planning a changé : ce sur quoi il est posé commence {{n}} jours plus tard, le {{day}} et non le {{was}}.|Der Plan hat sich geändert: Worauf es sich bezieht, beginnt {{n}} Tag später, am {{day}} statt am {{was}}./Der Plan hat sich geändert: Worauf es sich bezieht, beginnt {{n}} Tage später, am {{day}} statt am {{was}}.|Il programma è cambiato: ciò su cui è messo comincia {{n}} giorno dopo, il {{day}} e non il {{was}}./Il programma è cambiato: ciò su cui è messo comincia {{n}} giorni dopo, il {{day}} e non il {{was}}.|O plano mudou: aquilo em que está começa {{n}} dia mais tarde, em {{day}} e não em {{was}}./O plano mudou: aquilo em que está começa {{n}} dias mais tarde, em {{day}} e não em {{was}}.|計画が変わりました。対象の開始は {{n}} 日遅くなり、{{was}}ではなく{{day}}です。|计划有变：所依附的内容晚 {{n}} 天开始，改为{{day}}，原为{{was}}。|แผนเปลี่ยนแล้ว: สิ่งที่ผูกไว้เริ่มช้าลง {{n}} วัน เป็น {{day}} จากเดิม {{was}}
The plan has moved: what it is on begins {{n}} day earlier, on {{day}} and not on {{was}}./The plan has moved: what it is on begins {{n}} days earlier, on {{day}} and not on {{was}}.|El plan ha cambiado: aquello en lo que está empieza {{n}} día antes, el {{day}} y no el {{was}}./El plan ha cambiado: aquello en lo que está empieza {{n}} días antes, el {{day}} y no el {{was}}.|El pla ha canviat: allò on és comença {{n}} dia abans, el {{day}} i no el {{was}}./El pla ha canviat: allò on és comença {{n}} dies abans, el {{day}} i no el {{was}}.|Le planning a changé : ce sur quoi il est posé commence {{n}} jour plus tôt, le {{day}} et non le {{was}}./Le planning a changé : ce sur quoi il est posé commence {{n}} jours plus tôt, le {{day}} et non le {{was}}.|Der Plan hat sich geändert: Worauf es sich bezieht, beginnt {{n}} Tag früher, am {{day}} statt am {{was}}./Der Plan hat sich geändert: Worauf es sich bezieht, beginnt {{n}} Tage früher, am {{day}} statt am {{was}}.|Il programma è cambiato: ciò su cui è messo comincia {{n}} giorno prima, il {{day}} e non il {{was}}./Il programma è cambiato: ciò su cui è messo comincia {{n}} giorni prima, il {{day}} e non il {{was}}.|O plano mudou: aquilo em que está começa {{n}} dia mais cedo, em {{day}} e não em {{was}}./O plano mudou: aquilo em que está começa {{n}} dias mais cedo, em {{day}} e não em {{was}}.|計画が変わりました。対象の開始は {{n}} 日早くなり、{{was}}ではなく{{day}}です。|计划有变：所依附的内容早 {{n}} 天开始，改为{{day}}，原为{{was}}。|แผนเปลี่ยนแล้ว: สิ่งที่ผูกไว้เริ่มเร็วขึ้น {{n}} วัน เป็น {{day}} จากเดิม {{was}}
It has gone with it.|Ha ido con ello.|Hi ha anat amb ell.|Il l’a suivi.|Es ist mitgegangen.|L’ha seguito.|Foi com ela.|一緒に動きました。|已随之移动。|เลื่อนตามไปแล้ว
Move its day to {{day}} too|Mover también su día al {{day}}|Moure també el seu dia al {{day}}|Déplacer aussi son jour au {{day}}|Den Tag auch auf {{day}} verschieben|Sposta anche il suo giorno al {{day}}|Mover também o seu dia para {{day}}|この日付も{{day}}に動かす|也把日期移到{{day}}|เลื่อนวันของมันเป็น {{day}} ด้วย
It is closed, and it is not known since when: the file that brought it does not say it.|Está cerrada y no se sabe desde cuándo: el archivo que la trajo no lo dice.|Està tancada i no se sap des de quan: l’arxiu que la va portar no ho diu.|Il est fermé, on ne sait pas depuis quand : le fichier qui l’a apporté ne le dit pas.|Es ist geschlossen, seit wann ist nicht bekannt: Die Datei, aus der es kam, sagt es nicht.|È chiuso e non si sa da quando: il file che l’ha portato non lo dice.|Está fechado e não se sabe desde quando: o ficheiro que o trouxe não o diz.|終了していますが、いつからかは分かりません。取り込んだファイルに記載がありません。|已关闭，但不知从何时起：带来它的文件没有说明。|ปิดแล้ว แต่ไม่ทราบว่าตั้งแต่เมื่อใด ไฟล์ที่นำเข้าไม่ได้บอกไว้
On this day it was still open.|Este día aún estaba abierta.|Aquest dia encara era oberta.|Ce jour-là, il était encore ouvert.|An diesem Tag war es noch offen.|In questo giorno era ancora aperto.|Neste dia ainda estava aberto.|この日はまだ未解決でした。|这一天仍未解决。|วันนี้ยังเปิดอยู่
On this day it was closed.|Este día estaba cerrada.|Aquest dia era tancada.|Ce jour-là, il était fermé.|An diesem Tag war es geschlossen.|In questo giorno era chiuso.|Neste dia estava fechado.|この日は終了していました。|这一天已关闭。|วันนี้ปิดอยู่
On this day it had not been made: it is of {{day}}.|Este día no existía: es del {{day}}.|Aquest dia no existia: és del {{day}}.|Ce jour-là, il n’existait pas : il date du {{day}}.|An diesem Tag gab es das noch nicht: Es ist vom {{day}}.|In questo giorno non esisteva: è del {{day}}.|Neste dia não existia: é de {{day}}.|この日はまだありませんでした。{{day}}のものです。|这一天它还不存在：创建于{{day}}。|วันนี้ยังไม่มี สร้างเมื่อ {{day}}
Begins|Empieza|Comença|Début|Beginn|Comincia|Começa|開始|开始|เริ่ม
Ends|Acaba|Acaba|Fin|Ende|Finisce|Acaba|終了|结束|สิ้นสุด
None|Ninguna|Cap|Aucune|Keine|Nessuna|Nenhuma|なし|无|ไม่มี
Go to its day|Ir a su día|Anar al seu dia|Aller à son jour|Zu seinem Tag|Vai al suo giorno|Ir para o seu dia|その日へ移動|转到它的日期|ไปที่วันของมัน
On|En|A|Sur|An|Su|Em|対象|位于|อยู่ที่
Open it in Work|Abrir en Trabajo|Obrir a Feina|Ouvrir dans Travail|In Arbeit öffnen|Apri in Lavoro|Abrir em Trabalho|仕事で開く|在工作中打开|เปิดในงาน
Delete|Eliminar|Eliminar|Supprimer|Löschen|Elimina|Eliminar|削除|删除|ลบ
{{done}} of {{n}} done/{{done}} of {{n}} done|{{done}} de {{n}} hecha/{{done}} de {{n}} hechas|{{done}} de {{n}} feta/{{done}} de {{n}} fetes|{{done}} sur {{n}} faite/{{done}} sur {{n}} faites|{{done}} von {{n}} erledigt/{{done}} von {{n}} erledigt|{{done}} di {{n}} fatta/{{done}} di {{n}} fatte|{{done}} de {{n}} feita/{{done}} de {{n}} feitas|{{n}} 件中 {{done}} 件完了|{{n}} 项中已完成 {{done}} 项|เสร็จ {{done}} จาก {{n}}
Nothing in it yet|Aún no hay nada en ella|Encara no hi ha res|Encore rien dedans|Noch nichts darin|Ancora niente dentro|Ainda não há nada nela|まだ何もありません|里面还没有内容|ยังไม่มีอะไร
“{{name}}” goes in “{{stage}}” now.|«{{name}}» va ahora en «{{stage}}».|«{{name}}» va ara a «{{stage}}».|« {{name}} » est maintenant dans « {{stage}} ».|„{{name}}“ gehört jetzt zu „{{stage}}“.|«{{name}}» ora è in «{{stage}}».|«{{name}}» está agora em «{{stage}}».|「{{name}}」を「{{stage}}」に入れました。|“{{name}}”现在属于“{{stage}}”。|“{{name}}” อยู่ใน “{{stage}}” แล้ว
“{{name}}” is in no stage now.|«{{name}}» ya no está en ninguna etapa.|«{{name}}» ja no és a cap etapa.|« {{name}} » n’est plus dans aucune étape.|„{{name}}“ gehört jetzt zu keiner Etappe.|«{{name}}» non è più in nessuna fase.|«{{name}}» já não está em nenhuma etapa.|「{{name}}」はどの段階にも入っていません。|“{{name}}”现在不属于任何阶段。|“{{name}}” ไม่อยู่ในช่วงงานใดแล้ว
Open that week|Abiertas esa semana|Obertes aquella setmana|Ouverts cette semaine-là|In dieser Woche offen|Aperti quella settimana|Abertos nessa semana|その週に未解決だったもの|该周未解决的|ที่เปิดอยู่ในสัปดาห์นั้น
What has changed|Qué ha cambiado|Què ha canviat|Ce qui a changé|Was sich geändert hat|Che cosa è cambiato|O que mudou|変わったこと|有哪些变化|มีอะไรเปลี่ยนไป
Nothing has changed yet.|Aún no ha cambiado nada.|Encara no ha canviat res.|Rien n’a encore changé.|Noch hat sich nichts geändert.|Non è ancora cambiato nulla.|Ainda nada mudou.|まだ何も変わっていません。|还没有任何变化。|ยังไม่มีอะไรเปลี่ยน
New version: {{name}}|Versión nueva: {{name}}|Versió nova: {{name}}|Nouvelle version : {{name}}|Neue Version: {{name}}|Nuova versione: {{name}}|Versão nova: {{name}}|新しい版：{{name}}|新版本：{{name}}|รุ่นใหม่: {{name}}
Days of {{name}}|Fechas de {{name}}|Dates de {{name}}|Dates de {{name}}|Termine aus {{name}}|Date di {{name}}|Datas de {{name}}|{{name}} の日付|来自 {{name}} 的日期|วันที่จาก {{name}}
Days of the file again|Otra vez las fechas del archivo|Un altre cop les dates del fitxer|De nouveau les dates du fichier|Wieder die Termine der Datei|Di nuovo le date del file|De novo as datas do ficheiro|ファイルの日付に戻す|恢复文件中的日期|กลับไปใช้วันที่ในไฟล์
This plan counts: {{name}}|El plan que cuenta: {{name}}|El pla que compta: {{name}}|Le planning qui compte : {{name}}|Dieser Plan gilt: {{name}}|Il programma che conta: {{name}}|O plano que conta: {{name}}|有効な計画：{{name}}|有效的计划：{{name}}|แผนที่ใช้: {{name}}
No plan is said to count|Ningún plan marcado como el que cuenta|Cap pla marcat com el que compta|Aucun planning désigné|Kein Plan als gültig markiert|Nessun programma indicato come valido|Nenhum plano marcado como o que conta|有効な計画の指定なし|未指定有效的计划|ไม่ได้ระบุแผนที่ใช้
No day|Sin fecha|Sense data|Sans date|Ohne Datum|Senza data|Sem data|日付なし|无日期|ไม่มีวันที่
Undo|Deshacer|Desfer|Annuler|Rückgängig|Annulla|Desfazer|元に戻す|撤销|เลิกทำ
Taken back|Deshecho|Desfet|Annulé|Zurückgenommen|Annullato|Desfeito|取り消し済み|已撤销|ยกเลิกแล้ว
Taken back.|Deshecho.|Desfet.|Annulé.|Zurückgenommen.|Annullato.|Desfeito.|取り消しました。|已撤销。|ยกเลิกแล้ว
It was not saved: this browser has no room left.|No se ha guardado: a este navegador no le queda sitio.|No s’ha desat: a aquest navegador no li queda espai.|Non enregistré : ce navigateur n’a plus de place.|Nicht gespeichert: In diesem Browser ist kein Platz mehr.|Non salvato: in questo browser non c’è più spazio.|Não foi guardado: este navegador já não tem espaço.|保存できませんでした。このブラウザーに空きがありません。|未保存：此浏览器已没有空间。|ไม่ได้บันทึก: เบราว์เซอร์นี้ไม่มีที่ว่างแล้ว
See more|Ver más|Veure’n més|Voir plus|Mehr ansehen|Vedi altro|Ver mais|もっと見る|查看更多|ดูเพิ่มเติม
Bring issues from a BCF file|Traer incidencias de un archivo BCF|Portar incidències d’un arxiu BCF|Apporter des problèmes d’un fichier BCF|Issues aus einer BCF-Datei holen|Prendi problemi da un file BCF|Trazer ocorrências de um ficheiro BCF|BCF ファイルから課題を取り込む|从 BCF 文件带入问题|นำประเด็นจากไฟล์ BCF
Take the issues in a BCF file|Llevarse las incidencias en un archivo BCF|Endur-se les incidències en un arxiu BCF|Emporter les problèmes dans un fichier BCF|Issues als BCF-Datei mitnehmen|Porta via i problemi in un file BCF|Levar as ocorrências num ficheiro BCF|課題を BCF ファイルで持ち出す|以 BCF 文件带走问题|นำประเด็นออกเป็นไฟล์ BCF
Somebody|Alguien|Algú|Quelqu’un|Jemand|Qualcuno|Alguém|誰か|有人|มีคน
Follow {{name}}|Seguir a {{name}}|Seguir {{name}}|Suivre {{name}}|{{name}} folgen|Segui {{name}}|Seguir {{name}}|{{name}} さんについていく|跟随 {{name}}|ติดตาม {{name}}
Following {{name}}|Siguiendo a {{name}}|Seguint {{name}}|Vous suivez {{name}}|Sie folgen {{name}}|Stai seguendo {{name}}|A seguir {{name}}|{{name}} さんについています|正在跟随 {{name}}|กำลังติดตาม {{name}}
Stop following|Dejar de seguir|Deixar de seguir|Ne plus suivre|Nicht mehr folgen|Smetti di seguire|Deixar de seguir|ついていくのをやめる|停止跟随|เลิกติดตาม
Close|Cerrar|Tancar|Fermer|Schließen|Chiudi|Fechar|閉じる|关闭|ปิด
`

export const DICT: Record<string, string[]> = Object.fromEntries(SHEET.trim().split('\n').map((line) => { const [en, ...rest] = line.split('|'); return [en, rest] }))
export function peopleT(lang: string, text: string, vars?: Record<string, unknown>): string {
  const i = (LANGS as readonly string[]).indexOf(lang.slice(0, 2)), said = own(lang, text, (i >= 0 && DICT[text]?.[i]) || text)
  return vars ? said.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(vars[k] ?? '')) : said
}
export interface P { lang: string; t: (text: string, vars?: Record<string, unknown>) => string; many: (text: string, n: number, vars?: Record<string, unknown>) => string }
export function useP(): P {
  const { i18n } = useTranslation(), lang = i18n?.language || 'en'
  return useMemo(() => ({ lang, t: (text, vars) => peopleT(lang, text, vars), many: (text, n, vars) => manyOf(peopleT(lang, text), n, lang, vars) }), [lang])
}
/** Of the ten characters of a day. */
export const dayText = (d: string, lang: string): string => { const n = isoDay(d); return n === null ? '' : shortDay(n, lang) }
export const spanDays = (a: string, b: string, lang: string): string => { const x = isoDay(a), y = isoDay(b); return x === null || y === null ? '' : spanText(x, y, lang) }
