// XML read by where each thing is in the text, so that one part of it can be
// changed and all the rest stays as it came, letter by letter. Text of others:
// nothing in it is run, followed or asked for (no entities of its own, no DTD).

export interface Node { tag: string; /** Where it begins and ends in the text. */ at: number; end: number; /** What it holds; both the same if it is written `<a/>`. */ from: number; to: number; empty: boolean; kids: Node[] }

const TOKEN = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE[^>[]*(?:\[[\s\S]*?\])?[^>]*>|<(\/?)([^\s<>/=]+)((?:\s+[^\s=<>/]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g
/** The name without the prefix that some programs put before it (`bim:Topic`). */
const plain = (t: string): string => t.slice(t.indexOf(':') + 1)

/** The root, or null: a text that is not well closed is not touched by anybody. */
export function readXml(s: string): Node | null {
  const open: Node[] = []; let root: Node | null = null
  for (const m of s.matchAll(TOKEN)) {
    if (m[2] === undefined) continue
    const at = m.index, end = at + m[0].length, tag = plain(m[2])
    if (m[1]) {
      const n = open.pop(); if (!n || n.tag !== tag) return null
      n.to = at; n.end = end
    } else {
      const n: Node = { tag, at, end, from: end, to: end, empty: !!m[4], kids: [] }
      if (open.length) open[open.length - 1].kids.push(n); else if (root) return null; else root = n
      if (!m[4]) open.push(n)
    }
  }
  return open.length ? null : root
}

export const kids = (n: Node | undefined | null, tag: string): Node[] => (n ? n.kids.filter((k) => k.tag === tag) : [])
export const kid = (n: Node | undefined | null, tag: string): Node | undefined => n?.kids.find((k) => k.tag === tag)
/** What it holds as it is written, with its entities. */
export const inner = (s: string, n: Node): string => s.slice(n.from, n.to)
export const outer = (s: string, n: Node): string => s.slice(n.at, n.end)
/** Its attributes as they are written, with the space before them. */
export const attrsText = (s: string, n: Node): string => { const o = s.slice(n.at, n.from); return o.slice(/^<[^\s/>]+/.exec(o)![0].length, n.empty ? o.lastIndexOf('/') : -1).trimEnd() }

const NAMED: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
export const plainOf = (s: string): string => s.replace(/&(?:(amp|lt|gt|quot|apos)|#(\d+)|#x([\da-fA-F]+));/g, (all, name: string, dec: string, hex: string) => {
  if (name) return NAMED[name]
  const c = dec ? parseInt(dec, 10) : parseInt(hex, 16); return c > 0 && c <= 0x10ffff ? String.fromCodePoint(c) : all
})
export const textOf = (s: string, n: Node | undefined): string => (n ? inner(s, n).replace(/<!--[\s\S]*?-->/g, '').split(/(<!\[CDATA\[[\s\S]*?\]\]>)/).map((x) => (x.startsWith('<![CDATA[') ? x.slice(9, -3) : plainOf(x))).join('').trim() : '')

const attrIn = (s: string, n: Node, name: string): { at: number; end: number; v: string } | null => {
  const o = s.slice(n.at, n.from), m = new RegExp(`\\s(?:[^\\s=]+:)?${name}\\s*=\\s*("[^"]*"|'[^']*')`).exec(o)
  return m ? { at: n.at + m.index, end: n.at + m.index + m[0].length, v: m[1].slice(1, -1) } : null
}
export const attrOf = (s: string, n: Node | undefined, name: string): string => (n ? plainOf(attrIn(s, n, name)?.v ?? '') : '')

/** Fit to be written: the letters that XML does not allow at all are left out, or nobody could open the file. */
// eslint-disable-next-line no-control-regex
export const esc = (s: string): string => s.replace(/[\ud800-\udbff][\udc00-\udfff]|[\ud800-\udfff]|[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, (c) => (c.length === 2 ? c : '')).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Changes to one text, made all at once at the end: the places of the nodes stay good until then. */
export class Edits {
  private l: Array<{ at: number; end: number; text: string; k: number }> = []
  /** What goes into one that is written `<a/>`: it is opened once, at the end. */
  private boxes = new Map<Node, Array<{ xml: string; k: number }>>()
  constructor(readonly s: string) {}
  get any(): boolean { return this.l.length + this.boxes.size > 0 }
  /** `k`: which goes first of two in the same place. */
  put(at: number, end: number, text: string, k = 0): void { this.l.push({ at, end, text, k }) }
  text(n: Node, v: string): void { if (n.empty) this.put(n.at, n.end, `${this.s.slice(n.at, n.end).replace(/\s*\/>$/, '>')}${esc(v)}</${this.name(n)}>`); else this.put(n.from, n.to, esc(v)) }
  attr(n: Node, name: string, v: string): void {
    const a = attrIn(this.s, n, name)
    if (a) this.put(a.at, a.end, `${/^\s+[^\s=]+/.exec(this.s.slice(a.at, a.end))![0]}="${esc(v)}"`)
    else { const at = n.at + /^<[^\s/>]+/.exec(this.s.slice(n.at, n.from))![0].length; this.put(at, at, ` ${name}="${esc(v)}"`) }
  }
  /** Taken out with the space before it, so that no empty line is left. */
  drop(n: Node): void { let at = n.at; while (at > 0 && /\s/.test(this.s[at - 1])) at--; this.put(at, n.end, '') }
  /** Put among what `up` holds, before the first of the ones that go after it. `order`: the names of its children in the order of the schema. */
  add(up: Node, order: readonly string[], tag: string, xml: string): void {
    const k = order.indexOf(tag), next = up.kids.find((x) => order.indexOf(x.tag) > k), last = up.kids[up.kids.length - 1], pad = this.pad(next ?? last) ?? `${this.pad(up) ?? '\n'}  `
    if (up.empty) { const l = this.boxes.get(up); if (l) l.push({ xml, k }); else this.boxes.set(up, [{ xml, k }]); return }
    if (next) this.put(next.at, next.at, `${xml}${pad}`, k); else { const at = last ? last.end : up.from; this.put(at, at, `${pad}${xml}`, k) }
  }
  /** The line break and the spaces before it, if it begins a line. */
  private pad(n: Node | undefined): string | undefined { if (!n) return undefined; const m = /\r?\n[ \t]*$/.exec(this.s.slice(Math.max(0, n.at - 200), n.at)); return m ? m[0] : '' }
  private name(n: Node): string { return /^<([^\s/>]+)/.exec(this.s.slice(n.at, n.end))![1] }
  done(): string {
    for (const [up, l] of this.boxes) { const pad = this.pad(up) ?? ''; this.put(up.at, up.end, `${this.s.slice(up.at, up.end).replace(/\s*\/>$/, '>')}${l.sort((a, b) => a.k - b.k).map((x) => `${pad}  ${x.xml}`).join('')}${pad}</${this.name(up)}>`) }
    this.boxes.clear(); let out = '', i = 0
    for (const e of [...this.l].sort((a, b) => a.at - b.at || Number(a.end > a.at) - Number(b.end > b.at) || a.k - b.k)) {
      // Something new beside something that goes: it takes its place.
      if (e.at < i) { if (e.at !== e.end) throw new Error('two changes in the same place'); out += e.text; continue }
      out += this.s.slice(i, e.at) + e.text; i = e.end
    }
    return out + this.s.slice(i)
  }
}
