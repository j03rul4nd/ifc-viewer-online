// Isometric explainers (scripts/iso, #783) on the pricing pages. The pricing
// pages have their own token names (--line, --panel…), so this bridges them to
// the --lc-* names the drawings read. Tokens the pricing pages lack (ok, danger,
// shadow) come from the landing token source, following the same theme switch.
// The explainers explain; the real app captures next to them prove.

import { THEMES } from '../landing-chrome'
import { explainerCss, explainerFigure } from '../../iso/figure'
import type { SceneId } from '../../iso/scenes'

const SHARED = ['line', 'panel', 'canvas', 'text', 'text-2', 'text-3', 'accent-text', 'warn', 'on-accent'] as const
const EXTRA = ['ok', 'danger', 'shadow'] as const
const SCOPE = '.isx-fig'

const extra = (t: Record<string, string>) => EXTRA.map((k) => `--lc-${k}:${t[k]}`).join(';')

/** Token bridge + explainer CSS for a pricing page. */
export function isoCss(): string {
  const map = SHARED.map((k) => `--lc-${k}:var(--${k})`).join(';')
  return `${SCOPE}{${map};${extra(THEMES.dark)}}`
    + `@media (prefers-color-scheme: light){:root:not([data-theme="dark"]) ${SCOPE}{${extra(THEMES.light)}}}`
    + `:root[data-theme="light"] ${SCOPE}{${extra(THEMES.light)}}`
    + explainerCss()
    + '.feats>.isx-fig{margin:4px 0 56px}.isx-strip{padding-top:8px}.isx-strip .isx-fig{margin:0}'
}

export const isoFigure = (id: SceneId, lang: string): string => explainerFigure(id, lang)

/** Scene shown after feature i of each plan detail page (one per page: a drawing explains one idea). */
export const PLAN_EXPLAINERS: Record<'report' | 'pro' | 'project', Partial<Record<number, SceneId>>> = {
  report: { 0: 'ids' },
  pro: { 0: 'clash' },
  project: { 0: 'flow' },
}
