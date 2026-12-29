// How each language says each act: the words, and nothing of what is done with
// them (./read). Without accents and in small letters. `…` is where the rest
// goes; without it the rest comes after. One sentence, one language.

export type Verb = 'finish' | 'reopen' | 'urgent' | 'label' | 'comment' | 'put' | 'delete' | 'make' | 'invite' | 'plan' | 'send' | 'open' | 'agenda' | 'minutes' | 'message' | 'compare' | 'since'
export interface Verbs extends Record<Verb, string> {
  /** Task · issue · question, as somebody calls them before a number. */ kinds: readonly [string, string, string]
  /** Little words before a thing. */ art: string
  /** Between a thing and who gets it, or its day. */ to: string
  and: string; /** All of them. */ all: string; /** With one of these nothing is done. */ not: string; /** Who writes. */ me: string
  /** A question begins with it. */ asks: string
}
const DONE_ES = '(?:hech[ao]s?|terminad[ao]s?|acabad[ao]s?|cerrad[ao]s?|finalizad[ao]s?|list[ao]s?|resuelt[ao]s?)'
const PLAN = (verbs: string, plan: string): string => `(?:${verbs})\\b.*\\b(?:${plan})$`

export const VERBS: Record<string, Verbs> = {
  es: {
    finish: `(?:marca|marcar|pon|poner|deja|dar?)…(?:como|por) ${DONE_ES} | dar? por ${DONE_ES} | (?:termin|acab|finaliz|complet)(?:a|ar|es|e|o) | cierra | cerrar | cierres | resuelve | resolver | …(?:ya )?(?:esta |estan )?${DONE_ES}`,
    reopen: 'reabre | reabrir | reabras | vuelve a abrir | volver a abrir | (?:marca|marcar)…como (?:pendiente|abiert[ao])',
    urgent: '(?:marca|marcar|pon|poner)…(?:como )?urgentes?', label: '(?:etiqueta|etiquetar)…(?:como|con)>> | (?:pon|poner|anade|anadir)(?: la)? etiqueta <<…(?:a|en)',
    comment: '(?:comenta|comentar|comentes|anade un comentario|escribe un comentario)(?: (?:en|a|sobre))?',
    put: 'da | dale | dar | darle | des | le des | asigna | asignale | asignar | asignes | pasa | pasale | pasar | pases | encarga | encargale | encargar | mueve | mover | muevas | aplaza | aplazar | aplaces | retrasa | retrasar | adelanta | adelantar | pon | poner | pongas | cambia la fecha de | cambia el dia de | cambia',
    delete: 'borra | borrar | borres | elimina | eliminar | elimines | suprime | suprimir', make: '(?:(?:crea|crear|anade|anadir|apunta|apuntar|escribe|haz)(?: una?)?(?: nuev[ao])?|nuev[ao]) KIND(?: para)? | KIND nuev[ao](?: para)?',
    invite: 'invita a | invitar a | invita | invitar', plan: PLAN('cambia|cambiar|sube|subir|baja|bajar|cancela|cancelar|renueva|contrata|contratar|paga|pagar', 'plan(?: anual| mensual)?|suscripcion|tarifa|factura'),
    send: 'envia | enviar | envies | manda | mandar | mandes', open: 'abre | abrir | ve a | ir a', agenda: '(?:prepara|preparar)(?: la)? reunion(?: de)? | orden del dia(?: de)?', minutes: '(?:(?:prepara|preparar|haz|abre) )?(?:el )?acta de(?:l proyecto)?',
    message: 'escribe a | escribir a | mensaje (?:a|para)', compare: 'compara | comparar', since: '(?:que ha cambiado|novedades|cambios)(?: en…)? desde>>',
    kinds: ['tareas?', 'incidencias?|problemas?', 'preguntas?'], art: 'el|la|los|las|lo|al', to: 'a|al|para|el|en|hasta', and: 'y|e', all: 'tod[ao]s?|cada', not: 'no|nunca|sin', me: 'mi', asks: 'que|quien|quienes|cuando|como|donde|cuanto|cuantos|cuanta|cuantas|cual|cuales|por que|hay|puedo|se puede',
  },
  ca: {
    finish: `(?:marca|marcar|posa|deixa)…(?:com a|com|per) (?:fet(?:a|es|s)?|acabad(?:a|es)|acabat|tancad(?:a|es)|tancat) | dona per (?:feta|acabada|tancada) | (?:acab|termin|finalitz|complet)(?:a|ar|is|i) | tanca | tancar | tanquis | resol | resoldre | …(?:ja )?(?:esta |estan )?(?:fet(?:a|es|s)?|acabad(?:a|es)|acabat|tancad(?:a|es)|llest(?:a|es)?)`,
    reopen: 'reobre | reobrir | torna a obrir | tornar a obrir', urgent: '(?:marca|marcar|posa)…(?:com a )?urgents?', label: '(?:etiqueta|etiquetar)…(?:com a|com|amb)>> | (?:posa|posar)(?: l\')? ?etiqueta <<…(?:a|en)',
    comment: '(?:comenta|comentar|escriu un comentari)(?: (?:en|a|sobre))?', put: 'dona | dona-li | donar | donis | assigna | assignar | passa | passar | encarrega | mou | moure | moguis | ajorna | ajornar | avanca | posa | posar | canvia la data de | canvia el dia de | canvia',
    delete: 'esborra | esborrar | esborris | elimina | eliminar | suprimeix | treu', make: '(?:(?:crea|crear|afegeix|afegir|apunta|apuntar|escriu|fes)(?: una?)?(?: nou| nova)?|nou|nova) KIND(?: per a| per)? | KIND nov?[ua](?: per a| per)?',
    invite: 'convida a | convidar a | convida', plan: PLAN('canvia|canviar|puja|baixa|cancela|cancel·la|renova|contracta|paga', 'pla(?: anual| mensual)?|subscripcio|tarifa|factura'),
    send: 'envia | enviar | enviis', open: 'obre | obrir | ves a', agenda: '(?:prepara|preparar)(?: la)? reunio(?: de)? | ordre del dia(?: de)?', minutes: '(?:(?:prepara|fes|obre) )?(?:l\')?acta de', message: 'escriu a | missatge (?:a|per a)', compare: 'compara | comparar', since: '(?:que ha canviat|novetats|canvis)(?: a…)? des (?:de|del|d\')>>',
    kinds: ['tasca|tasques', 'incidenci(?:a|es)|problem(?:a|es)', 'pregunt(?:a|es)'], art: 'el|la|els|les|al|en|na', to: 'a|al|per a|per|el|fins', and: 'i', all: 'tot(?:a|s|es)?|cada', not: 'no|mai|sense', me: 'mi', asks: 'que|qui|quan|com|on|quant|quants|quanta|quantes|quin|quina|quins|quines|per que|hi ha|puc',
  },
  en: {
    finish: '(?:mark|set|put)…(?:as |to )?(?:done|finished|completed?|closed|resolved) | finish | complete | close | resolve | end | …(?:is |are )(?:done|finished|completed?|closed|resolved) | …done',
    reopen: 'reopen | open again | (?:mark|set)…as (?:open|not done|pending)', urgent: '(?:mark|set|make)…(?:as )?urgent', label: '(?:label|tag)…(?:as|with)>> | (?:add|put)(?: the)? (?:label|tag) <<…(?:to|on)',
    comment: '(?:comment|add a comment|write a comment)(?: (?:on|in|to))?', put: 'give | assign | reassign | hand | pass | move | postpone | delay | put off | reschedule | bring forward | set | put | change the (?:date|day|deadline) of | change',
    delete: 'delete | remove | erase', make: '(?:(?:create|add|write|make)(?: an?)?(?: new)?|new) KIND(?: to| for)?', invite: 'invite', plan: PLAN('upgrade|downgrade|cancel|renew|change|pay|buy', 'plan|subscription|billing|invoice|credits'),
    send: 'send | mail | email', open: 'open | go to | show me | show', agenda: '(?:prepare|start)(?: the)? meeting(?: (?:of|for))? | agenda(?: (?:of|for))?', minutes: '(?:(?:prepare|write|open) )?(?:the )?minutes (?:of|for)', message: 'write to | message(?: (?:to|for))?', compare: 'compare', since: '(?:what (?:has )?changed|what\'s new|whats new|changes)(?: in…)? since>>',
    kinds: ['tasks?', 'issues?|problems?', 'questions?'], art: 'the|a|an', to: 'to|for|on|until|by|till', and: 'and', all: 'all|every|each|everything', not: 'not|don\'t|dont|never|without|do not', me: 'me|myself', asks: 'what|who|when|how|where|which|why|is|are|does|do|can|could|did',
  },
  fr: {
    finish: '(?:marque|marquer|mets|mettre)…(?:comme|en) (?:fait(?:es?|s)?|termine(?:es?|s)?|fini(?:es?|s)?|ferme(?:es?|s)?) | termine | terminer | termines | finis | finir | acheve | achever | cloture | cloturer | ferme | fermer | fermes | complete | completer | …(?:est |sont )(?:fait(?:es?|s)?|termine(?:es?|s)?|fini(?:es?|s)?|ferme(?:es?|s)?)',
    reopen: 'rouvre | rouvrir | reouvre | reouvrir', urgent: '(?:marque|marquer|mets)…(?:comme |en )?urgent(?:es?|s)?', label: '(?:etiquette|etiqueter)…(?:comme|avec)>> | (?:mets|ajoute)(?: l\')? ?etiquette <<…(?:a|sur)',
    comment: '(?:commente|commenter|ajoute un commentaire|ecris un commentaire)(?: (?:sur|a|dans))?', put: 'donne | donner | donnes | confie | confier | attribue | attribuer | assigne | assigner | passe | passer | deplace | deplacer | reporte | reporter | repousse | repousser | avance | mets | mettre | change la date de | change',
    delete: 'supprime | supprimer | supprimes | efface | effacer | enleve | retire', make: '(?:(?:cree|creer|ajoute|ajouter|ecris|note|fais)(?: une?)?(?: nouvelle| nouveau)?|nouvelle|nouveau) KIND(?: pour)?', invite: 'invite | inviter', plan: PLAN('change|changer|passe|passer|resilie|resilier|annule|renouvelle|paie|payer', 'forfait|formule|abonnement|facture|plan annuel|plan mensuel'),
    send: 'envoie | envoyer | envoies', open: 'ouvre | ouvrir | va a | aller a', agenda: '(?:prepare|preparer)(?: la)? reunion(?: de)? | ordre du jour(?: de)?', minutes: '(?:(?:prepare|ouvre) )?(?:le )?compte[ -]rendu d[eu]', message: 'ecris a | message (?:a|pour)', compare: 'compare | comparer', since: '(?:qu\'est-ce qui a change|quoi de neuf|changements)(?: dans…)? depuis>>',
    kinds: ['taches?', 'problemes?', 'questions?'], art: 'le|la|les|l|au|aux', to: 'a|au|aux|pour|le|jusqu\'au|chez', and: 'et', all: 'tou(?:t|s|tes|te)|chaque', not: 'ne|n|pas|jamais|sans', me: 'moi', asks: 'que|qu|qui|quand|comment|ou|combien|quel|quelle|quels|quelles|pourquoi|est|peut|puis',
  },
  de: {
    finish: '(?:markiere|markieren|setze)…(?:als|auf) (?:erledigt|fertig|abgeschlossen|geschlossen) | schlie(?:ß|ss)en?…ab | erledige | erledigen | beende | beenden | schlie(?:ß|ss)en? | …(?:ist |sind )(?:erledigt|fertig|abgeschlossen|geschlossen) | …(?:erledigen|abschlie(?:ß|ss)en|beenden|schlie(?:ß|ss)en|erledigt|fertig)',
    reopen: 'offne…(?:wieder|erneut) | (?:wieder|erneut) offnen | …(?:wieder|erneut) offnen', urgent: '(?:markiere|setze)…(?:als |auf )?dringend', label: '(?:etikettiere|kennzeichne|beschrifte)…(?:als|mit)>> | gib…das etikett>> | etikett <<…(?:an|auf)',
    comment: '(?:kommentiere|kommentieren|schreibe einen kommentar)(?: (?:zu|in|bei))?', put: 'weise…zu | gib…ab | gib | geben | weise | ubergib | ubertrage | verschiebe | verschieben | verlege | verlegen | setze | setz | andere das datum von | andere',
    delete: 'losche | loschen | entferne | entfernen | …(?:loschen|entfernen)', make: '(?:(?:erstelle|erstell|schreibe|notiere|lege)(?: eine?n?)?(?: neue[ns]?)?|neue[rs]?) KIND(?: fur)?(?: an(?=:))?', invite: 'lade…ein | einladen | lade', plan: PLAN('wechsle|wechseln|andere|kundige|kundigen|verlangere|bezahle', 'tarif|abo|abonnement|rechnung|jahresplan|monatsplan'),
    send: 'sende | senden | schicke | schick | schicken | versende', open: 'offne | offnen | gehe zu | geh zu | zeige | zeig', agenda: '(?:bereite)(?: die)? besprechung…vor | tagesordnung(?: (?:von|fur))?', minutes: 'protokoll (?:von|fur)', message: 'schreib(?:e)? an | nachricht an', compare: 'vergleiche | vergleichen', since: '(?:was hat sich|anderungen)(?: in…)? seit>>',
    kinds: ['aufgaben?', 'problem(?:e|en)?', 'fragen?'], art: 'der|die|das|den|dem|ein|eine|einen', to: 'an|auf|fur|zu|zum|bis|am|den|der', and: 'und', all: 'alle[nsr]?|jede[nsr]?|alles', not: 'nicht|kein|keine|keinen|nie|niemals|ohne', me: 'mich|mir', asks: 'was|wer|wann|wie|wo|wieviel|wieviele|welche|welcher|welches|warum|ist|sind|kann|gibt|hat',
  },
  it: {
    finish: '(?:segna|segnare|metti)…(?:come|per) (?:fatt[aeio]|finit[aeio]|completat[aeio]|chius[aeio]|terminat[aeio]) | termina | terminare | finisci | finire | completa | completare | chiudi | chiudere | concludi | …(?:e |sono )?(?:gia )?(?:fatt[aeio]|finit[aeio]|completat[aeio]|chius[aeio]|terminat[aeio])',
    reopen: 'riapri | riaprire', urgent: '(?:segna|segnare|metti)…(?:come )?urgent[ei]', label: '(?:etichetta|etichettare)…(?:come|con)>> | (?:metti|aggiungi)(?: l\')? ?etichetta <<…(?:a|su)', comment: '(?:commenta|commentare|scrivi un commento)(?: (?:in|a|su))?',
    put: 'dai | dare | da | assegna | assegnare | passa | passare | affida | affidare | sposta | spostare | rimanda | rimandare | rinvia | rinviare | posticipa | anticipa | metti | cambia la data di | cambia', delete: 'elimina | eliminare | cancella | cancellare | rimuovi', make: '(?:(?:crea|creare|aggiungi|scrivi|annota|fai)(?: una?)?(?: nuov[ao])?|nuov[ao]) KIND(?: per)? | KIND nuov[ao](?: per)?',
    invite: 'invita | invitare', plan: PLAN('cambia|cambiare|passa|disdici|annulla|rinnova|paga', 'piano(?: annuale| mensile)?|abbonamento|tariffa|fattura'), send: 'invia | inviare | manda | mandare | spedisci', open: 'apri | aprire | vai a', agenda: '(?:prepara|preparare)(?: la)? riunione(?: di)? | ordine del giorno(?: di)?', minutes: '(?:(?:prepara|apri) )?(?:il )?verbale di', message: 'scrivi a | messaggio (?:a|per)', compare: 'confronta | confrontare', since: '(?:cosa e cambiato|novita|modifiche)(?: in…)? da(?:l|lla)?>>',
    kinds: ['attivita|compit[oi]', 'problem[ai]', 'domand[ae]'], art: 'il|lo|la|i|gli|le|l|al|alla', to: 'a|al|alla|per|entro|il|ad', and: 'e|ed', all: 'tutt[aeio]|ogni', not: 'non|mai|senza', me: 'me', asks: 'che|cosa|chi|quando|come|dove|quanto|quanti|quante|quale|quali|perche|posso',
  },
  pt: {
    finish: '(?:marca|marcar|marque|poe)…como (?:feit[ao]s?|conclu(?:id|íd)[ao]s?|terminad[ao]s?|fechad[ao]s?) | termina | terminar | termine | conclui | concluir | acaba | acabar | fecha | fechar | feches | termines | completa | completar | resolve | resolver | …(?:ja )?(?:esta |estao )?(?:feit[ao]s?|concluid[ao]s?|terminad[ao]s?|fechad[ao]s?|pront[ao]s?)',
    reopen: 'reabre | reabrir | reabra', urgent: '(?:marca|marcar|marque)…(?:como )?urgentes?', label: '(?:etiqueta|etiquetar)…(?:como|com)>> | (?:poe|adiciona)(?: a)? etiqueta <<…(?:a|em|na)', comment: '(?:comenta|comentar|comente|escreve um comentario)(?: (?:em|na|no|a|sobre))?',
    put: 'da | dar | de | atribui | atribuir | atribua | passa | passar | passe | entrega a | move | mover | mova | adia | adiar | adie | antecipa | poe | muda a data de | muda | mudar', delete: 'apaga | apagar | apague | apagues | elimina | eliminar | exclui | excluir | remove | remover', make: '(?:(?:cria|criar|crie|adiciona|adicionar|anota|escreve|faz)(?: uma?)?(?: nov[ao])?|nov[ao]) KIND(?: para)? | KIND nov[ao](?: para)?',
    invite: 'convida | convidar | convide', plan: PLAN('muda|mudar|cancela|cancelar|renova|paga|pagar|assina', 'plano(?: anual| mensal)?|assinatura|subscricao|tarifa|fatura'), send: 'envia | enviar | envie | manda | mandar', open: 'abre | abrir | abra | vai a | ir para', agenda: '(?:prepara|preparar|prepare)(?: a)? reuniao(?: d[eoa])? | ordem do dia(?: d[eoa])?', minutes: '(?:(?:prepara|abre) )?(?:a )?ata d[eoa]', message: 'escreve a | mensagem (?:a|para)', compare: 'compara | comparar | compare', since: '(?:o que mudou|novidades|alteracoes)(?: em…)? desde>>',
    kinds: ['tarefas?', 'ocorrencias?|problemas?', 'perguntas?'], art: 'o|a|os|as|ao|um|uma', to: 'a|ao|para|ate|em|o|na|no', and: 'e', all: 'tod[ao]s?|cada', not: 'nao|nunca|sem', me: 'mim', asks: 'que|o que|quem|quando|como|onde|quanto|quantos|quantas|qual|quais|por que|posso|ha',
  },
  ja: {
    finish: '…を?(?:完了|終了|終わり)(?:に(?:して|する)|する|して)? | …を(?:閉じる|閉じて|終える|終えて) | …は?(?:完了|終わった|終わりました|済み)(?:です)?', reopen: '…を?(?:再開|未完了に(?:戻す|戻して))(?:する|して)?', urgent: '…を?(?:至急|緊急)に(?:する|して)?', label: '…に>>(?:の)?(?:ラベル|タグ)(?:を)?(?:付ける|付けて|つける|つけて)', comment: '…にコメント(?:する|して)?[:：]?>>',
    put: '…(?:に|を)?(?:移す|移して|渡す|渡して|割り当てる|割り当てて|割り当て|任せる|任せて|変更|変更する|変更して|移動|移動する|移動して|延期|延期する|延期して)', delete: '…を?(?:削除|消去)(?:する|して)? | …を(?:消す|消して)', make: '(?:新しい|新規)KIND', invite: '…を?招待(?:する|して)?', plan: '.*(?:プラン|契約|料金).*(?:変更|解約|支払).*', send: '…を?(?:送信|送付)(?:する|して)? | …を(?:送る|送って)', open: '…を開(?:く|いて)', agenda: '(?:…の)?会議(?:を|の)準備(?:する|して)?', minutes: '…の議事録', message: '…に(?:メッセージ|連絡)', compare: '…を?比較(?:する|して)?', since: '…(?:から|以降)の(?:変更|変化)',
    kinds: ['タスク', '課題|問題', '質問'], art: '', to: 'に|を|へ|まで|までに|は', and: 'と|、', all: 'すべて|全て|全部|みんな', not: 'ていない|しない(?:で)?|ないで|するな', me: '私|自分|わたし', asks: '何|誰|いつ|どこ|どの|なぜ|どう',
  },
  zh: {
    finish: '(?:完成|关闭|结束) | 把…(?:标为|标记为|设为)?(?:已?完成|关闭)(?:了)? | …(?:已完成|做完了|完成了)', reopen: '(?:重新打开|重开) | 把…重新打开', urgent: '把…(?:标为|设为)(?:紧急|加急)', label: '给…(?:加上|加|贴上)>>(?:的)?标签 | 把…标记为>>', comment: '(?:在)?…(?:评论|留言)[:：]?>> | 评论',
    put: '把 | 将 | (?:交给|分配|移动|推迟|延期)', delete: '(?:删除|删掉) | 把…(?:删除|删掉)', make: '(?:新建|创建|添加|新增|新)(?:一个|一项|个)?KIND', invite: '邀请', plan: '.*(?:更改|升级|取消|续费|支付).*(?:套餐|订阅|方案|账单)', send: '(?:发送|寄送|发给) | 把…(?:发送|发给).*', open: '打开', agenda: '准备(?:…的)?会议', minutes: '…的?会议纪要', message: '(?:给…发消息|写给)', compare: '(?:比较|对比)', since: '(?:从|自)…(?:以来|起)(?:的)?(?:变化|变更)',
    kinds: ['任务', '问题', '提问|疑问'], art: '第', to: '移|改|推迟|延期|给|交给|分配给|到|移到|改到|推迟到|延期到|至|改为', and: '和|、|与', all: '所有|全部|每个', not: '不要|别|不|没有?', me: '我|自己', asks: '什么|谁|什么时候|哪里|哪个|怎么|为什么|多少',
  },
  th: {
    finish: '(?:ปิด|จบ|ทำเสร็จ)(?:งาน)? | …(?:เสร็จแล้ว|เสร็จ) | ทำเครื่องหมาย…ว่าเสร็จ(?:แล้ว)?', reopen: '(?:เปิดใหม่|เปิดอีกครั้ง) | เปิด…(?:ใหม่|อีกครั้ง)', urgent: '(?:ตั้ง|ทำเครื่องหมาย)…(?:เป็น|ว่า)(?:ด่วน|เร่งด่วน)', label: 'ติดป้าย…(?:เป็น|ว่า|ด้วย)>>', comment: '(?:แสดงความคิดเห็น|ให้ความเห็น|คอมเมนต์)(?:ใน|ที่)?',
    put: '(?:มอบหมาย|มอบ|ให้|ส่งต่อ|ย้าย|เลื่อน)', delete: '(?:ลบ|ลบทิ้ง)', make: '(?:สร้าง|เพิ่ม)KIND(?:ใหม่)?', invite: 'เชิญ', plan: '(?:เปลี่ยน|ยกเลิก|ต่ออายุ|ชำระ).*(?:แพ็กเกจ|แผนบริการ|การสมัคร|ใบแจ้งหนี้)', send: 'ส่ง', open: 'เปิด', agenda: 'เตรียมประชุม', minutes: 'รายงานการประชุม(?:ของ)?', message: '(?:เขียนถึง|ข้อความถึง)', compare: 'เปรียบเทียบ', since: '(?:มีอะไรเปลี่ยน|การเปลี่ยนแปลง)ตั้งแต่>>',
    kinds: ['งาน', 'ประเด็น|ปัญหา', 'คำถาม'], art: '', to: 'ให้|ไปที่|ไป|เป็น|ถึง|ภายใน|วัน', and: 'และ|กับ', all: 'ทั้งหมด|ทุก', not: 'ไม่|อย่า|ห้าม', me: 'ฉัน|ผม|ดิฉัน', asks: 'อะไร|ใคร|เมื่อไหร่|เมื่อไร|ที่ไหน|อย่างไร|ทำไม|กี่',
  },
}
export const DENSE_LANG: ReadonlySet<string> = new Set(['ja', 'zh', 'th'])
