// The one scale of the workspace (docs/CRAFT.md, "Decided once"), and what the
// sizes written before it are read as. The pages were written with 16 sizes of
// letter, 13 radii and 12 heights: with the round on, each one is drawn as the
// step it is nearest to, from a stylesheet made here (kit/scale.css), so that a
// page that has not been gone through yet does not look like another product.
//   node scripts/kit-scale.mjs           writes src/components/workspace/kit/scale.css
//   node scripts/kit-scale.mjs --count   says how many are left in the code
//   node scripts/kit-scale.mjs --base    writes what the guard starts from
//   node scripts/kit-scale.mjs --fix a.tsx b.tsx   writes in those files the step they are already drawn as
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..'), DIR = join(ROOT, 'src/components/workspace')
export const CSS = join(DIR, 'kit/scale.css'), BASE = join(ROOT, 'scripts/kit-guard.baseline.json')

export const TEXT = [12, 13, 15, 16, 20], RADII = [6, 8, 12], HEIGHTS = [28, 34, 44, 56]
/** Under 10 px it is the picture of a page, and not something to read. */
export const text = (n) => (n < 10 ? n : n <= 12 ? 12 : n <= 13.5 ? 13 : n <= 18 ? 15 : 20)
export const radius = (n) => (n < 4 ? n : n <= 7 ? 6 : n <= 10 ? 8 : 12)
/** Of a control with a pointer. Bigger ones are pictures, or places to drop something. */
export const height = (n) => (n < 24 || n > 60 ? n : n <= 30 ? 28 : n <= 40 ? 34 : n <= 48 ? 44 : 56)

const walk = (dir) => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(n) && !/\.test\./.test(n) ? [p] : [] })
export const files = () => walk(DIR).map((p) => ({ name: relative(DIR, p).replace(/\\/g, '/'), src: readFileSync(p, 'utf8') }))

const CLASS = /(?<![\w-])((?:(?:sm|md|lg|xl|max-sm|max-md|max-lg):)?!?(?:text|rounded(?:-(?:t|b|l|r|tl|tr|bl|br))?|(?:min-)?[hw])-\[([\d.]+)px\])/g
export const classesOf = (src) => [...src.matchAll(CLASS)].map((m) => {
  const c = m[1], at = c.includes(':') ? c.slice(0, c.indexOf(':')) : '', rest = c.slice(at ? at.length + 1 : 0), strong = rest[0] === '!', name = rest.replace(/^!/, '').replace(/-\[.*/, '')
  return { c, at, strong, name, n: Number(m[2]), kind: name === 'text' ? 'text' : name.startsWith('rounded') ? 'radius' : name.endsWith('h') ? 'height' : 'width' }
})

/** What is outside of the scale in one file. A height only counts when it is one that a control has. */
export const outside = (src) => {
  const out = { text: 0, radius: 0, height: 0 }
  for (const x of classesOf(src)) {
    if (x.kind === 'text' && x.n >= 10 && !TEXT.includes(x.n)) out.text++
    if (x.kind === 'radius' && !RADII.includes(x.n)) out.radius++
    if (x.kind === 'height' && x.n >= 24 && x.n <= 48 && !HEIGHTS.includes(x.n)) out.height++
  }
  return out
}

const AT = { '': '', sm: '(min-width: 640px)', md: '(min-width: 768px)', lg: '(min-width: 1024px)', xl: '(min-width: 1280px)', 'max-lg': 'not all and (min-width: 1024px)', 'max-md': 'not all and (min-width: 768px)', 'max-sm': 'not all and (min-width: 640px)' }
const esc = (c) => c.replace(/[^\w-]/g, (x) => `\\${x}`), CORNER = { '': ['border-radius'], t: ['border-top-left-radius', 'border-top-right-radius'], b: ['border-bottom-left-radius', 'border-bottom-right-radius'], l: ['border-top-left-radius', 'border-bottom-left-radius'], r: ['border-top-right-radius', 'border-bottom-right-radius'], tl: ['border-top-left-radius'], tr: ['border-top-right-radius'], bl: ['border-bottom-left-radius'], br: ['border-bottom-right-radius'] }
const ROOT_SEL = '[data-kit]', CONTROL = ':where(button, a, select, summary, input, [role="button"])'

export function css(list = files()) {
  const all = new Map(); for (const f of list) for (const x of classesOf(f.src)) all.set(x.c, x)
  const blocks = Object.keys(AT).map((at) => {
    const l = [...all.values()].filter((x) => x.at === at).sort((a, b) => a.name.localeCompare(b.name) || a.n - b.n || a.c.localeCompare(b.c)), rows = []
    // Without a screen size it is also what a finger gets: from 36 up it was meant for one, and it is 44.
    const high = (x, sel, prop, end) => {
      if (at) { rows.push(`${sel}{${prop}:${height(x.n)}px${end}}`); return }
      rows.push(`@media (min-width: 640px){${sel}{${prop}:${height(x.n)}px${end}}}`)
      if (x.n >= 36 && x.n < 44) rows.push(`@media ${AT['max-sm']}{${sel}{${prop}:44px${end}}}`)
    }
    // All of them, also the ones that are right: a rule that only named the others would win over the right one of a bigger screen.
    for (const x of l) {
      const end = x.strong ? ' !important' : '', sel = `${ROOT_SEL} .${esc(x.c)}`
      if (x.kind === 'text' && x.n >= 10) { rows.push(`${sel}{font-size:${text(x.n)}px${end}}`); if (text(x.n) === 15 && x.n > 13) rows.push(`${ROOT_SEL} :where(button, select, summary).${esc(x.c)}{font-size:13px${end}}`) }
      if (x.kind === 'radius') rows.push(`${sel}{${CORNER[x.name.split('-')[1] ?? ''].map((p) => `${p}:${radius(x.n)}px${end}`).join(';')}}`)
      if (x.kind === 'height' && x.n >= 24 && x.n <= 48) high(x, `${ROOT_SEL} ${CONTROL}.${esc(x.c)}`, x.name === 'h' ? 'height' : 'min-height', end)
      // The width goes with the height only when it is a square.
      if (x.kind === 'width' && x.n >= 24 && x.n <= 48 && height(x.n) !== x.n) {
        const twin = [...all.values()].filter((y) => y.kind === 'height' && y.at === x.at && y.n === x.n && y.name.startsWith('min-') === x.name.startsWith('min-'))
        if (twin.length) high(x, `${ROOT_SEL} ${CONTROL}.${esc(x.c)}:is(${twin.map((y) => `.${esc(y.c)}`).join(',')})`, x.name === 'w' ? 'width' : 'min-width', end)
      }
    }
    if (!rows.length) return ''
    return at ? `@media ${AT[at]}{\n${rows.join('\n')}\n}` : rows.join('\n')
  })
  return `/* Made by scripts/kit-scale.mjs: do not write in it. What the old sizes are drawn as with the round on. */\n${blocks.filter(Boolean).join('\n')}\n`
}

/** The classes of one file, written as what they are drawn as. What depends on something a text cannot tell is left as it is. */
export function fixed(src) {
  const tagAt = (at) => /<([a-zA-Z.]+)(?![\s\S]*<[a-zA-Z.]+[\s>])/.exec(src.slice(Math.max(0, at - 1500), at))?.[1] ?? '', control = (t) => /^(button|select|summary|a|input)$/.test(t)
  return src.replace(CLASS, (c, _, digits, at) => {
    const [x] = classesOf(c), n = Number(digits), t = tagAt(at), to = (v) => c.replace(`[${digits}px]`, `[${v}px]`)
    if (x.kind === 'radius') return n < 4 ? c : to(radius(n))
    if (x.kind === 'text') return n < 10 ? c : text(n) !== 15 || n === 15 ? to(text(n)) : t && t !== 'input' ? to(/^(button|select|summary)$/.test(t) ? 13 : 15) : c
    // With no screen size it is of a finger too, and there from 36 up it is 44.
    if (x.kind === 'height' && control(t) && n >= 24 && n <= 48 && (x.at || n < 36)) return to(height(n))
    // A square stays one.
    if (x.kind === 'width' && control(t) && n >= 24 && n <= 48 && (x.at || n < 36) && src.slice(Math.max(0, at - 50), at + 60).includes(`h-[${digits}px]`)) return to(height(n))
    return c
  })
}

export const tally = (list = files()) => {
  const sum = { text: new Map(), radius: new Map(), height: new Map() }
  for (const f of list) for (const x of classesOf(f.src)) if (sum[x.kind] && !(x.kind === 'height' && (x.n < 24 || x.n > 48)) && !(x.kind === 'text' && x.n < 10)) sum[x.kind].set(x.n, (sum[x.kind].get(x.n) ?? 0) + 1)
  return sum
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--count')) for (const [k, m] of Object.entries(tally())) console.log(k, m.size, [...m].sort((a, b) => b[1] - a[1]).map(([n, c]) => `${n}:${c}`).join(' '))
  else if (process.argv.includes('--base')) writeFileSync(BASE, `${JSON.stringify(Object.fromEntries(files().map((f) => [f.name, Object.values(outside(f.src))]).filter(([, l]) => l.some(Boolean)).sort(([a], [b]) => a.localeCompare(b))))}\n`.replace(/\],/g, '],\n'))
  else if (process.argv.includes('--fix')) for (const p of process.argv.slice(process.argv.indexOf('--fix') + 1)) { const f = resolve(p); writeFileSync(f, fixed(readFileSync(f, 'utf8'))) }
  else writeFileSync(CSS, css())
}
