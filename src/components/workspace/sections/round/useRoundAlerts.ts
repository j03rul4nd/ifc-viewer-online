// The rounds of Today (./alerts), read only when the round is on.

import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useProjects } from '../../../../lib/workspace/projects/store'
import { useRoundOn } from './on'
import type { RoundLine, Rounds } from './alerts'

const KEY = 'ifc:workspace-rounds-seen', MAX = 300
const load = (): string[] => { try { const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [] } catch { return [] } }
const NONE: Rounds = { lines: [], said: [] }

export function useRoundAlerts(): { lines: Array<RoundLine & { drop: () => void }>; issues: ReadonlySet<string>; projects: ReadonlySet<string> } {
  const on = useRoundOn(), projects = useProjects(), lang = useTranslation().i18n?.language || 'en'
  const [found, setFound] = useState(NONE), [gone, setGone] = useState(load)
  useEffect(() => {
    if (!on || !projects.length) { setFound(NONE); return }
    let live = true
    void import('./alerts').then((m) => m.roundLines(projects, lang, new Set(gone))).then((l) => { if (live) setFound(l) }).catch(() => undefined)
    return () => { live = false }
  }, [on, projects, lang, gone])
  return useMemo(() => ({
    lines: found.lines.map((l) => ({ ...l, drop: () => { const next = [l.id.replace(/^round-/, ''), ...load()].slice(0, MAX); try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* it comes back next time */ } setGone(next) } })),
    issues: new Set(found.said), projects: new Set(found.lines.map((l) => l.projectId)),
  }), [found])
}
