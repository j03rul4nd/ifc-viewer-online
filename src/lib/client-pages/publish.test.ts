// What a client page takes to the net, and what is believed of what comes from it.
import { describe, expect, it } from 'vitest'
import { newPage } from './config'
import { clientPageUrl, clientToken, hashOf, readPublished, toPublish } from './publish'

const page = { ...newPage('Escuela · dentro', []), projectId: 'p', welcomeTitle: 'Hola', blocks: ['verdict', 'documents', 'scene'] as never, updatedAt: '2026-12-25T10:00:00.000Z' }
const project = { id: 'p', name: 'Escuela', client: 'Ayuntamiento', discipline: 'Arquitectura', versions: [{ label: 'v1', date: '2026-12-01', score: 80, issues: 4, newIssues: 2, fixedIssues: 1, fileName: 'SECRETO.ifc' }] } as never
const scene = { id: 's', name: 'Entrada', fileIds: ['f1'], map: true, terrain: true, created: 'x', views: Array.from({ length: 7 }, (_, i) => ({ id: `v${i}`, name: `Vista ${i}`, note: 'nota interna', camera: { position: [1, 2, 3], target: [0, 0, 0] } })) } as never

describe('a client page on the net', () => {
  it('takes what the client reads, and nothing that is of the studio', () => {
    const out = toPublish(page, [project], scene, 3, 'es'), said = JSON.stringify(out)
    for (const own of ['SECRETO', 'dentro', 'nota interna', 'f1', 'Ayuntamiento', 'camera', 'documents']) expect(said, own).not.toContain(own)
    expect(out).toMatchObject({ open: 3, page: { welcomeTitle: 'Hola', statusAt: page.updatedAt }, projects: [{ name: 'Escuela', versions: [{ label: 'v1', score: 80 }] }], scene: { views: { length: 5 } } })
  })
  it('is read as it was sent', () => {
    const out = toPublish(page, [project], undefined, 0, 'de'), back = readPublished(JSON.parse(JSON.stringify(out)))!
    expect(back).toMatchObject({ lang: 'de', open: 0, scene: null, page: { welcomeTitle: 'Hola' }, projects: [{ name: 'Escuela', versions: [{ label: 'v1', issues: 4 }] }] })
  })
  it('what has been tampered with is not drawn', () => {
    for (const bad of [null, 3, {}, { v: 2 }, { v: 1, page: 'x' }]) expect(readPublished(bad)).toBeNull()
    const back = readPublished({ v: 1, lang: '"><script>', page, projects: 'x', scene: { id: 's', views: [{ id: 'a', thumb: 'https://spy.test/x.png' }, { id: 'b', thumb: 'data:image/jpeg;base64,AAAA' }] } })!
    expect([back.lang, back.projects, back.scene!.views!.map((v) => v.id)]).toEqual(['en', [], ['b']])
  })
  it('the same contents are the same, and one word is another', async () => {
    const h = (p: typeof page) => hashOf(toPublish(p, [project], scene, 3, 'es'))
    expect(await h(page)).toBe(await h({ ...page })); expect(await h(page)).not.toBe(await h({ ...page, welcome: 'x' }))
  })
  it('its link says nothing to a server', () => {
    const t = `pag_${'a1'.repeat(16)}`, u = new URL(clientPageUrl('https://x.test', t))
    expect([u.pathname + u.search, clientToken(u.hash), clientToken('#t=pag_x')]).toEqual(['/client-page', t, ''])
  })
})
