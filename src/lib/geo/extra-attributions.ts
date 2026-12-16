// Credits for layers drawn outside the geo system (e.g. the ski twin's land
// cover and winter imagery) that must appear in the always-visible map
// attribution chip while they are shown. Keyed by owner; listeners refresh.

const byOwner = new Map<string, string[]>()
const listeners = new Set<() => void>()

export function setExtraAttributions(owner: string, credits: string[] | null): void {
  if (credits && credits.length) byOwner.set(owner, credits)
  else byOwner.delete(owner)
  for (const l of listeners) l()
}

export function getExtraAttributions(): string[] {
  const out: string[] = []
  for (const list of byOwner.values()) for (const c of list) if (!out.includes(c)) out.push(c)
  return out
}

export function onExtraAttributions(fn: () => void): () => void {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}
