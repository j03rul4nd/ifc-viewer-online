// What is written in a cell, to look for it in the model. A GlobalId is looked
// for as it is, capitals included; anything else, without spaces that nobody sees.

import type { By } from './types'

const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$'
const SHORT = /^[0-3][0-9A-Za-z_$]{21}$/
const LONG = /^\{?([0-9a-f]{8})-?([0-9a-f]{4})-?([0-9a-f]{4})-?([0-9a-f]{4})-?([0-9a-f]{12})(?:-([0-9a-f]{8}))?\}?$/i

/** A GUID in the 22 characters of the IFC. It takes the long form and the UniqueId of Revit, whose last part is mixed into it. Null: it is not one. */
export function shortGuid(text: string): string | null {
  if (text.length === 22) return SHORT.test(text) ? text : null
  if (text.length < 32 || text.length > 47) return null
  const m = LONG.exec(text); if (!m) return null
  let hex = m[1] + m[2] + m[3] + m[4] + m[5]
  if (m[6]) hex = hex.slice(0, 24) + ((parseInt(hex.slice(24), 16) ^ parseInt(m[6], 16)) >>> 0).toString(16).padStart(8, '0')
  // 128 bits: the first two characters are of one byte, and each four of the rest are of three.
  let out = four(parseInt(hex.slice(0, 2), 16), 2)
  for (let i = 2; i < 32; i += 6) out += four(parseInt(hex.slice(i, i + 6), 16), 4)
  return out
}
function four(n: number, chars: number): string { let s = ''; for (let i = 0; i < chars; i++) { s = DIGITS[n & 63] + s; n >>>= 6 } return s }

export const plain = (text: string): string => { const s = text.trim(); return /[^\x21-\x7e]/.test(s) ? s.normalize('NFC').replace(/\s+/g, ' ') : s }
export const loose = (text: string): string => text.toLowerCase()
/** '' when there is nothing to look for. */
export const keyOf = (by: By, text: string): string => { const s = plain(text); return by === 'guid' ? shortGuid(s) ?? s : s }
