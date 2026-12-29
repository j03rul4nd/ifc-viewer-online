// Who a paper goes with: the look of the company, of the project or of its
// client, with its cover, its colour and its texts. A screen that makes papers
// asks for it here, and puts `line` beside its buttons: it is there only when a
// blank of the company's texts has nothing to be filled with.

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useStoredCompanyBrand } from '../../../../hooks/useCompanyBrand'
import { usePlan } from '../../../../hooks/usePlan'
import { brandAllowed, COMPANY_BRAND_EVENT } from '../../../../lib/brand/company-brand'
import { dressOf, textsOf, type Facts } from '../../../../lib/brand/dress'
import { COVERED, type Doc } from '../../../../lib/brand/look'
import { brandFor, loadOwns, OWN_KEY, type Owns } from '../../../../lib/brand/own'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import type { Project } from '../../../../lib/workspace/projects/model'
import type { Brand } from '../pro/pro-reports'
import { useRoundOn } from '../round/on'
import { wsLocale } from '../../i18n'
import Blanks from './Blanks'

export function useOwns(): Owns {
  const [o, set] = useState<Owns>(() => loadOwns())
  useEffect(() => {
    const on = (): void => set(loadOwns()), other = (e: StorageEvent): void => { if (e.key === OWN_KEY) on() }
    addEventListener(COMPANY_BRAND_EVENT, on); addEventListener('storage', other)
    return () => { removeEventListener(COMPANY_BRAND_EVENT, on); removeEventListener('storage', other) }
  }, [])
  return o
}

export interface Paper { brand: Brand; /** Beside the buttons that print it. Null when there is nothing to say. */ line: ReactNode }
const PLAIN: Brand = { studio: '', logo: null }

export function useBrandPaper({ doc, project, version = '', who, day, names = true, photos }: { /** The ones that go in it, and that somebody looked at: one of them may be on the cover. */ photos?: readonly string[]; doc: Doc; /** The person did not take out the names of people: the cover says who made it, and not only the company. */ names?: boolean; project?: Project | null; version?: string; /** Who signs it; the person of this browser when nobody is said. */ who?: string; /** Of the paper (YYYY-MM-DD); today when it is not said. */ day?: string }): Paper {
  const stored = useStoredCompanyBrand(), owns = useOwns(), round = useRoundOn(), plan = usePlan(), lang = wsLocale(), [typed, setTyped] = useState<Record<string, string>>({}), [picture, setPicture] = useState('')
  const may = round || brandAllowed(plan), { brand: b } = useMemo(() => (may ? brandFor(stored, owns, project) : { brand: stored }), [may, stored, owns, project])
  const covered = !!(may && b?.look?.cover && b.look.on.includes(doc) && COVERED.includes(doc)), shown = photos?.join() ?? ''
  useEffect(() => {
    if (!covered || !project) { setPicture(''); return }
    let live = true
    void import('../../../../lib/brand/project-picture').then((m) => m.projectPicture(project, shown ? shown.split(',') : [])).then((x) => { if (live) setPicture(x) }).catch(() => undefined)
    return () => { live = false }
  }, [covered, shown, project])
  return useMemo(() => {
    if (!b) return { brand: PLAIN, line: null }
    const plain: Brand = { studio: b.name, logo: b.logo ?? null }
    if (!may || !b.look) return { brand: plain, line: null }
    const at = day ? new Date(`${day}T12:00:00`) : new Date(), facts: Facts = {
      project: project?.name ?? '', client: project?.client ?? '', version, who: (who ?? loadPerson()).trim(), picture, names, day: String(at.getDate()), maker: stored?.name,
      date: new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long', year: 'numeric' }).format(at),
    }
    const { missing } = textsOf(b, doc, facts, lang), left = textsOf(b, doc, facts, lang, typed).missing
    return { brand: { ...plain, dress: dressOf(b, doc, facts, lang, typed) }, line: missing.length ? <Blanks all={missing} left={left} typed={typed} onType={setTyped} /> : null }
  }, [b, may, stored, project, version, who, day, names, picture, typed, doc, lang])
}
