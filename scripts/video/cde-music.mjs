// Puts the music on the CDE explainers recorded by `npm run video -- --set cde`.
// For every film whose cues the recording left in the temp folder, scores it to the
// film's own cuts (cde_music.py) and muxes the sound into public/media/launch/<lang>/.
//
//   node scripts/video/cde-music.mjs                  every film recorded
//   node scripts/video/cde-music.mjs cde-how-it-works --lang es
//
// PYTHON: an interpreter with numpy and scipy (default: launch-film/venv-tools/bin/python).
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const WORK = join(tmpdir(), 'ifc-launch-video')
const OUT = join(ROOT, 'public/media/launch')
const PY = process.env.PYTHON ?? resolve(ROOT, '../launch-film/venv-tools/bin/python')
const FFMPEG = createRequire(import.meta.url)('ffmpeg-static')
const argv = process.argv.slice(2)
const opt = (k) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : undefined }
const only = argv.filter((a, i) => !a.startsWith('--') && !argv[i - 1]?.startsWith('--'))
const langs = opt('lang')?.split(',')

const manifestPath = join(OUT, 'manifest.json')
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
for (const lang of readdirSync(WORK).filter((l) => !langs || langs.includes(l))) {
  for (const dir of readdirSync(join(WORK, lang)).filter((d) => d.startsWith('cde-'))) {
    const cues = join(WORK, lang, dir, 'cues.json')
    const film = join(OUT, lang, `${dir}.mp4`)
    if (!existsSync(cues) || !existsSync(film) || (only.length && !only.some((o) => dir === o || dir === `${o}-vertical`))) continue
    // The published file is newer than its cues once it has music: leave it.
    if (!argv.includes('--force') && statSync(film).mtimeMs > statSync(cues).mtimeMs + 1000 && probeAudio(film)) continue
    const wav = join(WORK, lang, dir, 'music.wav')
    execFileSync(PY, [join(ROOT, 'scripts/video/cde_music.py'), cues, wav], { stdio: 'inherit' })
    const tmp = film.replace(/\.mp4$/, '.tmp.mp4')
    execFileSync(FFMPEG, ['-v', 'error', '-y', '-i', film, '-i', wav, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', tmp])
    renameSync(tmp, film)
    const e = manifest.videos.find((v) => v.src === `/media/launch/${lang}/${dir}.mp4`)
    if (e) e.bytes = statSync(film).size
    console.log(`  ♪ ${lang}/${dir}.mp4  ${(statSync(film).size / 1048576).toFixed(2)} MB`)
  }
}
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n')

function probeAudio(f) {
  try { execFileSync(FFMPEG, ['-hide_banner', '-i', f], { stdio: 'pipe' }) } catch (e) { return /Audio:/.test(String(e.stderr)) }
  return false
}
