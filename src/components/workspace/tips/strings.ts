// ─── Words of the tips ──────────────────────────────────────────────────────
// The key is the English text. Rows: en|es|ca|fr|de|it|pt|ja|zh|th.

import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

const LANGS = ['es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th']

const SHEET = `
There are two versions now. You can see what changed from one to the other.|Ya hay dos versiones. Puedes ver qué ha cambiado de una a otra.|Ja hi ha dues versions. Pots veure què ha canviat de l’una a l’altra.|Il y a maintenant deux versions. Vous pouvez voir ce qui a changé de l’une à l’autre.|Jetzt gibt es zwei Versionen. Sie können sehen, was sich von einer zur anderen geändert hat.|Ora ci sono due versioni. Puoi vedere che cosa è cambiato dall’una all’altra.|Já há duas versões. Você pode ver o que mudou de uma para a outra.|版が2つになりました。何が変わったかを見られます。|现在有两个版本了。可以查看从一个到另一个有什么变化。|ตอนนี้มีสองเวอร์ชันแล้ว ดูได้ว่าอะไรเปลี่ยนไปจากเวอร์ชันหนึ่งถึงอีกเวอร์ชัน
See what changed|Ver qué ha cambiado|Veure què ha canviat|Voir ce qui a changé|Änderungen ansehen|Vedi che cosa è cambiato|Ver o que mudou|変更を見る|查看变化|ดูสิ่งที่เปลี่ยน
Next time, drop the file anywhere on this page. You are asked if it is not clear which model it is of.|La próxima vez, suelta el archivo en cualquier parte de esta página. Si no está claro de qué modelo es, se te pregunta.|La pròxima vegada, deixa anar el fitxer en qualsevol lloc d’aquesta pàgina. Si no és clar de quin model és, se’t pregunta.|La prochaine fois, déposez le fichier n’importe où sur cette page. Si l’on ne sait pas de quelle maquette il s’agit, on vous le demande.|Legen Sie die Datei beim nächsten Mal irgendwo auf dieser Seite ab. Ist nicht klar, zu welchem Modell sie gehört, werden Sie gefragt.|La prossima volta, trascina il file in qualsiasi punto di questa pagina. Se non è chiaro di quale modello è, ti viene chiesto.|Da próxima vez, largue o ficheiro em qualquer lugar desta página. Se não for claro de que modelo é, pergunta-se.|次からは、このページのどこにでもファイルをドロップできます。どのモデルか分からないときは確認します。|下次把文件拖到本页任意位置即可。如果看不出属于哪个模型，会询问您。|ครั้งหน้า วางไฟล์ตรงไหนก็ได้ในหน้านี้ ถ้าไม่ชัดว่าเป็นของโมเดลใด ระบบจะถาม
{{name}} has something to do now. In Team, one press copies the message for them.|{{name}} ya tiene algo que hacer. En Equipo, con pulsar una vez se copia su mensaje.|{{name}} ja té alguna cosa a fer. A Equip, amb una premuda es copia el seu missatge.|{{name}} a maintenant quelque chose à faire. Dans Équipe, une pression copie son message.|{{name}} hat jetzt etwas zu tun. Unter „Team“ kopieren Sie die Nachricht dafür mit einem Klick.|{{name}} ora ha qualcosa da fare. In Team, con una pressione si copia il suo messaggio.|{{name}} já tem algo para fazer. Em Equipe, com um toque copia-se a mensagem.|{{name}}さんにやることができました。「チーム」でボタンを1回押すと、伝えるメッセージをコピーできます。|{{name}} 现在有事要做了。在“团队”里按一下即可复制给对方的消息。|{{name}} มีงานต้องทำแล้ว ในหน้า “ทีม” กดครั้งเดียวก็คัดลอกข้อความถึงเขาได้
Go to Team|Ir a Equipo|Anar a Equip|Aller à Équipe|Zu „Team“|Vai a Team|Ir para Equipe|「チーム」へ|前往“团队”|ไปที่ “ทีม”
Close and do not say it again|Cerrar y no repetirlo|Tancar i no repetir-ho|Fermer et ne plus le dire|Schließen und nicht wiederholen|Chiudi e non ripeterlo|Fechar e não repetir|閉じて、もう表示しない|关闭，不再提示|ปิดและไม่ต้องบอกอีก
`

export const DICT: Record<string, string[]> = Object.fromEntries(SHEET.trim().split('\n').map((line) => { const [en, ...rest] = line.split('|'); return [en, rest] }))
export function tipT(lang: string, text: string, vars?: Record<string, unknown>): string {
  const i = LANGS.indexOf(lang.slice(0, 2)), t = (i >= 0 && DICT[text]?.[i]) || text
  return vars ? t.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(vars[k] ?? '')) : t
}
export function useTip(): (text: string, vars?: Record<string, unknown>) => string { const { i18n } = useTranslation(), lang = i18n?.language || 'en'; return useCallback((text, vars) => tipT(lang, text, vars), [lang]) }
