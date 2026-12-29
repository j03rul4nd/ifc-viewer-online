// ─── Covers, by what a company does ──────────────────────────────────────────
// Each one is a composition of its own, taken from the paper that such a company
// already makes: the sheet of an architect, the title block of an engineer, the
// board of a site, the diary of who directs it, the dossier of a developer, the
// file of who looks after the building.

import { at, box, column, esc, fit, H, name, rows, u, W, type Kit } from './paper'
import type { Work } from '../look'

const DIM = '#5f5f63', INK = '#1b1b1d', HAIR = '#c6c6c9' // theme-allow-color: printed on white paper
const line = (x: number, y: number, w: number, c = HAIR, h = 0.25): string => box(x, y, w, h, `background:${c}`, '')
const who = (k: Kit): string => k.f.company || k.f.who

export const COVERS: Record<string, { work: Work; draw: (k: Kit) => string }> = {
  // The picture leads, the name is quiet and there is air.
  plate: { work: 'architect', draw: (k) => box(0, 0, W, 136, '', k.picture(W, 136))
    + box(0, 146, 18, 1.2, `background:${k.a.edge}`, '') + box(0, 152, 124, 52, '', name(k.f, 124, 50, 13.5, 'font-weight:300;letter-spacing:-.02em;'))
    + box(0, 206, 124, 14, at(5, `color:${DIM};`), esc(k.f.title))
    + box(0, 230, 122, 36, 'display:flex;align-items:flex-end', `<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:${u(4)} ${u(8)};width:100%">${k.facts('client', 'who', 'version', 'date').map((x) => `<div>${column([x], 3.8, 57, DIM)}</div>`).join('')}</div>`)
    + box(132, 240, 50, 26, 'display:flex;align-items:flex-end;justify-content:flex-end', k.logo(20, 50, undefined, true)) },
  // A white page: a narrow column of facts, and the drawing beside.
  column: { work: 'architect', draw: (k) => box(0, 0, 44, 30, '', k.logo(24, 44))
    + box(56, 0, 126, 92, 'display:flex;align-items:flex-start', name(k.f, 126, 90, 19, 'font-weight:300;letter-spacing:-.025em;'))
    + box(56, 104, 126, 94, '', k.picture(126, 94)) + box(56, 202, 126, 8, at(4.4, `color:${DIM};`), esc(k.f.title))
    + box(0, 104, 44, 162, 'display:flex;flex-direction:column;justify-content:flex-start', column(k.facts('client', 'version', 'date', 'who'), 3.9, 44, DIM, 7)) + line(56, 265.4, 126, k.a.edge, 0.6) },

  // The sheet with its frame and its title block, where whoever opens a drawing looks first.
  block: { work: 'engineering', draw: (k) => { const cell = (x: number, y: number, w: number, h: number, l: string, v: string, big = 4): string => box(x, y, w, h, `border:${u(0.25)} solid ${INK};padding:${u(1.6)} ${u(2.4)};overflow:hidden`, `<div style="${at(2.7, `color:${DIM};`)}">${esc(l)}</div><div style="${at(fit(v, w - 7, h - 11, big, 1.18), 'font-weight:600;line-height:1.15;overflow-wrap:anywhere;text-wrap:balance;')}">${esc(v)}</div>`), last = k.facts('client', 'who', 'date')
    return box(0, 0, W, H, `border:${u(0.7)} solid ${INK}`, '') + box(8, 8, W - 16, 166, '', k.picture(W - 16, 166))
      + box(8, 184, 60, 74, `border:${u(0.25)} solid ${INK};display:grid;place-items:center`, k.logo(40, 48)) + box(8, 184, 60, 2.4, `background:${k.a.fill}`, '')
      + cell(68, 184, 106, 30, k.w.project, k.f.project, 8.5) + cell(68, 214, k.f.version ? 70 : 106, 22, k.w.document, k.f.title, 5) + (k.f.version ? cell(138, 214, 36, 22, k.w.version, k.f.version, 8) : '')
      + last.map(([l, v], i) => cell(68 + (106 / last.length) * i, 236, 106 / last.length, 22, l, v)).join('') } },
  // A page of data: the version is what is asked for first.
  sheet: { work: 'engineering', draw: (k) => box(0, 0, 120, 22, '', k.logo(20, 80)) + box(122, 0, 60, 22, at(4, `text-align:right;color:${DIM};`), esc(k.f.title))
    + line(0, 30, W, k.a.edge, 1.4) + box(0, 40, k.f.version ? 128 : W, 48, '', name(k.f, k.f.version ? 126 : W, 46, 14, 'font-weight:700;letter-spacing:-.015em;'))
    + (k.f.version ? box(134, 38, 48, 26, `background:${k.a.fill};color:${k.a.on};display:grid;place-items:center;text-align:center;padding:${u(2)}`, `<div style="${at(fit(k.f.version, 42, 18, 14), 'font-weight:700;line-height:1.05;overflow-wrap:anywhere;')}">${esc(k.f.version)}</div>`) : '')
    + box(0, 96, W, 114, '', k.picture(W, 114)) + box(0, 220, W, 46, '', rows(k.facts('client', 'who', 'version', 'date'), 4, { line: HAIR, gap: 1.9 })) },

  // The board at the gate: its colour, the name to be read from across the street, and the site under it.
  board: { work: 'builder', draw: (k) => box(0, 0, W, 118, `background:${k.a.fill};color:${k.a.on};padding:${u(10)}`, '') + box(10, 10, 100, 26, '', k.logo(24, 90, k.a.fill))
    + box(10, 46, 162, 62, 'display:flex;align-items:flex-end', `<div style="color:${k.a.on}">${name(k.f, 162, 60, 20, 'font-weight:800;letter-spacing:-.02em;')}</div>`)
    + box(0, 118, W, 108, '', k.picture(W, 108)) + box(0, 233, W, 10, at(6, 'font-weight:700;'), esc(k.f.title))
    + box(0, 247, W, 19, `display:grid;grid-template-columns:repeat(${Math.max(1, k.facts('client', 'who', 'date').length)},minmax(0,1fr));gap:${u(6)}`, k.facts('client', 'who', 'date').map((x, _, l) => `<div>${column([x], 3.8, (W + 6) / l.length - 6, DIM)}</div>`).join('')) },
  // The photo of the day, with its label stuck on it.
  site: { work: 'builder', draw: (k) => box(0, 0, 90, 24, '', k.logo(20, 80)) + box(92, 0, 90, 24, at(4, `text-align:right;color:${DIM};`), `${esc(k.f.date)}`)
    + box(0, 30, W, 150, '', k.picture(W, 150)) + box(0, 152, 142, 62, `background:${k.a.fill};color:${k.a.on};padding:${u(8)}`, `<div style="${at(4.6, 'font-weight:600;')}">${esc(k.f.title)}</div><div style="margin-top:${u(3)}">${name(k.f, 126, 36, 13, 'font-weight:800;letter-spacing:-.015em;')}</div>`)
    + box(0, 226, W, 40, '', rows(k.facts('client', 'who', 'version'), 4.2, { line: HAIR, gap: 2.4 })) },

  // A visit is a day: the day is what is looked for in the folder.
  day: { work: 'site', draw: (k) => { const n = k.f.day ?? '', rest = k.f.date.replace(new RegExp(`^${n}\\.?\\s*(de\\s+|d[’'])?`), '').replace(new RegExp(`(\\D)0?${n}日$`), '$1')
    return box(0, 0, 110, 24, '', k.logo(20, 80)) + (n ? box(0, 34, 82, 74, at(74, `font-weight:700;line-height:1;letter-spacing:-.05em;color:${k.a.edge};`), esc(n)) + box(0, 112, 100, 12, at(6.4, 'font-weight:600;'), esc(rest)) : box(0, 60, 100, 40, at(11, `font-weight:700;color:${k.a.edge};`), esc(k.f.date)))
      + box(100, 44, 82, 62, '', k.picture(82, 62)) + line(0, 132, W, INK, 0.5) + box(0, 138, W, 10, at(5, `color:${DIM};`), esc(k.f.title))
      + box(0, 150, W, 44, '', name(k.f, W, 42, 15, 'font-weight:600;letter-spacing:-.015em;')) + box(0, 206, W, 60, 'display:flex;flex-direction:column;justify-content:flex-end', rows(k.facts('client', 'version', 'who'), 4.6, { line: HAIR, gap: 3 })) } },
  // The folder of the job: a spine of its colour, and its label.
  spine: { work: 'site', draw: (k) => box(0, 0, 22, H, `background:${k.a.fill};color:${k.a.on}`, `<div style="position:absolute;left:0;bottom:${u(8)};width:${u(22)};display:flex;justify-content:center"><div style="writing-mode:vertical-rl;transform:rotate(180deg);white-space:nowrap;overflow:hidden;max-height:${u(H - 16)};${at(Math.min(6, fit(k.f.project, H - 20, 8, 6)), 'font-weight:600;')}">${esc(k.f.project)}</div></div>`)
    + box(34, 0, 148, 26, '', k.logo(22, 80)) + box(34, 40, 148, 10, at(5, `color:${DIM};`), esc(k.f.title)) + box(34, 52, 148, 48, '', name(k.f, 148, 46, 15, 'font-weight:700;letter-spacing:-.015em;'))
    + box(34, 108, 148, 96, '', k.picture(148, 96)) + box(34, 214, 148, 52, 'display:flex;flex-direction:column;justify-content:flex-end', rows(k.facts('client', 'version', 'date', 'who'), 4.2, { line: HAIR, gap: 2.2 })) },

  // The dossier: quiet, centred, for who puts the money.
  dossier: { work: 'developer', draw: (k) => box(0, 2, W, 28, 'display:grid;place-items:center', k.logo(24, 70)) + box(11, 44, 160, 107, '', k.picture(160, 107))
    + box(11, 164, 160, 46, 'display:grid;place-items:center;text-align:center', name(k.f, 156, 44, 13, 'font-weight:500;letter-spacing:-.01em;')) + box(11, 212, 160, 9, at(4.8, `text-align:center;color:${k.a.text};`), esc(k.f.title))
    + line(81, 228, 20, k.a.edge, 0.6) + box(11, 236, 160, 30, at(3.8, `text-align:center;line-height:1.7;color:${DIM};`), [k.f.client, k.f.who, [k.f.version, k.f.date].filter(Boolean).join(' · ')].filter(Boolean).map((x) => `<div style="overflow-wrap:anywhere">${esc(x)}</div>`).join('')) },
  // Half picture, half colour.
  half: { work: 'developer', draw: (k) => box(0, 0, W, 128, '', k.picture(W, 128)) + box(0, 128, W, 138, `background:${k.a.fill};color:${k.a.on}`, '')
    + box(12, 142, 158, 10, at(5, `color:${k.a.on};`), esc(k.f.title)) + box(12, 154, 158, 56, `color:${k.a.on}`, name(k.f, 158, 54, 17, 'font-weight:600;letter-spacing:-.02em;'))
    + box(12, 218, 96, 36, `color:${k.a.on};display:flex;flex-direction:column;justify-content:flex-end;${at(3.9, 'line-height:1.6;')}`, [k.f.client, k.f.who, [k.f.version, k.f.date].filter(Boolean).join(' · ')].filter(Boolean).map((x) => `<div style="overflow-wrap:anywhere">${esc(x)}</div>`).join(''))
    + box(112, 228, 58, 26, 'display:flex;align-items:flex-end;justify-content:flex-end', k.logo(22, 58, k.a.fill, true)) },

  // The file of a building: a tab to find it, and its card.
  file: { work: 'facilities', draw: (k) => box(0, 0, 100, 22, '', k.logo(20, 80)) + box(112, 8, 70, 16, `background:${k.a.fill};color:${k.a.on};border-radius:${u(2.5)} ${u(2.5)} 0 0;display:grid;place-items:center;${at(4.4, 'font-weight:600;')}`, esc(k.f.version || k.f.date))
    + box(0, 24, W, 242, `border:${u(0.4)} solid ${k.a.edge}`, '') + box(10, 36, W - 20, 10, at(4.8, `color:${DIM};`), esc(k.f.title)) + box(10, 47, W - 20, 40, '', name(k.f, W - 20, 38, 14, 'font-weight:700;letter-spacing:-.015em;'))
    + box(10, 94, W - 20, 104, '', k.picture(W - 20, 104)) + box(10, 206, W - 20, 52, 'display:flex;flex-direction:column;justify-content:flex-end', rows(k.facts('client', 'version', 'date', 'who'), 4.2, { line: HAIR, gap: 2.4 })) },
  // A side of its colour with what identifies it, for a shelf of many.
  side: { work: 'facilities', draw: (k) => box(0, 0, 58, H, `background:${k.pale}`, '') + box(0, 0, 58, 2.4, `background:${k.a.fill}`, '') + box(8, 12, 42, 28, '', k.logo(24, 42, k.pale))
    + box(8, 120, 42, 138, 'display:flex;flex-direction:column;justify-content:flex-end', column(k.facts('client', 'version', 'date', 'who'), 3.9, 42, '#4a4a4d', 6)) // theme-allow-color: printed
    + box(70, 0, 112, 10, at(4.8, `color:${DIM};`), esc(k.f.title)) + box(70, 12, 112, 82, '', name(k.f, 112, 80, 14, 'font-weight:600;letter-spacing:-.015em;')) + box(70, 104, 112, 84, '', k.picture(112, 84)) + box(70, 256, 112, 10, `display:flex;align-items:flex-end;${at(3.6, `color:${DIM};`)}`, esc(who(k))) },
}
export const coversOf = (work: Work): string[] => Object.keys(COVERS).filter((c) => COVERS[c].work === work)
/** The first one of what it does, for a name that is not here any more. */
export const coverOf = (cover: string, work: Work): string => (COVERS[cover] ? cover : coversOf(work)[0])
