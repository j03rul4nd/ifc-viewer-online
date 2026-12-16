// ffmpeg side: frames → trimmed H.264 segments → clips and the launch film.
// ffmpeg comes from the ffmpeg-static devDependency (nothing to install).
import { execFileSync } from 'node:child_process'
import { statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import type { Take } from './record.ts'

const require = createRequire(import.meta.url)
const FFMPEG = require('ffmpeg-static') as string
const FPS = 30

export const ff = (args: string[]) => execFileSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: ['ignore', 'inherit', 'inherit'], maxBuffer: 1 << 26 })

// Same settings for every segment, so segments concatenate without re-encoding.
// stillimage-ish UI: CRF 25 with a slow preset keeps text crisp and files small.
const x264 = (crf: number) => ['-c:v', 'libx264', '-preset', 'slow', '-crf', String(crf), '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-g', String(FPS * 4), '-movflags', '+faststart', '-an']

/** Encode the frames shown between two marks (seconds, wall clock) as one segment. */
export function segment(take: Take, from: number, to: number, size: [number, number], out: string, crf = 25) {
  const list: string[] = ['ffconcat version 1.0']
  const fr = take.frames
  // The frame on screen at `from` is the last one that arrived before it.
  let i = 0
  while (i + 1 < fr.length && fr[i + 1].t <= from) i++
  let last = ''
  for (let t = from; i < fr.length && t < to; i++) {
    const end = Math.min(to, Math.max(t, fr[i + 1]?.t ?? to))
    const d = end - t
    if (d <= 0) continue
    last = fr[i].file.replace(/\\/g, '/')
    list.push(`file '${last}'`, `duration ${d.toFixed(4)}`)
    t = end
  }
  // The concat demuxer drops the last duration unless the file is repeated.
  if (last) list.push(`file '${last}'`)
  const txt = out.replace(/\.mp4$/, '.txt')
  writeFileSync(txt, list.join('\n'))
  ff(['-f', 'concat', '-safe', '0', '-i', txt, '-vf', `fps=${FPS},scale=${size[0]}:${size[1]}:flags=lanczos:force_original_aspect_ratio=decrease,pad=${size[0]}:${size[1]}:(ow-iw)/2:(oh-ih)/2:color=0xf6f5f1,setsar=1`, '-t', (to - from).toFixed(3), ...x264(crf), out])
}

export function concat(parts: string[], out: string) {
  const txt = out.replace(/\.mp4$/, '.parts.txt')
  writeFileSync(txt, parts.map((p) => `file '${p.replace(/\\/g, '/')}'`).join('\n'))
  ff(['-f', 'concat', '-safe', '0', '-i', txt, '-c', 'copy', '-movflags', '+faststart', out])
}

export function poster(video: string, at: number, out: string) {
  ff(['-ss', at.toFixed(2), '-i', video, '-frames:v', '1', '-q:v', '4', out])
}

export function duration(video: string): number {
  try { execFileSync(FFMPEG, ['-hide_banner', '-i', video], { stdio: 'pipe' }) } catch (e) {
    const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(String((e as { stderr?: Buffer }).stderr ?? ''))
    if (m) return +m[1] * 3600 + +m[2] * 60 + +m[3]
  }
  return 0
}

export const bytes = (p: string) => statSync(p).size
export const tmp = (dir: string, name: string) => join(dir, name)
