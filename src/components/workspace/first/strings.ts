// ─── Words of the first minute ───────────────────────────────────────────────
// The key is the English text. Rows: en|es|ca|fr|de|it|pt|ja|zh|th.
// strings.test.ts looks at every row.

import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

const LANGS = ['es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th']

const SHEET = `
This is how it looks with a building in it.|Así se ve con un edificio dentro.|Així es veu amb un edifici a dins.|Voici ce que l’on voit avec un bâtiment.|So sieht es mit einem Gebäude aus.|Ecco come appare con un edificio.|É assim que fica com um edifício.|建物を入れるとこう見えます。|放入一栋建筑后就是这样。|เมื่อมีอาคารแล้วจะเห็นแบบนี้
Opening the example…|Abriendo el ejemplo…|Obrint l’exemple…|Ouverture de l’exemple…|Das Beispiel wird geöffnet…|Apertura dell’esempio…|A abrir o exemplo…|例を開いています…|正在打开示例…|กำลังเปิดตัวอย่าง…
One does not meet it|Una no lo cumple|Una no ho compleix|Une seule ne la respecte pas|Eine erfüllt es nicht|Una non la rispetta|Uma não cumpre|1 件が満たしていません|有 1 个不满足|มี 1 รายการไม่ผ่าน
All meet it|Todo lo cumple|Tot ho compleix|Tout est conforme|Alles erfüllt es|Tutto la rispetta|Tudo cumpre|すべて満たしています|全部满足|ผ่านทั้งหมด
`

export const DICT: Record<string, string[]> = Object.fromEntries(SHEET.trim().split('\n').map((line) => { const [en, ...rest] = line.split('|'); return [en, rest] }))
export type Pt = (text: string, vars?: Record<string, unknown>) => string
export function firstT(lang: string, text: string, vars?: Record<string, unknown>): string {
  const i = LANGS.indexOf(lang.slice(0, 2)), t = (i >= 0 && DICT[text]?.[i]) || text
  return vars ? t.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(vars[k] ?? '')) : t
}
/** `const p = useP()` follows the language of the app. */
export function useP(): Pt {
  const { i18n } = useTranslation(), lang = i18n?.language || 'en'
  return useCallback((text, vars) => firstT(lang, text, vars), [lang])
}
