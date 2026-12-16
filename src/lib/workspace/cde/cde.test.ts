import { describe, it, expect } from 'vitest'
import { zipSync, strToU8 } from 'fflate'
import {
  emptyState, addFolder, addFile, addPaths, rename, move, remove, list, pathTo, setPinned, setImportant,
  setStatus, assign, completeAssignment, unassign, styleFolder, fileType, folderStats, openAssignments, uniqueName, colorVar,
} from './model'
import { unzipEntries, zipFolderName, isZip } from './unzip'
import { memoryCdeStore } from './store'
import { sampleCdeState } from './sample'

const now = '2026-12-10T10:00:00.000Z'

describe('cde model', () => {
  it('detects file types', () => {
    expect(fileType('A.IFC')).toBe('ifc')
    expect(fileType('t.xlsx')).toBe('sheet')
    expect(fileType('p.pdf')).toBe('pdf')
    expect(fileType('x.zip')).toBe('archive')
    expect(fileType('noext')).toBe('other')
  })

  it('keeps names unique in a folder', () => {
    let s = emptyState()
    ;[s] = addFile(s, null, { name: 'a.pdf', size: 1, by: 'm1', now })
    ;[s] = addFile(s, null, { name: 'A.pdf', size: 1, by: 'm1', now })
    expect(list(s, { folder: null }).map((n) => n.name)).toEqual(['A (2).pdf', 'a.pdf'])
    expect(uniqueName(s, null, 'b.pdf')).toBe('b.pdf')
  })

  it('builds folders from relative paths and ignores ../', () => {
    let s = emptyState()
    let ids: string[]
    ;[s, ids] = addPaths(s, null, [{ path: 'Proj/ARQ/m.ifc', size: 5 }, { path: 'Proj/../x.pdf', size: 3 }, { path: 'Proj/ARQ/t.xlsx', size: 2 }], 'm1', now)
    expect(ids).toHaveLength(3)
    const proj = list(s, { folder: null })
    expect(proj.map((n) => n.name)).toEqual(['Proj'])
    const arq = list(s, { folder: proj[0].id }).find((n) => n.name === 'ARQ')!
    expect(list(s, { folder: arq.id }).map((n) => n.name)).toEqual(['m.ifc', 't.xlsx'])
    expect(pathTo(s, arq.id).map((f) => f.name)).toEqual(['Proj', 'ARQ'])
    expect(folderStats(s, proj[0].id)).toEqual({ files: 3, bytes: 10 })
  })

  it('renames, moves and refuses moving a folder into itself', () => {
    let s = emptyState()
    let a: string, b: string, f: string
    ;[s, a] = addFolder(s, null, 'A', { now })
    ;[s, b] = addFolder(s, a, 'B', { now })
    ;[s, f] = addFile(s, null, { name: 'm.ifc', size: 1, by: 'm1', now })
    s = rename(s, f, 'n.pdf')
    expect(s.nodes[f]).toMatchObject({ name: 'n.pdf', type: 'pdf' })
    s = move(s, [a], b)
    expect(s.nodes[a].parent).toBeNull()
    s = move(s, [f], b)
    expect(s.nodes[f].parent).toBe(b)
    const [s2, removed] = remove(s, [a])
    expect(Object.keys(s2.nodes)).toHaveLength(0)
    expect(removed).toEqual([f])
  })

  it('sorts pins first, then folders, then by key', () => {
    let s = emptyState()
    let big: string, small: string, d: string
    ;[s, big] = addFile(s, null, { name: 'big.ifc', size: 100, by: 'm1', now })
    ;[s, small] = addFile(s, null, { name: 'small.ifc', size: 1, by: 'm1', now })
    ;[s, d] = addFolder(s, null, 'z folder', { now })
    expect(list(s, { folder: null, sort: 'size' }).map((n) => n.id)).toEqual([d, small, big])
    s = setPinned(s, [big], true)
    expect(list(s, { folder: null, sort: 'size' }).map((n) => n.id)).toEqual([big, d, small])
    expect(list(s, { folder: null, sort: 'size', desc: true })[0].id).toBe(big)
  })

  it('filters by type, assignee and important, and lists assigned to me across folders', () => {
    let s = emptyState()
    let d: string, a: string, b: string
    ;[s, d] = addFolder(s, null, 'D', { now })
    ;[s, a] = addFile(s, d, { name: 'a.ifc', size: 1, by: 'm1', now })
    ;[s, b] = addFile(s, null, { name: 'b.pdf', size: 1, by: 'm1', now })
    s = setImportant(s, [b, d], true)
    expect(s.nodes[d]).not.toHaveProperty('important')
    s = assign(s, [a], { to: 'm2', by: 'm1', comment: '  check  ', due: '2026-12-12', at: now })
    expect(s.nodes[a]).toMatchObject({ assignment: { comment: 'check', due: '2026-12-12' } })
    expect(list(s, { folder: null, type: 'pdf' }).map((n) => n.id)).toEqual([b])
    expect(list(s, { folder: null, importantOnly: true }).map((n) => n.id)).toEqual([b])
    expect(list(s, { folder: null, assignedTo: 'm2' }).map((n) => n.id)).toEqual([a])
    expect(list(s, { folder: d, assignee: 'none' })).toEqual([])
    expect(openAssignments(s, 'm2')).toBe(1)
    s = completeAssignment(s, a)
    expect(openAssignments(s, 'm2')).toBe(0)
    s = unassign(s, [a])
    expect((s.nodes[a] as { assignment?: unknown }).assignment).toBeUndefined()
    expect(list(s, { folder: null, search: 'A.I' }).map((n) => n.id)).toEqual([a])
  })

  it('sets status and folder style', () => {
    let s = emptyState()
    let d: string, f: string
    ;[s, d] = addFolder(s, null, 'D', { now })
    ;[s, f] = addFile(s, null, { name: 'x.ifc', size: 1, by: 'm1', now })
    s = setStatus(s, [f, d], 'published')
    expect(s.nodes[f]).toMatchObject({ status: 'published' })
    s = styleFolder(s, d, { color: 'warn', icon: 'ruler' })
    expect(s.nodes[d]).toMatchObject({ color: 'warn', icon: 'ruler' })
    expect(colorVar('warn')).toBe('var(--warn)')
  })

  it('seeds a sample tree', () => {
    const s = sampleCdeState('m1', ['m2', 'm3'])
    expect(openAssignments(s, 'm1')).toBe(1)
    expect(list(s, { folder: null })[0].pinned).toBe(true)
  })
})

describe('zip unpacking', () => {
  it('unpacks a tree and skips junk and escapes', () => {
    const zip = zipSync({
      'Proj/ARQ/m.ifc': strToU8('ISO-10303-21;'),
      'Proj/t.csv': strToU8('a,b'),
      '__MACOSX/Proj/._m.ifc': strToU8('x'),
      'Proj/.DS_Store': strToU8('x'),
      '../evil.txt': strToU8('x'),
    })
    const entries = unzipEntries(zip)
    expect(entries.map((e) => e.path).sort()).toEqual(['Proj/ARQ/m.ifc', 'Proj/t.csv', 'evil.txt'])
    let s = emptyState()
    ;[s] = addPaths(s, null, entries.map((e) => ({ path: `${zipFolderName('Delivery.ZIP')}/${e.path}`, size: e.data.length })), 'm1', now)
    expect(list(s, { folder: null }).map((n) => n.name)).toEqual(['Delivery'])
    expect(isZip('a.Zip')).toBe(true)
  })
})

describe('memory store', () => {
  it('round-trips state and blobs', async () => {
    const st = memoryCdeStore()
    const [s] = addFolder(emptyState(), null, 'A', { now })
    await st.save(s)
    expect(await st.load()).toEqual(s)
    await st.putBlob('x', new Blob(['hi']))
    expect(await st.getBlob('x')).not.toBeNull()
    await st.deleteBlobs(['x'])
    expect(await st.getBlob('x')).toBeNull()
  })
})
