// The address of a comparison of any two versions: it can be sent to somebody
// who has the same project. For openWorkspace.

import type { Several } from '../../../../../lib/compare/any/open'

/** /workspace/round/<project>/compare?from=<version>&to=<version> */
export const comparePath = (projectId: string, from: string, to: string): string => `round/${projectId}/compare?${new URLSearchParams({ from, to })}`
export function compareFromPath(pathname: string): { projectId: string } | null {
  const m = /\/workspace\/round\/([^/]+)\/compare\/?$/.exec(pathname)
  return m ? { projectId: m[1] } : null
}
export const askedVersions = (search: string): { from: string; to: string } => { const q = new URLSearchParams(search); return { from: q.get('from') ?? '', to: q.get('to') ?? '' } }

/** Several at once: /workspace/round/<project>/compare?several=1&about=<models>&of=<versions>, or &days=, or &turns= */
export function severalPath(projectId: string, s: Several = {}): string {
  const q = new URLSearchParams({ several: '1' })
  if (s.about) q.set('about', s.about.map(encodeURIComponent).join())
  if (s.of?.length) q.set('of', s.of.join()); else if (s.days?.length) q.set('days', s.days.join()); else if (s.turns?.length) q.set('turns', s.turns.join())
  return `round/${projectId}/compare?${q}`
}
export function askedSeveral(search: string): Several | null {
  const q = new URLSearchParams(search), l = (k: string): string[] | undefined => q.get(k)?.split(',').filter(Boolean), about = q.get('about')
  if (!q.get('several')) return null
  // The chain of a project without disciplines is ''.
  const of = l('of'), days = l('days')?.filter((d) => /^\d{4}-\d\d-\d\d$/.test(d)), turns = l('turns')?.map(Number).filter((n) => Number.isInteger(n) && n >= 0)
  let names: string[] | undefined
  try { names = about === null ? undefined : about.split(',').map(decodeURIComponent) } catch { /* cut short on the way */ }
  return { ...(names ? { about: names } : {}), ...(of?.length ? { of } : {}), ...(days?.length ? { days } : {}), ...(turns?.length ? { turns } : {}) }
}
