// ─── A tip, once ──────────────────────────────────────────────────────────────
// One line beside the thing, the first time that it is useful. At most one a day;
// the day after, it is not said again; and closing it, or doing what it says,
// ends it for good. Only what was shown is kept, in this browser. Pure, but for
// the two at the end.

export type TipId = 'two-versions' | 'drop-it' | 'a-name'
export interface Kept { /** The day each one was seen. */ on: Partial<Record<TipId, string>>; gone: TipId[] }
export const NO_TIPS: Kept = { on: {}, gone: [] }

export function mayShow(k: Kept, id: TipId, today: string): boolean {
  if (k.gone.includes(id)) return false
  const day = k.on[id]; if (day) return day === today
  return !Object.entries(k.on).some(([other, d]) => other !== id && d === today)
}
export const seen = (k: Kept, id: TipId, today: string): Kept => (k.on[id] ? k : { ...k, on: { ...k.on, [id]: today } })
export const over = (k: Kept, id: TipId): Kept => (k.gone.includes(id) ? k : { ...k, gone: [...k.gone, id] })

const KEY = 'ws-tips', IDS: readonly TipId[] = ['two-versions', 'drop-it', 'a-name']
export function readTips(): Kept {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Kept> | null; if (!v || typeof v !== 'object') return NO_TIPS
    return { on: Object.fromEntries(Object.entries(v.on ?? {}).filter(([k, d]) => IDS.includes(k as TipId) && typeof d === 'string')), gone: Array.isArray(v.gone) ? v.gone.filter((x) => IDS.includes(x)) : [] }
  } catch { return NO_TIPS }
}
/** False: it could not be kept. Then it is not shown: it would come back each time. */
export function keepTips(k: Kept): boolean { try { localStorage.setItem(KEY, JSON.stringify(k)); return true } catch { return false } }
