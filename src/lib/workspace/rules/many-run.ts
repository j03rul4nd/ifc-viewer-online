// ─── Asking the rules to several models ──────────────────────────────────────
// One model after another, each with only the rules that it has not answered yet.
// What it says is told as it comes.

import { hasHoles, isCutShort } from '../round/facts'
import { IdsCheckError, runIds } from '../../ids/ids-runner'
import type { IdsSpecification } from '../../ids/ids-types'
import { fileOf } from '../round/prepare'
import type { Delivery } from '../projects/model'
import { answerOf, keyOfSpec, type Answer, type Cannot } from './many'
import { keepAnswers, keptAnswers } from './many-store'

export interface Asked { id: string; spec: IdsSpecification }
/** Every rule on every model; `known`: only what was answered before. `tell`: each time that a model has answered. Rejects only when it is stopped. */
export async function askModels(models: readonly Delivery[], rules: readonly Asked[], o: { signal: AbortSignal; tell: (d: Delivery, answers: Map<string, Answer>, fresh: number) => void; pct?: (d: Delivery, n: number) => void; known?: boolean }): Promise<void> {
  const keys = await Promise.all(rules.map((r) => keyOfSpec(r.spec))), waiting: Array<{ d: Delivery; had: Map<string, Answer> }> = []
  const give = (d: Delivery, had: ReadonlyMap<string, Answer>, fresh: number): void => o.tell(d, new Map(rules.flatMap((r, i) => { const a = had.get(keys[i]); return a ? [[r.id, a] as const] : [] })), fresh)
  // First all that is known: a model that did not change says it at once.
  for (const d of models) {
    const had = await keptAnswers(d.sha256, keys); if (o.signal.aborted) return
    if (keys.every((k) => had.has(k))) give(d, had, 0); else waiting.push({ d, had })
  }
  if (o.known) return
  for (const { d, had } of waiting) {
    const left = rules.filter((_, i) => !had.has(keys[i])), new_ = await askOne(d, left, o); if (o.signal.aborted) return
    const byKey = new Map(rules.flatMap((r, i) => { const a = new_.get(r.id); return a ? [[keys[i], a] as const] : [] }))
    void keepAnswers(d.sha256, byKey); give(d, new Map([...had, ...byKey]), byKey.size)
  }
}
async function askOne(d: Delivery, rules: readonly Asked[], o: { signal: AbortSignal; pct?: (d: Delivery, n: number) => void }): Promise<Map<string, Answer>> {
  const none = (why: Cannot): Map<string, Answer> => new Map(rules.map((r) => [r.id, { is: 'cannot', why }]))
  const b = await fileOf(d).then((x) => x?.arrayBuffer()).then((x) => (x?.byteLength ? new Uint8Array(x) : null)).catch(() => null)
  if (!b) return none('no-file')
  // A file that ends early is read without a word, with what it has: its "there are none" would be a guess.
  if (isCutShort(b)) return none('cut-short')
  try {
    const { result } = await runIds({ specifications: rules.map((r) => r.spec) }, b, { signal: o.signal, anyVersion: true, onProgress: (n) => o.pct?.(d, n) })
    return new Map(rules.map((r, i) => [r.id, answerOf(result.specs[i], r.spec, result.unreadableEntities ?? 0)]))
  } catch (e) { return none(hasHoles(b) ? 'cut-short' : e instanceof IdsCheckError && e.code === 'oom' ? 'too-big' : 'unreadable') }
}
