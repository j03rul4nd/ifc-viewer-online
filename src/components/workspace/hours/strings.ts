// ─── Words of the hours ───────────────────────────────────────────────────────
// The key is the English text. Rows: en|es|ca|fr|de|it|pt|ja|zh|th, short, as
// a foreman says it. strings.test.ts looks at every row.

import { own } from '../../../lib/workspace/theirs/words'
import { fill } from '../../../lib/workspace/fill'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

const LANGS = ['es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th']

const SHEET = `
Team|Equipo|Equip|Équipe|Team|Squadra|Equipa|チーム|团队|ทีม
People|Personas|Persones|Personnes|Personen|Persone|Pessoas|メンバー|人员|บุคคล
Hours|Horas|Hores|Heures|Stunden|Ore|Horas|時間|工时|ชั่วโมง
{{n}} h|{{n}} h|{{n}} h|{{n}} h|{{n}} h|{{n}} h|{{n}} h|{{n}} 時間|{{n}} 小时|{{n}} ชม.
Person|Persona|Persona|Personne|Person|Persona|Pessoa|人|人员|บุคคล
Me|Yo|Jo|Moi|Ich|Io|Eu|自分|我|ฉัน
Another person|Otra persona|Una altra persona|Une autre personne|Weitere Person|Un’altra persona|Outra pessoa|ほかの人|其他人|คนอื่น
Another person…|Otra persona…|Una altra persona…|Une autre personne…|Weitere Person…|Un’altra persona…|Outra pessoa…|ほかの人…|其他人…|คนอื่น…
Name and surname|Nombre y apellido|Nom i cognom|Prénom et nom|Vor- und Nachname|Nome e cognome|Nome e apelido|氏名|姓名|ชื่อและนามสกุล
That name is already in the list. If it is somebody else, write the surname too.|Ese nombre ya está en la lista. Si es otra persona, escribe también el apellido.|Aquest nom ja és a la llista. Si és una altra persona, escriu també el cognom.|Ce nom est déjà dans la liste. S’il s’agit de quelqu’un d’autre, écrivez aussi son nom de famille.|Dieser Name steht schon in der Liste. Ist es jemand anderes, schreiben Sie auch den Nachnamen.|Quel nome è già nell’elenco. Se è un’altra persona, scrivi anche il cognome.|Esse nome já está na lista. Se for outra pessoa, escreva também o apelido.|その名前はもう一覧にあります。別の人なら、姓も書いてください。|这个名字已在列表中。如果是另一个人，请把姓也写上。|ชื่อนี้มีอยู่ในรายการแล้ว ถ้าเป็นคนอื่น ให้เขียนนามสกุลด้วย
Company|Empresa|Empresa|Entreprise|Firma|Azienda|Empresa|会社|公司|บริษัท
Your team|Tu equipo|El teu equip|Votre équipe|Ihr Team|La tua squadra|A sua equipa|自社のチーム|您的团队|ทีมของคุณ
{{who}} is of {{firm}}.|{{who}} es de {{firm}}.|{{who}} és de {{firm}}.|{{who}} travaille chez {{firm}}.|{{who}} gehört zu {{firm}}.|{{who}} è di {{firm}}.|{{who}} é de {{firm}}.|{{who}} は {{firm}} の人です。|{{who}} 属于 {{firm}}。|{{who}} อยู่บริษัท {{firm}}
{{who}} is of your team.|{{who}} es de tu equipo.|{{who}} és del teu equip.|{{who}} fait partie de votre équipe.|{{who}} gehört zu Ihrem Team.|{{who}} è della tua squadra.|{{who}} é da sua equipa.|{{who}} は自社のチームの人です。|{{who}} 属于您的团队。|{{who}} อยู่ในทีมของคุณ
Add|Añadir|Afegeix|Ajouter|Hinzufügen|Aggiungi|Adicionar|追加|添加|เพิ่ม
Week|Semana|Setmana|Semaine|Woche|Settimana|Semana|週|周|สัปดาห์
The week before|La semana anterior|La setmana anterior|La semaine précédente|Die Woche davor|La settimana prima|A semana anterior|前の週|上一周|สัปดาห์ก่อนหน้า
The week after|La semana siguiente|La setmana següent|La semaine suivante|Die Woche danach|La settimana dopo|A semana seguinte|次の週|下一周|สัปดาห์ถัดไป
This week|Esta semana|Aquesta setmana|Cette semaine|Diese Woche|Questa settimana|Esta semana|今週|本周|สัปดาห์นี้
Last week|La semana pasada|La setmana passada|La semaine dernière|Letzte Woche|La settimana scorsa|A semana passada|先週|上周|สัปดาห์ที่แล้ว
This month|Este mes|Aquest mes|Ce mois-ci|Dieser Monat|Questo mese|Este mês|今月|本月|เดือนนี้
Last month|El mes pasado|El mes passat|Le mois dernier|Letzter Monat|Il mese scorso|O mês passado|先月|上个月|เดือนที่แล้ว
Between two days|Entre dos días|Entre dos dies|Entre deux jours|Zwischen zwei Tagen|Tra due giorni|Entre dois dias|日付を指定|两个日期之间|ระหว่างสองวัน
Write your name, and your week will be here.|Escribe tu nombre y aquí estará tu semana.|Escriu el teu nom i aquí hi haurà la teva setmana.|Écrivez votre nom et votre semaine sera ici.|Schreiben Sie Ihren Namen, dann steht hier Ihre Woche.|Scrivi il tuo nome e qui ci sarà la tua settimana.|Escreva o seu nome e aqui estará a sua semana.|名前を書くと、ここに自分の週が出ます。|写上您的名字，这里就会显示您的一周。|เขียนชื่อของคุณ แล้วสัปดาห์ของคุณจะอยู่ที่นี่
You have no hours last week.|La semana pasada no tienes horas.|La setmana passada no tens hores.|Vous n’avez pas d’heures la semaine dernière.|In der letzten Woche haben Sie keine Stunden.|La settimana scorsa non hai ore.|Na semana passada não tem horas.|先週の時間がまだありません。|您上周没有工时。|สัปดาห์ที่แล้วคุณยังไม่มีชั่วโมง
Go to last week|Ir a la semana pasada|Anar a la setmana passada|Aller à la semaine dernière|Zur letzten Woche|Vai alla settimana scorsa|Ir para a semana passada|先週へ|前往上周|ไปที่สัปดาห์ที่แล้ว
The same as last week|Lo mismo que la semana pasada|El mateix que la setmana passada|Comme la semaine dernière|Wie letzte Woche|Come la settimana scorsa|O mesmo que na semana passada|先週と同じ|与上周相同|เหมือนสัปดาห์ที่แล้ว
{{n}}, as last week. Look at them.|{{n}}, como la semana pasada. Míralas.|{{n}}, com la setmana passada. Mira-les.|{{n}}, comme la semaine dernière. Vérifiez-les.|{{n}}, wie letzte Woche. Bitte prüfen Sie sie.|{{n}}, come la settimana scorsa. Controllale.|{{n}}, como na semana passada. Confira-as.|先週と同じ {{n}} を入れました。確かめてください。|已填入 {{n}}，与上周相同。请核对。|ใส่ {{n}} เหมือนสัปดาห์ที่แล้ว โปรดตรวจดู
Finished tasks that were not copied: {{n}}.|Tareas terminadas que no se han copiado: {{n}}.|Tasques acabades que no s’han copiat: {{n}}.|Tâches finies qui n’ont pas été copiées : {{n}}.|Fertige Aufgaben, die nicht übernommen wurden: {{n}}.|Attività finite che non sono state copiate: {{n}}.|Tarefas terminadas que não foram copiadas: {{n}}.|完了していて写さなかった作業：{{n}}。|未复制的已完成任务：{{n}}。|งานที่เสร็จแล้วและไม่ได้คัดลอก: {{n}}
What|Qué|Què|Quoi|Was|Che cosa|O quê|内容|内容|อะไร
Total|Total|Total|Total|Summe|Totale|Total|合計|合计|รวม
Choose what the hours are of.|Elige de qué son las horas.|Tria de què són les hores.|Choisissez à quoi correspondent les heures.|Wählen Sie, wofür die Stunden sind.|Scegli di che cosa sono le ore.|Escolha de que são as horas.|何の時間かを選びます。|请选择工时用在哪里。|เลือกว่าเป็นชั่วโมงของอะไร
Another project or task|Otro proyecto o tarea|Un altre projecte o tasca|Un autre projet ou une autre tâche|Weiteres Projekt oder weitere Aufgabe|Un altro progetto o attività|Outro projeto ou tarefa|ほかのプロジェクトか作業|其他项目或任务|โครงการหรืองานอื่น
Project|Proyecto|Projecte|Projet|Projekt|Progetto|Projeto|プロジェクト|项目|โครงการ
Of no project|Sin proyecto|Sense projecte|Sans projet|Ohne Projekt|Senza progetto|Sem projeto|プロジェクトなし|无项目|ไม่มีโครงการ
Choose…|Elige…|Tria…|Choisissez…|Wählen Sie…|Scegli…|Escolha…|選ぶ…|请选择…|เลือก…
Task|Tarea|Tasca|Tâche|Aufgabe|Attività|Tarefa|作業|任务|งาน
Task, if you want|Tarea, si quieres|Tasca, si vols|Tâche, si vous voulez|Aufgabe, wenn Sie möchten|Attività, se vuoi|Tarefa, se quiser|作業（なくてもよい）|任务（可不选）|งาน ถ้าต้องการ
Without a task|Sin tarea|Sense tasca|Sans tâche|Ohne Aufgabe|Senza attività|Sem tarefa|作業なし|无任务|ไม่มีงาน
With them now|Lo que tiene ahora|El que té ara|En cours chez cette personne|Jetzt bei dieser Person|Quello che ha adesso|O que tem agora|今の担当|目前负责|งานที่ถืออยู่ตอนนี้
Of others, or of nobody|De otros o de nadie|D’altres o de ningú|À d’autres, ou à personne|Von anderen oder von niemandem|Di altri, o di nessuno|De outros ou de ninguém|ほかの人の分、担当なし|他人的或无人负责|ของคนอื่น หรือไม่มีใครรับ
Finished|Terminado|Acabat|Fini|Fertig|Finito|Terminado|完了したもの|已完成|เสร็จแล้ว
A task|Una tarea|Una tasca|Une tâche|Eine Aufgabe|Un’attività|Uma tarefa|作業|一项任务|งานหนึ่ง
A task that is not here any more|Una tarea que ya no está|Una tasca que ja no hi és|Une tâche qui n’est plus là|Eine Aufgabe, die es hier nicht mehr gibt|Un’attività che non c’è più|Uma tarefa que já não está aqui|もうここにない作業|已不在此处的任务|งานที่ไม่อยู่ที่นี่แล้ว
{{task}}, that is not here any more|{{task}}, que ya no está|{{task}}, que ja no hi és|{{task}}, qui n’est plus là|{{task}}, nicht mehr hier|{{task}}, che non c’è più|{{task}}, que já não está aqui|{{task}}（もうここにありません）|{{task}}（已不在此处）|{{task}} ซึ่งไม่อยู่ที่นี่แล้ว
{{day}}: {{n}}, and it was {{was}}.|{{day}}: {{n}}. Antes eran {{was}}.|{{day}}: {{n}}. Abans eren {{was}}.|{{day}} : {{n}}. C’était {{was}}.|{{day}}: {{n}}. Vorher waren es {{was}}.|{{day}}: {{n}}. Prima erano {{was}}.|{{day}}: {{n}}. Antes eram {{was}}.|{{day}}：{{n}}。前は {{was}} でした。|{{day}}：{{n}}，原为 {{was}}。|{{day}}: {{n}} เดิม {{was}}
{{day}} would have {{n}}: a day has 24.|{{day}} tendría {{n}}: un día tiene 24.|{{day}} tindria {{n}}: un dia en té 24.|{{day}} aurait {{n}} : un jour en a 24.|{{day}} hätte {{n}}: Ein Tag hat 24.|{{day}} avrebbe {{n}}: un giorno ne ha 24.|{{day}} teria {{n}}: um dia tem 24.|{{day}} が {{n}} になります。一日は 24 時間です。|{{day}} 将有 {{n}}：一天只有 24 小时。|{{day}} จะมี {{n}} แต่หนึ่งวันมี 24 ชั่วโมง
A day has 24 hours.|Un día tiene 24 horas.|Un dia té 24 hores.|Un jour a 24 heures.|Ein Tag hat 24 Stunden.|Un giorno ha 24 ore.|Um dia tem 24 horas.|一日は 24 時間です。|一天只有 24 小时。|หนึ่งวันมี 24 ชั่วโมง
Meanwhile it was changed to {{n}} h in another window. Leave the cell to put yours, or press Esc.|Mientras tanto se ha cambiado a {{n}} h en otra ventana. Sal de la casilla para poner las tuyas, o pulsa Esc.|Mentrestant s’ha canviat a {{n}} h en una altra finestra. Surt de la casella per posar les teves, o prem Esc.|Entre-temps, une autre fenêtre a mis {{n}} h. Quittez la case pour mettre les vôtres, ou appuyez sur Échap.|Inzwischen wurde es in einem anderen Fenster auf {{n}} Std. geändert. Verlassen Sie das Feld, um Ihre Zahl einzutragen, oder drücken Sie Esc.|Nel frattempo un’altra finestra ha messo {{n}} h. Esci dalla casella per mettere le tue, o premi Esc.|Entretanto foi alterado para {{n}} h noutra janela. Saia da célula para pôr as suas, ou prima Esc.|その間に別のウィンドウで {{n}} 時間に変更されました。自分の数字にするにはセルから出ます。やめるには Esc を押します。|与此同时，另一个窗口已改为 {{n}} 小时。离开单元格即写入您的数字，或按 Esc 取消。|ระหว่างนั้นมีการเปลี่ยนเป็น {{n}} ชม. ในอีกหน้าต่างหนึ่ง ออกจากช่องเพื่อใส่ของคุณ หรือกด Esc
More than a day has|Más de lo que tiene un día|Més del que té un dia|Plus qu’un jour n’en a|Mehr, als ein Tag hat|Più di quante ne ha un giorno|Mais do que tem um dia|一日の時間を超えています|超过一天的时间|เกินเวลาในหนึ่งวัน
In quarters of an hour: 1.25, 1.5 or 1.75.|En cuartos de hora: 1,25, 1,5 o 1,75.|En quarts d’hora: 1,25, 1,5 o 1,75.|En quarts d’heure : 1,25, 1,5 ou 1,75.|In Viertelstunden: 1,25, 1,5 oder 1,75.|In quarti d’ora: 1,25, 1,5 o 1,75.|Em quartos de hora: 1,25, 1,5 ou 1,75.|15 分単位で書きます：1.25、1.5、1.75。|以一刻钟为单位：1.25、1.5 或 1.75。|เป็นช่วงละ 15 นาที: 1.25, 1.5 หรือ 1.75
Write only the hours, like 1.5 or 1:30.|Escribe solo las horas, como 1,5 o 1:30.|Escriu només les hores, com 1,5 o 1:30.|Écrivez seulement les heures, comme 1,5 ou 1:30.|Schreiben Sie nur die Stunden, zum Beispiel 1,5 oder 1:30.|Scrivi solo le ore, come 1,5 o 1:30.|Escreva só as horas, como 1,5 ou 1:30.|時間だけを書きます。例：1.5 か 1:30。|只写小时数，如 1.5 或 1:30。|เขียนเฉพาะชั่วโมง เช่น 1.5 หรือ 1:30
That day has not come yet.|Ese día no ha llegado todavía.|Aquest dia encara no ha arribat.|Ce jour n’est pas encore arrivé.|Dieser Tag ist noch nicht gekommen.|Quel giorno non è ancora arrivato.|Esse dia ainda não chegou.|その日はまだ来ていません。|那一天还没到。|ยังไม่ถึงวันนั้น
Write a name first.|Escribe antes un nombre.|Escriu abans un nom.|Écrivez d’abord un nom.|Schreiben Sie zuerst einen Namen.|Scrivi prima un nome.|Escreva primeiro um nome.|先に名前を書いてください。|请先写名字。|เขียนชื่อก่อน
It was not saved: this browser has no room left.|No se ha guardado: a este navegador no le queda sitio.|No s’ha desat: a aquest navegador no li queda lloc.|Rien n’a été enregistré : ce navigateur n’a plus de place.|Nicht gespeichert: Dieser Browser hat keinen Platz mehr.|Non è stato salvato: questo browser non ha più spazio.|Não foi guardado: este navegador não tem mais espaço.|保存できませんでした。このブラウザーに空きがありません。|没有保存：此浏览器已没有空间。|ไม่ได้บันทึก: เบราว์เซอร์นี้ไม่มีที่ว่างแล้ว
Note for {{day}}, {{what}}|Nota del {{day}}, {{what}}|Nota del {{day}}, {{what}}|Note pour {{day}}, {{what}}|Notiz zu {{day}}, {{what}}|Nota per {{day}}, {{what}}|Nota de {{day}}, {{what}}|{{day}}、{{what}} のメモ|{{day}}、{{what}} 的备注|หมายเหตุของ {{day}}, {{what}}
The note is saved.|La nota está guardada.|La nota està desada.|La note est enregistrée.|Die Notiz ist gespeichert.|La nota è salvata.|A nota está guardada.|メモを保存しました。|备注已保存。|บันทึกหมายเหตุแล้ว
See the totals|Ver los totales|Veure els totals|Voir les totaux|Summen ansehen|Vedi i totali|Ver os totais|合計を見る|查看合计|ดูยอดรวม
Back to the week|Volver a la semana|Tornar a la setmana|Revenir à la semaine|Zurück zur Woche|Torna alla settimana|Voltar à semana|週に戻る|返回本周视图|กลับไปที่สัปดาห์
The hours could not be read|No se han podido leer las horas|No s’han pogut llegir les hores|Les heures n’ont pas pu être lues|Die Stunden konnten nicht gelesen werden|Non è stato possibile leggere le ore|Não foi possível ler as horas|時間を読み込めませんでした|无法读取工时|อ่านชั่วโมงไม่ได้
Nothing is lost. Load the page again.|No se ha perdido nada. Vuelve a cargar la página.|No s’ha perdut res. Torna a carregar la pàgina.|Rien n’est perdu. Rechargez la page.|Es ist nichts verloren. Laden Sie die Seite neu.|Non si è perso niente. Ricarica la pagina.|Nada se perdeu. Volte a carregar a página.|何も失われていません。ページを読み込み直してください。|没有丢失任何内容。请重新加载页面。|ไม่มีอะไรหายไป โหลดหน้านี้ใหม่
This is not the legal record of the working day.|Esto no es el registro legal de la jornada.|Això no és el registre legal de la jornada.|Ceci n’est pas le registre légal du temps de travail.|Dies ist nicht die gesetzliche Arbeitszeiterfassung.|Questo non è il registro legale dell’orario di lavoro.|Isto não é o registo legal do horário de trabalho.|これは法律上の勤務時間の記録ではありません。|这不是法定的考勤记录。|นี่ไม่ใช่บันทึกเวลาทำงานตามกฎหมาย
Whoever shares a project with you sees the hours booked in it.|Quien comparte un proyecto contigo ve las horas imputadas en él.|Qui comparteix un projecte amb tu veu les hores imputades en ell.|Les personnes qui partagent un projet avec vous voient les heures saisies dans ce projet.|Wer ein Projekt mit Ihnen teilt, sieht die dort gebuchten Stunden.|Chi condivide un progetto con te vede le ore registrate in quel progetto.|Quem partilha um projeto consigo vê as horas registadas nele.|プロジェクトを共有している人には、そこに入れた時間が見えます。|与您共享项目的人能看到该项目中登记的工时。|ผู้ที่ใช้โครงการร่วมกับคุณจะเห็นชั่วโมงที่ลงไว้ในโครงการนั้น
Planned|Previstas|Previstes|Prévues|Geplant|Previste|Previstas|予定|计划|ที่วางแผนไว้
“Planned” counts only the tasks with hours in these days.|«Previstas» solo cuenta las tareas con horas en estos días.|«Previstes» només compta les tasques amb hores en aquests dies.|« Prévues » ne compte que les tâches avec des heures sur ces jours.|„Geplant“ zählt nur Aufgaben mit Stunden in diesen Tagen.|«Previste» conta solo le attività con ore in questi giorni.|«Previstas» conta só as tarefas com horas nestes dias.|「予定」は、この期間に時間が記入されたタスクだけを数えます。|“计划”只计算这些天内有工时的任务。|“ที่วางแผนไว้” นับเฉพาะงานที่มีชั่วโมงในช่วงวันเหล่านี้
Booked|Imputadas|Imputades|Saisies|Gebucht|Registrate|Registadas|記入済み|已登记|ที่ลงไว้
Effective|Efectivas|Efectives|Effectives|Erledigt|Effettive|Efetivas|有効|有效|ที่ได้ผล
Done twice|Hechas dos veces|Fetes dues vegades|Faites deux fois|Doppelt gemacht|Fatte due volte|Feitas duas vezes|やり直し|返工|ทำซ้ำ
In progress|En curso|En curs|En cours|In Arbeit|In corso|Em curso|進行中|进行中|กำลังทำ
What somebody said that these tasks need, each one whole and once.|Lo que alguien dijo que necesitan estas tareas: cada una entera y una sola vez.|El que algú va dir que necessiten aquestes tasques: cada una sencera i un sol cop.|Ce que quelqu’un a estimé pour ces tâches : chacune entière et une seule fois.|Was laut Angabe für diese Aufgaben nötig ist: jede ganz und nur einmal.|Quanto qualcuno ha detto che serve per queste attività: ognuna intera e una volta sola.|O que alguém disse que estas tarefas precisam: cada uma inteira e uma só vez.|これらの作業に必要だとだれかが書いた時間です。作業ごとに全体を一度だけ数えます。|有人为这些任务估计的工时：每项任务按整体只计一次。|เวลาที่มีคนบอกไว้ว่างานเหล่านี้ต้องใช้ แต่ละงานนับทั้งหมดและนับครั้งเดียว
What each person says they worked.|Lo que cada persona dice que ha trabajado.|El que cada persona diu que ha treballat.|Ce que chaque personne dit avoir travaillé.|Was jede Person nach eigener Angabe gearbeitet hat.|Quanto ogni persona dice di aver lavorato.|O que cada pessoa diz que trabalhou.|それぞれの人が働いたと書いた時間です。|每个人自己填写的工作时间。|เวลาที่แต่ละคนบอกว่าได้ทำงาน
called done, and the last version still has it|dada por hecha, y sigue en la última versión|donada per feta, i continua a l’última versió|marquée comme faite, et encore dans la dernière version|als erledigt markiert und noch in der letzten Version|segnata come fatta, ed è ancora nell’ultima versione|dada por feita, e continua na última versão|完了にしたのに、最新版にまだ残っています|标为已完成，但最新版本中仍然存在|ทำเครื่องหมายว่าเสร็จแล้ว แต่ยังอยู่ในรุ่นล่าสุด
Of what is booked, what went into tasks that are finished.|De lo imputado, lo que fue a tareas que están terminadas.|Del que s’ha imputat, el que va anar a tasques que estan acabades.|Parmi les heures saisies, celles des tâches finies.|Von den gebuchten Stunden die für Aufgaben, die fertig sind.|Di quelle registrate, quelle per attività finite.|Das registadas, as que foram para tarefas terminadas.|記入した時間のうち、完了した作業に使った分です。|已登记工时中，用于已完成任务的部分。|จากที่ลงไว้ ส่วนที่ใช้กับงานที่เสร็จแล้ว
Booked after a finished task was opened again.|Imputadas después de que una tarea terminada se volviera a abrir.|Imputades després que una tasca acabada es tornés a obrir.|Saisies après la réouverture d’une tâche finie.|Gebucht, nachdem eine fertige Aufgabe wieder geöffnet wurde.|Registrate dopo che un’attività finita è stata riaperta.|Registadas depois de uma tarefa terminada voltar a ser aberta.|完了した作業がもう一度開かれたあとに記入した時間です。|已完成的任务重新打开之后登记的工时。|ลงไว้หลังจากงานที่เสร็จแล้วถูกเปิดอีกครั้ง
In tasks that are not finished yet: it cannot be said how they will end.|En tareas sin terminar: todavía no se sabe cómo acabarán.|En tasques sense acabar: encara no se sap com acabaran.|Dans des tâches pas encore finies : on ne sait pas encore comment elles se termineront.|In Aufgaben, die noch nicht fertig sind: Wie sie enden, lässt sich noch nicht sagen.|In attività non ancora finite: non si sa ancora come andranno.|Em tarefas por terminar: ainda não se sabe como vão acabar.|まだ終わっていない作業の時間です。結果はまだ分かりません。|用于尚未完成的任务：结果还不能确定。|ในงานที่ยังไม่เสร็จ ยังบอกไม่ได้ว่าจะจบอย่างไร
In a project and in no task, or in one that was deleted.|En un proyecto y en ninguna tarea, o en una que se borró.|En un projecte i en cap tasca, o en una que es va esborrar.|Dans un projet sans tâche, ou dans une tâche supprimée.|In einem Projekt ohne Aufgabe oder in einer gelöschten Aufgabe.|In un progetto e in nessuna attività, o in una che è stata eliminata.|Num projeto e em nenhuma tarefa, ou numa que foi apagada.|プロジェクトだけで作業のない分、または削除された作業の分です。|只归入项目而没有任务，或任务已被删除。|ลงในโครงการโดยไม่มีงาน หรือในงานที่ถูกลบไปแล้ว
Tasks that nobody said how long they take: {{n}}.|Tareas de las que nadie ha dicho cuánto llevan: {{n}}.|Tasques de les quals ningú ha dit quant porten: {{n}}.|Tâches dont personne n’a dit la durée : {{n}}.|Aufgaben, zu denen niemand die Dauer angegeben hat: {{n}}.|Attività di cui nessuno ha detto quanto richiedono: {{n}}.|Tarefas de que ninguém disse quanto demoram: {{n}}.|かかる時間がだれにも書かれていない作業：{{n}}。|无人估计所需时间的任务：{{n}}。|งานที่ไม่มีใครบอกว่าใช้เวลาเท่าไร: {{n}}
booked in these days: {{n}}|imputadas en estos días: {{n}}|imputades en aquests dies: {{n}}|saisies ces jours-là : {{n}}|an diesen Tagen gebucht: {{n}}|registrate in questi giorni: {{n}}|registadas nestes dias: {{n}}|この期間の記入：{{n}}|这些天登记：{{n}}|ลงไว้ในช่วงนี้: {{n}}
written by {{who}}|lo escribió {{who}}|ho va escriure {{who}}|écrit par {{who}}|eingetragen von {{who}}|scritto da {{who}}|escrito por {{who}}|記入者：{{who}}|由 {{who}} 填写|เขียนโดย {{who}}
The week of {{who}}, {{day}}|La semana de {{who}}, {{day}}|La setmana de {{who}}, {{day}}|La semaine de {{who}}, {{day}}|Die Woche von {{who}}, {{day}}|La settimana di {{who}}, {{day}}|A semana de {{who}}, {{day}}|{{who}} の週、{{day}}|{{who}} 的一周，{{day}}|สัปดาห์ของ {{who}}, {{day}}
Show more ({{n}})|Ver más ({{n}})|Veure’n més ({{n}})|Voir plus ({{n}})|Mehr anzeigen ({{n}})|Mostra altri ({{n}})|Ver mais ({{n}})|さらに表示（{{n}}）|显示更多（{{n}}）|แสดงเพิ่ม ({{n}})
Nobody has booked hours yet|Nadie ha imputado horas todavía|Ningú ha imputat hores encara|Personne n’a encore saisi d’heures|Noch hat niemand Stunden gebucht|Nessuno ha ancora registrato ore|Ainda ninguém registou horas|まだだれも時間を記入していません|还没有人登记工时|ยังไม่มีใครลงชั่วโมง
Write the hours of this week|Apuntar las horas de esta semana|Apuntar les hores d’aquesta setmana|Saisir les heures de cette semaine|Stunden dieser Woche eintragen|Scrivere le ore di questa settimana|Escrever as horas desta semana|今週の時間を書く|填写本周工时|เขียนชั่วโมงของสัปดาห์นี้
Days|Días|Dies|Jours|Tage|Giorni|Dias|期間|日期|ช่วงวัน
From|Desde|Des de|Du|Von|Dal|De|開始日|从|ตั้งแต่
To|Hasta|Fins a|Au|Bis|Al|Até|終了日|到|ถึง
By|Por|Per|Par|Nach|Per|Por|分け方|按|แยกตาม
All|Todo|Tot|Tout|Alles|Tutto|Tudo|すべて|全部|ทั้งหมด
No hours in these days.|No hay horas en estos días.|No hi ha hores en aquests dies.|Aucune heure ces jours-là.|Keine Stunden an diesen Tagen.|Nessuna ora in questi giorni.|Não há horas nestes dias.|この期間の時間はありません。|这些天没有工时。|ไม่มีชั่วโมงในช่วงนี้
No hours in these days: {{who}}.|Sin horas en estos días: {{who}}.|Sense hores en aquests dies: {{who}}.|Pas d’heures ces jours-là : {{who}}.|Keine Stunden an diesen Tagen: {{who}}.|Senza ore in questi giorni: {{who}}.|Sem horas nestes dias: {{who}}.|この期間に時間がない人：{{who}}。|这些天没有工时：{{who}}。|ไม่มีชั่วโมงในช่วงนี้: {{who}}
Take it to Excel|Llevarlo a Excel|Portar-ho a Excel|Exporter vers Excel|Nach Excel ausgeben|Portalo in Excel|Levar para o Excel|Excel に出す|导出到 Excel|ส่งไปที่ Excel
Day|Día|Dia|Jour|Tag|Giorno|Dia|日|日期|วัน
What they became|En qué acabaron|En què van acabar|Ce qu’elles sont devenues|Was daraus wurde|Che cosa sono diventate|Em que acabaram|結果|结果|ผลที่ได้
Note|Nota|Nota|Note|Notiz|Nota|Nota|メモ|备注|หมายเหตุ
Written by|Lo escribió|Ho va escriure|Écrit par|Eingetragen von|Scritto da|Escrito por|記入者|填写人|เขียนโดย
How long did it take?|¿Cuánto has tardado?|Quant has trigat?|Combien de temps cela a-t-il pris ?|Wie lange hat es gedauert?|Quanto ci hai messo?|Quanto tempo demorou?|どれくらいかかりましたか？|花了多长时间？|ใช้เวลานานเท่าไร
How long did it take in all?|¿Cuánto has tardado en total?|Quant has trigat en total?|Combien de temps cela a-t-il pris en tout ?|Wie lange hat es insgesamt gedauert?|Quanto ci hai messo in tutto?|Quanto tempo demorou ao todo?|全部でどれくらいかかりましたか？|总共花了多长时间？|ใช้เวลาทั้งหมดเท่าไร
You already have {{n}} in it.|Ya tienes {{n}} apuntadas.|Ja hi tens {{n}} apuntades.|Vous avez déjà saisi {{n}}.|{{n}} haben Sie schon eingetragen.|Hai già scritto {{n}}.|Já tem {{n}} registadas.|すでに {{n}} 記入しています。|您已登记 {{n}}。|คุณลงไว้แล้ว {{n}}
How long did it take {{who}}?|¿Cuánto ha tardado {{who}}?|Quant ha trigat {{who}}?|Combien de temps cela a-t-il pris à {{who}} ?|Wie lange hat {{who}} gebraucht?|Quanto ci ha messo {{who}}?|Quanto tempo demorou {{who}}?|{{who}}さんはどれくらいかかりましたか？|{{who}} 花了多长时间？|{{who}} ใช้เวลานานเท่าไร
How long did it take {{who}} in all?|¿Cuánto ha tardado {{who}} en total?|Quant ha trigat {{who}} en total?|Combien de temps cela a-t-il pris à {{who}} en tout ?|Wie lange hat {{who}} insgesamt gebraucht?|Quanto ci ha messo {{who}} in tutto?|Quanto tempo demorou {{who}} ao todo?|{{who}}さんは全部でどれくらいかかりましたか？|{{who}} 总共花了多长时间？|{{who}} ใช้เวลาทั้งหมดเท่าไร
Booked so far: {{n}}.|Imputadas hasta ahora: {{n}}.|Imputades fins ara: {{n}}.|Déjà saisies : {{n}}.|Bisher eingetragen: {{n}}.|Registrate finora: {{n}}.|Registadas até agora: {{n}}.|これまでの記入：{{n}}。|目前已登记：{{n}}。|ลงไว้แล้ว: {{n}}
“{{title}}”: {{n}} today, of {{who}}.|«{{title}}»: {{n}} hoy, de {{who}}.|«{{title}}»: {{n}} avui, de {{who}}.|« {{title}} » : {{n}} aujourd’hui, pour {{who}}.|„{{title}}“: heute {{n}}, von {{who}}.|«{{title}}»: {{n}} oggi, di {{who}}.|«{{title}}»: {{n}} hoje, de {{who}}.|「{{title}}」：今日{{n}}、{{who}}さん。|“{{title}}”：今天 {{n}}，{{who}}。|“{{title}}”: วันนี้ {{n}} ของ {{who}}
planned|previstas|previstes|prévues|geplant|previste|previstas|予定|计划|ที่วางแผนไว้
as {{n}} similar ones|como {{n}} parecidas|com {{n}} de semblants|comme {{n}} similaires|wie {{n}} ähnliche|come {{n}} simili|como {{n}} parecidas|似た {{n}} 件と同じ|与 {{n}} 项类似任务相同|เหมือน {{n}} งานที่คล้ายกัน
Another|Otra cantidad|Una altra quantitat|Autre durée|Andere Dauer|Un’altra durata|Outra quantidade|ほかの時間|其他时长|เวลาอื่น
Save|Guardar|Desa|Enregistrer|Speichern|Salva|Guardar|保存|保存|บันทึก
“{{title}}”: {{n}} today.|«{{title}}»: {{n}} hoy.|«{{title}}»: {{n}} avui.|« {{title}} » : {{n}} aujourd’hui.|„{{title}}“: {{n}} heute.|«{{title}}»: {{n}} oggi.|«{{title}}»: {{n}} hoje.|「{{title}}」：今日 {{n}}。|“{{title}}”：今天 {{n}}。|“{{title}}”: วันนี้ {{n}}
{{n}} are already in it. To take some off, open the week.|Ya hay {{n}} apuntadas. Para quitar alguna, abre la semana.|Ja n’hi ha {{n}} apuntades. Per treure’n alguna, obre la setmana.|{{n}} sont déjà saisies. Pour en enlever, ouvrez la semaine.|{{n}} sind schon eingetragen. Um etwas abzuziehen, öffnen Sie die Woche.|{{n}} sono già scritte. Per toglierne, apri la settimana.|Já há {{n}} registadas. Para tirar alguma, abra a semana.|すでに {{n}} 記入しています。減らすには週を開いてください。|已登记 {{n}}。要减少，请打开本周。|ลงไว้แล้ว {{n}} ถ้าจะลด ให้เปิดสัปดาห์
It does not fit in one day. Put it by days.|No cabe en un día. Repártelo por días.|No cap en un dia. Reparteix-ho per dies.|Cela ne tient pas dans une journée. Répartissez-le par jours.|Das passt nicht in einen Tag. Verteilen Sie es auf Tage.|Non ci sta in un giorno. Dividilo per giorni.|Não cabe num dia. Reparta por dias.|一日に収まりません。日ごとに分けてください。|一天放不下。请按天分开填写。|ไม่พอในหนึ่งวัน ให้แบ่งเป็นวัน
It does not fit in today, with what you already have. Put it by days.|No cabe en hoy, con lo que ya tienes. Repártelo por días.|No cap en avui, amb el que ja tens. Reparteix-ho per dies.|Cela ne tient pas aujourd’hui, avec ce que vous avez déjà. Répartissez-le par jours.|Mit dem, was heute schon eingetragen ist, passt es nicht. Verteilen Sie es auf Tage.|Non ci sta in oggi, con quello che hai già. Dividilo per giorni.|Não cabe em hoje, com o que já tem. Reparta por dias.|今日すでに記入した分があるため収まりません。日ごとに分けてください。|加上今天已有的工时就放不下了。请按天分开填写。|วันนี้มีลงไว้แล้วจึงไม่พอ ให้แบ่งเป็นวัน
Open the week|Abrir la semana|Obrir la setmana|Ouvrir la semaine|Woche öffnen|Apri la settimana|Abrir a semana|週を開く|打开本周|เปิดสัปดาห์
`

export const DICT: Record<string, string[]> = Object.fromEntries(SHEET.trim().split('\n').map((line) => { const [en, ...rest] = line.split('|'); return [en, rest] }))
export type Ht = (text: string, vars?: Record<string, unknown>) => string
export function hoursT(lang: string, text: string, vars?: Record<string, unknown>): string {
  const i = LANGS.indexOf(lang.slice(0, 2)), t = own(lang, text, (i >= 0 && DICT[text]?.[i]) || text)
  return fill(t, vars, lang)
}
/** `const h = useH()` follows the language of the app. */
export function useH(): Ht {
  const { i18n } = useTranslation(), lang = i18n?.language || 'en'
  return useCallback((text, vars) => hoursT(lang, text, vars), [lang])
}
