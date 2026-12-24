// The drawings of diagram-figures.mjs: each takes its words and returns { css, body }.
import { readFileSync } from 'node:fs'

/** Written by scripts/blog/measure-ifc-size.mjs, which counts the bytes of the four files. */
export const IFC_SIZE = JSON.parse(readFileSync(new URL('../measured/ifc-size.json', import.meta.url), 'utf8'))

const RED = '#D92B2B', TEAL = '#0B7F79', INK = '#1F1E1B', LINE = '#B9AB97'
const line = (d, c = LINE, w = 4) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`
const svg = (s) => `<svg viewBox="0 0 1600 900" width="1600" height="900">${s}</svg>`

/** Weights printed by the steel takeoff of the app for steel-hall.ifc and fault-steel-no-weight.ifc, in kg. */
export const STEEL_WEIGHTS = [['IPE400', 14432.2, 13786.2], ['HEA300', 9536.4, 9009.6], ['IPE160', 5056.0, 4872.3], ['UPE160', 2720.0, 2644.5], ['L80x8', 567.0, 562.0], ['PL20x400', 452.2, 452.2]]

export const FIGURES = {
  // Questions down the left, the cause each one ends in on the right.
  'ifc-file-opens-empty-decision-tree': (t) => {
    const y = (i) => 140 + i * 122, H = 100
    const rows = t.rows.map(([q, exit, cause, fix], i) => `
      <div class="card q" style="top:${y(i)}px"><i>${i + 1}</i><span data-fit>${q}</span></div>
      <div class="a" style="top:${y(i) + 26}px">${exit}</div>
      <div class="card c" style="top:${y(i)}px"><b data-fit>${cause}</b><span data-fit>${fix}</span></div>`).join('')
    const last = y(5)
    const lines = t.rows.map((_, i) => line(`M680 ${y(i) + 50}H856`, RED) + line(`M856 ${y(i) + 50}l-13 -9m13 9l-13 9`, RED) + (i < 4 ? line(`M96 ${y(i) + H}V${y(i + 1)}`) : line(`M96 ${y(i) + H}V${last + 50}H856l-13 -9m13 9l-13 9`, RED))).join('')
    return {
      css: `.q{left:64px;width:616px;height:${H}px;display:flex;align-items:center;gap:20px;padding:0 24px 0 18px}
.q i{flex:none;width:46px;height:46px;border-radius:50%;background:${INK};color:#fff;font-style:normal;font-weight:600;font-size:27px;line-height:46px;text-align:center}
.q span{flex:1;max-height:88px;font-weight:600;font-size:32px;line-height:1.2}
.a{position:absolute;left:712px;width:112px;height:48px;border-radius:24px;background:${RED};color:#fff;font-weight:600;font-size:29px;line-height:48px;text-align:center;z-index:2}
.c{left:864px;width:672px;height:${H}px;padding:8px 26px;display:flex;flex-direction:column;justify-content:center}
.c b{color:${TEAL}}.c b,.c span{display:block;white-space:nowrap;line-height:1.3}.c b{font-weight:600;font-size:33px}.c span{font-size:29px;color:#5d574d}`,
      body: svg(lines) + rows + `<div class="a" style="top:${last + 26}px">${t.last[0]}</div><div class="card c" style="top:${last}px"><b data-fit>${t.last[1]}</b><span data-fit>${t.last[2]}</span></div>`,
    }
  },
  // One building section per program: the rule in words, the same rule as a drawing.
  'ifc-storey-rule-revit-archicad-tekla': (t) => {
    const x = (i) => 64 + i * 500, W = 472, y0 = 150, floors = [690, 540, 390]
    const level = (i, n, on) => { const y = floors[n]; return line(`M${x(i) + 40} ${y}H${x(i) + 330}`, on ? RED : LINE, on ? 7 : 4) + `<text x="${x(i) + 346}" y="${y + 10}" font-size="29" font-weight="600" fill="${on ? RED : '#7A7266'}">${t.level} ${n}</text>` }
    const box = (i, top, bottom, w = 60) => `<rect x="${x(i) + 150}" y="${top}" width="${w}" height="${bottom - top}" rx="5" fill="${TEAL}"/>`
    const dot = (i, y) => `<circle cx="${x(i) + 180}" cy="${y}" r="13" fill="${RED}" stroke="#fff" stroke-width="4"/>`
    const draw = [
      // Hosted on level 1 with an offset: stands above level 2 and is still level 1.
      level(0, 0) + level(0, 1, true) + level(0, 2) + box(0, 290, 380) + line(`M${x(0) + 180} 380V533`, RED, 4) + line(`M${x(0) + 180} 533l-11 -14m11 14l11 -14`, RED, 4) + dot(0, 380),
      // The closest story below the bottom edge.
      level(1, 0) + level(1, 1, true) + level(1, 2) + box(1, 330, 480) + line(`M${x(1) + 180} 480V533`, RED, 4) + line(`M${x(1) + 180} 533l-11 -14m11 14l11 -14`, RED, 4) + dot(1, 480),
      // A beam: the centre of the geometry, inside the range of level 1.
      level(2, 0) + level(2, 1, true) + level(2, 2) + `<rect x="${x(2) + 45}" y="398" width="280" height="136" fill="${RED}" opacity=".12"/>` + `<rect x="${x(2) + 60}" y="488" width="240" height="76" rx="5" fill="${TEAL}"/>` + dot(2, 526),
    ].join('')
    return {
      css: `.p{top:${y0}px;width:${W}px;height:690px}.n{position:absolute;top:26px;left:32px;font-weight:600;font-size:36px}.r{position:absolute;left:24px;right:20px;bottom:18px;height:92px;display:flex;align-items:center;justify-content:center;text-align:center;font-weight:600;font-size:32px;line-height:1.22}svg{z-index:1}`,
      body: ['Revit', 'Archicad', 'Tekla'].map((n, i) => `<div class="card p" style="left:${x(i)}px"><div class="n">${n}</div><div class="r" data-fit><span>${t.rules[i]}</span></div></div>`).join('') + svg(draw),
    }
  },
  // The two weights of each profile, side by side.
  'steel-weight-file-vs-calculated': (t, lang) => {
    const n = (kg) => new Intl.NumberFormat(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(kg / 1000)
    const pct = (a, b) => (a === b ? '0 %' : `−${new Intl.NumberFormat(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format((1 - b / a) * 100)} %`)
    const rows = STEEL_WEIGHTS.slice(0, 4), max = rows[0][1], full = 900, y = (i) => 226 + i * 128
    const total = STEEL_WEIGHTS.reduce((s, r) => [s[0] + r[1], s[1] + r[2]], [0, 0])
    return {
      css: `.b{left:64px;top:206px;width:1472px;height:534px}.p{position:absolute;font-weight:600;font-size:34px;left:96px}.k{position:absolute;font-size:30px;font-weight:600;white-space:nowrap}.g{position:absolute;height:44px;border-radius:6px}.d{position:absolute;right:104px;font-size:34px;font-weight:600;color:${RED}}.l{position:absolute;top:140px;height:44px;font-size:30px;font-weight:600;display:flex;align-items:center;gap:14px;white-space:nowrap}.l i{width:28px;height:28px;border-radius:6px}.t{left:64px;top:762px;width:1472px;height:84px;padding:0 40px;display:flex;align-items:center;justify-content:center;font-size:36px;font-weight:600;white-space:nowrap}`,
      body: `<div class="l" style="left:64px"><i style="background:${INK}"></i>${t.file}</div><div class="l" style="left:620px"><i style="background:${TEAL}"></i>${t.calc}</div><div class="card b"></div>`
        + rows.map(([p, a, b], i) => `<div class="p" style="top:${y(i) + 24}px">${p}</div>${[[a, INK, 0], [b, TEAL, 50]].map(([kg, c, dy]) => `<div class="g" style="left:270px;top:${y(i) + dy}px;width:${(kg / max) * full}px;background:${c}"></div><div class="k" style="left:${284 + (kg / max) * full}px;top:${y(i) + dy + 2}px">${n(kg)} t</div>`).join('')}<div class="d" style="top:${y(i) + 24}px">${pct(a, b)}</div>`).join('')
        + `<div class="card t" data-fit><span>${t.total.replace('{a}', n(total[0])).replace('{b}', n(total[1])).replace('{p}', pct(...total))}</span></div>`,
    }
  },
  // Where the bytes of four IFC files go: one bar each, the same three parts.
  'ifc-file-size-by-content': (t, lang) => {
    const f = (n, d) => new Intl.NumberFormat(lang, { minimumFractionDigits: d, maximumFractionDigits: d }).format(n)
    const gap = ['es', 'de', 'fr', 'ca'].includes(lang) ? '\u00a0' : '', unit = lang === 'fr' ? 'Mo' : 'MB'
    const rows = ['hotel', 'apartments', 'house', 'steel'].map((id) => { const { bytes, use } = IFC_SIZE[id]; return { mb: bytes / 1e6, part: [use.geometry, use.properties, use.relations + use.rest].map((n) => n / bytes) } })
    const colours = [TEAL, '#E08A1E', '#CFC3B2'], ink = ['#fff', INK, INK], full = 1010, y = (i) => 236 + i * 148
    return {
      css: `.b{left:64px;top:206px;width:1472px;height:612px}.n{position:absolute;left:100px;width:330px;height:46px;font-weight:600;font-size:34px;line-height:46px;white-space:nowrap}.m{position:absolute;left:100px;font-size:29px;color:#5d574d;line-height:38px}.g{position:absolute;height:92px;font-weight:600;font-size:36px;line-height:92px;text-align:center}.l{position:absolute;left:64px;top:138px;height:48px;display:flex;gap:52px;font-size:32px;font-weight:600;line-height:48px;white-space:nowrap}.l i{display:inline-block;width:28px;height:28px;border-radius:6px;margin-right:14px;vertical-align:-3px}`,
      body: `<div class="l">${t.parts.map((p, k) => `<span><i style="background:${colours[k]}"></i>${p}</span>`).join('')}</div><div class="card b"></div>`
        + rows.map((r, i) => {
          let x = 470
          return `<div class="n" data-fit style="top:${y(i) + 2}px"><span>${t.names[i]}</span></div><div class="m" style="top:${y(i) + 50}px">${f(r.mb, 2)} ${unit}</div>`
            + r.part.map((p, k) => { const w = p * full, h = `<div class="g" style="left:${x}px;top:${y(i)}px;width:${w}px;background:${colours[k]};color:${ink[k]};border-radius:${k === 0 ? '8px 0 0 8px' : k === 2 ? '0 8px 8px 0' : 0}">${p >= 0.08 ? `${f(p * 100, 0)}${gap}%` : ''}</div>`; x += w; return h }).join('')
        }).join(''),
    }
  },
  // One file name in the two editions of the UK annex, field by field.
  'iso-19650-file-name-2018-2021': (t) => {
    const codes = ['TWR', 'ARQ', 'Z1', '03', 'M3', 'A', '0001'], W = 200, x = (i) => 64 + i * 212
    const row = (edition, names, code, top) => `<div class="e" style="top:${top}px">${edition}</div>` + codes.map((c, i) => `<div class="card f${i === 4 ? ' on' : ''}" style="left:${x(i)}px;top:${top + 62}px;width:${W}px"><b>${i === 4 ? code : c}</b><span data-fit>${names[i]}</span></div>${i < 6 ? `<div class="h" style="left:${x(i) + W}px;top:${top + 90}px">-</div>` : ''}`).join('')
    return {
      css: `.e{position:absolute;left:64px;height:48px;font-weight:600;font-size:36px;line-height:48px;white-space:nowrap}.f{height:232px;text-align:center;padding:26px 8px 0}.f b{display:block;font-weight:600;font-size:62px;line-height:74px;color:${TEAL}}.f span{display:flex;align-items:center;justify-content:center;height:88px;margin-top:22px;font-weight:600;font-size:29px;line-height:1.18}.f.on{box-shadow:inset 0 0 0 5px ${RED}}.f.on b{color:${RED}}.h{position:absolute;width:12px;text-align:center;font-weight:600;font-size:44px;line-height:74px}`,
      body: row(t.editions[0], t.names18, 'M3', 142) + row(t.editions[1], t.names21, 'M', 492),
    }
  },
}
