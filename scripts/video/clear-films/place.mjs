// Puts finished films where the site reads them and writes them down in the list of films.
//   node place.mjs <id> <folder with <name>-<lang>.mp4 and <name>-<lang>-tall.mp4> <name> <poster.jpg> <poster-tall.jpg> <lang>…
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const [id, from, name, wide, tall, ...langs] = process.argv.slice(2)
if (!langs.length) throw new Error('place.mjs <id> <folder> <name> <poster.jpg> <poster-tall.jpg> <lang>…')
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..'), list = join(root, 'public/media/launch/manifest.json')
const text = readFileSync(join(root, 'src/lib/videos/product-films.ts'), 'utf8'), part = text.slice(text.indexOf(`  '${id}': {`)).split('\n  },')[0]
const titleOf = (l) => { const m = part.match(new RegExp(`\\b${l}: \\{ title: '((?:[^'\\\\]|\\\\.)*)'`)); if (!m) throw new Error(`${id}: no title in ${l}`); return m[1].replace(/\\(.)/g, '$1') }
const look = (file) => { let s = ''; try { execFileSync('ffmpeg', ['-hide_banner', '-i', file], { stdio: 'pipe' }) } catch (e) { s = String(e.stderr) }
  const d = s.match(/Duration: (\d+):(\d+):([\d.]+)/), v = s.match(/Video:.*?[ ,](\d{3,4})x(\d{3,4})/); return { width: +v[1], height: +v[2], duration: Math.round((+d[1] * 3600 + +d[2] * 60 + +d[3]) * 10) / 10 } }
const m = JSON.parse(readFileSync(list, 'utf8')), today = new Date().toISOString().slice(0, 10)
for (const lang of langs) for (const [shape, t, poster, end] of [['horizontal', '', wide, ''], ['vertical', '-tall', tall, '-vertical']]) {
  const src = join(from, `${name}-${lang}${t}.mp4`); if (!existsSync(src)) throw new Error(`missing ${src}`)
  const at = `/media/launch/${lang}/${id}${end}`, to = join(root, 'public', at); mkdirSync(dirname(to), { recursive: true })
  copyFileSync(src, `${to}.mp4`); copyFileSync(poster, `${to}.jpg`)
  const row = { id, kind: 'film', title: titleOf(lang), lang, orientation: shape, ...look(src), bytes: statSync(src).size, src: `${at}.mp4`, poster: `${at}.jpg`, date: today }
  const i = m.videos.findIndex((v) => v.id === id && v.lang === lang && v.orientation === shape)
  if (i < 0) m.videos.push(row); else m.videos[i] = row
}
m.updated = today
writeFileSync(list, JSON.stringify(m, null, /\n {2}"/.test(readFileSync(list, 'utf8')) ? 2 : 0) + '\n')
console.log(`${id}: ${langs.length} languages`)
