// @vitest-environment jsdom
// When the issues cannot be read, there are none in sight: that is not that
// nobody has any.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, expect, it, vi } from 'vitest'
import { emptyModel } from '../../../../../lib/workspace/round/elements'
import { minutesData, minutesText } from '../../../../../lib/workspace/round-send/minutes'
import { trFor } from '../../../../../lib/workspace/round-send/strings'
import type { Delivery, Project } from '../../../../../lib/workspace/projects/model'
import type { Round } from '../../../../../lib/workspace/round/types'

let blocked = false
const none: never[] = []
vi.mock('../../../../../lib/workspace/issues/store', async (o) => ({ ...(await o<object>()), useIssues: () => none, issuesBlocked: () => blocked }))
vi.mock('../../../../../lib/workspace/decide/useUndecided', () => ({ useUndecided: ({ round }: { round: Round }) => ({ round, has: () => false }) }))
vi.mock('./Assign', () => ({ default: () => null }))
vi.mock('./ClientMinutes', () => ({ default: ({ issues }: { issues: unknown }) => <i data-testid="minutes">{issues === null ? 'unknown' : 'known'}</i> }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const d = { id: 'v1', label: 'v1', at: '2026-12-01T10:00:00.000Z', fileName: 'a.ifc', byRule: {}, checkKey: 'profile:quality', total: 0 } as unknown as Delivery, project = { id: 'p', name: 'Casa', check: { kind: 'profile', id: 'quality' }, client: '', discipline: '', deliveries: [d] } as unknown as Project
const round = { v: 1, id: 'v1', projectId: 'p', fromId: null, stream: '', at: d.at, items: [], counts: { new: 0, same: 0, fixed: 0, gone: 0, unknown: 0 }, model: emptyModel('first'), proposals: [], quantities: null, timings: { total: 0 } } as unknown as Round
beforeEach(() => { HTMLElement.prototype.scrollIntoView = vi.fn(); document.body.innerHTML = '<div id="r"></div>' })
const show = async (): Promise<string> => { const { default: SendPage } = await import('./SendPage'), root = createRoot(document.getElementById('r')!); await act(async () => { root.render(<SendPage round={round} project={project} d={d} />) }); const t = document.body.textContent!; await act(async () => root.unmount()); return t }

it('says that it cannot be known, and never that nobody has open issues', async () => {
  blocked = false; expect(await show()).toMatch(/Nobody has open issues\.[\s\S]*known/)
  blocked = true; const t = await show()
  expect(t).not.toContain('Nobody has open issues'); expect(t).toContain('The issues cannot be read in this browser'); expect(t).toContain('unknown'); expect(t).not.toContain('Download everything')
})
it('the minutes say it too', () => {
  const t = (issues: [] | null): string => minutesText(minutesData({ project, delivery: d, from: null, round, issues, clashes: null }), trFor('es'), 'es')
  expect(t(null)).toContain('No se han podido leer las incidencias'); expect(t([])).not.toContain('No se han podido leer')
})
