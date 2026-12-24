// ─── The 3D engine's workers, watched ────────────────────────────────────────
// fragments starts its workers without listening for their failures, and a
// request it cannot deliver is dropped. Either way the promise its caller waits
// on never settles: a model stayed in "Creating the scene" for ever, and so did
// every model queued behind it. Models from the cache met it most — this worker
// is the only thing they need, so nothing else failed first to say why.
//
// This makes every such wait end:
//   • the worker's script is downloaded once, checked, and started from memory.
//     Each model used to ask the server for it again, and after a deploy the
//     old file name answers 200 with the home page;
//   • a worker that errors, never answers, or goes silent in the middle of a
//     load is taken out of the pool, and what waited on it is rejected with a
//     code the loading manager retries on a fresh worker.
import type { LoadErrorCode } from './loading/types'
import { createLogger } from './logger'

const log = createLogger('fragments-guard')

const TICK_MS = 5_000
/** A worker answers its first message before it touches a model: this long without one, it never started. */
export const START_TIMEOUT_MS = 30_000
/** Silence allowed in the middle of a load. A 383 MB model took under 8 s in all. */
export const LOAD_SILENCE_MS = 120_000
/** Past this the worker starts from its own address, as it did before. */
const SCRIPT_TIMEOUT_MS = 20_000

/** fragments' MultiThreadingRequestClass, not exported as values. */
const CREATE_MODEL = 0
const DELETE_MODEL = 1
const REFRESH_VIEW = 5
const RECOMPUTE_MESHES = 6
const ABORT_MODEL = 10
/** Nobody reads the answer of these: on a dead worker they are simply over. */
const FIRE_AND_FORGET = new Set([DELETE_MODEL, REFRESH_VIEW, RECOMPUTE_MESHES, ABORT_MODEL])

interface EngineRequest { class?: number; modelId?: string; requestId?: number; errorInfo?: unknown }

/** The private parts of fragments' connection used here (fragments 3.4). */
interface EngineConnection {
  _handlers: { _list: Map<number, unknown>; setupInput(input: EngineRequest): void; set(id: number, reject: (e: unknown) => void, resolve: (v: unknown) => void): void; run(data: EngineRequest): void }
  _data: {
    _modelThread: Map<string, unknown>
    _modelGroup: Map<string, unknown>
    getThread(modelId: string): Worker | undefined
    getPort(thread: Worker): MessagePort | undefined
    deleteThread(thread: Worker): void
  }
  fetch(input: EngineRequest, content?: Transferable[]): Promise<unknown>
  newThread(input: EngineRequest, url: string, group?: string): MessagePort
  executeConnection(input: EngineRequest, content?: Transferable[]): Promise<void>
  delete(modelId: string): void
}

export class EngineWorkerError extends Error {
  readonly code: LoadErrorCode
  constructor(code: 'worker-init' | 'worker-crash', message: string) {
    super(message)
    this.name = 'EngineWorkerError'
    this.code = code
  }
}

export interface FragmentsGuard {
  /** Resolves when the worker can be started. Never rejects. */
  ready(): Promise<void>
  /** End every wait still open: the viewer is going away. */
  dispose(): void
}

interface Watched { answered: boolean; silentMs: number }

/** The worker's script as a blob address, or null when the server did not give a script. */
export async function fetchWorkerScript(url: string, fetchFn: typeof fetch = fetch): Promise<string | null> {
  try {
    const res = await fetchFn(url, { signal: AbortSignal.timeout(SCRIPT_TIMEOUT_MS) })
    if (!res.ok || !/javascript/i.test(res.headers.get('content-type') ?? '')) {
      log.warn('the engine worker is not at its address', { status: res.status, type: res.headers.get('content-type') })
      return null
    }
    return URL.createObjectURL(new Blob([await res.arrayBuffer()], { type: 'text/javascript' }))
  } catch (err) {
    log.warn('the engine worker could not be downloaded', err)
    return null
  }
}

export function guardFragments(
  core: unknown,
  workerUrl: string,
  opts: { fetchScript?: (url: string) => Promise<string | null>; onLost?: (modelIds: string[], error: EngineWorkerError) => void } = {},
): FragmentsGuard {
  const conn = (core as { _connection?: EngineConnection })._connection
  if (!conn?._data?._modelThread || !conn._handlers?._list || typeof conn.newThread !== 'function' || typeof conn.executeConnection !== 'function') {
    log.warn('engine workers not watched: fragments changed its connection')
    return { ready: () => Promise.resolve(), dispose: () => {} }
  }

  // ── The script ─────────────────────────────────────────────────────────────
  const fetchScript = opts.fetchScript ?? fetchWorkerScript
  let script: string | null = null
  let pendingScript: Promise<void> | null = null
  let disposed = false
  const ready = (): Promise<void> => {
    if (script) return Promise.resolve()
    pendingScript ??= fetchScript(workerUrl).then((s) => {
      if (disposed && s) URL.revokeObjectURL(s)
      else script = s
      pendingScript = null   // a failed download is tried again by the next load
    })
    return pendingScript
  }
  void ready()

  // ── The waits ──────────────────────────────────────────────────────────────
  const workers = new Map<Worker, Watched>()
  const waits = new Map<EngineRequest, { settle: (error: EngineWorkerError) => void }>()
  /** Models whose worker is gone. Asking for one again would start a worker that has never heard of it. */
  const lost = new Map<string, EngineWorkerError>()

  const fetch = conn.fetch.bind(conn)
  conn.fetch = (input, content) => {
    const id = input.modelId
    const over = id === undefined ? undefined : lost.get(id)
    if (over) return FIRE_AND_FORGET.has(input.class ?? -1) ? Promise.resolve(input) : Promise.reject(over)
    return new Promise((resolve, reject) => {
      waits.set(input, {
        settle: (error) => {
          waits.delete(input)
          if (input.requestId !== undefined) conn._handlers._list.delete(input.requestId)
          if (FIRE_AND_FORGET.has(input.class ?? -1)) resolve(input)
          else reject(error)
        },
      })
      fetch(input, content).then(
        (v) => { waits.delete(input); resolve(v) },
        (e: unknown) => { waits.delete(input); reject(e) },
      )
    })
  }

  // fragments does not look at how this ends: a request that could not be
  // posted left its caller waiting.
  const execute = conn.executeConnection.bind(conn)
  conn.executeConnection = async (input, content) => {
    try {
      await execute(input, content)
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      waits.get(input)?.settle(new EngineWorkerError('worker-init', `The 3D engine could not reach its worker: ${message}`))
    }
  }

  const remove = conn.delete.bind(conn)
  conn.delete = (modelId) => {
    if (lost.delete(modelId)) return
    const worker = conn._data.getThread(modelId)
    remove(modelId)
    if (worker && !conn._data.getPort(worker)) workers.delete(worker)
  }

  function lose(worker: Worker, error: EngineWorkerError): void {
    if (!workers.delete(worker)) return
    const ids = [...conn!._data._modelThread].filter(([, w]) => w === worker).map(([id]) => id)
    log.error(`engine worker lost with ${ids.length} model(s)`, error.message)
    for (const id of ids) {
      lost.set(id, error)
      conn!._data._modelThread.delete(id)
      conn!._data._modelGroup.delete(id)
    }
    conn!._data.deleteThread(worker)   // the next load gets a new one
    for (const [input, wait] of [...waits]) if (input.modelId !== undefined && ids.includes(input.modelId)) wait.settle(error)
    opts.onLost?.(ids, error)
  }

  // ── The workers ────────────────────────────────────────────────────────────
  const newThread = conn.newThread.bind(conn)
  conn.newThread = (input, url, group) => {
    const port = newThread(input, script ?? url, group)
    const worker = conn._data.getThread(input.modelId as string)
    if (!worker) return port
    const state: Watched = { answered: false, silentMs: 0 }
    workers.set(worker, state)
    const died = (detail: string): void => lose(worker, new EngineWorkerError(
      state.answered ? 'worker-crash' : 'worker-init',
      `The 3D engine worker ${state.answered ? 'crashed' : 'did not start'}${detail ? `: ${detail}` : ''}`,
    ))
    worker.addEventListener('error', (e) => died((e as ErrorEvent).message ?? ''))
    worker.addEventListener('messageerror', () => died('unreadable message'))
    port.addEventListener('message', () => { state.answered = true; state.silentMs = 0 })
    // Answered before the model that follows is touched, so silence means the
    // worker is not running, not that it is busy.
    const ping: EngineRequest = { class: ABORT_MODEL, modelId: '' }
    conn._handlers.setupInput(ping)
    conn._handlers.set(ping.requestId as number, () => {}, () => {})
    port.postMessage(ping)
    return port
  }

  // Counted in ticks, not by the clock: a laptop asleep for an hour is one tick.
  const timer = setInterval(() => {
    for (const [worker, state] of [...workers]) {
      const loading = [...waits.keys()].some((w) => w.class === CREATE_MODEL && conn._data.getThread(w.modelId as string) === worker)
      if (state.answered && !loading) { state.silentMs = 0; continue }
      state.silentMs += TICK_MS
      if (!state.answered && state.silentMs >= START_TIMEOUT_MS) {
        lose(worker, new EngineWorkerError('worker-init', `The 3D engine worker did not answer in ${START_TIMEOUT_MS / 1000} s`))
      } else if (state.silentMs >= LOAD_SILENCE_MS) {
        lose(worker, new EngineWorkerError('worker-crash', `The 3D engine worker went silent for ${LOAD_SILENCE_MS / 1000} s in the middle of a load`))
      }
    }
  }, TICK_MS)

  return {
    ready,
    dispose() {
      disposed = true
      clearInterval(timer)
      const gone = new EngineWorkerError('worker-crash', 'The 3D viewer was closed')
      for (const wait of [...waits.values()]) wait.settle(gone)
      for (const worker of workers.keys()) worker.terminate()
      workers.clear()
      if (script) URL.revokeObjectURL(script)
      script = null
    },
  }
}
