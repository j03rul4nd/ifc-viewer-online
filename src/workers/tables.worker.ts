// The tables of a project are opened and joined with its model here
// (lib/workspace/tables/desk): a large one would leave the page still.

import { createDesk, whyOf, type Desk } from '../lib/workspace/tables/desk'
import type { Job } from '../lib/workspace/tables/run'

const desk = createDesk()
self.onmessage = async (e: MessageEvent<Job & { n: number }>) => {
  const { n, what, ask, given } = e.data
  for (const g of given) desk.give(g.what, g.id, g.blob)
  try { self.postMessage({ n, ok: true, value: await (desk[what] as (a: unknown) => ReturnType<Desk[typeof what]>)(ask) }) } catch (err) { self.postMessage({ n, ok: false, why: whyOf(err) }) }
}
