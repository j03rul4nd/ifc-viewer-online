// The pictures of a video, one by one and at the moment that is asked for. Only
// what is needed is read of the file: it may be of 45 GB.

import { ALL_FORMATS, BlobSource, CanvasSink, EncodedPacketSink, Input } from 'mediabunny'
import { moovOf, saysOf, sizeFor, type VideoSays } from './video'

export interface Video {
  w: number; h: number; seconds: number; says: VideoSays
  /** Null: this browser can draw it. If not, the name of how it is written. */ cannot: string | null
  /** The picture nearest to `t` that costs little, or the one of that moment. `at`: of when it really is, from the first one. */
  shot: (t: number, room: number) => Promise<{ at: number; canvas: HTMLCanvasElement | OffscreenCanvas } | null>
  close: () => void
}

/** Null: there is no video inside. */
export async function openVideo(f: File): Promise<Video | null> {
  const input = new Input({ source: new BlobSource(f), formats: ALL_FORMATS }), close = (): void => { try { input.dispose?.() } catch { /* already closed */ } }
  try {
    const track = await input.getPrimaryVideoTrack(); if (!track) { close(); return null }
    const [end, first, can, codec, moov] = await Promise.all([input.computeDuration(), track.getFirstTimestamp(), track.canDecode().catch(() => false), track.getCodecParameterString().catch(() => null), moovOf(f).catch(() => null)])
    const size = sizeFor(track.displayWidth, track.displayHeight), sink = new CanvasSink(track, { width: size.w, height: size.h, fit: 'fill', poolSize: 1 }), packets = new EncodedPacketSink(track)
    return {
      w: track.displayWidth, h: track.displayHeight, seconds: Math.max(0, end - first), says: moov ? saysOf(moov) : { made: null, round: null, twoEyes: false }, cannot: can ? null : codec ?? track.codec ?? '?', close,
      shot: async (t, room) => {
        // A key picture is drawn by itself; any other one, after all the ones since its key.
        const want = first + t, key = await packets.getKeyPacket(want, { metadataOnly: true }).catch(() => null), next = key && want - key.timestamp > room ? await packets.getNextKeyPacket(key, { metadataOnly: true }).catch(() => null) : null
        const near = [key, next].flatMap((k) => (k && Math.abs(k.timestamp - want) <= room ? [k.timestamp] : [])).sort((a, b) => Math.abs(a - want) - Math.abs(b - want))[0], got = await sink.getCanvas(near ?? Math.max(first, want))
        return got && { at: Math.max(0, got.timestamp - first), canvas: got.canvas }
      },
    }
  } catch { close(); return null }
}

export async function jpegOf(c: HTMLCanvasElement | OffscreenCanvas): Promise<Uint8Array | null> {
  const b = 'convertToBlob' in c ? await c.convertToBlob({ type: 'image/jpeg', quality: 0.86 }) : await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.86))
  return b && new Uint8Array(await b.arrayBuffer())
}
