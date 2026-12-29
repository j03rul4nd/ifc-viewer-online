// An issue whose rule is not asked for any more says it in the file for another program too.
import { beforeEach, expect, it, vi } from 'vitest'
import type { Project } from '../projects/model'
import type { Issue } from './model'

const rules = (l: Array<[string, string]>): string => `<ids xmlns="http://standards.buildingsmart.org/IDS"><info><title>R</title></info><specifications>${l.map(([name, field]) => `<specification name="${name}" ifcVersion="IFC4"><applicability minOccurs="0" maxOccurs="unbounded"><entity><name><simpleValue>IFCWALL</simpleValue></name></entity></applicability><requirements><attribute cardinality="required"><name><simpleValue>${field}</simpleValue></name></attribute></requirements></specification>`).join('')}</specifications></ids>`
const kept: Record<string, string> = { old: rules([['Name', 'Name'], ['Tag', 'Tag']]), now: rules([['Name', 'Name']]), same: rules([['Name', 'Name'], ['Tag', 'Tag']]) }
vi.mock('../round/store', async (real) => ({ ...(await real<object>()), keptRules: async (k: string) => (kept[k] ? { name: '', xml: kept[k] } : null) }))
let A: typeof import('./asked'), L: typeof import('../round-send/left'), T: typeof import('../round-send/strings')
beforeEach(async () => { A = await import('./asked'); L = await import('../round-send/left'); T = await import('../round-send/strings') })
const project = (key: string): Project => ({ id: 'p', name: 'P', discipline: '', check: { kind: 'profile' }, deliveries: [{ id: 'd1', label: 'v1', at: '1', fileName: 'a.ifc', checkKey: 'old', byRule: {} }, { id: 'd2', label: 'v2', at: '2', fileName: 'a.ifc', checkKey: key, byRule: {} }] }) as unknown as Project
const REQ = (n: string): string => `ids:${n}`
const issue = (rule: string): Issue => ({ guid: 'g', n: 1, title: 't', description: 'Put the tag', elements: [], comments: [], events: [], viewpoints: [], projectId: 'p', origin: { deliveryId: 'd1', label: 'v1', rule, checkKey: 'old' } }) as unknown as Issue

it('gone from the rules it is told, and one that is still asked for is not', async () => {
  const gone = await A.askedOf(issue(REQ('Tag')), project('now')); expect(gone).toEqual({ how: 'gone', label: 'v2' }); expect(await A.askedOf(issue(REQ('Name')), project('now'))).toBeNull(); expect(await A.askedOf(issue(REQ('Tag')), project('same'))).toBeNull(); expect(await A.askedOf(issue(REQ('Tag')), project('lost'))).toBeNull()
  const de: Parameters<typeof L.askedText>[1] = (t, v) => T.sendT('de', t, v), told = L.asTold(issue(REQ('Tag')), null, de, 'de', null, L.askedText(gone, de)).description
  expect(told).toBe('Put the tag\n\nDie Anforderungen von v2 verlangen das nicht mehr. Es ist nicht behoben: Entscheiden Sie, ob es noch nötig ist.'); expect(L.askedText(null, de)).toBe('')
})

it('whoever gets the message reads it beside the issue, and not only how many were left', async () => {
  const M = await import('../round-send/message'), i = issue(REQ('Tag')), gone = await A.askedOf(i, project('now')), p = project('now'), es: Parameters<typeof L.askedText>[1] = (t, v) => T.sendT('es', t, v)
  const say = (asked?: Map<string, { how: 'gone' | 'other'; label: string }>): string => M.messageText(M.messageParts({ who: 'Jon', issues: [i], fresh: 0, back: 0 } as never, { project: p, delivery: p.deliveries[0], known: { models: new Map(), asks: new Map(), ...(asked ? { asked } : {}) } }), es, 'es')
  expect(say(new Map([[i.guid, gone!]]))).toContain('Los requisitos de v2 ya no piden esto.'); expect(say()).not.toContain('Los requisitos')
})
