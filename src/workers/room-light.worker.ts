/// <reference lib="webworker" />
// ─── room-light.worker ────────────────────────────────────────────────────────
// Light of a station under the ground, worked out off the main thread (lib/geo/room-light-bake).

import { bakeRoomLight, floorLight, type RoomLight, type RoomLightInput } from '../lib/geo/room-light-bake'

export type RoomLightReply = RoomLight & { floor: number }

self.onmessage = (e: MessageEvent<RoomLightInput>) => {
  const r = bakeRoomLight(e.data), reply: RoomLightReply = { ...r, floor: floorLight(r) }
  ;(self as DedicatedWorkerGlobalScope).postMessage(reply, [r.a.buffer, r.b.buffer] as Transferable[])
}
