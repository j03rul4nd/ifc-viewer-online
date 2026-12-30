// ─── Names of files that work anywhere ───────────────────────────────────────
// Pure. A folder that is opened in ten years, in Windows, in a Mac or in Linux:
// no character that one of them forbids, no name that Windows keeps for itself,
// no two that only differ in capitals, and none so long that it cannot be copied.

const RESERVED = /^(con|prn|aux|nul|conin\$|conout\$|com[0-9¹²³]|lpt[0-9¹²³])$/i
/** What turns the text around or is not seen: «photo[202E]gpj.exe» reads «photoexe.jpg». */
const UNSEEN = /[\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g
const bytes = (s: string): number => new TextEncoder().encode(s).length

/** Of whole characters: half of one cannot be written in a path. */
function cut(s: string, most: number, room: number): string {
  let out = '', n = 0
  for (const c of s) { const code = c.codePointAt(0)!; if (code >= 0xd800 && code <= 0xdfff) continue; if (out.length + c.length > most || n + bytes(c) > room) break; out += c; n += bytes(c) }
  return out
}
/** Its name and its ending: «.pdf», only when it looks like one. */
export function split(name: string): [string, string] { const m = /^(.+)(\.[A-Za-z0-9]{1,10})$/.exec(name); return m ? [m[1], m[2]] : [name, ''] }

export function safeName(name: string, most = 80): string {
  // eslint-disable-next-line no-control-regex
  const plain = name.normalize('NFC').replace(UNSEEN, '').replace(/[\\/:*?"<>|\u0000-\u001f\u007f-\u009f]+/g, '-').trim().replace(/[. ]+$/, '')
  const [stem, ext] = split(plain), base = cut(stem, most, 200 - ext.length).trim().replace(/[. ]+$/, '') || '-', dot = base.indexOf('.', 1), first = dot < 0 ? base : base.slice(0, dot)
  return `${RESERVED.test(first) ? `${first}_${base.slice(first.length)}` : base}${ext}`
}

/** Gives each file its path, once. `tells`: what tells it from another one with its name, such as its version. */
export function names(): (folder: string, name: string, tells?: string) => string {
  const used = new Set<string>()
  return (folder, name, tells) => {
    const safe = safeName(name), [stem, ext] = split(safe), at = (s: string): string => `${folder ? `${folder}/` : ''}${s}`
    const take = (s: string): string | null => { const k = at(s).normalize('NFC').toLowerCase(); if (used.has(k)) return null; used.add(k); return at(s) }
    const its = take(safe) ?? (tells ? take(`${stem} (${safeName(tells, 20)})${ext}`) : null); if (its) return its
    for (let n = 2; ; n++) { const x = take(`${stem} (${n})${ext}`); if (x) return x }
  }
}
