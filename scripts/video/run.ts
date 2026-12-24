// Launch videos from the real app.
//
//   npm run video                       every clip, every language, both orientations, plus the film
//   npm run video -- files              one clip (all languages, both orientations)
//   npm run video -- files,search --lang es --orient v
//   npm run video -- film               only re-stitch the film from segments already recorded
//   npm run video -- --base http://localhost:5221   use a dev server that is already running
//   npm run video -- --set articles         the short clips of the blog articles (clips.ts), landscape, all languages
//   npm run video -- --set ads          the 15 s ads and the persona stories (see ads.ts), en and es
//
//   npm run video -- ... --entries C:/tmp/e.json    collect the manifest entries in that file, manifest.json untouched
//   npm run video -- --merge C:/tmp/e.json          add them to manifest.json once, at the end
// The dev server restarts each time manifest.json changes, so several runs against one server should use --entries.
//
// Without --base it starts Vite on port 5221 and stops it at the end.
// Output: public/media/launch/<lang>/<clip>[-vertical].{mp4,jpg} + manifest.json.
// Segments stay in the OS temp folder (ifc-launch-video) so the film can be
// re-stitched without recording again.
import { spawn, type ChildProcess } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import type { Browser } from 'playwright-core'
import type { Copy, Orientation } from './types.ts'
import { ARTICLE_CLIPS, CLIPS as LAUNCH_CLIPS, FILM } from './clips.ts'
import { ADS, PERSONAS } from './ads.ts'
import { CDE_CLIPS, CDE_FILMS } from './cde.ts'
import { WOW, WOW_FILM } from './film.ts'
import { ensureModels, serveModels } from './models.ts'
import { FRAME, frameFor, record, recordCard } from './record.ts'
import { bytes, concat, duration, poster, segment } from './encode.ts'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright-core') as typeof import('playwright-core')
const ROOT = join(import.meta.dirname, '..', '..')
const OUT = join(ROOT, 'public/media/launch')
const WORK = join(tmpdir(), 'ifc-launch-video')
const WIN = process.platform === 'win32'
const BUDGET = 4 * 1024 * 1024, FILM_BUDGET = 20 * 1024 * 1024

const argv = process.argv.slice(2)
const opt = (k: string) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : undefined }
const SET = opt('set') ?? 'launch'
const CDE = SET === 'cde'
const CLIPS = SET === 'ads' ? ADS : CDE ? CDE_CLIPS : SET === 'wow' ? WOW : SET === 'articles' ? ARTICLE_CLIPS : LAUNCH_CLIPS
// The films of this set: the launch film, or one story per persona.
const FILMS: Array<{ id: string; persona?: string; page?: string; clips: string[]; film?: boolean }> = SET === 'ads' ? PERSONAS.map((p) => ({ id: `persona-${p.id}`, persona: p.id, page: p.page, clips: p.clips }))
  : CDE ? CDE_FILMS.map((f) => ({ id: f.id, persona: f.id, page: f.page, clips: f.clips }))
  : SET === 'wow' ? [{ id: 'launch-wow', persona: 'wow', page: '/', clips: WOW_FILM, film: true }]
  : SET === 'articles' ? []
  : [{ id: 'film', persona: undefined, page: undefined, clips: FILM }]
const positional = argv.filter((a, i) => !a.startsWith('--') && !argv[i - 1]?.startsWith('--'))
const langs = (opt('lang') ?? (SET === 'ads' || SET === 'wow' ? 'en,es' : null) ?? readdirSync(join(import.meta.dirname, 'copy')).filter((f) => f.endsWith('.json')).map((f) => f.replace('.json', '')).join(',')).split(',')
const orients = (opt('orient') ?? 'h,v').split(',') as Orientation[]
const wanted = positional.length ? positional.join(',').split(',') : [...CLIPS.map((c) => c.id), 'film']
// "film --cards" records the title cards again and keeps the clips already recorded.
const CARDS = argv.includes('--cards')
const onlyFilm = wanted.length === 1 && wanted[0] === 'film' && !CARDS

const copyFor = (lang: string): Copy => ({ lang, ...JSON.parse(readFileSync(join(import.meta.dirname, 'copy', `${lang}.json`), 'utf8')) })
const name = (id: string, o: Orientation) => (o === 'v' ? `${id}-vertical` : id)

async function server(): Promise<{ base: string; proc?: ChildProcess }> {
  const given = opt('base')
  if (given) return { base: given }
  const base = 'http://localhost:5221'
  const up = () => fetch(base).then((r) => r.ok, () => false)
  if (await up()) return { base }
  const proc = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), '--port', '5221', '--strictPort'], { cwd: ROOT, stdio: 'ignore' })
  for (let i = 0; i < 120 && !(await up()); i++) await new Promise((r) => setTimeout(r, 1000))
  return { base, proc }
}

interface Entry { id: string; kind?: 'ad' | 'persona' | 'explainer' | 'film' | 'scene'; persona?: string; page?: string; title: string; lang: string; orientation: 'horizontal' | 'vertical'; width: number; height: number; duration: number; bytes: number; src: string; poster: string; date?: string }

function publish(entries: Entry[], src: string, id: string, title: string, lang: string, o: Orientation, budget: number, posterAt: number, extra: Partial<Entry> = {}) {
  const dir = join(OUT, lang); mkdirSync(dir, { recursive: true })
  const size = bytes(src), dur = duration(src), n = name(id, o)
  if (size > budget) { console.log(`  ✗ ${lang}/${n}.mp4 is ${(size / 1048576).toFixed(1)} MB, over budget: not published`); return }
  copyFileSync(src, join(dir, `${n}.mp4`))
  poster(src, Math.min(posterAt, dur - 0.5), join(dir, `${n}.jpg`))
  const px = FRAME[o].px
  entries.push({ id, ...extra, title, lang, orientation: o === 'v' ? 'vertical' : 'horizontal', width: px[0], height: px[1], duration: Math.round(dur * 10) / 10, bytes: size, src: `/media/launch/${lang}/${n}.mp4`, poster: `/media/launch/${lang}/${n}.jpg`, date: TODAY })
  console.log(`  ✓ ${lang}/${n}.mp4  ${dur.toFixed(1)} s  ${(size / 1048576).toFixed(2)} MB`)
}

const keyOf = (e: Entry) => `${e.lang}/${e.id}/${e.orientation}`
const readEntries = (file: string): Entry[] => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [])
/** Newer entries replace older ones of the same clip, language and orientation. */
const mergeEntries = (old: Entry[], entries: Entry[]) => { const fresh = new Set(entries.map(keyOf)); return [...old.filter((e) => !fresh.has(keyOf(e))), ...entries].sort((a, b) => keyOf(a).localeCompare(keyOf(b))) }
const TODAY = new Date().toISOString().slice(0, 10)
function writeManifest(path: string, old: Entry[], entries: Entry[]) {
  const videos = mergeEntries(old, entries)
  writeFileSync(path, JSON.stringify({ generated: (existsSync(path) && JSON.parse(readFileSync(path, 'utf8')).generated) || TODAY, updated: TODAY, note: 'Built by npm run video (scripts/video). Do not edit by hand.', videos }, null, 2) + '\n')
  console.log(`manifest: ${videos.length} videos`)
}

;(async () => {
  mkdirSync(WORK, { recursive: true })
  const manifestPath = join(OUT, 'manifest.json')
  const old: Entry[] = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')).videos ?? [] : []
  if (opt('merge')) { writeManifest(manifestPath, old, readEntries(opt('merge')!)); return }
  const entries: Entry[] = []
  const { base, proc } = onlyFilm ? { base: '', proc: undefined } : await server()
  const models = [...new Set(CLIPS.filter((c) => wanted.includes(c.id)).flatMap((c) => c.models ?? []))]
  const modelServer = models.length && !onlyFilm ? (await ensureModels(models), await serveModels()) : null
  let browser: Browser | undefined
  try {
    if (!onlyFilm) browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || (WIN ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome'), headless: true, args: [WIN ? '--use-angle=d3d11' : '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'] })
    for (const lang of langs) {
      const copy = copyFor(lang)
      for (const o of orients) {
        for (const clip of CLIPS.filter((c) => wanted.includes(c.id) && (!c.orients || c.orients.includes(o)))) {
          const w = join(WORK, lang, name(clip.id, o)); const size = frameFor(clip, o).px
          console.log(`● ${clip.id} ${lang} ${o}`)
          let take
          for (let attempt = 1; ; attempt++) {
            try { take = await record(browser!, base, clip, copy, o, join(w, 'frames')); break } catch (e) {
              console.log(`  retry (${String(e).split('\n')[0].slice(0, 200)})`)
              if (attempt >= 2) break
            }
          }
          if (!take) { console.log(`  ✗ ${clip.id} ${lang} ${o} failed twice: see ${w}\\frames-FAILED.png`); continue }
          const { start, endcard, end } = take.marks
          segment(take, start, endcard, size, join(w, 'body.mp4'))
          // The film borrows some beats of each clip (no hook, no end card), cut on beat boundaries.
          const beats = take.beats.map((b, i) => ({ ...b, end: take.beats[i + 1]?.t ?? endcard }))
          const pick = clip.film ? beats.filter((b) => clip.film!.includes(b.key)) : beats
          const filmParts = pick.map((b, i) => { const f = join(w, `film-${i}.mp4`); segment(take, b.t + 0.05, b.end - 0.05, size, f); return f })
          writeFileSync(join(w, 'film.json'), JSON.stringify(filmParts))
          segment(take, endcard, end, size, join(w, 'end.mp4'))
          rmSync(take.dir, { recursive: true, force: true })
          concat([join(w, 'body.mp4'), join(w, 'end.mp4')], join(w, 'clip.mp4'))
          // An explainer's chapters are not published on their own.
          if (!CDE) publish(entries, join(w, 'clip.mp4'), clip.id, copy.clips[clip.id].title, lang, o, clip.budget ?? BUDGET, clip.hookFirst ? 0 : (endcard - start) * 0.62, SET === 'ads' ? { kind: 'ad' } : SET === 'wow' || SET === 'articles' ? { kind: 'scene' } : {})
        }
        // A film runs only where every clip it borrows from runs.
        if (wanted.includes('film')) for (const film of FILMS.filter((f) => f.clips.every((id) => CLIPS.find((c) => c.id === id)?.orients?.includes(o) ?? true))) {
          const story = film.persona ? (CDE ? copy.cde?.[film.persona] : copy.personas?.[film.persona]) : undefined
          if (film.persona && !story) { console.log(`  ✗ ${film.id} ${lang}: no copy under ${CDE ? 'cde' : 'personas'}.${film.persona}`); continue }
          const w = join(WORK, lang, name(film.id, o)); mkdirSync(w, { recursive: true })
          const intro = story ? { product: story.problem, url: '', cta: '', tagline: story.who } : { product: copy.film.hook, url: '', cta: '', tagline: copy.endcard.product }
          const end = story ? { ...copy.endcard, tagline: story.payoff, cta: story.cta ?? copy.endcard.cta } : { ...copy.endcard, cta: copy.film.cta }
          if (!onlyFilm || !existsSync(join(w, 'intro.mp4')) || !existsSync(join(w, 'end.mp4'))) {
            if (!browser) { console.log(`  ✗ ${film.id} ${lang} ${o}: title cards missing, run without "film" alone`); continue }
            const card = (text: Parameters<typeof recordCard>[4], file: string, secs: number) => recordCard(browser!, base, copy, o, text, secs).then((t) => { segment(t, t.marks.start, t.marks.end, FRAME[o].px, join(w, file)); rmSync(t.dir, { recursive: true, force: true }) })
            await card(intro, 'intro.mp4', story ? 3.2 : 2.6)
            await card(end, 'end.mp4', 3.2)
          }
          // An explainer plays each chapter whole, its hook included: the hook is the chapter title.
          const clipParts = film.clips.flatMap((id) => { const d = join(WORK, lang, name(id, o)), j = join(d, 'film.json'); return CDE ? [join(d, 'body.mp4')] : existsSync(j) ? JSON.parse(readFileSync(j, 'utf8')) as string[] : [join(d, 'MISSING')] })
          const parts = [join(w, 'intro.mp4'), ...clipParts, join(w, 'end.mp4')]
          const missing = parts.filter((p) => !existsSync(p))
          if (missing.length) { console.log(`  ✗ ${film.id} ${lang} ${o}: missing ${missing.length} segments, record those clips first`); continue }
          concat(parts, join(w, 'clip.mp4'))
          // Where each part starts, for the music (scripts/video/cde_music.py).
          if (CDE) { let at = 0; const starts = parts.map((p) => { const s = at; at += duration(p); return Math.round(s * 1000) / 1000 }); writeFileSync(join(w, 'cues.json'), JSON.stringify({ film: film.id, lang, orient: o, duration: at, starts })) }
          if (story && CDE) publish(entries, join(w, 'clip.mp4'), film.id, story.title, lang, o, BUDGET * 4, 14, { kind: 'explainer', page: film.page })
          else if (story && film.film) publish(entries, join(w, 'clip.mp4'), film.id, story.title, lang, o, FILM_BUDGET, 12, { kind: 'film', page: film.page })
          else if (story) publish(entries, join(w, 'clip.mp4'), film.id, story.title, lang, o, BUDGET * 2, 6, { kind: 'persona', persona: film.persona, page: film.page })
          else publish(entries, join(w, 'clip.mp4'), 'launch', copy.film.title, lang, o, FILM_BUDGET, 20)
        }
      }
    }
  } finally {
    await browser?.close()
    proc?.kill()
    modelServer?.close()
  }
  // Entries of clips not re-recorded this run are kept.
  const aside = opt('entries')
  if (aside) writeFileSync(aside, JSON.stringify(mergeEntries(readEntries(aside), entries), null, 2))
  else writeManifest(manifestPath, old, entries)
})().catch((e) => { console.error(e); process.exit(1) })
