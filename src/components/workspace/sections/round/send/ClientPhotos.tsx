// Photos of the site for the page of the client (docs/MEETING_AND_CLIENT.md, B): the
// person chooses them, three at the most. What goes is a copy with its covers painted
// and without what the camera wrote; one that cannot be prepared does not go.

import { useEffect, useMemo, useRef, useState } from 'react'
import { coversNow } from '../../../../../lib/evidence/covered'
import { whenOf } from '../../../../../lib/evidence/facts'
import { copyToGive } from '../../../../../lib/evidence/share'
import { fileOf, isBare, useEvidence } from '../../../../../lib/evidence/store'
import type { Proof } from '../../../../../lib/evidence/types'
import { day } from '../../../../../lib/workspace/round-send/strings'
import Thumb from '../../site/Thumb'
import { useS } from './strings'

export const MOST_PHOTOS = 3
const LAST = 12, PX = 1200
const at = (p: Proof): string => whenOf(p)?.value ?? ''
const asUrl = (b: Blob): Promise<string> => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(r.error); r.readAsDataURL(b) })

export interface SitePhotos { /** The last ones, and the chosen ones. */ list: Proof[]; ready: Array<{ src: string; at: string }>; making: boolean; failed: boolean }
export function useSitePhotos(projectId: string, chosen: readonly string[]): SitePhotos {
  const all = useEvidence(projectId), [made, setMade] = useState<Readonly<Record<string, string | null>>>({}), asked = useRef(new Set<string>()), live = useRef(true)
  useEffect(() => { live.current = true; return () => { live.current = false } }, [])
  const list = useMemo(() => {
    if (all === 'loading') return []
    const l = all.proofs.filter((p) => p.kind === 'photo' && !isBare(p)).sort((a, b) => (at(b) || b.addedAt).localeCompare(at(a) || a.addedAt)), last = l.slice(0, LAST)
    return [...last, ...l.slice(LAST).filter((p) => chosen.includes(p.id))]
  }, [all, chosen])
  const mine = list.filter((p) => chosen.includes(p.id)).sort((a, b) => at(a).localeCompare(at(b)))
  useEffect(() => {
    for (const p of mine) {
      if (asked.current.has(p.id)) continue
      asked.current.add(p.id)
      void (async () => { const hide = (await coversNow(projectId)).get(p.id) ?? [], f = (await fileOf(p.id, 'work')) ?? (await fileOf(p.id, 'original')), copy = f && await copyToGive(f, hide, [], PX); return copy ? asUrl(copy) : null })()
        .catch(() => null).then((src) => { if (live.current) setMade((m) => ({ ...m, [p.id]: src })) })
    }
  }, [projectId, mine.map((p) => p.id).join()]) // eslint-disable-line react-hooks/exhaustive-deps
  return { list, ready: mine.flatMap((p) => (made[p.id] ? [{ src: made[p.id]!, at: at(p) }] : [])), making: mine.some((p) => made[p.id] === undefined), failed: mine.some((p) => made[p.id] === null) }
}

export default function ClientPhotos({ photos, chosen, onChange }: { photos: SitePhotos; chosen: readonly string[]; onChange: (l: string[]) => void }) {
  const { s, lang } = useS(), on = photos.list.filter((p) => chosen.includes(p.id)).map((p) => p.id), full = on.length >= MOST_PHOTOS
  return (
    <>
      <p className="mb-1.5 text-[13px] text-[var(--text-dim)]">{s('Three at the most.')}</p>
      <ul className="grid grid-cols-3 gap-1.5">{photos.list.map((p) => { const mine = on.includes(p.id), d = at(p).slice(0, 10); return (
        <li key={p.id}><label className={`relative block h-[64px] overflow-hidden rounded-[6px] border-2 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--focus-ring)] ${mine ? 'border-[var(--accent)]' : 'border-transparent'} ${full && !mine ? 'opacity-50' : 'cursor-pointer'}`}>
          <Thumb id={p.id} alt="" turn={0} />
          <input type="checkbox" checked={mine} disabled={full && !mine} aria-label={d ? s('Photo of {{day}}', { day: day(d, lang) }) : s('Photo without a day')} onChange={(e) => onChange(e.target.checked ? [...on, p.id] : on.filter((x) => x !== p.id))} className="absolute left-1.5 top-1.5 h-4 w-4 accent-[var(--accent)]" />
        </label></li>) })}</ul>
      {photos.failed && <p role="status" className="mt-1.5 text-[13px] text-[var(--danger)]">{s('One photo could not be prepared, so it does not go.')}</p>}
    </>
  )
}
