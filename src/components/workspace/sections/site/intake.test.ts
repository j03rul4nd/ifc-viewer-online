import { beforeEach, expect, it, vi } from 'vitest'

const took = vi.fn(async () => undefined)
vi.mock('../../../../lib/evidence/taking', () => ({ startTaking: (_: string, f: File[]) => { took(...(f.map((x) => x.name) as [])); return Promise.resolve() } }))
vi.mock('../../../../lib/evidence/flag', () => ({ isSiteOn: () => true }))
vi.mock('../../../../lib/evidence/drawn-picture', () => ({ looksDrawn: async (f: File) => f.name.includes('plan') }))
vi.mock('../MyChecklist', () => ({ openWorkspace: () => undefined }))
const { photosOut, plansFor } = await import('./intake')
const file = (n: string): File => new File(['x'], n)
beforeEach(() => { took.mockClear() })

it('a plan in PNG waits to be asked about, and the photos of the same drop go in', async () => {
  const rest = photosOut([file('plan.png'), file('a.jpg'), file('m.ifc')], 'p')
  await new Promise((r) => setTimeout(r, 0))
  expect(rest.map((f) => f.name)).toEqual(['m.ifc']); expect(took.mock.calls).toEqual([['a.jpg']]); expect(plansFor('p').map((f) => f.name)).toEqual(['plan.png'])
})
