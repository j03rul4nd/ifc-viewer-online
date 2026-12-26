// The numbers of /blog/reduce-ifc-file-size/: how much a ZIP saves on four IFC
// files of this repository, and where the bytes of each one go.
//
//   node scripts/blog/measure-ifc-size.mjs            # prints, and writes measured/ifc-size.json
//
// ZIP: deflate at level 6, one entry, as an .ifczip. The result is unpacked again and
// compared byte for byte. Bytes by use: every line of the file goes to one of
// four groups by its entity, and the groups add up to the whole file.
import { readFileSync, writeFileSync } from 'node:fs'
import { deflateRawSync, inflateRawSync } from 'node:zlib'
import { basename } from 'node:path'

export const FILES = [
  ['hotel', 'public/models/hotel-vela/BCN-IVO-ZZ-XX-M3-A-0002.ifc'],
  ['apartments', 'public/models/tuwien-vienna/vienna-apartment-building.ifc'],
  ['house', 'public/models/fzk-haus/AC20-FZK-Haus-vielha.ifc'],
  ['steel', 'public/models/steel-demo/steel-hall.ifc'],
]

/** Size of a ZIP with this one file: the packed bytes, two headers with the name, and the end record. */
const zipSize = (packed, name) => packed + 30 + name.length + 46 + name.length + 22

const PROPERTIES = /^IFC(PROPERTY|QUANTITY|ELEMENTQUANTITY|PHYSICAL|COMPLEXPROPERTY|DOORLINING|DOORPANEL|WINDOWLINING|WINDOWPANEL|RELDEFINESBYPROPERTIES)/
const GEOMETRY = /^IFC(CARTESIAN|DIRECTION|AXIS|LOCALPLACEMENT|POLY|LINE$|CIRCLE|ELLIPSE|TRIMMEDCURVE|COMPOSITECURVE|COMPOSITEPROFILE|INDEXED|TRIANGULATED|TESSELLATED|FACE|CLOSEDSHELL|OPENSHELL|SHELLBASED|CONNECTEDFACE|MANIFOLD|FACETED|ADVANCED|EXTRUDED|SURFACE(OF|CURVESWEPT)|SWEPT|BOOLEAN|HALFSPACE|BOUNDINGBOX|MAPPEDITEM|REPRESENTATIONMAP|SHAPEREPRESENTATION|PRODUCTDEFINITIONSHAPE|PLANE|CYLINDRICAL|BSPLINE|RATIONAL|VERTEX|EDGE|ORIENTEDEDGE|ARBITRARY|RECTANGLE|IPROFILE|ISHAPE|USHAPE|LSHAPE|TSHAPE|CIRCLEHOLLOW|GEOMETRICSET|GEOMETRICCURVESET|ISHAPEPROFILE|CSG|BLOCK|REVOLVED|PCURVE|SEAMCURVE|VECTOR|CONNECTIONSURFACE|CURVEBOUNDED)/

export function bytesByUse(text) {
  const out = { geometry: 0, properties: 0, relations: 0, rest: 0 }, types = {}
  // A statement ends with ";" at the end of a line; strings never hold a line break.
  let last = 0
  for (const m of text.matchAll(/;[ \t]*\r?\n/g)) {
    const end = m.index + m[0].length, line = text.slice(last, end), type = /^\s*#\d+\s*=\s*([A-Z0-9]+)/.exec(line)?.[1] ?? ''
    const use = PROPERTIES.test(type) ? 'properties' : GEOMETRY.test(type) ? 'geometry' : /^IFCREL/.test(type) ? 'relations' : 'rest'
    out[use] += line.length; types[type] = (types[type] ?? 0) + line.length; last = end
  }
  out.rest += text.length - last
  return { ...out, top: Object.entries(types).sort((a, b) => b[1] - a[1]).slice(0, 40) }
}

export function measure() {
  return Object.fromEntries(FILES.map(([id, file]) => {
    const raw = readFileSync(file), packed = deflateRawSync(raw, { level: 6 })
    if (!inflateRawSync(packed).equals(raw)) throw new Error(`${file}: the unpacked file differs`)
    const { top, ...use } = bytesByUse(raw.toString('latin1'))
    if (process.argv.includes('--types')) console.log(id, top.map(([t, n]) => `${t} ${n}`).join(' · '))
    return [id, { file, bytes: raw.length, zip: zipSize(packed.length, basename(file)), use }]
  }))
}

if (process.argv[1]?.endsWith('measure-ifc-size.mjs')) {
  const r = measure()
  for (const [id, x] of Object.entries(r)) console.log(id, x.bytes, x.zip, `-${((1 - x.zip / x.bytes) * 100).toFixed(1)} %`, Object.entries(x.use).map(([k, n]) => `${k} ${((n / x.bytes) * 100).toFixed(1)}%`).join(' '))
  writeFileSync('scripts/blog/measured/ifc-size.json', `${JSON.stringify(r, null, 2)}\n`)
}
