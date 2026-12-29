// What is typed to find a paper: accents and capitals do not count, and its
// words can be in any order and in any of its texts.

import { fold } from '../search/fuzzy'

export function finder(typed: string): (...texts: Array<string | undefined>) => boolean {
  const words = fold(typed).split(/\s+/).filter(Boolean)
  return (...texts) => { if (!words.length) return true; const all = fold(texts.filter(Boolean).join(' ')); return words.every((w) => all.includes(w)) }
}
/** "Obra.zip/Papeles/2026" as it is read: the ZIP does not say anything. */
export const folderOf = (from?: string): string => (from ?? '').split('/').filter((x) => x && !/\.zip$/i.test(x)).join(' › ')
