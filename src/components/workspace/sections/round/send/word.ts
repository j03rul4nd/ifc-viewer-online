// What one or several elements of a class are called, in the papers for a client.

import { CLASS_ROWS, classText, kindKey } from '../viewer/clash-strings'

export const wordOf = (lang: string) => (c: string, n: number): string => (CLASS_ROWS[kindKey(c)] ? classText(lang, c, n === 1 ? 'label' : 2) : '')
