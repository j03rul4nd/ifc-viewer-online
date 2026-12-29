// The first thing somebody brings to a company: only they have it, and nobody
// else can know that it exists. It is offered where the upload ends and at the
// top of its project, once, and what they answer is kept.

import { useState, useSyncExternalStore } from 'react'
import { usePaidLive } from '../../../../hooks/usePaidQuery'
import type { Project } from '../../../../lib/workspace/projects/model'
import { useTogether } from '../../../../lib/workspace/live/together'
import { shareNow, useSharing } from '../../../../lib/workspace/share/live'
import { Quiet } from '../../ui'
import { ShareWindow } from './ShareLine'
import { useC } from './strings'

const KEY = 'ifc:workspace-share-later:v1', DAY = 864e5, tall = '!h-[44px] sm:!h-[34px]', subs = new Set<() => void>()
const later = (): string[] => { try { const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [] } catch { return [] } }
const putLater = (id: string): void => { try { localStorage.setItem(KEY, JSON.stringify([...later().filter((x) => x !== id), id].slice(-200))) } catch { /* It is offered again. */ } subs.forEach((f) => f()) }

/** It has a building, somebody else could see it, and nobody has been told. While the company shares nothing it does not get old: that is why its page is empty for the others. */
export function useOffered(project: Project | undefined): boolean {
  const live = usePaidLive(), { list, mine } = useSharing(), { people, me } = useTogether(), id = project?.id ?? '', not = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => later().includes(id), () => true)
  if (!live || !project || not || !list || mine[id] || project.example || project.archived || !project.deliveries.length || !people.some((p) => p.id !== me)) return false
  return !list.some((p) => p.id === id) && (!list.length || Date.now() - Date.parse(project.created) < DAY)
}

export default function ShareFirst({ project, className = '' }: { project: Project; className?: string }) {
  const { t } = useC(), offered = useOffered(project), { how, mine } = useSharing(), [ask, setAsk] = useState(false), [went, setWent] = useState(false), h = how[project.id]
  if (went ? !mine[project.id] && h?.now !== 'working' && !offered : !offered) return null
  const working = h?.now === 'working', done = went && !!mine[project.id] && !working, bad = went && !done && !working
  return (
    <div data-testid="share-first" className={`flex flex-wrap items-center gap-x-5 gap-y-3 rounded-[8px] bg-[var(--surface-2)] px-4 py-3 ${className}`}>
      <p role="status" className="min-w-0 flex-1 basis-[240px] text-[15px]"><span className={`font-medium ${done ? 'block' : ''}`}>{done ? t('Shared with your company') : t('Only you have this building.')}</span> <span className="text-[var(--text-dim)]">{working ? t('Saving… {{pct}} %', { pct: h.pct }) : done ? t('Your colleagues find it in Today and in Projects.') : bad ? t('It could not be shared. Your work is on this computer.') : t('Your colleagues do not see it until you share it.')}</span></p>
      <div className="flex flex-wrap gap-2">{done ? <Quiet className={tall} onClick={() => setWent(false)}>{t('Close')}</Quiet> : <><Quiet className={`${tall} !text-[var(--text)] border border-[var(--border-control)]`} disabled={working} onClick={() => setAsk(true)}>{t('Share with your company')}</Quiet>{!working && <Quiet className={tall} onClick={() => putLater(project.id)}>{t('Not now')}</Quiet>}</>}</div>
      {ask && <ShareWindow onClose={() => setAsk(false)} onShare={(files) => { setAsk(false); setWent(true); void shareNow(project.id, files) }} />}
    </div>
  )
}
