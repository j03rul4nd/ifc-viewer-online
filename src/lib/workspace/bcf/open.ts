// The zip of a BCF, opened: the issues whose text is cut in half are left out
// before anything is read of them. Read by halves, what is missing in one would
// look like somebody had emptied it there.

import { strFromU8, unzipSync, zipSync } from 'fflate'
import type { BcfTopic } from '../../../types'
import { keepOf, type Kept, type Whole } from './kept'

const NAMED = /(^|\/)markup\.bcf$/i, ENDS = /<\/(?:[\w.-]+:)?Markup\s*>/, TOPIC = /<\/(?:[\w.-]+:)?Topic\s*>|<(?:[\w.-]+:)?Topic\b[^<>]*\/>/
/** The folders of the issues whose text does not get to its end. One that is only badly closed inside is read as before. */
export function brokenIn(files: Readonly<Record<string, Uint8Array>>): string[] {
  return Object.entries(files).flatMap(([p, b]) => { if (!NAMED.test(p) || !p.includes('/')) return []; const s = strFromU8(b); return ENDS.test(s) && TOPIC.test(s) ? [] : [p.slice(0, p.indexOf('/'))] })
}

export interface Opened { topics: BcfTopic[]; version: string; kept: { kept: Kept[]; whole: Whole | null } | null; /** Folders of the ones that are damaged: nothing of them came in. */ broken: string[] }
export async function openBcf(buffer: ArrayBuffer, parse: (b: ArrayBuffer) => { topics: BcfTopic[]; version: string }, print: (b: Uint8Array) => Promise<string>): Promise<Opened> {
  const all = unzipSync(new Uint8Array(buffer)), broken = brokenIn(all), off = new Set(broken)
  const files = off.size ? Object.fromEntries(Object.entries(all).filter(([p]) => !off.has(p.split('/')[0]))) : all
  const z = off.size ? zipSync(files, { level: 0 }) : null, { topics, version } = parse(z ? (z.buffer.slice(z.byteOffset, z.byteOffset + z.byteLength) as ArrayBuffer) : buffer)
  // What came is worth having even if it cannot be kept as it was: then it is said.
  return { topics, version, broken, kept: await keepOf(files, topics, print).catch(() => null) }
}
