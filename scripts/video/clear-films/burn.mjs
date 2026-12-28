// Puts the words on a film and leaves it ready for the site.
//   node burn.mjs <film> <in.mp4> <out.mp4> <lang> [wide|tall] [sound.wav] [crf]
// The words are drawn by a real browser with the letter of the site, one clear picture each, and ffmpeg lays them on with a short fade.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ADDRESS, END, END_ON_TOP, FREE, PLACE, WORDS } from './words.mjs'

const [film, input, output, lang, shape = 'wide', sound = '-', crf = '23'] = process.argv.slice(2)
if (!WORDS[film] || !FREE[lang]) throw new Error('burn.mjs <film> <in.mp4> <out.mp4> <lang> [wide|tall] [sound.wav] [crf]')
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..'), CHROME = process.env.CHROME ?? 'google-chrome'
const font = (w) => `url(data:font/woff2;base64,${readFileSync(join(root, `public/fonts/geist-${w}.woff2`)).toString('base64')}) format('woff2')`
const size = (() => { // ffmpeg says the size on stderr, and ends badly because it has nothing to write
  let said = ''; try { execFileSync('ffmpeg', ['-hide_banner', '-i', input], { stdio: 'pipe' }) } catch (e) { said = String(e.stderr) }
  const m = said.match(/Video:.*?[ ,](\d{3,4})x(\d{3,4})/); if (!m) throw new Error(`${input}: ${said.slice(-300)}`)
  return [+m[1], +m[2]]
})()
const [W, H] = size, u = shape === 'tall' ? W / 1080 : W / 1920, dir = mkdtempSync(join(tmpdir(), 'words-'))
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
const CSS = `@font-face{font-family:G;font-weight:600;src:${font(600)}}@font-face{font-family:G;font-weight:500;src:${font(500)}}
*{margin:0;box-sizing:border-box}html,body{width:${W}px;height:${H}px;background:transparent;overflow:hidden}
body{font-family:G,'Noto Sans CJK SC','Noto Sans CJK JP','Noto Sans Thai',sans-serif;color:#fffdf8;-webkit-font-smoothing:antialiased}
.shade{position:absolute;inset:auto 0 0 0;height:${shape === 'tall' ? 38 : 44}%;background:linear-gradient(to top,rgba(14,12,24,.72),rgba(14,12,24,.42) 45%,rgba(14,12,24,0))}
p{position:absolute;left:0;right:0;bottom:${(shape === 'tall' ? 96 : 72) * u}px;text-align:center;font-weight:600;font-size:${(shape === 'tall' ? 64 : 68) * u}px;line-height:${lang === 'th' ? 1.42 : 1.16};letter-spacing:${/zh|ja|th/.test(lang) ? 0 : '-.02em'};text-wrap:balance;padding:0 6%;text-shadow:0 1px ${18 * u}px rgba(14,12,24,.45)}
i{position:absolute;right:${22 * u}px;bottom:${16 * u}px;font:500 ${17 * u}px G;font-style:normal;color:rgba(255,253,248,.82);text-shadow:0 0 ${6 * u}px rgba(14,12,24,.7)}
.end p{bottom:auto;top:50%;transform:translateY(-50%);font-size:${(shape === 'tall' ? 76 : 88) * u}px}.end .shade{inset:0;height:auto;background:rgba(14,12,24,.62)}
.end.top p{top:${shape === 'tall' ? 8 : 7}%;transform:none;font-size:${(shape === 'tall' ? 84 : 84) * u}px}.end.top .shade{inset:0 0 auto 0;height:${shape === 'tall' ? 46 : 58}%;background:linear-gradient(to bottom,rgba(14,12,24,.86),rgba(14,12,24,.7) 45%,rgba(14,12,24,0))}
.end small{display:block;font-weight:500;font-size:.42em;letter-spacing:0;margin-top:.7em;opacity:.92;line-height:1.5}`
const picture = (name, body, cls = '', shade = true) => {
  const html = join(dir, `${name}.html`), png = join(dir, `${name}.png`)
  writeFileSync(html, `<!doctype html><html lang="${lang}"><meta charset="utf-8"><style>${CSS}</style><body class="${cls}">${shade ? '<div class="shade"></div>' : ''}${body}`)
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--default-background-color=00000000', '--force-device-scale-factor=1', `--user-data-dir=${join(dir, 'p')}`, `--window-size=${W},${H}`, '--virtual-time-budget=1500', `--screenshot=${png}`, `file://${html}`], { stdio: 'pipe', timeout: 60000 })
  return png
}
const lines = WORDS[film].map(([a, b, t], i) => ({ a, b, png: picture(`w${i}`, `<p>${t[lang].split('|').map(esc).join('<br>')}</p>`) }))
if (END[film] !== undefined) lines.push({ a: END[film], b: Infinity, png: picture('end', `<p>IFC Viewer Online<small>${ADDRESS}<br>${esc((film.startsWith('ws-') ? PLACE : FREE)[lang])}</small></p>`, END_ON_TOP.includes(film) ? 'end top' : 'end') })
// The city around comes from OpenStreetMap: its credit is on the whole film.
lines.push({ a: 0, b: 1e4, png: picture('credit', '<i>© OpenStreetMap contributors</i>', '', false) })
// Each picture only exists while it is read: five of them laid on every frame made it ten times slower.
const span = (l) => (l.b === Infinity ? 12 : Math.min(l.b, 180) - l.a), ins = lines.flatMap((l) => ['-loop', '1', '-framerate', '24', '-t', span(l).toFixed(2), '-i', l.png]), k = sound === '-' ? [] : ['-i', sound]
const chain = lines.map((l, i) => `[${i + 1}:v]format=yuva420p,fade=t=in:st=0:d=0.35:alpha=1${l.b === Infinity ? '' : `,fade=t=out:st=${(span(l) - 0.3).toFixed(2)}:d=0.3:alpha=1`},setpts=PTS+${l.a}/TB[p${i}];[${i ? `v${i}` : '0:v'}][p${i}]overlay=0:0:eof_action=pass:enable='between(t,${l.a},${l.b === Infinity ? 1e4 : l.b})'[v${i + 1}]`).join(';')
const code = ['-c:v', 'libx264', '-preset', process.env.PRESET ?? 'medium', '-crf', crf]
// STILLS=dir: only a picture of each line, to look at them.
if (process.env.STILLS) lines.forEach((l, i) => execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(l.a + 1.5), '-i', input, '-i', l.png, '-filter_complex', '[0:v][1:v]overlay=0:0', '-frames:v', '1', join(process.env.STILLS, `${film}-${lang}-${i}.png`)]))
else execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', input, ...ins, ...k, '-filter_complex', chain, '-map', `[v${lines.length}]`, '-map', sound === '-' ? '0:a?' : `${lines.length + 1}:a`, ...code, '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', output])
rmSync(dir, { recursive: true, force: true })
