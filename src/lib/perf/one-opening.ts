// ─── One opening of the IFC for geometry and properties ──────────────────────
// The Fragments importer opens the file with one web-ifc for the geometry,
// throws it away, and opens it again with another one for the properties: ten
// seconds and a second copy of a 454 MB file in memory. While a conversion is
// shared, the first web-ifc is kept when it is thrown away and handed to the
// second opening instead. Same result byte for byte.

interface Engine {
  wasmModule?: { CloseAllModels?: () => void }
  modelSchemaList?: unknown
  modelSchemaNameList?: unknown
  deletedLines?: unknown
  ifcGuidMap?: { clear(): void }
  Dispose(): void
  OpenModel(...args: unknown[]): number
  OpenModelFromCallback(...args: unknown[]): number
}
type Kept = Pick<Engine, 'wasmModule' | 'modelSchemaList' | 'modelSchemaNameList' | 'deletedLines'>

/** The file of a conversion as the importer passes it on, both times: its bytes or its read callback. */
type Source = object
interface Sharing { engine: Engine | null; kept: Kept | null }

/** What the importer calls the only model of an engine: it asks for 0 by hand. */
const MODEL = 0

const installed = new WeakMap<object, Map<Source, Sharing>>()

/**
 * Shares the opening of `source` on the `IfcAPI` class the importer uses, for
 * one conversion. Call the returned function when it ends, well or badly.
 * Without the methods it needs (another web-ifc, a test double) nothing
 * changes, and neither does any other conversion going on at the same time.
 */
export function shareOpening(IfcAPI: unknown, source: Source): () => void {
  const proto = (IfcAPI as { prototype?: Partial<Engine> } | undefined)?.prototype
  if (!proto?.Dispose || !proto.OpenModel || !proto.OpenModelFromCallback) return () => {}
  let sources = installed.get(proto)
  if (!sources) { sources = install(proto as Engine); installed.set(proto, sources) }
  const all = sources
  if (all.has(source)) return () => {}
  const sharing: Sharing = { engine: null, kept: null }
  all.set(source, sharing)
  return () => {
    all.delete(source)
    try { sharing.kept?.wasmModule?.CloseAllModels?.() } catch { /* a crashed engine: the memory goes with it */ }
  }
}

function install(proto: Engine): Map<Source, Sharing> {
  const sources = new Map<Source, Sharing>()
  const { Dispose, OpenModel, OpenModelFromCallback } = proto

  const open = (original: Engine['OpenModel']) => function (this: Engine, ...args: unknown[]): number {
    const sharing = sources.get(args[0] as Source)
    if (sharing?.kept) {
      Object.assign(this, sharing.kept)
      // Shared once: from here this engine is thrown away like any other.
      sources.delete(args[0] as Source)
      sharing.kept = null
      return MODEL
    }
    const id = original.apply(this, args)
    if (sharing && id === MODEL) sharing.engine = this
    return id
  }
  proto.OpenModel = open(OpenModel)
  proto.OpenModelFromCallback = open(OpenModelFromCallback)

  proto.Dispose = function (this: Engine) {
    for (const sharing of sources.values()) {
      if (sharing.engine !== this) continue
      const { wasmModule, modelSchemaList, modelSchemaNameList, deletedLines } = this
      sharing.kept = { wasmModule, modelSchemaList, modelSchemaNameList, deletedLines }
      sharing.engine = null
      this.ifcGuidMap?.clear()
      this.wasmModule = undefined
      return
    }
    return Dispose.call(this)
  }
  return sources
}
