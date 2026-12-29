// The storeys are read in lists and in sentences ("a beam in front of a window,
// in Level 1"), and their name is of the files: whoever opens the example has them
// in their language, in the files too, so that both go on saying the same.

import { sha256Hex } from '../../../certify/canonical'
import { wordIn } from './words'

const NAME = /^(?:Level (-?\d)|Roof)$/
/** A name, in the language. What is not a storey of the example is as it was. */
export function storeyIn(name: string, locale: string): string { const m = NAME.exec(name), w = wordIn(locale); return !m ? name : m[1] ? `${w('floor')} ${m[1]}` : w('roof') }
/** In a JSON they are whole texts. */
export const namedIn = (json: string, locale: string): string => json.replace(/"(Level -?\d|Roof)"/g, (_, n: string) => JSON.stringify(storeyIn(n, locale)))
/** As a text goes in an IFC: outside of the first letters, by their number. */
const inFile = (s: string): string => s.replace(/[^\x20-\x7e]+/g, (x) => `\\X2\\${[...x].map((c) => c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')).join('')}\\X0\\`)

export interface Renamed { file: Blob; /** What it was called by and weighed, and now. */ was: [sha: string, size: number]; now: [sha: string, size: number] }
export async function renamed(file: Blob, locale: string): Promise<Renamed> {
  const old = new Uint8Array(await file.arrayBuffer()), text = new TextDecoder().decode(old).replace(/(=IFCBUILDINGSTOREY\('[^']*',#\d+,')([^']*)'/g, (_, a: string, n: string) => `${a}${inFile(storeyIn(n, locale))}'`), b = new TextEncoder().encode(text)
  const [from, to] = await Promise.all([sha256Hex(old), sha256Hex(b)])
  return { file: new Blob([b as BlobPart]), was: [from, old.length], now: [to, b.length] }
}
/** The files are called by what they say, and in what was worked out with them they are called so. */
export const calledNow = (json: string, l: readonly Renamed[]): string => l.reduce((s, r) => s.split(r.was[0]).join(r.now[0]).replace(new RegExp(`("(?:size|sourceBytes)":)${r.was[1]}(?=[,}])`, 'g'), `$1${r.now[1]}`), json)
