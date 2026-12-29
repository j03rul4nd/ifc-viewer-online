// @vitest-environment jsdom
// Photos of a snag, a daily report and an inspection: what the camera wrote is
// kept with them, shown where one is seen large, and in nothing that goes out.
import { readFileSync, readdirSync } from 'node:fs'
import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import en from '../../locales/en/site.json'
import type { StoredPhoto } from '../../lib/site/snag-store'
import type { Snag } from '../../lib/site/snags'
import { jpeg } from '../../lib/evidence/photo-fixture'

const db = vi.hoisted(() => {
  const d = { photos: new Map<string, unknown>(), snags: [] as unknown[], kept: new Map<string, unknown>(), load: async (): Promise<unknown[]> => [...d.kept.values()], save: async (_: string, x: { id: string }): Promise<void> => { d.kept.set(x.id, x) } }
  return d
})
vi.mock('../../i18n', () => {
  const t = (k: string, o: Record<string, unknown> = {}): string => {
    const v = k.split('.').reduce<unknown>((x, p) => (x as Record<string, unknown> | undefined)?.[p], en)
    return typeof v === 'string' ? v.replace(/\{\{(\w+)\}\}/g, (_, n) => String(o[n])) : k
  }
  const value = { t, i18n: { language: 'en' } }
  return { useTranslation: () => value }
})
vi.mock('../../lib/site/snag-store', () => ({
  loadPhoto: async (p: string, id: string) => db.photos.get(`${p}::${id}`), savePhoto: async (x: StoredPhoto) => { db.photos.set(`${x.project}::${x.id}`, structuredClone({ ...x, blob: null })); (db.photos.get(`${x.project}::${x.id}`) as StoredPhoto).blob = x.blob },
  deletePhoto: async () => {}, newPhotoId: () => `p${db.photos.size + 1}`, loadSnags: async () => db.snags, saveSnag: async (_: string, s: unknown) => { db.snags = [s] }, deleteSnag: async () => {}, onSnagSaved: () => () => {},
}))
vi.mock('../../lib/site/daily-report-store', () => ({ loadDailyReports: () => db.load(), saveDailyReport: db.save, deleteDailyReport: async () => {} }))
vi.mock('../../lib/site/inspection-store', () => ({ loadInspections: () => db.load(), saveInspection: db.save, deleteInspectionDraft: async () => {}, loadTemplates: async () => [], saveTemplate: async () => {}, deleteTemplate: async () => {} }))
vi.mock('../../lib/site/handover-store', () => ({ loadHandovers: () => db.load(), saveHandover: db.save, deleteHandoverDraft: async () => {} }))
vi.mock('../../lib/site/progress-store', () => ({ loadProgress: async () => [] }))

import DailyReportPanel from './DailyReportPanel'
import HandoverPanel from './HandoverPanel'
import InspectionPanel from './InspectionPanel'
import SnagPanel from './SnagPanel'
import { createHandover, markItem } from '../../lib/site/handover'
import { createDailyReport } from '../../lib/site/daily-report'
import { addItemPhoto, builtInTemplates, createInspection } from '../../lib/site/inspections'
import { createSnag } from '../../lib/site/snags'
import { localDate } from '../../lib/site/local-date'
import { addPanelCloser } from '../../lib/ui/modal-stack'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const dms = (a: number, b: number) => ({ rational: [[a, 1], [b, 1], [0, 1]] as Array<[number, number]> })
const PHONE = jpeg({ main: { 0x010f: 'Fabricado', 0x0110: 'Prueba 1' }, photo: { 0x9003: '2026:12:20 23:40:00', 0x9011: '+01:00' }, gps: { 1: 'N', 2: dms(40, 25), 3: 'W', 4: dms(3, 42) } })
/** What the shrinking gives: a picture with nothing else in it. */
const SHRUNK = jpeg({ size: [16, 12] })
const unit = { id: 'u1', name: '1A' } as Parameters<typeof HandoverPanel>[0]['unit']
const viewer = { current: null }

let root: Root, host: HTMLDivElement, out: Blob[] = []
const settle = (ms = 0): Promise<void> => act(async () => { await new Promise((r) => setTimeout(r, ms)); await new Promise((r) => setTimeout(r)) })
const show = async (e: ReactElement): Promise<void> => { await act(async () => root.render(e)); await settle() }
const press = async (label: string): Promise<void> => {
  const b = Array.from(document.querySelectorAll('button')).find((x) => x.textContent === label || x.getAttribute('aria-label') === label)
  if (!b) throw new Error(`no button "${label}"`)
  await act(async () => { b.click() }); await settle(20)
}
const drop = async (bytes: Uint8Array): Promise<void> => {
  const input = document.querySelector<HTMLInputElement>('input[type=file][accept="image/*"]')!
  Object.defineProperty(input, 'files', { configurable: true, value: [new File([bytes as BlobPart], 'IMG_1.jpg', { type: 'image/jpeg' })] })
  await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })) }); await settle(20)
}
const line = (): string | undefined => document.querySelector('[data-testid=photo-line]')?.textContent ?? undefined

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 24, 12) })
  db.photos.clear(); db.kept.clear(); db.snags = []; out = []
  vi.stubGlobal('createImageBitmap', async () => ({ width: 16, height: 12, close() {} }))
  vi.stubGlobal('OffscreenCanvas', class { getContext() { return { drawImage() {} } } async convertToBlob() { return new Blob([SHRUNK as BlobPart], { type: 'image/jpeg' }) } })
  URL.createObjectURL = (b) => { out.push(b as Blob); return 'blob:x' }
  URL.revokeObjectURL = () => {}
  HTMLAnchorElement.prototype.click = () => {}
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.useRealTimers(); vi.unstubAllGlobals() })

const PANELS: Array<[string, () => ReactElement, () => Promise<void>]> = [
  ['snag', () => <SnagPanel projectKey="casa" />, () => press(en.new)],
  ['daily report', () => <DailyReportPanel projectKey="casa" />, async () => {}],
  ['inspection', () => <InspectionPanel projectKey="casa" viewerApiRef={viewer} selectedGlobalId={null} />, () => press(en.insp.new)],
]

describe.each(PANELS)('a photo of a %s', (_, panel, open) => {
  it('keeps when and where, next to the shrunk picture, and says so when it is large', async () => {
    await show(panel()); await open(); await drop(PHONE)
    const [p] = [...db.photos.values()] as StoredPhoto[]
    expect(p.read).toMatchObject({ at: '2026-12-20T23:40:00', zone: '+01:00', place: { lat: 40.4166667, lon: -3.7 }, make: 'Fabricado', model: 'Prueba 1' })
    expect(p.createdAt.slice(0, 10)).toBe('2026-12-24')
    expect(new Uint8Array(await p.blob.arrayBuffer())).toEqual(SHRUNK)
    expect(line()).toBeUndefined()
    const closed = vi.fn(), off = addPanelCloser(closed)
    await press(en.photoLarge); off()
    expect(closed, 'it closed the panel it is in').not.toHaveBeenCalled()
    expect(line()).toMatch(/^Taken on Dec 20, 2026, 11:40\sPM · With its location$/)
  })
  it('one that says nothing keeps nothing and has no line', async () => {
    await show(panel()); await open(); await drop(jpeg({}))
    expect('read' in ([...db.photos.values()] as StoredPhoto[])[0]).toBe(false)
    await press(en.photoLarge)
    expect(document.querySelector('[role=dialog] img')).toBeTruthy()
    expect(line()).toBeUndefined()
  })
})

// ── What goes out ─────────────────────────────────────────────────────────────

const READ = { v: 1, at: '2026-12-20T23:40:00', zone: '+01:00', gpsAt: null, place: { lat: 40.4166667, lon: -3.7, errorM: 5 }, altM: 650, look: { deg: 90, north: 'true' }, focal35: 26, fov: { h: 67.3, v: 53.1 }, orientation: 1, make: 'Fabricado', model: 'Prueba 1', drone: null, pano: null } as const
const photo = (read: boolean): void => { db.photos.set('casa::p1', { project: 'casa', id: 'p1', blob: new Blob([SHRUNK as BlobPart]), width: 16, height: 12, createdAt: '2026-12-24T11:00:00.000Z', ...(read ? { read: READ } : {}) }) }
const snag = (): Snag => ({ ...createSnag({ title: 'Crack', photoIds: ['p1'] }), id: 's1' })
const WAYS: Array<[string, () => ReactElement, () => Promise<void>, () => void]> = [
  ['the PDF of the snags', () => <SnagPanel projectKey="casa" />, () => press(en.exportPdf), () => { db.snags = [snag()] }],
  ['the PDF of the daily reports', () => <DailyReportPanel projectKey="casa" />, () => press(en.daily.exportPdf), () => { const d = localDate(); db.kept.set(d, { ...createDailyReport(d), photoIds: ['p1'] }) }],
  ['the PDF of an inspection', () => <InspectionPanel projectKey="casa" viewerApiRef={viewer} selectedGlobalId={null} />, async () => { await act(async () => { document.querySelector<HTMLButtonElement>('ul button')!.click() }); await press(en.insp.exportPdf) }, () => { const i = createInspection(builtInTemplates((k) => k)[0]); db.kept.set('i1', addItemPhoto({ ...i, id: 'i1' }, i.items[0].id, 'p1')) }],
  ['the PDF of a handover', () => <HandoverPanel unit={unit} project="casa" onClose={() => {}} onSigned={() => {}} />, () => press(en.handover.exportPdf), () => { const h = createHandover(unit), r = markItem({ ...h, id: 'h1' }, h.checklist[0].id, 'defect', { title: 'x', trade: 'y' }); db.kept.set('h1', { ...r.handover, checklist: r.handover.checklist.map((c) => (c.snagId ? { ...c, snagId: 's1' } : c)) }); db.snags = [snag()] }],
]

describe('what leaves the browser is as before', () => {
  it.each(WAYS)('%s', async (_, panel, go, seed) => {
    const files: string[] = []
    seed()
    const kept = structuredClone({ a: [...db.kept], b: db.snags })
    for (const read of [false, true]) {
      db.kept = new Map(kept.a); db.snags = kept.b; photo(read); out = []
      await act(async () => root.render(<div key={String(read)}>{panel()}</div>)); await settle()
      await go()
      const pdf = out.find((b) => b.type === 'application/pdf')
      expect(pdf, 'no PDF came out').toBeTruthy()
      files.push(Array.from(new Uint8Array(await pdf!.arrayBuffer()), (c) => String.fromCharCode(c)).join(''))
    }
    // The photo is in it, and that a place and a device were kept changes no byte.
    expect(files[1]).toContain(String.fromCharCode(...SHRUNK))
    expect(files[1] === files[0]).toBe(true)
    for (const x of ['40.41', '-3.7', 'Fabricado', 'Prueba', '23:40', 'Exif']) expect(files[1]).not.toContain(x)
  })

  it('nothing else takes these photos out: a new way has to be added above', () => {
    // site-copy.ts is the full copy that a person makes of their own work: the photos go as they are, and the dialog says so (site-copy.test.ts). full-house.ts only fills the browser of a test.
    const files = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${d}/${e.name}`) : /\.tsx?$/.test(e.name) && !e.name.includes('.test.') ? [`${d}/${e.name}`] : []))
    expect(files('src').filter((f) => /\bloadPhoto\(|['"]ifc-site-snags['"]/.test(readFileSync(f, 'utf8'))).map((f) => f.split('/').pop()).sort())
      .toEqual(['DailyReportPanel.tsx', 'HandoverPanel.tsx', 'InspectionPanel.tsx', 'PhotoThumb.tsx', 'SnagPanel.tsx', 'full-house.ts', 'site-copy.ts', 'snag-store.ts'])
  })
})
