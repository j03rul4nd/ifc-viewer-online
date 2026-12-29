// Out of the project. Before it goes, what would be left without it, each one a
// tap away; afterwards it can come back while this page is open.

import { useEffect, useMemo, useRef, useState } from 'react'
import { useMap } from '../../../../lib/evidence/store'
import type { Proof } from '../../../../lib/evidence/types'
import { useIssues } from '../../../../lib/workspace/issues/store'
import type { Project } from '../../../../lib/workspace/projects/model'
import Places from '../../attach/Places'
import { useF } from '../../attach/strings'
import { usesOf } from '../../attach/where'
import { wsLocale } from '../../i18n'
import { Quiet } from '../../ui'
import { useS } from './strings'

/** What it was attached to. The issues that have it are said apart, with how they are. */
export function UsedIn({ p, project }: { p: Proof; project: Project }) {
  const { t } = useS(), f = useF(), lang = wsLocale(), map = useMap(project.id)
  const at = useMemo(() => usesOf(p, { project, issues: [], map: map === 'loading' ? null : map, f, lang }).filter((w) => !w.key.startsWith('issue|')), [p, project, map, f, lang])
  return at.length ? <section data-testid="photo-used" className="mt-4 max-w-[720px] text-[14px]"><p>{t('This photo is used here:')}</p><Places project={project} at={at} /></section> : null
}

export default function DeletePhoto({ p, project, onDrop }: { p: Proof; project: Project; onDrop: () => void }) {
  const { t } = useS(), f = useF(), lang = wsLocale(), issues = useIssues(), map = useMap(project.id), [sure, setSure] = useState(false)
  useEffect(() => setSure(false), [p.id])
  // At the end of the page of a phone, what is asked would open under the menu.
  const box = useRef<HTMLElement>(null); useEffect(() => { if (sure) box.current?.scrollIntoView?.({ block: 'nearest' }) }, [sure])
  const uses = useMemo(() => (sure ? usesOf(p, { project, issues: issues ?? [], map: map === 'loading' ? null : map, f, lang }) : []), [sure, p, project, issues, map, f, lang])
  if (!sure) return <div className="mt-3"><button type="button" onClick={() => setSure(true)} className="min-h-[44px] sm:min-h-[28px] px-1 text-[13.5px] text-[var(--accent-text)] hover:underline rounded-[5px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{t('Delete the photo')}</button></div>
  return (
    <section ref={box} data-testid="delete-photo" aria-label={t('Delete the photo')} className="scroll-mb-[calc(80px+env(safe-area-inset-bottom))] md:scroll-mb-4 mt-4 max-w-[720px] text-[14px]">
      {uses.length > 0 && <><p className="font-medium">{t('This photo is used here:')}</p><Places project={project} at={uses} /></>}
      <p className={uses.length ? 'mt-2' : ''}>{t('It goes from this browser with its original. You can undo it until you leave this page.')}{uses.some((w) => /^(issue|task)\|/.test(w.key) && w.to) && ` ${t('The issues and tasks that have it lose it too, and will say that it was deleted.')}`}</p>
      <div className="mt-2 flex flex-wrap gap-3"><Quiet className="!h-[44px] sm:!h-[34px] !text-[var(--danger)]" onClick={onDrop}>{t('Delete the photo')}</Quiet><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => setSure(false)}>{t('Leave it')}</Quiet></div>
    </section>
  )
}
