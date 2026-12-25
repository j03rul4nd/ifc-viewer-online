/// <reference lib="webworker" />
// ─── train-car.worker ─────────────────────────────────────────────────────────
// A railway car with its saloon is some forty thousand triangles: made here, off
// the main thread, the first time one comes near (lib/trains/car-model).

import { carArrays } from '../lib/trains/car-model'
import { CAR_SPECS, type CarKind } from '../lib/trains/car-types'

self.onmessage = (e: MessageEvent<{ kind: CarKind; cab: boolean }>) => {
  const { kind, cab } = e.data, car = carArrays(CAR_SPECS[kind], cab, 2)
  ;(self as DedicatedWorkerGlobalScope).postMessage({ kind, cab, car }, [...Object.values(car.solid), ...Object.values(car.glass)].map((a) => a.buffer) as Transferable[])
}
