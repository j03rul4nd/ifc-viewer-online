// Several papers out at once: one is downloaded as it is, more of them in a ZIP,
// each one with the name it has here. On a phone, the window for sharing.

import { fileKept } from '../attach/open'
import { canShareFiles, prefersShareSheet, shareOrDownloadAll } from '../../../lib/share-file'
import { saveBlob } from '../sections/issues/shared'
import type { Paper } from './model'
import type { Yt } from './strings'

/** The project and the day of here, said in the language of who takes them. */
export function zipName(y: Yt, project: string, at = new Date()): string {
  const day = [at.getFullYear(), at.getMonth() + 1, at.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
  return `${y('{{project}}, papers of {{day}}', { project: project.trim() || y('Project'), day }).replace(/[/\\:*?"<>|\u0000-\u001f]/g, '-').replace(/\s+/g, ' ').trim()}.zip` // eslint-disable-line no-control-regex -- what a paste brings
}
export async function savePapers(list: readonly Paper[], project: string, y: Yt): Promise<{ gone: number }> {
  const files: File[] = [], used = new Set<string>(); let gone = 0
  for (const x of list) { const b = await fileKept(x.p).catch(() => null); if (!b) { gone++; continue } let name = x.i.name; for (let n = 2; used.has(name.toLowerCase()); n++) name = x.i.name.replace(/(\.[a-z0-9]{1,7})?$/i, (e) => ` (${n})${e}`); used.add(name.toLowerCase()); files.push(new File([b], name, { type: b.type })) }
  if (!files.length) return { gone }
  if (files.length === 1 || (prefersShareSheet() && canShareFiles(files))) { await shareOrDownloadAll(files); return { gone } }
  // As they are, without pressing them again: most of them already are.
  const { zip } = await import('fflate'), parts = Object.fromEntries(await Promise.all(files.map(async (f) => [f.name, [new Uint8Array(await f.arrayBuffer()), { level: 0 }]] as const))), out = await new Promise<Uint8Array>((res, rej) => zip(parts as never, (e, d) => (e ? rej(e) : res(d))))
  saveBlob(zipName(y, project), new Blob([out as BlobPart], { type: 'application/zip' })); return { gone }
}
