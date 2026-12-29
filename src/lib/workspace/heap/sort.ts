// ─── What a file is ──────────────────────────────────────────────────────────
// By what it has inside. Its name is only asked when what is inside does not say
// it: a CSV and a letter are both text. A PDF is a PDF: nobody here says that it
// is a plan, because it can be a contract.

import { isSitePhoto } from '../../evidence/attach'
import { isScanFile } from '../../evidence/scan'
import type { IdsWrong } from '../../ids/ids-open'
import type { Thing } from './gather'
import { entriesOf, insideOf } from './zip'

/** `drawing`: DXF, DWG or SVG. `packed`: a compressed model. `zip`: closed, and it is said why. */
export type Kind = 'model' | 'photo' | 'picture' | 'pdf' | 'drawing' | 'table' | 'rules' | 'issues' | 'video' | 'scan' | 'document' | 'packed' | 'zip' | 'unknown'
export interface Sorted { kind: Kind; /** For what looks at the type and not at the name. */ type?: string; /** It is called a file of rules, or it wants to be one, and it cannot be used. */ wrong?: IdsWrong }

export const HEAD = 64 * 1024
/** Longer than this it is not read to know if its rules are right. */
const MOST_RULES = 32 * 1024 ** 2
const ext = (n: string): string => /\.([a-z0-9]{1,8})$/i.exec(n)?.[1].toLowerCase() ?? ''
const WRITTEN = /^(doc|docx|docm|odt|rtf|txt|md|html?|xml|json|ya?ml|ppt|pptx|odp|msg|eml|pages|rvt|rfa|rte|nwd|nwc|nwf|skp|3dm|pln|pla|dgn|gltf|glb|obj|stp|step|ifcxml|log|ini|cfg)$/, TABLE = /^(xlsx?|xlsm|xlsb|csv|tsv|ods)$/
const at = (b: Uint8Array, o: number, s: string): boolean => { for (let i = 0; i < s.length; i++) if (b[o + i] !== s.charCodeAt(i)) return false; return true }
const isText = (b: Uint8Array): boolean => b.length > 0 && !b.subarray(0, 4096).includes(0)

async function rulesIn(t: Thing): Promise<IdsWrong | undefined> {
  if (t.size > MOST_RULES) return { why: 'unknown' }
  const { openIds } = await import('../../ids/ids-open'), r = openIds(new Uint8Array(await (await t.open()).arrayBuffer()))
  if (r.ok) return undefined
  const { ok: _, ...wrong } = r
  return wrong
}

/** Throws `Damaged` when it had to be opened and could not. */
export async function sortOf(t: Thing): Promise<Sorted> {
  if (t.closed) return { kind: 'zip' }
  const b = await t.head(HEAD), e = ext(t.name)
  if (!b.length) return { kind: 'unknown' }
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { kind: 'photo', type: 'image/jpeg' }
  const png = at(b, 0, '\x89PNG'), webp = at(b, 0, 'RIFF') && at(b, 8, 'WEBP')
  // A screenshot has no camera inside, and it is nobody's visit.
  if (png || webp) { const type = png ? 'image/png' : 'image/webp'; return { kind: await isSitePhoto(new File([await t.open()], t.name, { type })) ? 'photo' : 'picture', type } }
  if (at(b, 4, 'ftyp')) return /^(hei[cfmsx]|hev[cmsx]|mif1|msf1)/.test(String.fromCharCode(...b.subarray(8, 12))) ? { kind: 'photo', type: 'image/heic' } : at(b, 8, 'avi') ? { kind: 'picture', type: 'image/avif' } : { kind: 'video' }
  if (at(b, 0, 'GIF8') || at(b, 0, 'II*\0') || at(b, 0, 'MM\0*') || (at(b, 0, 'BM') && e === 'bmp')) return { kind: 'picture' }
  if (at(b, 0, '\x1a\x45\xdf\xa3') || (at(b, 0, 'RIFF') && at(b, 8, 'AVI ')) || /^(insv|360|mov|mpe?g|wmv)$/.test(e)) return { kind: 'video' }
  if (at(b, 0, 'LASF') || at(b, 0, 'ASTM-E57') || at(b, 0, 'ply\n') || at(b, 0, 'ply\r') || (isScanFile(t) && isText(b))) return { kind: 'scan' }
  if (at(b, 0, 'AC10') || at(b, 0, 'AutoCAD Binary DXF')) return { kind: 'drawing' }
  if (at(b, 0, 'PK\x03\x04')) {
    if (e === 'ifczip') return { kind: 'packed' }
    const l = await entriesOf(await t.open()), is = l && insideOf(l)
    if (is === 'document') return { kind: TABLE.test(e) ? 'table' : 'document' }
    return { kind: is ?? (l?.length === 1 && /\.ifc$/i.test(l[0].name) ? 'packed' : 'unknown') }
  }
  const text = new TextDecoder().decode(b).replace(/^\uFEFF/, '').trimStart()
  if (new TextDecoder().decode(b.subarray(0, 1024)).includes('%PDF-')) return { kind: 'pdf', type: 'application/pdf' }
  // The same first line has every STEP file, of a screw too.
  if (text.startsWith('ISO-10303-21')) return { kind: e === 'ifc' || /FILE_SCHEMA\s*\(\s*\(\s*'\s*IFC/i.test(text) ? 'model' : 'document' }
  if (e === 'ids' || /<(?:[\w.-]+:)?ids[\s>]/.test(text.slice(0, 4096))) { const wrong = await rulesIn(t); return { kind: 'rules', ...(wrong ? { wrong } : {}) } }
  if (/^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*|<!DOCTYPE svg[^>]*>\s*)*<svg[\s>]/i.test(text)) return { kind: 'drawing' }
  if (e === 'dxf' && isText(b)) return { kind: 'drawing' }
  // The documents of before: Word, Excel, Outlook and Revit begin the same.
  const old = at(b, 0, '\xd0\xcf\x11\xe0')
  if (!old && !isText(b) && !/^(nwd|nwc|nwf|skp|3dm|pln|pla|dgn|glb|pages|rte|txt|csv|tsv|xml)$/.test(e)) return { kind: 'unknown' }
  return { kind: TABLE.test(e) ? 'table' : WRITTEN.test(e) ? 'document' : 'unknown' }
}
