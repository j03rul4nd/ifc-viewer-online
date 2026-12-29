// The graphs that somebody asks for in the search. Read only when it is asked for.

import { useEffect, useState } from 'react'
import type { Project } from '../../../lib/workspace/projects/model'
import type { SearchItem } from './items'

export interface FigureAsked { title: string; items: SearchItem[]; asked: boolean }
export function useFigureAsked(text: string, projects: readonly Project[] | null, lang: string, on: boolean): FigureAsked | null {
  const [at, setAt] = useState<{ q: string; a: FigureAsked } | null>(null)
  useEffect(() => { if (!on || text.length < 2) return; let live = true; void import('../figures/asked').then((m) => m.figureItems(text, lang, projects ?? [])).then((a) => { if (live) setAt({ q: text, a }) }).catch(() => undefined /* the rest is found the same */); return () => { live = false } }, [text, projects, lang, on])
  return on && at?.q === text && at.a.items.length ? at.a : null
}
