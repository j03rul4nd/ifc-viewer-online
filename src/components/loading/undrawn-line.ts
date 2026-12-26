import type { UndrawnElements } from '../../types'

/** "12 elements have no visible shape: 8 …, 4 …", or null when nothing was left out. */
export function undrawnLine(undrawn: UndrawnElements, translate: unknown): string | null {
  const t = translate as (key: string, options?: { count?: number; total?: string; parts?: string }) => string
  const { unsupported, misplaced } = undrawn
  if (unsupported.length + misplaced.length === 0) return null
  const parts: string[] = []
  if (unsupported.length > 0) parts.push(t('undrawn.unsupported', { count: unsupported.length }))
  if (misplaced.length > 0) parts.push(t('undrawn.misplaced', { count: misplaced.length }))
  return t('undrawn.line', {
    total: t('undrawn.total', { count: unsupported.length + misplaced.length }),
    parts: parts.join(t('undrawn.separator')),
  })
}
