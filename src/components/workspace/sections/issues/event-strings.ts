// ─── Words of what a file changed in an issue ───────────────────────────────
// Apart from ./bcf-strings, because the history, the lists and the paper use them.
// Rows: en|es|ca|fr|de|it|pt|ja|zh|th.

import { own } from '../../../../lib/workspace/theirs/words'
import { useTranslation } from 'react-i18next'
import { wordOf, type Event, type Issue } from '../../../../lib/workspace/issues/model'
import { LANGS } from '../projects/strings'

const SHEET = `
{{who}}, in the file {{file}},|{{who}}, en el archivo {{file}},|{{who}}, al fitxer {{file}},|{{who}}, dans le fichier {{file}},|{{who}}, in der Datei {{file}},|{{who}}, nel file {{file}},|{{who}}, no ficheiro {{file}},|{{who}}（ファイル {{file}}）|{{who}}（文件 {{file}}）|{{who}} (ในไฟล์ {{file}})
The file {{file}}|El archivo {{file}}|El fitxer {{file}}|Le fichier {{file}}|Die Datei {{file}}|Il file {{file}}|O ficheiro {{file}}|ファイル {{file}}|文件 {{file}}|ไฟล์ {{file}}
changed the title. Before: “{{text}}”|cambió el título. Antes: «{{text}}»|va canviar el títol. Abans: «{{text}}»|a changé le titre. Avant : « {{text}} »|hat den Titel geändert. Vorher: „{{text}}“|ha cambiato il titolo. Prima: «{{text}}»|mudou o título. Antes: «{{text}}»|がタイトルを変更しました。変更前：「{{text}}」|更改了标题。原来是：“{{text}}”|เปลี่ยนชื่อเรื่อง ก่อนหน้านี้: “{{text}}”
changed the description. Before: “{{text}}”|cambió la descripción. Antes: «{{text}}»|va canviar la descripció. Abans: «{{text}}»|a changé la description. Avant : « {{text}} »|hat die Beschreibung geändert. Vorher: „{{text}}“|ha cambiato la descrizione. Prima: «{{text}}»|mudou a descrição. Antes: «{{text}}»|が説明を変更しました。変更前：「{{text}}」|更改了描述。原来是：“{{text}}”|เปลี่ยนคำอธิบาย ก่อนหน้านี้: “{{text}}”
wrote the title at the same time as {{who}}, who had put: “{{text}}”|escribió el título a la vez que {{who}}, que había puesto: «{{text}}»|va escriure el títol alhora que {{who}}, que havia posat: «{{text}}»|a écrit le titre en même temps que {{who}}, qui avait mis : « {{text}} »|hat den Titel gleichzeitig mit {{who}} geschrieben. Dort stand: „{{text}}“|ha scritto il titolo insieme a {{who}}, che aveva messo: «{{text}}»|escreveu o título ao mesmo tempo que {{who}}, que tinha posto: «{{text}}»|が{{who}}と同時にタイトルを書きました。{{who}}の文：「{{text}}」|与{{who}}同时写了标题。{{who}}写的是：“{{text}}”|เขียนชื่อพร้อมกับ {{who}} ซึ่งเขียนไว้ว่า “{{text}}”
wrote the description at the same time as {{who}}, who had put: “{{text}}”|escribió la descripción a la vez que {{who}}, que había puesto: «{{text}}»|va escriure la descripció alhora que {{who}}, que havia posat: «{{text}}»|a écrit la description en même temps que {{who}}, qui avait mis : « {{text}} »|hat die Beschreibung gleichzeitig mit {{who}} geschrieben. Dort stand: „{{text}}“|ha scritto la descrizione insieme a {{who}}, che aveva messo: «{{text}}»|escreveu a descrição ao mesmo tempo que {{who}}, que tinha posto: «{{text}}»|が{{who}}と同時に説明を書きました。{{who}}の文：「{{text}}」|与{{who}}同时写了描述。{{who}}写的是：“{{text}}”|เขียนคำอธิบายพร้อมกับ {{who}} ซึ่งเขียนไว้ว่า “{{text}}”
wrote the description|escribió la descripción|va escriure la descripció|a écrit la description|hat die Beschreibung geschrieben|ha scritto la descrizione|escreveu a descrição|が説明を書きました|写了描述|เขียนคำอธิบาย
Put it back|Volver a ponerlo|Tornar-lo a posar|Le remettre|Wiederherstellen|Rimettilo|Repor|元に戻す|恢复原文|นำข้อความเดิมกลับมา
in the file: {{word}}|en el archivo: {{word}}|al fitxer: {{word}}|dans le fichier : {{word}}|in der Datei: {{word}}|nel file: {{word}}|no ficheiro: {{word}}|ファイルでは：{{word}}|文件中为：{{word}}|ในไฟล์: {{word}}
`
export const DICT: Record<string, string[]> = Object.fromEntries(SHEET.trim().split('\n').map((line) => { const [en, ...rest] = line.split('|'); return [en, rest] }))
export type Say = (text: string, vars?: Record<string, unknown>) => string
export const eventWords = (lang: string): Say => (text, vars) => (own(lang, text, DICT[text]?.[(LANGS as readonly string[]).indexOf(lang.slice(0, 2))] || text)).replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(vars?.[k] ?? ''))
export const useE = (): Say => { const { i18n } = useTranslation(); return eventWords(i18n?.language || 'en') }

/** Who did it: of what came in a file, who the file names, or the file. */
export const eventWho = (b: Say, e: Event): string => (!e.file ? e.by : e.by ? b('{{who}}, in the file {{file}},', { who: e.by, file: e.file }) : b('The file {{file}}', { file: e.file }))
const other = (e: Event): boolean => e.of!.trim().toLowerCase() !== e.by.trim().toLowerCase()
/** What took the place of a title or a description; null of any other thing. */
export const textChange = (b: Say, e: Event): string | null => (e.of && e.was && other(e) && e.what === 'title' ? b('wrote the title at the same time as {{who}}, who had put: “{{text}}”', { who: e.of, text: e.was }) : e.of && e.was && other(e) && e.what === 'description' ? b('wrote the description at the same time as {{who}}, who had put: “{{text}}”', { who: e.of, text: e.was }) : e.what === 'title' ? b('changed the title. Before: “{{text}}”', { text: e.was ?? '' }) : e.what !== 'description' ? null : e.was ? b('changed the description. Before: “{{text}}”', { text: e.was }) : b('wrote the description'))
/** The word of the file beside ours: "To do · in the file: Rejected". */
export const withWord = (b: Say, ours: string, i: Pick<Issue, 'theirs' | 'status' | 'priority'>, what: 'status' | 'priority'): string => { const word = wordOf(i, what); return word ? `${ours} · ${b('in the file: {{word}}', { word })}` : ours }
