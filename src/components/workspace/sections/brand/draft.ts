// What is proposed, before a yes. From a logo that was just dropped, or from the
// look that there is, to change it: one and the other are used in the same way.

import { MAX_NAME, type CompanyBrand } from '../../../../lib/brand/company-brand'
import { coversOf, coverOf } from '../../../../lib/brand/covers/six'
import type { Logo } from '../../../../lib/brand/logo-file'
import { COVERED, type Doc, type Work } from '../../../../lib/brand/look'
import { accentsFrom, INK, nameFrom, workFrom } from '../../../../lib/brand/propose'

export interface Draft {
  name: string; logo?: string; inks: string[]; clear: boolean
  /** The colours that may lead, and which one does. */
  accents: string[]; accent: string
  work: Work; /** Its name did not say it: it is asked. */ guess: boolean
  cover: string; on: Doc[]; workspace: boolean
  took?: { code: number; out: number }; busy?: boolean
}
export function draftOf(logo: Logo, file: string, was: CompanyBrand | null): Draft {
  const busy = logo.ground.was === 'busy', accents = accentsFrom(logo.inks, busy), name = (was?.name || logo.title || nameFrom(file)).slice(0, MAX_NAME), said = workFrom(name), work = was?.look?.work ?? said ?? 'architect'
  return { name, logo: logo.url, inks: logo.inks.map((i) => i.hex), clear: logo.clear, accents, accent: accents[0], work, guess: !was?.look && !said, cover: was?.look ? was.look.cover : coversOf(work)[0], on: was?.look?.on ?? [...COVERED], workspace: was?.look?.workspace ?? true, ...(logo.took ? { took: logo.took } : {}), ...(busy ? { busy } : {}) }
}
/** What there is now: of before there were looks too, with its logo and its colour. */
export function draftFrom(b: CompanyBrand): Draft {
  const work = b.look?.work ?? workFrom(b.name) ?? 'architect', accent = b.accent ?? INK
  return { name: b.name, logo: b.logo, inks: b.look?.inks ?? [], clear: b.look?.clear ?? false, accents: [...new Set([accent, ...(b.look?.inks ?? []), INK])].slice(0, 4), accent, work, guess: !b.look && !workFrom(b.name), cover: b.look ? b.look.cover : coversOf(work)[0], on: b.look?.on ?? [...COVERED], workspace: b.look?.workspace ?? true }
}
/** The next one: its other cover, and then its other colour. */
export function another(d: Draft): Draft {
  const l = coversOf(d.work), k = l.indexOf(d.cover)
  if (k >= 0 && k < l.length - 1) return { ...d, cover: l[k + 1] }
  return { ...d, cover: l[0], accent: d.accents[(d.accents.indexOf(d.accent) + 1) % d.accents.length] }
}
/** With all that was there and is not of the look: its texts, its foot, the letter and the colours of its client pages. */
export const brandOf = (d: Draft, was: CompanyBrand | null): CompanyBrand => ({ ...(was ?? {}), name: d.name.trim(), logo: d.logo, accent: d.accent, look: { inks: d.inks, clear: d.clear, workspace: d.workspace, work: d.work, cover: d.cover ? coverOf(d.cover, d.work) : '', on: d.on } })
