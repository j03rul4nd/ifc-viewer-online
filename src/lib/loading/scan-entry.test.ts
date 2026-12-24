import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { homeTakesDrop, isScanFileName, scanLinkStandsAlone, UPLOAD_ACCEPT } from './scan-entry'
import { POINTCLOUD_EXTENSIONS } from './drop-routing'
import { SCAN_FILE_EXTENSIONS } from './scan-entry'
import { parseAppUrlParams } from '../url-params'

const files = (...names: string[]): File[] => names.map((name) => new File(['x'], name))

describe('a file opens the viewer from the home page', () => {
  it.each(['site.las', 'SITE.LAZ', 'site.copc.laz', 'site.copc', 'tower.e57'])('takes %s', (n) => {
    expect(homeTakesDrop(files(n))).toBe(true)
  })
  it('takes IFCs, alone, together or with a scan, and what the open dialog passes on', () => {
    for (const n of [['a.ifc'], ['A.IFC', 'b.ifc'], ['a.ifc', 'site.laz'], ['a.ifc', 'notes.txt'], ['chair.glb'], ['spec.ids']]) {
      expect(homeTakesDrop(files(...n)), n.join()).toBe(true)
    }
  })
  it('refuses what does not open, a lone text file included', () => {
    for (const n of ['notes.txt', 'list.csv', 'photo.jpg', 'offer.pdf', 'laz']) expect(homeTakesDrop(files(n)), n).toBe(false)
    expect(homeTakesDrop([])).toBe(false)
  })
  it('names only formats the viewer routes to the scan loader', () => {
    for (const e of SCAN_FILE_EXTENSIONS) expect(POINTCLOUD_EXTENSIONS as readonly string[]).toContain(e)
  })
  it('the upload dialog lets both be picked', () => {
    expect(UPLOAD_ACCEPT).toBe('.ifc,.ifczip,.las,.laz,.copc,.e57')
    expect(readFileSync('src/components/UploadOverlay.tsx', 'utf8')).toContain('accept={UPLOAD_ACCEPT}')
    expect(isScanFileName('a.ifc')).toBe(false)
  })
  it('App listens on the home page, and shows the overlay there', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app).toContain("useHomeDrop(route === 'landing'")
    expect(app).toContain('<DropOverlay opens')
  })
})

describe('?scan= without a model', () => {
  const alone = (q: string, shared = false): boolean => scanLinkStandsAlone(parseAppUrlParams(q), shared)
  it('opens by itself', () => {
    expect(alone('?scan=https://h/a.laz')).toBe(true)
    expect(alone('?scan=/models/a.las,/models/b.las')).toBe(true)
  })
  it('waits for the model the link carries, and for the host of an embed', () => {
    expect(alone('?scan=https://h/a.laz&model=https://h/a.ifc')).toBe(false)
    expect(alone('?scan=https://h/a.laz&embed=1')).toBe(false)
    expect(alone('?scan=https://h/a.laz', true)).toBe(false)
    expect(alone('?map=terrain')).toBe(false)
  })
  it('is a viewer address for App', () => {
    expect(readFileSync('src/App.tsx', 'utf8')).toContain("if (scanLinkStandsAlone(urlParams)) return 'viewer'")
  })
})
