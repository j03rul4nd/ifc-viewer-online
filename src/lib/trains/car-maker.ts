// ─── car-maker ────────────────────────────────────────────────────────────────
// Asks a worker for the finest grade of a car, and lets go of it when nobody has
// asked for a while: there are twelve such cars at most in a session.

import { carParts, type CarArrays, type CarParts } from './car-model'
import type { CarKind } from './car-types'

export interface CarMaker { make(kind: CarKind, cab: boolean, done: (p: CarParts) => void): void; dispose(): void }

const IDLE_MS = 20_000

/** Null where there are no workers: the cars are then made on the spot. */
export function createCarMaker(): CarMaker | null {
  if (typeof Worker === 'undefined') return null
  let worker: Worker | null = null, idle: ReturnType<typeof setTimeout> | null = null
  const wanted = new Map<string, (p: CarParts) => void>()
  const stop = (): void => { if (idle) clearTimeout(idle); idle = null; worker?.terminate(); worker = null }
  return {
    make(kind, cab, done) {
      if (idle) clearTimeout(idle)
      idle = null
      if (!worker) {
        worker = new Worker(new URL('../../workers/train-car.worker.ts', import.meta.url), { type: 'module' })
        worker.onmessage = (e: MessageEvent<{ kind: CarKind; cab: boolean; car: CarArrays }>) => {
          const key = `${e.data.kind}-${e.data.cab}`, told = wanted.get(key)
          wanted.delete(key); told?.(carParts(e.data.car))
          if (wanted.size === 0) idle = setTimeout(stop, IDLE_MS)
        }
      }
      wanted.set(`${kind}-${cab}`, done); worker.postMessage({ kind, cab })
    },
    dispose() { wanted.clear(); stop() },
  }
}
