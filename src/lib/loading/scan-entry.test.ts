import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { homeTakesDrop, isScanFileName, scanLinkStandsAlone, UPLOAD_ACCEPT } from './scan-entry'
import { POINTCLOUD_EXTENSIONS } from './drop-routing'
import { SCAN_FILE_EXTENSIONS } from './scan-entry'
import { parseAppUrlParams } from '../url-params'

const files = (...names: string[]): { name: string }[] => names.map((name) => ({ name }))

describe('a scan opens the viewer from the home page', () => {
  it.each(['site.las', 'SITE.LAZ', 'site.copc.laz', 'site.copc', 'tower.e57'])('takes %s', (n) => {
    expect(homeTakesDrop(files(n))).toBe(true)
  })
  it('takes an IFC that comes with a scan, and leaves every other drop to the browser', () => {
    expect(homeTakesDrop(files('a.ifc', 'site.laz'))).toBe(true)
    for (const n of ['a.ifc', 'notes.txt', 'photo.jpg', 'chair.glb', 'laz']) expect(homeTakesDrop(files(n)), n).toBe(false)
    expect(homeTakesDrop([])).toBe(false)
  })
  it('names only formats the viewer routes to the scan loader', () => {
    for (const e of SCAN_FILE_EXTENSIONS) expect(POINTCLOUD_EXTENSIONS as readonly string[]).toContain(e)
  })
  it('the upload dialog lets both be picked', () => {
    expect(UPLOAD_ACCEPT).toBe('.ifc,.las,.laz,.copc,.e57')
    expect(readFileSync('src/components/UploadOverlay.tsx', 'utf8')).toContain('accept={UPLOAD_ACCEPT}')
    expect(isScanFileName('a.ifc')).toBe(false)
  })
  it('App listens on the home page and hands it the same route as the viewer', () => {
    const app = readFileSync('src/App.tsx', 'utf8').replace(/\r\n/g, '\n')
    expect(app).toContain("const onHome = route === 'landing'")
    expect(app).toMatch(/if \(!homeTakesDrop\(files\)\) return\n\s+setRoute\('viewer'\)/)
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
