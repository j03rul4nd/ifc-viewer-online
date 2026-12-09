// Qto probe (F4c, owned by that task): extrusion length and mesh volume/area
// of the requested elements, streamed in batches with every geometry freed.
// Stub until F4c fills it in. Runs in the validation worker only.
import type { IfcAPI } from 'web-ifc'
import type { ProbeOptions } from './options'

export interface QtoProbeResult {
  kind: 'qto'
}

export function probeQto(_api: IfcAPI, _modelId: number, _opts: ProbeOptions): QtoProbeResult {
  return { kind: 'qto' }
}
