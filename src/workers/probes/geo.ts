// Geo probe (F4a, owned by that task): site/building placement, MapConversion
// and CRS via runGeorefLadder, length unit, storey elevations, a bbox sample.
// Stub until F4a fills it in. Runs in the validation worker only.
import type { IfcAPI } from 'web-ifc'
import type { ProbeOptions } from './options'

export interface GeoProbeResult {
  kind: 'geo'
}

export function probeGeo(_api: IfcAPI, _modelId: number, _opts: ProbeOptions): GeoProbeResult {
  return { kind: 'geo' }
}
