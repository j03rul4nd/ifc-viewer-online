// The files of a drop, with the ones inside folders.

import { isSiteOn } from '../../../../lib/evidence/flag'
import { isPhotoName, isPlanName } from '../site/intake'

export const hasFiles = (dt: DataTransfer | null): boolean => !!dt && [...dt.types].includes('Files')

async function read(entry: FileSystemEntry, out: File[]): Promise<void> {
  if (entry.isFile) { out.push(await new Promise<File>((res, rej) => (entry as FileSystemFileEntry).file(res, rej))); return }
  const reader = (entry as FileSystemDirectoryEntry).createReader()
  // It gives them in batches until one is empty.
  for (;;) {
    const batch = await new Promise<FileSystemEntry[]>((res, rej) => reader.readEntries(res, rej))
    if (!batch.length) return
    for (const e of batch) if (!e.name.startsWith('.')) await read(e, out)
  }
}

/** Both lists are read before the first wait: the browser empties them after the event. */
export async function filesFrom(dt: DataTransfer, /** Inside a project that takes photos of the site. */ photos = false): Promise<File[]> {
  const plain = [...dt.files], entries = [...dt.items].flatMap((i) => i.webkitGetAsEntry?.() ?? [])
  if (!entries.some((e) => e.isDirectory)) return plain
  const out: File[] = []
  for (const e of entries) await read(e, out).catch(() => undefined)
  // From a folder only the models: its drawings and spreadsheets were not dropped on purpose.
  const models = out.filter((f) => /\.ifc$/i.test(f.name) || (isSiteOn() && /\.ifcfed\.json$/i.test(f.name)) || (photos && (isPhotoName(f.name) || (isSiteOn() && isPlanName(f.name)))))
  return models.length ? models : out.slice(0, 1)
}
