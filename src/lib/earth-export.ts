// ─── Models for Google Earth ─────────────────────────────────────────
// Google Earth opens no IFC. Earth Pro takes a KMZ: a COLLADA model and a small KML
// that says where it stands. Earth on the web takes a GLB, and the reader places it.
//
// Both files are the same model: metres, turned so that north is north, its origin on
// the ground under the middle of the plan. The place comes from the map, so the map has
// to be on. Written in the browser; nothing is uploaded.
//
// The height is given over the GROUND by default. Google's relief and ours differ by some
// metres, and a true height above the sea would leave the model afloat, or buried.

import type * as THREE_NS from 'three'
import { buildArGroup, disposeGroup, partsFromFragments, partsFromObject, type ArPart, type FragmentsLike } from './arExport'

export interface EarthPlace {
  lat: number
  lon: number
  /** Ground there above the sea, metres; null when the map cannot say. */
  groundM: number | null
}

/** What the map answers: the place of a scene point, and the height (scene y) of its ground. */
export interface EarthMap {
  geoOf(p: THREE_NS.Vector3, onTerrain: boolean): { lat: number; lon: number; elevationM: number | null } | null
  groundY(x: number, z: number): number | null
}

export interface EarthModel {
  object: THREE_NS.Object3D
  fragments?: unknown
}

/** More than this and Google Earth stops answering: the smallest parts stay out, and the reader is told. */
export const EARTH_MAX_TRIANGLES = 1_000_000

const M_PER_DEG = 111_320

/** Which way the scene's -z looks, radians clockwise from north. Read over 100 m of the map. */
export function sceneBearing(map: EarthMap, at: { x: number; y: number; z: number }, THREE: typeof THREE_NS): number | null {
  const a = map.geoOf(new THREE.Vector3(at.x, at.y, at.z), false), b = map.geoOf(new THREE.Vector3(at.x, at.y, at.z - 100), false)
  if (!a || !b) return null
  return Math.atan2((b.lon - a.lon) * Math.cos((a.lat * Math.PI) / 180), b.lat - a.lat)
}

const xml = (s: string): string => s.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]!)
const num = (v: number, d: number): string => { const s = v.toFixed(d); return s.includes('.') ? s.replace(/\.?0+$/, '') || '0' : s }

/**
 * A share of one that reads the same in any language: `7098e-4`. Google Earth Pro reads colours by the
 * rules of the computer it runs on, and where the comma is the decimal sign 0.7098 was 0: all black.
 */
const plain = (v: number): string => { const n = Math.round(v * 1e4); return n % 1e4 === 0 ? String(n / 1e4) : `${n}e-4` }

/** COLLADA 1.4.1 of a group whose meshes hold their vertices in place: y up in, z up out.
 *  Colours go without a decimal point: see `plain`. */
export function colladaOf(group: THREE_NS.Object3D): string {
  const effects: string[] = [], materials: string[] = [], geometries: string[] = [], nodes: string[] = []
  group.children.forEach((child, k) => {
    const mesh = child as THREE_NS.Mesh, m = mesh.material as THREE_NS.MeshStandardMaterial, g = mesh.geometry
    const pos = g.getAttribute('position'), nrm = g.getAttribute('normal'), index = g.index!
    const hex = m.color.getHex(), rgb = [hex >> 16 & 255, hex >> 8 & 255, hex & 255].map((c) => plain(c / 255)).join(' ')
    const p: string[] = [], n: string[] = [], t: string[] = []
    for (let i = 0; i < pos.count; i++) {
      p.push(num(pos.getX(i), 3), num(-pos.getZ(i), 3), num(pos.getY(i), 3))
      n.push(num(nrm.getX(i), 2), num(-nrm.getZ(i), 2), num(nrm.getY(i), 2))
    }
    for (let i = 0; i < index.count; i++) t.push(String(index.getX(i)))
    effects.push(`<effect id="e${k}"><profile_COMMON><technique sid="common"><lambert><diffuse><color>${rgb} 1</color></diffuse>`
      + (m.opacity < 1 ? `<transparent opaque="A_ONE"><color>1 1 1 1</color></transparent><transparency><float>${plain(m.opacity)}</float></transparency>` : '')
      + '</lambert></technique></profile_COMMON><extra><technique profile="GOOGLEEARTH"><double_sided>1</double_sided></technique></extra></effect>')
    materials.push(`<material id="m${k}"><instance_effect url="#e${k}"/></material>`)
    const source = (id: string, list: string[]): string => `<source id="${id}"><float_array id="${id}a" count="${list.length}">${list.join(' ')}</float_array><technique_common><accessor source="#${id}a" count="${list.length / 3}" stride="3"><param name="X" type="float"/><param name="Y" type="float"/><param name="Z" type="float"/></accessor></technique_common></source>`
    geometries.push(`<geometry id="g${k}"><mesh>${source(`p${k}`, p)}${source(`n${k}`, n)}<vertices id="v${k}"><input semantic="POSITION" source="#p${k}"/><input semantic="NORMAL" source="#n${k}"/></vertices>`
      + `<triangles material="s${k}" count="${t.length / 3}"><input semantic="VERTEX" source="#v${k}" offset="0"/><p>${t.join(' ')}</p></triangles></mesh></geometry>`)
    nodes.push(`<node id="o${k}"><instance_geometry url="#g${k}"><bind_material><technique_common><instance_material symbol="s${k}" target="#m${k}"/></technique_common></bind_material></instance_geometry></node>`)
  })
  return `<?xml version="1.0" encoding="utf-8"?>\n<COLLADA xmlns="http://www.collada.org/2005/11/COLLADASchema" version="1.4.1"><asset><unit name="meter" meter="1"/><up_axis>Z_UP</up_axis></asset>`
    + `<library_effects>${effects.join('')}</library_effects><library_materials>${materials.join('')}</library_materials><library_geometries>${geometries.join('')}</library_geometries>`
    + `<library_visual_scenes><visual_scene id="scene">${nodes.join('')}</visual_scene></library_visual_scenes><scene><instance_visual_scene url="#scene"/></scene></COLLADA>`
}

/** The KML that stands the model in its place, and flies there. */
export function kmlOf(name: string, place: EarthPlace, height: 'ground' | 'sea', sizeM: number): string {
  const sea = height === 'sea' && place.groundM !== null, at = `<longitude>${place.lon.toFixed(8)}</longitude><latitude>${place.lat.toFixed(8)}</latitude>`
  return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${xml(name)}</name>`
    + `<LookAt>${at}<altitude>0</altitude><heading>0</heading><tilt>60</tilt><range>${Math.round(Math.max(60, sizeM * 2.5))}</range><altitudeMode>relativeToGround</altitudeMode></LookAt>`
    + `<Placemark><name>${xml(name)}</name><Model id="model"><altitudeMode>${sea ? 'absolute' : 'relativeToGround'}</altitudeMode>`
    + `<Location>${at}<altitude>${sea ? num(place.groundM!, 2) : '0'}</altitude></Location><Orientation><heading>0</heading><tilt>0</tilt><roll>0</roll></Orientation>`
    + '<Scale><x>1</x><y>1</y><z>1</z></Scale><Link><href>files/model.dae</href></Link></Model></Placemark></Document></kml>'
}

export interface EarthFile {
  blob: Blob
  place: EarthPlace
  triangles: number
  /** Small parts left out to stay under EARTH_MAX_TRIANGLES. */
  droppedParts: number
}

/** The models as one file for Google Earth. Null when the map cannot say where they are. */
export async function exportForEarth(
  models: ReadonlyArray<EarthModel>, name: string, format: 'kmz' | 'glb', map: EarthMap,
  opts: { height?: 'ground' | 'sea'; maxTriangles?: number } = {},
): Promise<EarthFile | null> {
  const THREE = await import('three')
  const parts: ArPart[] = []
  for (const m of models) {
    m.object.updateWorldMatrix(true, false)
    const f = m.fragments as FragmentsLike | undefined
    // Terrain in the file is left out: Google Earth has its own.
    parts.push(...(f?.getItemsGeometry ? await partsFromFragments(THREE, f, m.object.matrixWorld) : partsFromObject(THREE, m.object)))
  }
  const release = (): null => { for (const p of parts) { p.geometry.dispose(); p.material.dispose() } return null }
  const box = new THREE.Box3()
  for (const p of parts) { p.geometry.computeBoundingBox(); box.union(p.geometry.boundingBox!) }
  if (box.isEmpty()) { release(); throw new Error('No geometry could be read from the model') }
  const at = box.getCenter(new THREE.Vector3())
  at.y = map.groundY(at.x, at.z) ?? box.min.y
  const here = map.geoOf(at, true), bearing = sceneBearing(map, at, THREE)
  if (!here || bearing === null) return release()
  // About its own ground point: north to -z, the ground at 0.
  const turn = new THREE.Matrix4().makeRotationY(-bearing).multiply(new THREE.Matrix4().makeTranslation(-at.x, -at.y, -at.z)), turned = new THREE.Box3()
  for (const p of parts) { p.geometry.applyMatrix4(turn); p.geometry.computeBoundingBox(); turned.union(p.geometry.boundingBox!) }
  const { group, stats } = await buildArGroup(THREE, parts, { maxTriangles: opts.maxTriangles ?? EARTH_MAX_TRIANGLES, keepPlace: true })
  try {
    const place: EarthPlace = { lat: here.lat, lon: here.lon, groundM: here.elevationM }, out = { place, triangles: stats.triangles, droppedParts: stats.droppedParts }
    if (format === 'glb') {
      const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js')
      const bytes = await new GLTFExporter().parseAsync(group, { binary: true })
      return { ...out, blob: new Blob([bytes as ArrayBuffer], { type: 'model/gltf-binary' }) }
    }
    const { zipSync, strToU8 } = await import('fflate')
    const zip = zipSync({ 'doc.kml': strToU8(kmlOf(name, place, opts.height ?? 'ground', turned.min.distanceTo(turned.max))), 'files/model.dae': strToU8(colladaOf(group)) })
    return { ...out, blob: new Blob([zip as BlobPart], { type: 'application/vnd.google-earth.kmz' }) }
  } finally {
    disposeGroup(group)
  }
}

/** Metres between two places, for a check: plenty at the size of a site. */
export const metresApart = (a: { lat: number; lon: number }, b: { lat: number; lon: number }): number =>
  Math.hypot((a.lat - b.lat) * M_PER_DEG, (a.lon - b.lon) * M_PER_DEG * Math.cos((a.lat * Math.PI) / 180))
