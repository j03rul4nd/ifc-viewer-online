// A phone picture that is taller than its limit ends where the limit says, often
// through a line of words. This ends it at the last clear gap above instead.
//
//   node scripts/seo/clear-captures/clean-cut.mjs public/screens/clear/rules-m-es.webp …
//
// capture.mjs runs it on what it takes. A picture that already ends well stays as it is.

import { execFileSync } from 'node:child_process'
import ffmpeg from 'ffmpeg-static'
import { renameSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

/** Their last thing is a drawing or a photo that goes on, and it reads well like that. */
const GOES_ON = ['client', 'papers']
/** A gap this tall (of 860 wide) is between two things, and not between two lines of one. */
const GAP = 20
/** The most of a picture that may go. */
const MOST = 0.3
/** What follows its button is a label, and its number does not fit: it ends at the button. */
const AT_BUTTON = /\/stairs-m/

const run = (args, options) => execFileSync(ffmpeg, ['-loglevel', 'error', ...args], { maxBuffer: 1 << 28, ...options })

export function cleanCut(file) {
  if (GOES_ON.some((n) => file.replace(/\\/g, '/').includes(`/${n}-m`))) return false
  const w = 860, px = run(['-i', file, '-f', 'rawvideo', '-pix_fmt', 'gray', '-']), h = px.length / w
  // A row is clear when it is of one colour, leaving out the edges of a card.
  const clear = (y) => { const r = px.subarray(y * w + 70, (y + 1) * w - 70), m = r[r.length >> 1]; let off = 0; for (const v of r) if (Math.abs(v - m) > 8) off++; return off < 3 }
  let y = h - 1; while (y > 0 && clear(y)) y--
  if (h - 1 - y >= GAP) return false
  for (let end = y; end > h * (1 - MOST); end--) {
    let n = 0; while (clear(end - n)) n++
    if (n >= (AT_BUTTON.test(file.replace(/\\/g, '/')) ? GAP * 2 : GAP)) {
      const keep = (end - n + 1 + Math.min(n, 30)) & ~1
      run(['-y', '-i', file, '-vf', `crop=${w}:${keep}:0:0`, '-quality', '84', `${file}.cut.webp`]); renameSync(`${file}.cut.webp`, file)
      return keep
    }
    end -= n
  }
  return false
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) for (const f of process.argv.slice(2)) { const k = cleanCut(f); if (k) console.log(f.split(/[\\/]/).pop(), k) }
