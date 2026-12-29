// The files in public/ are what the writers (build-mall-gallery.py, build-mall-shops.py) left
// there. Read as text: that every shop fits its unit, that nothing real is copied, and that the
// scene opens all of them.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const at = (p: string): string => path.join(process.cwd(), 'public', p)
const read = (p: string): string => readFileSync(at(p), 'utf8')
const DIR = 'models/mall-shops', files = readdirSync(at(DIR)).filter((f) => /^unit-[ab]-\d\d-.*\.ifc$/.test(f)).sort()
const gallery = read(`${DIR}/mall-gallery.ifc`), shops = files.map((name) => ({ name, text: read(`${DIR}/${name}`), unit: name.slice(5, 9).toUpperCase() }))
const count = (t: string, cls: string): number => (t.match(new RegExp(`=${cls}\\(`, 'g')) ?? []).length
const conversion = (t: string): number[] => /=IFCMAPCONVERSION\([^,]*,[^,]*,([^)]*)\)/.exec(t)![1].split(',').map(Number)
/** Single values of a property set, by its name. */
const props = (t: string, set: string): Record<string, string> => {
  const list = new RegExp(`=IFCPROPERTYSET\\('[^']*',#\\d+,'${set}',[^,]*,\\(([^)]*)\\)`).exec(t)
  return Object.fromEntries((list?.[1].split(',') ?? []).map((id) => new RegExp(`^${id}=IFCPROPERTYSINGLEVALUE\\('([^']*)',[^,]*,IFC\\w+\\('?([^')]*)'?\\)`, 'm').exec(t)?.slice(1) as [string, string]).filter(Boolean))
}

describe('shops made to the measure of their unit', () => {
  it('has a dozen of them, of eleven trades', () => {
    expect(files).toHaveLength(12)
    expect(new Set(files.map((f) => f.slice(10, -4))).size).toBe(11)
  })
  it.each(shops)('$name is a whole shop, and says that it is a demo', ({ text, unit }) => {
    expect(text).toMatch(/FILE_SCHEMA\(\('IFC4X3/)
    expect(text.length).toBeLessThan(6_000_000)
    // A front, a floor, light, sprinklers, a way out at the back, rooms with their areas.
    for (const cls of ['IFCCOVERING', 'IFCLIGHTFIXTURE', 'IFCFIRESUPPRESSIONTERMINAL', 'IFCSENSOR', 'IFCDUCTSEGMENT', 'IFCSIGN', 'IFCSPACE', 'IFCDOOR']) expect(count(text, cls), cls).toBeGreaterThan(0)
    expect(text).toMatch(/Back door to the service corridor/)
    expect(text).toMatch(/Till|till|Checkout|Reception|ounter|Host|desk|help bar/)
    expect(text).toMatch(/invented/)
    const p = props(text, 'IFCVO_ShopUnit')
    expect(p).toMatchObject({ DataStatus: 'DEMO', UnitNumber: unit })
  })
  it.each(shops)('$name is as wide and as deep as the gallery has its unit, and stands on the same grid', ({ text, unit }) => {
    const shop = props(text, 'IFCVO_ShopUnit'), hole = props(gallery, `IFCVO_Unit_${unit}`)
    for (const [k, g] of [['FrontWidth_m', 'Width_m'], ['Depth_m', 'Depth_m']]) expect(Number(shop[k]), k).toBeCloseTo(Number(hole[g]), 2)
    const [e, n, z, a, o] = conversion(text), [ge, gn, gz, ga, go] = conversion(gallery)
    expect(z).toBe(gz)
    expect(Math.hypot(e - ge, n - gn)).toBeLessThan(65)
    // Along the gallery or right round: the two sides face each other.
    expect(Math.abs(a * ga + o * go)).toBeCloseTo(1, 5)
  })
  it('gives every rooted thing an id of its own', () => {
    for (const { name, text } of [...shops, { name: 'gallery', text: gallery }]) {
      const ids = [...text.matchAll(/=IFC\w+\('([0-9A-Za-z_$]{22})',#/g)].map((m) => m[1])
      expect(ids.length, name).toBeGreaterThan(90)
      expect(new Set(ids).size, name).toBe(ids.length)
    }
  })
})

describe('the gallery they stand in', () => {
  it('has two levels joined by escalators and a lift, a skylight, toilets and corridors at the back', () => {
    expect(count(gallery, 'IFCTRANSPORTELEMENT')).toBe(3)
    expect(gallery.match(/\.ESCALATOR\./g)?.length).toBeGreaterThanOrEqual(2)
    for (const what of ['Skylight glass', 'Skylight frame', 'Glass balustrade', 'Service corridor', 'Toilets', 'Planter with seat', 'Hoarding of the empty unit']) expect(gallery).toContain(what)
    expect(gallery).toMatch(/the real centre does not look like this inside/)
  })
  it('opens with all its shops, and says what is mapped and what is not', () => {
    const scene = JSON.parse(read('scenes/shopping-centre-shops.scene.json')) as { meta: { title: string; notes: string[]; license: string }; models: Array<{ url: string }>; view: { map: string } }
    expect(scene.models.map((m) => m.url)).toEqual(['mall-gallery.ifc', ...files].map((f) => `/${DIR}/${f}`))
    for (const m of scene.models) expect(existsSync(at(m.url))).toBe(true)
    expect(scene.meta.title).toMatch(/demo/); expect(scene.meta.notes.join(' ')).toMatch(/INVENTED/); expect(scene.meta.license).toMatch(/OpenStreetMap/)
    expect(scene.view.map).toBe('terrain,buildings')
  })
})
