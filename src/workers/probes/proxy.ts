// Proxy probe (F4b, owned by that task): per proxy ObjectType/Name, Revit
// category/family, whether it has a type, bbox for unmatched ones.
// Stub until F4b fills it in. Runs in the validation worker only.
import type { IfcAPI } from 'web-ifc'
import type { ProbeOptions } from './options'

export interface ProxyProbeResult {
  kind: 'proxy'
}

export function probeProxy(_api: IfcAPI, _modelId: number, _opts: ProbeOptions): ProxyProbeResult {
  return { kind: 'proxy' }
}
