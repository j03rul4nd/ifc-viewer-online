// ─── Product films → site ─────────────────────────────────────────────────────
// The one-take films made in Blender live outside the repo (launch-film/out/
// <film>/<16x9|1x1|9x16>/<lang>.mp4, with sound). This fits them to the web,
// cuts the silent loops of the home page out of them and registers them in
// public/media/launch/manifest.json, so /videos/ lists them in ten languages.
// How they are made: docs/LAUNCH_VIDEOS.md.
//
//   node scripts/video/product-films.mjs            every film whose files exist
//   FILMS=/path/to/out node scripts/video/product-films.mjs film-scan
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PRODUCT_FILMS } from '../../src/lib/videos/product-films.ts'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const SRC = process.env.FILMS ?? resolve(ROOT, '../launch-film/out')
const OUT = join(ROOT, 'public/media/launch')
const HOME = join(ROOT, 'public/media/film')
const LANGS = ['en', 'es', 'ca', 'de', 'fr', 'it', 'pt', 'zh', 'ja', 'th']

// `loop`: the stretch the home page repeats, in frames; its last half second dissolves into its first.
const FILMS = {
  // The cover: from the first clear frame to the last, words included, so one loop per language.
  // filmCrf keeps it under the 25 MiB a file that Cloudflare Pages takes.
  'film-shanghai': { dir: 'f7', poster: 230, home: 'cover', loop: [12, 1240], crf: 30, filmCrf: 26, tall: true },
  'film-wukang': { dir: 'f8', poster: 480 },
  'film-pro': { dir: 'f9', poster: 470 },
  'film-project': { dir: 'f10', poster: 470 },
  'film-report': { dir: 'f11', poster: 420 },
  'film-tour': { dir: 'f0', poster: 1290 },
  'film-repair': { dir: 'f1', poster: 300, home: 'fix', loop: [128, 372] },
  'film-compare': { dir: 'f2', poster: 205, home: 'compare', loop: [2, 338] },
  'film-scan': { dir: 'f3', poster: 262, home: 'scan', loop: [1, 338] },
  'film-trades': { dir: 'f4', poster: 330, home: 'disciplines', loop: [2, 356] },
}

const force = process.argv.includes('--force') // otherwise what is newer than its take is left alone
const ff = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: ['ignore', 'inherit', 'inherit'] })
const colour = ['-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart']
const seconds = (f) => { // ffmpeg prints the length on stderr when it has no output
  try { execFileSync('ffmpeg', ['-i', f], { stdio: 'pipe' }) } catch (e) { const m = String(e.stderr).match(/Duration: (\d+):(\d+):([\d.]+)/); return Math.round((+m[1] * 3600 + +m[2] * 60 + +m[3]) * 10) / 10 }
}
/** Encode beside the target and swap it in, so a stopped run never leaves half a file on the site. */
const write = (to, args, from) => {
  if (from && existsSync(to) && statSync(to).mtimeMs > statSync(from).mtimeMs && !force) return
  const tmp = to.replace(/(\.\w+)$/, '.tmp$1'); ff([...args, tmp]); renameSync(tmp, to)
}

const wanted = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const path = join(OUT, 'manifest.json')
const manifest = JSON.parse(readFileSync(path, 'utf8'))
for (const [id, f] of Object.entries(FILMS)) {
  if (wanted.length && !wanted.includes(id)) continue
  const every = [['16x9', '', 1920, 1080, 'horizontal'], ['9x16', '-vertical', 1080, 1920, 'vertical']]
  const missing = (o) => LANGS.filter((l) => !existsSync(join(SRC, f.dir, o, `${l}.mp4`)))
  const cuts = every.filter(([o]) => !missing(o).length) // an orientation goes in when all its languages are there
  for (const [o] of every) if (missing(o).length) console.log(`✗ ${id} ${o}: ${missing(o).length} languages not exported yet`)
  if (cuts[0]?.[0] !== '16x9') continue
  for (const l of LANGS) {
    mkdirSync(join(OUT, l), { recursive: true })
    for (const [o, suffix, width, height, orientation] of cuts) {
      const src = join(SRC, f.dir, o, `${l}.mp4`), mp4 = join(OUT, l, `${id}${suffix}.mp4`), jpg = mp4.replace('.mp4', '.jpg')
      write(mp4, ['-i', src, '-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-crf', String(f.filmCrf ?? 24), '-c:a', 'aac', '-b:a', '160k', ...colour], src)
      write(jpg, ['-i', src, '-vf', `select=eq(n\\,${f.poster}),scale=${width / 1.5}:-2`, '-frames:v', '1', '-q:v', '3'], src)
      const entry = { id, kind: 'film', title: PRODUCT_FILMS[id][l].title, lang: l, orientation, width, height, duration: seconds(mp4), bytes: statSync(mp4).size, src: `/media/launch/${l}/${id}${suffix}.mp4`, poster: `/media/launch/${l}/${id}${suffix}.jpg` }
      manifest.videos = [...manifest.videos.filter((v) => !(v.id === id && v.lang === l && v.orientation === orientation)), entry]
    }
    if (!f.home) continue
    // The home loop: no sound, 1280 wide, joined end to start.
    const [a, b] = f.loop, d = 15, n = b - a, src = join(SRC, f.dir, '16x9', `${l}.mp4`); mkdirSync(join(HOME, l), { recursive: true })
    const loop = join(HOME, l, `${f.home}.mp4`)
    const part = (from, to, tag) => `trim=start_frame=${from}:end_frame=${to},setpts=PTS-STARTPTS,fps=30[${tag}]`
    write(loop, ['-i', src, '-filter_complex', `[0:v]scale=1280:720:flags=lanczos,split=2[x][y];[x]${part(a + d, b, 'm')};[y]${part(a, a + d, 'h')};[m][h]xfade=transition=fade:duration=${d / 30}:offset=${(n - 2 * d) / 30}[v]`, '-map', '[v]', '-an', '-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-crf', String(f.crf ?? 25), ...colour], src)
    if (f.tall && cuts.length > 1) { // the same loop upright, for phones
      const up = join(SRC, f.dir, '9x16', `${l}.mp4`), to = join(HOME, l, `${f.home}-tall.mp4`)
      write(to, ['-i', up, '-filter_complex', `[0:v]scale=720:1280:flags=lanczos,split=2[x][y];[x]${part(a + d, b, 'm')};[y]${part(a, a + d, 'h')};[m][h]xfade=transition=fade:duration=${d / 30}:offset=${(n - 2 * d) / 30}[v]`, '-map', '[v]', '-an', '-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-crf', String(f.crf ?? 25), ...colour], up)
      write(to.replace('.mp4', '.webp'), ['-i', up, '-vf', `select=eq(n\\,${f.poster}),scale=720:-2`, '-frames:v', '1', '-quality', '80'], up)
    }
    write(loop.replace('.mp4', '.webp'), ['-i', src, '-vf', `select=eq(n\\,${f.poster}),scale=1280:-2`, '-frames:v', '1', '-quality', '82'], src)
  }
  console.log(`✓ ${id}: ${LANGS.length} languages, ${(manifest.videos.filter((v) => v.id === id).reduce((s, v) => s + v.bytes, 0) / 1e6).toFixed(0)} MB`)
}
// The hero: the city it opens on (the poster is its first frame), then a model that builds itself, one that lifts off its
// services and a scan that draws itself. No words in any of them, so one file serves every language.
if (!wanted.length || wanted.includes('hero')) {
  const take = (d) => join(SRC, d, '16x9', 'en.mp4'), city = resolve(SRC, '../renders/s2/%04d.png')
  if (['f1', 'f3', 'f4'].every((d) => existsSync(take(d)))) {
    const cuts = [[60, 170], [46, 160], [1, 60], [24, 112]], d = 14, lens = cuts.map(([a, b]) => b - a)
    const pre = cuts.map(([a, b], i) => `[${i}:v]trim=start_frame=${a}:end_frame=${b},setpts=PTS-STARTPTS,fps=30,scale=1280:720:flags=lanczos,format=yuv420p,settb=1/30[c${i}]`)
    let at = 0; const join_ = cuts.slice(1).map((_, i) => { at += lens[i] - d; return `[${i ? `x${i - 1}` : 'c0'}][c${i + 1}]xfade=transition=fade:duration=${d / 30}:offset=${at / 30}[x${i}]` })
    write(join(HOME, 'hero.mp4'), ['-framerate', '30', '-i', city, '-i', take('f1'), '-i', take('f4'), '-i', take('f3'), '-filter_complex', [...pre, ...join_].join(';'), '-map', `[x${cuts.length - 2}]`, '-an', '-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-crf', '24', ...colour], take('f4'))
    console.log('✓ hero loop')
  } else console.log('✗ hero loop: the takes are not exported yet')
}
// The mansion on its street: the Wukang film before its words, one file for every language.
if (!wanted.length || wanted.includes('mansion')) {
  const dir = resolve(SRC, '../renders/f8/16x9'), last = join(dir, '0640.png')
  if (existsSync(last)) {
    const [a, b, d] = [4, 620, 15], part = (from, to, tag) => `trim=start_frame=${from}:end_frame=${to},setpts=PTS-STARTPTS,fps=30[${tag}]`
    write(join(HOME, 'mansion.mp4'), ['-framerate', '30', '-i', join(dir, '%04d.png'), '-i', join(ROOT, 'scripts/video/osm-credit.png'), '-filter_complex', `[0:v]scale=1280:720:flags=lanczos[c];[c][1:v]overlay,format=yuv420p,split=2[x][y];[x]${part(a + d, b, 'm')};[y]${part(a, a + d, 'h')};[m][h]xfade=transition=fade:duration=${d / 30}:offset=${(b - a - 2 * d) / 30}[v]`, '-map', '[v]', '-an', '-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-crf', '27', ...colour], last)
    write(join(HOME, 'mansion.webp'), ['-i', join(dir, '0120.png'), '-i', join(ROOT, 'scripts/video/osm-credit.png'), '-filter_complex', '[0:v]scale=1280:720:flags=lanczos[c];[c][1:v]overlay', '-frames:v', '1', '-quality', '82'], last)
    console.log('✓ mansion loop')
  } else console.log('✗ mansion loop: not rendered yet')
}
const key = (e) => `${e.lang}/${e.id}/${e.orientation}`
manifest.videos.sort((a, b) => key(a).localeCompare(key(b)))
manifest.generated = new Date().toISOString().slice(0, 10)
writeFileSync(path, JSON.stringify(manifest, null, 2) + '\n')
