// ─── Words of the pieces ──────────────────────────────────────────────────────
// docs/CRAFT.md. The key is the English text; each row lists es, ca, fr, de, it,
// pt, ja, zh, th. strings.test.ts checks every row.

import { own } from '../../../lib/workspace/theirs/words'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { LANGS, type Jt } from '../sections/projects/strings'

const SHEET = `
Search|Buscar|Cercar|Rechercher|Suchen|Cerca|Procurar|検索|搜索|ค้นหา
Nothing with that name|Nada con ese nombre|Res amb aquest nom|Rien à ce nom|Nichts mit diesem Namen|Niente con questo nome|Nada com esse nome|その名前のものはありません|没有这个名称的内容|ไม่มีสิ่งที่ชื่อนี้
Clear what is written|Borrar lo escrito|Esborrar el que s’ha escrit|Effacer le texte|Eingabe löschen|Cancella il testo|Apagar o texto|入力を消す|清除输入内容|ล้างข้อความ
This is not a day. Write “{{one}}” or “{{two}}”.|Esto no es un día. Escribe «{{one}}» o «{{two}}».|Això no és un dia. Escriu «{{one}}» o «{{two}}».|Ce n’est pas un jour. Écrivez « {{one}} » ou « {{two}} ».|Das ist kein Tag. Schreiben Sie „{{one}}“ oder „{{two}}“.|Questo non è un giorno. Scrivi «{{one}}» o «{{two}}».|Isto não é um dia. Escreva “{{one}}” ou “{{two}}”.|日付として読めません。「{{one}}」や「{{two}}」のように書いてください。|无法识别为日期。请写“{{one}}”或“{{two}}”。|อ่านเป็นวันที่ไม่ได้ เขียน “{{one}}” หรือ “{{two}}”
From the first to the last|De la primera a la última|De la primera a l’última|De la première à la dernière|Von der ersten bis zur letzten|Dalla prima all’ultima|Da primeira à última|昇順|升序|จากแรกไปท้าย
From the last to the first|De la última a la primera|De l’última a la primera|De la dernière à la première|Von der letzten bis zur ersten|Dall’ultima alla prima|Da última à primeira|降順|降序|จากท้ายไปแรก
`

export const DICT: Record<string, string[]> = Object.fromEntries(SHEET.trim().split('\n').map((line) => { const [en, ...rest] = line.split('|'); return [en, rest] }))
export function kitT(lang: string, text: string, vars?: Record<string, unknown>): string {
  const i = (LANGS as readonly string[]).indexOf(lang.slice(0, 2)), said = own(lang, text, (i >= 0 && DICT[text]?.[i]) || text)
  return vars ? said.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(vars[k] ?? '')) : said
}
/** `const k = useK()` follows the app language; the key is the English text. */
export function useK(): Jt { const { i18n } = useTranslation(), lang = i18n?.language || 'en'; return useCallback((text, vars) => kitT(lang, text, vars), [lang]) }
