// The minutes of a version that was chosen among several: they are of the team,
// and what is opened from beside them carries the decision too.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { changeProjects } from '../../../../../lib/workspace/projects/store'
import { previous } from '../../../../../lib/workspace/projects/model'
import { projectBlocks, projectMinutes } from '../../../../../lib/workspace/round-send/project-minutes'
import { textOf } from '../../../../../lib/workspace/round-send/minutes'
import { sendT } from '../../../../../lib/workspace/round-send/strings'
import { emptyModel } from '../../../../../lib/workspace/round/elements'
import { HOUSE } from '../../../../../lib/workspace/round/options-truth'
import { clearDbs, installBrowser } from '../../../../../lib/workspace/round/test-kit'
import type { Round } from '../../../../../lib/workspace/round/types'
import ClientMinutes from './ClientMinutes'

const same = vi.hoisted(() => ({ none: [] as never[] }))
vi.mock('../../../../../lib/workspace/decide/open', async (real) => ({ ...(await real<object>()), runOf: async () => null, openReview: async () => ({ ok: false, why: 'gone' }) }))
vi.mock('../../../../../lib/workspace/decide/log', async (real) => ({ ...(await real<object>()), useDecisions: () => same.none }))
vi.mock('../../../../../lib/workspace/projects/store', async (real) => ({ ...(await real<object>()), getFindings: async () => [] }))
/** With another discipline: only then is there a whole to tell. */
const BOTH = { ...HOUSE, deliveries: [...HOUSE.deliveries, { ...HOUSE.deliveries[0], id: 's1', label: 'v1', stream: 'S' }] }
let box: HTMLElement, root: Root
const NOTHING: never[] = [], quiet = (): void => undefined
const show = async (id: string): Promise<string> => {
  const d = BOTH.deliveries.find((x) => x.id === id)!, round = { v: 1, id, projectId: 'p', fromId: previous(BOTH, id)?.id ?? null, at: d.at, items: [], counts: { new: 0, same: 0, fixed: 0, gone: 0, unknown: 0 }, proposals: [], model: emptyModel('first') } as unknown as Round
  await act(async () => { root.render(<ClientMinutes key={id} open project={BOTH} d={d} round={round} issues={NOTHING} onPaper={quiet} onLeft={quiet} />) })
  for (let n = 0; n < 60 && !box.querySelector('iframe'); n++) await act(async () => { await new Promise((r) => setTimeout(r, 10)) })
  return box.querySelector('iframe')!.getAttribute('srcdoc')!
}
beforeEach(async () => { await installBrowser({ validator: async () => undefined, ids: async () => undefined }); clearDbs(); changeProjects(() => [BOTH]); box = document.body.appendChild(document.createElement('div')); root = createRoot(box); Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, scrollTo: () => undefined }) })
afterEach(async () => { await act(async () => root.unmount()); box.remove(); localStorage.clear() })

it('of a version that was chosen, who chose it is said without asking; of another one, no name goes', async () => {
  expect(await show('v3')).toContain('by Ana'); expect(box.querySelector('h2')!.textContent).toBe('Minutes of what was decided')
  await show('v2'); expect(box.querySelector('h2')!.textContent).toBe('Minutes for the client'); expect(box.querySelector('[role=switch]')!.getAttribute('aria-checked')).toBe('false')
})
it('the one of the whole project opens the report that has the decision, and there nobody is named', async () => {
  await show('v3'); const b = [...box.querySelectorAll('button')].find((x) => /^Report of the whole project/.test(x.textContent!))!
  await act(async () => { b.click() }); expect(location.pathname + location.search).toMatch(/\/projects\/p\?tab=minutes&paper=all/)
  const t = textOf(projectBlocks(projectMinutes({ project: BOTH, issues: [], now: new Map(), run: null, today: '2026-12-20' }), (k, v) => sendT('en', k, v), 'en', { people: false }), 'en'); expect(t).toMatch(/what was chosen/i); expect(t).not.toMatch(/by Ana|Marta/)
})
