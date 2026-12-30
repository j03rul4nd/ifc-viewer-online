import { useEffect, useMemo, useState } from 'react'
import type { Project } from '../../../lib/workspace/projects/model'
import { useRereads } from '../../../lib/workspace/round/reread'
import type { Model, Said } from './building'
import { buildingT } from './building-strings'
import type { SearchItem } from './items'
import { projectIdFromPath } from './useQuickAccess'

export interface Built { /** What is asked is of the models: nothing else answers it. */ asks: boolean; items: SearchItem[]; title: string; /** Still looking: what to say meanwhile. */ wait: string }
const NONE: Built = { asks: false, items: [], title: '', wait: '' }

/** What the models have of what is written. The first time, a model of 50,000 pieces takes a second to be counted: from the first letter on, or `early`, before there is any. */
export function useBuilding(query: string, projects: readonly Project[] | null, lang: string, on: boolean, early = false): Built {
  const q = query.trim(), asks = on && q.length > 0, counts = asks || (on && early), { busy, ended } = useRereads()
  const [mod, setMod] = useState<typeof import('./building') | null>(null), [models, setModels] = useState<Model[] | null>(null)
  useEffect(() => {
    if (!counts || !projects) return
    let live = true
    void import('./building').then(async (m) => { if (live) setMod(m); const l = await m.modelsOf(projects, projectIdFromPath(location.pathname)); if (live) setModels(l) }).catch(() => { /* the rest is found the same */ })
    return () => { live = false }
  }, [counts, projects, ended])
  const asked = useMemo(() => (asks && mod ? mod.questionOf(q, lang, models ?? []) : null), [asks, mod, q, lang, models])
  // Which ones are built is read only when somebody asks for it.
  const [said, setSaid] = useState<{ of: Model[]; is: Said } | null>(null), states = !!asked?.done
  useEffect(() => { if (!states || !mod || !models) return; let live = true; void mod.saidOf(models).then((is) => { if (live) setSaid({ of: models, is }) }).catch(() => undefined); return () => { live = false } }, [states, mod, models])
  return useMemo(() => {
    if (!asked) return NONE
    return { asks: true, title: buildingT(lang, 'In the model'), items: models ? mod!.answerOf(asked, models, projectIdFromPath(location.pathname), lang, busy, said?.of === models ? said.is : undefined) : [], wait: models ? '' : buildingT(lang, 'Looking in the models…') }
  }, [asked, lang, mod, models, busy, said])
}
