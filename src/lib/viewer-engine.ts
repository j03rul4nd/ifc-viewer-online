// ─── viewer-engine.ts ─────────────────────────────────────────────────────────
// The 3D viewer (lib/viewer.ts) and the IFC engine it brings weigh more than the rest
// of the start, and the home page shows no model. This is the only way in: nothing
// that starts with the app may import lib/viewer.ts for its values
// (scripts/viewer-engine.test.ts), only its types.

type Engine = typeof import('./viewer')

let engine: Engine | null = null
let pending: Promise<Engine> | null = null

/** The engine, if it has already loaded. */
export const viewerEngine = (): Engine | null => engine

/** Loads the engine once; a failed try can be repeated. */
export function loadViewerEngine(): Promise<Engine> {
  pending ??= import('./viewer').then(
    (m) => (engine = m),
    (e: unknown) => { pending = null; throw e },
  )
  return pending
}
