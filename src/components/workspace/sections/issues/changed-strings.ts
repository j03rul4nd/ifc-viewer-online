// ─── Words of a comment that another person changed ─────────────────────────
// Apart from ./bcf-strings, because the list of issues and its paper use them.
// Rows: en|es|ca|fr|de|it|pt|ja|zh|th.

import { own } from '../../../../lib/workspace/theirs/words'
import { useTranslation } from 'react-i18next'
import { LANGS } from '../projects/strings'

const SHEET = `
{{who}} changed it in another program:|{{who}} lo cambió en otro programa:|{{who}} el va canviar en un altre programa:|{{who}} l’a modifié dans un autre logiciel :|{{who}} hat ihn in einem anderen Programm geändert:|{{who}} l’ha modificato in un altro programma:|{{who}} alterou-o noutro programa:|{{who}} が別のソフトで変更しました：|{{who}} 在其他软件中作了修改：|{{who}} แก้ไขในโปรแกรมอื่น:
It was changed in another program:|Se cambió en otro programa:|Es va canviar en un altre programa:|Il a été modifié dans un autre logiciel :|Er wurde in einem anderen Programm geändert:|È stato modificato in un altro programma:|Foi alterado noutro programa:|別のソフトで変更されました：|在其他软件中被修改：|มีการแก้ไขในโปรแกรมอื่น:
These words are of {{who}}, who changed it in another program.|Estas palabras son de {{who}}, que lo cambió en otro programa.|Aquestes paraules són de {{who}}, que el va canviar en un altre programa.|Ces mots sont de {{who}}, qui l’a modifié dans un autre logiciel.|Diese Worte sind von {{who}}, geändert in einem anderen Programm.|Queste parole sono di {{who}}, che l’ha modificato in un altro programma.|Estas palavras são de {{who}}, que o alterou noutro programa.|これは別のソフトで変更した {{who}} の言葉です。|这些文字出自 {{who}}，是在其他软件中修改的。|ข้อความนี้เป็นของ {{who}} ซึ่งแก้ไขในโปรแกรมอื่น
Empty|Vacío|Buit|Vide|Leer|Vuoto|Vazio|空|空|ว่าง
No name|Sin nombre|Sense nom|Sans nom|Ohne Namen|Senza nome|Sem nome|名前なし|无名|ไม่มีชื่อ
`
export const DICT: Record<string, string[]> = Object.fromEntries(SHEET.trim().split('\n').map((line) => { const [en, ...rest] = line.split('|'); return [en, rest] }))
export type Say = (text: string, vars?: Record<string, unknown>) => string
export const changedWords = (lang: string): Say => (text, vars) => (own(lang, text, DICT[text]?.[(LANGS as readonly string[]).indexOf(lang.slice(0, 2))] || text)).replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(vars?.[k] ?? ''))
export const useC = (): Say => { const { i18n } = useTranslation(); return changedWords(i18n?.language || 'en') }
