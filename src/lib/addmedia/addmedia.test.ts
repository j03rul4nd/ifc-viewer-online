import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { ADD_KINDS, ADD_OPTIONS, CAMERA_OPTIONS, classifyAddFile, compatIssue, isHeicFile, isQuickTimeFile, matchSidecar, planAdd } from './add-kinds'
import { parseDjiSrt, parseDjiXmp, trackSummary } from './dji-track'
import { addSheetReducer, isOpen, type AddSheetState } from './add-sheet-state'
import { exampleFileName, localized, parseExamplesManifest, pickVariant } from './examples'
import { coverKey, heightColour, projectIsometric, readCover, writeCover } from './cover'

const f = (name: string, type = ''): File => new File(['x'], name, { type })
const SAFARI = { canHeic: true, canHevc: true }
const CHROME = { canHeic: false, canHevc: false }

describe('add kinds', () => {
  it('lists the seven kinds and none needs a model', () => {
    expect(ADD_KINDS).toEqual(['photo', 'video', 'drone', 'pointcloud', 'splat', 'colmap', 'ifc'])
    for (const k of ADD_KINDS) expect(ADD_OPTIONS[k].needsModel).toBe(false)
  })
  it('photo picker accepts HEIC and the camera variant captures', () => {
    expect(ADD_OPTIONS.photo.accept).toContain('.heic')
    expect(ADD_OPTIONS.photo.accept).toContain('image/*')
    expect(CAMERA_OPTIONS.photo?.capture).toBe('environment')
    expect(ADD_OPTIONS.drone.accept).toContain('.srt')
    expect(ADD_OPTIONS.video.accept).toContain('.mov')
  })
  it('classifies by extension and mime', () => {
    expect(classifyAddFile(f('IMG_0001.HEIC'))).toBe('photo')
    expect(classifyAddFile(f('blob', 'image/heic'))).toBe('photo')
    expect(classifyAddFile(f('IMG_0002.MOV'))).toBe('video')
    expect(classifyAddFile(f('DJI_0001.SRT'))).toBe('srt')
    expect(classifyAddFile(f('scan.copc.laz'))).toBe('pointcloud')
    expect(classifyAddFile(f('site.sog'))).toBe('splat')
    expect(classifyAddFile(f('cameras.bin'))).toBe('colmap')
    expect(classifyAddFile(f('house.IFC'))).toBe('ifc')
    expect(classifyAddFile(f('notes.docx'))).toBe('other')
  })
  it('flags HEIC and QuickTime only where the browser cannot show them', () => {
    expect(isHeicFile(f('a.heif'))).toBe(true)
    expect(isQuickTimeFile(f('clip', 'video/quicktime'))).toBe(true)
    expect(compatIssue(f('a.heic'), SAFARI)).toBeNull()
    expect(compatIssue(f('a.heic'), CHROME)).toBe('heic-unsupported')
    expect(compatIssue(f('a.mov'), CHROME)).toBe('hevc-maybe')
    expect(compatIssue(f('a.mp4'), CHROME)).toBeNull()
  })
  it('plans a drone pick: video + SRT split, HEIC dropped on Chrome', () => {
    const p = planAdd('drone', [f('DJI_0001.MP4'), f('DJI_0001.SRT')], CHROME)
    expect(p.droneVideos.map((x) => x.name)).toEqual(['DJI_0001.MP4'])
    expect(p.sidecars.map((x) => x.name)).toEqual(['DJI_0001.SRT'])
    expect(p.route).toEqual([])
    const q = planAdd('photo', [f('a.heic'), f('b.jpg')], CHROME)
    expect(q.route.map((x) => x.name)).toEqual(['b.jpg'])
    expect(q.issues).toEqual([{ file: 'a.heic', issue: 'heic-unsupported' }])
    const v = planAdd('video', [f('a.mp4')], SAFARI)
    expect(v.route.length).toBe(1)
    expect(v.droneVideos.length).toBe(0)
  })
  it('matches a sidecar by stem, or the only one', () => {
    const s = [f('DJI_0001.SRT'), f('DJI_0002.SRT')]
    expect(matchSidecar('DJI_0002.MP4', s)?.name).toBe('DJI_0002.SRT')
    expect(matchSidecar('other.mp4', [f('x.srt')])?.name).toBe('x.srt')
    expect(matchSidecar('other.mp4', s)).toBeNull()
  })
})

describe('DJI track', () => {
  it('parses the new SRT layout', () => {
    const srt = `1\n00:00:00,000 --> 00:00:00,033\n<font size="28">FrameCnt: 1, DiffTime: 33ms\n2023-05-01 10:00:00.000\n[iso: 100] [latitude: 41.403630] [longitude: 2.174360] [rel_alt: 52.100 abs_alt: 120.400]</font>\n\n2\n00:00:01,000 --> 00:00:01,033\n[latitude: 41.403700] [longitude: 2.174400] [rel_alt: 55.000 abs_alt: 123.300]\n`
    const t = parseDjiSrt(srt)
    expect(t).toHaveLength(2)
    expect(t[0]).toEqual({ t: 0, lat: 41.40363, lon: 2.17436, alt: 52.1 })
    expect(t[1].t).toBe(1)
    expect(trackSummary(t)?.durationS).toBe(1)
  })
  it('parses the old GPS(lon,lat,alt) layout and skips zero fixes', () => {
    const srt = '1\r\n00:00:00,000 --> 00:00:01,000\r\nGPS(2.1744,41.4036,19) BAROMETER:50.2\r\n\r\n2\r\n00:00:01,000 --> 00:00:02,000\r\nGPS(0.0,0.0,0)\r\n'
    const t = parseDjiSrt(srt)
    expect(t).toEqual([{ t: 0, lat: 41.4036, lon: 2.1744, alt: 50.2 }])
  })
  it('reads DJI XMP attributes', () => {
    expect(parseDjiXmp('<rdf drone-dji:GpsLatitude="+41.40" drone-dji:GpsLongitude="+2.17" drone-dji:RelativeAltitude="+60.1"/>'))
      .toEqual({ lat: 41.4, lon: 2.17, alt: 60.1 })
    expect(parseDjiXmp('no xmp here')).toBeNull()
    expect(trackSummary([])).toBeNull()
  })
})

describe('add sheet state', () => {
  it('runs open → pick → cancel → pick → added', () => {
    let s: AddSheetState = { step: 'closed' }
    expect(addSheetReducer(s, { type: 'pick', kind: 'photo' })).toEqual(s)
    s = addSheetReducer(s, { type: 'open' }); expect(isOpen(s)).toBe(true)
    s = addSheetReducer(s, { type: 'pick', kind: 'video' }); expect(s).toEqual({ step: 'picking', kind: 'video' })
    s = addSheetReducer(s, { type: 'cancelPick' }); expect(s.step).toBe('menu')
    s = addSheetReducer(s, { type: 'pick', kind: 'drone' })
    s = addSheetReducer(s, { type: 'drone', video: 'DJI.MP4', track: null, placed: false }); expect(s.step).toBe('drone')
    s = addSheetReducer(s, { type: 'back' }); expect(s.step).toBe('menu')
    s = addSheetReducer(s, { type: 'added' }); expect(isOpen(s)).toBe(false)
  })
})

describe('examples manifest', () => {
  const manifest = {
    examples: [
      { id: 'glories', kind: 'pointcloud', format: 'copc', title: { en: 'Glories', es: 'Glòries ES' }, description: {}, center_lonlat: [2.18, 41.4],
        files: { desktop: { url: 'g/glories.copc.laz', bytes: 10 } }, cover: null },
      { id: 'pending', kind: 'splat', format: 'sog', title: { en: 'P' }, files: {}, cover: null },
      { id: 'bad', kind: 'mesh', files: { desktop: { url: 'x' } } },
      { id: 'cdn', kind: 'splat', format: 'sog', title: { en: 'C' }, files: { desktop: { url: 'https://cdn.example/a.sog', bytes: 9 }, mobile: { url: 'https://cdn.example/m.sog', bytes: 4 } }, cover: 'c.webp' },
    ],
  }
  it('keeps hosted, well-formed entries and resolves URLs', () => {
    const list = parseExamplesManifest(manifest, '/examples/reality/manifest.json')
    expect(list.map((e) => e.id)).toEqual(['glories', 'cdn'])
    expect(list[0].desktop?.url).toBe('/examples/reality/g/glories.copc.laz')
    expect(list[0].mobile?.url).toBe(list[0].desktop?.url)
    expect(list[0].centerLonLat).toEqual([2.18, 41.4])
    expect(list[1].cover).toBe('/examples/reality/c.webp')
    expect(pickVariant(list[1], true).url).toBe('https://cdn.example/m.sog')
    expect(pickVariant(list[1], false).url).toBe('https://cdn.example/a.sog')
    expect(exampleFileName(list[0], list[0].desktop!)).toBe('glories-glories.copc.laz')
    expect(parseExamplesManifest(null)).toEqual([])
  })
  it('reads the companion model and resolves its URLs', () => {
    const list = parseExamplesManifest({ examples: [
      { id: 'm', kind: 'pointcloud', format: 'copc', files: { desktop: { url: 'm/a.copc.laz', bytes: 1 } }, model: { glb: 'm/model.glb', json: 'm/model.json' } },
      { id: 'n', kind: 'pointcloud', format: 'copc', files: { desktop: { url: 'n/a.copc.laz', bytes: 1 } }, model: { glb: 'n/model.glb' } },
    ] }, '/examples/reality/manifest.json')
    expect(list[0].model).toEqual({ glb: '/examples/reality/m/model.glb', json: '/examples/reality/m/model.json' })
    expect(list[1].model).toBeNull()
  })
  it('shipped manifest: every hosted file and cover exists, fits Pages, and credits its source', () => {
    const dir = resolve(__dirname, '../../../public/examples/reality')
    const raw = JSON.parse(readFileSync(resolve(dir, 'manifest.json'), 'utf8')) as { examples: Array<Record<string, unknown>> }
    const list = parseExamplesManifest(raw, '/examples/reality/manifest.json')
    expect(list.length).toBeGreaterThanOrEqual(9)
    const local = (u: string): string => resolve(dir, u.replace('/examples/reality/', ''))
    for (const ex of list) {
      expect(ex.attribution, ex.id).not.toBe('')
      expect(ex.licence, ex.id).not.toBe('')
      for (const f of [ex.desktop, ex.mobile]) {
        if (!f) continue
        expect(existsSync(local(f.url)), f.url).toBe(true)
        const size = statSync(local(f.url)).size
        expect(size, f.url).toBe(f.bytes)
        expect(size, f.url).toBeLessThanOrEqual(20e6)
      }
      if (ex.model) for (const u of [ex.model.glb, ex.model.json]) expect(existsSync(local(u)), u).toBe(true)
    }
    for (const e of raw.examples) {
      const covers = e.covers as Record<string, string>
      for (const k of ['16x9', '1x1']) {
        const p = resolve(dir, covers[k])
        expect(existsSync(p), covers[k]).toBe(true)
        expect(statSync(p).size, covers[k]).toBeLessThanOrEqual(150_000)
      }
      if (e.crs === 'EPSG:2154') expect((e.vertical as Record<string, string>).datum).toBe('NGF-IGN69')
    }
  })
  it('localises with fallback', () => {
    expect(localized({ en: 'A', es: 'B' }, 'es-ES')).toBe('B')
    expect(localized({ en: 'A' }, 'ja')).toBe('A')
    expect(localized({}, 'ja')).toBe('')
  })
})

describe('cover', () => {
  it('projects into the square, back to front', () => {
    const pos = new Float32Array([0, 0, 0, 10, 0, 0, 0, 10, 0, 0, 0, 10])
    const pts = projectIsometric(pos, 100)
    expect(pts).toHaveLength(4)
    for (const p of pts) { expect(p.x).toBeGreaterThanOrEqual(0); expect(p.x).toBeLessThanOrEqual(100); expect(p.y).toBeGreaterThanOrEqual(0); expect(p.y).toBeLessThanOrEqual(100) }
    for (let i = 1; i < pts.length; i++) expect(pts[i - 1].depth).toBeGreaterThanOrEqual(pts[i].depth)
    expect(projectIsometric(new Float32Array(), 10)).toEqual([])
  })
  it('ramps height colour and caches by sanitised key', () => {
    expect(heightColour(-1)).toEqual(heightColour(0))
    expect(heightColour(2)).toEqual(heightColour(1))
    const mem = new Map<string, string>()
    const store = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v) } }
    writeCover('a b/c', 'data:x', store)
    expect(coverKey('a b/c')).toBe('ifcv.cover.a_b_c')
    expect(readCover('a b/c', store)).toBe('data:x')
    expect(readCover('missing', store)).toBeNull()
  })
})

describe('empty-scene splat framing', async () => {
  const THREE = await import('three')
  const { viewForBox, frameSplatOnEmptyScene } = await import('./frame-splat')
  it('looks at the box centre from outside it', () => {
    const box = new THREE.Box3(new THREE.Vector3(100, 0, 100), new THREE.Vector3(110, 10, 110))
    const v = viewForBox(box)!
    expect(v.target.toArray()).toEqual([105, 5, 105])
    expect(v.position.distanceTo(v.target)).toBeGreaterThan(box.getSize(new THREE.Vector3()).length() / 2)
    expect(viewForBox(new THREE.Box3())).toBeNull()
  })
  it('sets the view from the last layer and tolerates no host', () => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2))
    mesh.position.set(50, 0, 0)
    const calls: unknown[] = []
    frameSplatOnEmptyScene([{ object: mesh }], { setView: (p, t) => calls.push([p, t]) })
    expect(calls).toHaveLength(1)
    expect(() => frameSplatOnEmptyScene([{ object: mesh }], null)).not.toThrow()
  })
})
