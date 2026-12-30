// Words of choosing which models something is about. The key is the English text;
// each row lists es, ca, fr, de, it, pt, ja, zh, th. strings.test.ts checks them.

import { own } from '../../../lib/workspace/theirs/words'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { LANGS } from '../sections/projects/strings'

const SHEET = `
About: {{what}}|Sobre: {{what}}|Sobre: {{what}}|Sur : {{what}}|Betrifft: {{what}}|Su: {{what}}|Sobre: {{what}}|対象: {{what}}|涉及：{{what}}|เกี่ยวกับ: {{what}}
Which models|Qué modelos|Quins models|Quelles maquettes|Welche Modelle|Quali modelli|Que modelos|どのモデルか|哪些模型|โมเดลไหน
All the models|Todos los modelos|Tots els models|Toutes les maquettes|Alle Modelle|Tutti i modelli|Todos os modelos|すべてのモデル|所有模型|ทุกโมเดล
No model|Ningún modelo|Cap model|Aucune maquette|Kein Modell|Nessun modello|Nenhum modelo|モデルなし|没有模型|ไม่มีโมเดล
{{n}} of {{m}} models|{{n}} de {{m}} modelos|{{n}} de {{m}} models|{{n}} maquettes sur {{m}}|{{n}} von {{m}} Modellen|{{n}} di {{m}} modelli|{{n}} de {{m}} modelos|{{m}}個中{{n}}個のモデル|{{m}} 个模型中的 {{n}} 个|{{n}} จาก {{m}} โมเดล
Keep these with a name|Guardar estos con un nombre|Desar aquests amb un nom|Garder celles-ci sous un nom|Diese unter einem Namen behalten|Tieni questi con un nome|Guardar estes com um nome|この組み合わせに名前を付ける|给这些模型起个名称保存|เก็บชุดนี้ไว้โดยตั้งชื่อ
Name of the group|Nombre del grupo|Nom del grup|Nom du groupe|Name der Gruppe|Nome del gruppo|Nome do grupo|グループ名|组名|ชื่อกลุ่ม
Keep|Guardar|Desar|Garder|Behalten|Tieni|Guardar|保存|保存|เก็บ
There is one with this name.|Ya hay uno con ese nombre.|Ja n'hi ha un amb aquest nom.|Il y en a déjà un avec ce nom.|Diesen Namen gibt es schon.|Ce n'è già uno con questo nome.|Já há um com esse nome.|同じ名前のグループがあります。|已有同名的组。|มีกลุ่มชื่อนี้แล้ว
It could not be kept: this browser has no room left.|No se ha podido guardar: a este navegador no le queda sitio.|No s'ha pogut desar: a aquest navegador no li queda espai.|Impossible de l'enregistrer : ce navigateur n'a plus de place.|Es konnte nicht gespeichert werden: Dieser Browser hat keinen Platz mehr.|Non si è potuto salvare: questo browser non ha più spazio.|Não foi possível guardar: este navegador não tem mais espaço.|保存できませんでした。このブラウザーに空きがありません。|无法保存：此浏览器已没有空间。|เก็บไม่ได้: เบราว์เซอร์นี้ไม่มีที่ว่างแล้ว
Take the group away: {{name}}|Quitar el grupo: {{name}}|Treure el grup: {{name}}|Retirer le groupe : {{name}}|Gruppe entfernen: {{name}}|Togli il gruppo: {{name}}|Tirar o grupo: {{name}}|グループを削除: {{name}}|删除组：{{name}}|นำกลุ่มออก: {{name}}
The group {{name}} is gone.|El grupo {{name}} ya no está.|El grup {{name}} ja no hi és.|Le groupe {{name}} n'est plus là.|Die Gruppe {{name}} ist weg.|Il gruppo {{name}} non c'è più.|O grupo {{name}} já não está.|グループ{{name}}を削除しました。|组“{{name}}”已删除。|นำกลุ่ม {{name}} ออกแล้ว
Undo|Deshacer|Desfer|Annuler|Rückgängig|Annulla|Anular|元に戻す|撤销|เลิกทำ
{{n}} is not here now|{{n}} no está ahora|{{n}} no hi és ara|{{n}} absente pour le moment|{{n}} ist gerade nicht hier|{{n}} non c'è adesso|{{n}} não está agora|{{n}}個は今ありません|{{n}} 个现在不在|ตอนนี้ไม่มี {{n}}
`

export const DICT: Record<string, string[]> = Object.fromEntries(SHEET.trim().split('\n').map((line) => { const [en, ...rest] = line.split('|'); return [en, rest] }))
export interface GroupWords { lang: string; t: (text: string, vars?: Record<string, unknown>) => string }
export function groupWords(lang: string): GroupWords {
  const i = (LANGS as readonly string[]).indexOf(lang.slice(0, 2))
  return { lang, t: (text, vars) => { const said = own(lang, text, (i >= 0 && DICT[text]?.[i]) || text); return vars ? said.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(vars[k] ?? '')) : said } }
}
export function useG(): GroupWords { const { i18n } = useTranslation(), lang = i18n?.language || 'en'; return useMemo(() => groupWords(lang), [lang]) }
