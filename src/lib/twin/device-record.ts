// ─── device-record ────────────────────────────────────────────────────────────
// A feed as it was once, played again: `rec:/path.json` as the URL of a source.
// The answers keep the date they were made, so whatever shows them can say it
// is a recording and of when; the interface never calls it live.
//
// The file says once which fields its rows have, and only what changed is not
// worth the trouble: an hour of Tokyo's trains is some 40 KB on the wire.
//
// PURE but for `loadRecording`.

export const REC_SCHEME = 'rec:'
export const isRecording = (url: string): boolean => url.startsWith(REC_SCHEME)
/** What orders the answers when the recording begins again and its dates jump back. */
export const REC_SEQ = 'rec:seq'

export interface DeviceRecording {
  format: 'ifcvo-recording'
  v: 1
  /** Whose data it is, as its licence asks. */
  credit: string
  licence: string
  source: string
  fields: string[]
  /** Words the rows point to by number, as most are said a thousand times. */
  words: string[]
  /** `t` in ms from the first answer. A cell is a word's number, or null. */
  frames: Array<{ t: number; rows: Array<Array<number | null>> }>
}

export function isDeviceRecording(v: unknown): v is DeviceRecording {
  const r = v as DeviceRecording | null
  return !!r && r.format === 'ifcvo-recording' && Array.isArray(r.fields) && Array.isArray(r.words) && Array.isArray(r.frames) && r.frames.length > 0
}

/** The answers of a feed as a recording. Fields an answer lacks are null. */
export function recordingOf(
  answers: ReadonlyArray<{ t: number; items: ReadonlyArray<Record<string, unknown>> }>, fields: string[], about: Pick<DeviceRecording, 'credit' | 'licence' | 'source'>,
): DeviceRecording {
  const words: string[] = [], at = new Map<string, number>(), t0 = answers[0]?.t ?? 0
  const word = (v: unknown): number | null => {
    if (v === undefined || v === null) return null
    const s = JSON.stringify(v), had = at.get(s)
    if (had !== undefined) return had
    at.set(s, words.length)
    return words.push(s) - 1
  }
  return { format: 'ifcvo-recording', v: 1, ...about, fields, words, frames: answers.map((a) => ({ t: a.t - t0, rows: a.items.map((x) => fields.map((f) => word(x[f]))) })) }
}

/** The answer on show `ms` after it began to play; it begins again a frame's length after its end. */
export function recordedAnswer(r: DeviceRecording, ms: number): Array<Record<string, unknown>> {
  const { frames } = r, last = frames[frames.length - 1].t, step = frames.length > 1 ? last / (frames.length - 1) : 30_000, length = last + step
  const round = Math.floor(ms / length), t = ms - round * length
  let i = 0
  while (i < frames.length - 1 && frames[i + 1].t <= t) i++
  const seq = round * length + frames[i].t
  return frames[i].rows.map((row) => {
    const out: Record<string, unknown> = { [REC_SEQ]: seq }
    r.fields.forEach((f, k) => { const w = row[k]; if (w !== null && w !== undefined) out[f] = JSON.parse(r.words[w]) })
    return out
  })
}

const loaded = new Map<string, Promise<DeviceRecording | null>>(), began = new Map<string, number>()

/** The body a source gets for `rec:…` now. It begins to play when first asked. */
export async function playRecording(url: string, now: number, get: typeof fetch = fetch): Promise<unknown> {
  const path = url.slice(REC_SCHEME.length)
  // Its own site or a secure address: what a scene may name anyway.
  if (!/^\/(?!\/)/.test(path) && !/^https:\/\//i.test(path)) return undefined
  let file = loaded.get(url)
  if (!file) {
    file = get(path).then(async (res) => { const v: unknown = res.ok ? await res.json() : null; return isDeviceRecording(v) ? v : null }).catch(() => null)
    loaded.set(url, file)
  }
  const r = await file
  if (!r) { loaded.delete(url); return undefined }
  if (!began.has(url)) began.set(url, now)
  return recordedAnswer(r, now - began.get(url)!)
}

/** From its start again, the next time it is asked. */
export const rewindRecording = (url: string): void => { began.delete(url) }
