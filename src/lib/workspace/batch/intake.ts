// ─── The files of a folder check ─────────────────────────────────────────────
// Files, folders and zips become one list. Nothing is read yet: a file is opened
// when its turn comes, and a zip is unpacked one entry at a time, so a folder of
// fifty models never sits in memory at once.

import { unzip, type UnzipFileInfo } from 'fflate'

export interface FolderItem {
  /** Path inside the folder or the zip: two folders may hold the same name. */
  path: string
  name: string
  sizeMb: number
  open: () => Promise<File>
}

export class BadZipError extends Error {}

const baseName = (p: string): string => p.split('/').pop() ?? p
const mb = (bytes: number): number => Math.max(1, Math.round(bytes / 1e6))
/** Folders that tools add to a zip; nobody handed them over. */
const hidden = (p: string): boolean => p.startsWith('__MACOSX/') || baseName(p).startsWith('.')

function unpack(bytes: Uint8Array, filter: (f: UnzipFileInfo) => boolean): Promise<Record<string, Uint8Array>> {
  return new Promise((res, rej) => unzip(bytes, { filter }, (err, out) => (err ? rej(new BadZipError(err.message)) : res(out))))
}

async function fromZip(zip: File, at: string): Promise<FolderItem[]> {
  const read = async (): Promise<Uint8Array> => new Uint8Array(await zip.arrayBuffer())
  const list: FolderItem[] = []
  await unpack(await read(), (f) => {
    if (!f.name.endsWith('/') && !hidden(f.name)) list.push({
      path: `${at}/${f.name}`, name: baseName(f.name), sizeMb: mb(f.originalSize),
      open: async () => {
        const data = (await unpack(await read(), (x) => x.name === f.name))[f.name]
        if (!data) throw new BadZipError(f.name)
        const file = new File([data as BlobPart], baseName(f.name))
        if (!/\.ifczip$/i.test(f.name)) return file
        // A compressed model inside the zip: the model is what gets checked.
        const inner = (await fromZip(file, f.name)).find((x) => /\.ifc$/i.test(x.name))
        if (!inner) throw new BadZipError(f.name)
        return inner.open()
      },
    })
    return false
  })
  return list
}

export async function folderItems(files: ReadonlyArray<{ file: File; path?: string }>): Promise<FolderItem[]> {
  const out: FolderItem[] = []
  for (const { file, path } of files) {
    const at = path || file.webkitRelativePath || file.name
    if (hidden(at)) continue
    if (/\.(zip|ifczip)$/i.test(file.name)) {
      try { out.push(...await fromZip(file, at)) } catch { throw new BadZipError(file.name) }
    } else out.push({ path: at, name: file.name, sizeMb: mb(file.size), open: async () => file })
  }
  return out
}

/** What was dropped, folders included. The entries must be taken before the first await: the browser empties the drop after it. */
export async function dropped(data: DataTransfer): Promise<Array<{ file: File; path?: string }>> {
  const entries = Array.from(data.items ?? []).map((i) => i.webkitGetAsEntry?.() ?? null)
  if (!entries.some((e) => e?.isDirectory)) return Array.from(data.files).map((file) => ({ file }))
  const out: Array<{ file: File; path?: string }> = []
  const walk = async (e: FileSystemEntry): Promise<void> => {
    if (e.isFile) {
      const file = await new Promise<File | null>((res) => (e as FileSystemFileEntry).file(res, () => res(null)))
      if (file) out.push({ file, path: e.fullPath.replace(/^\//, '') })
      return
    }
    const reader = (e as FileSystemDirectoryEntry).createReader()
    // readEntries gives at most 100 at a time.
    for (;;) {
      const some = await new Promise<FileSystemEntry[]>((res) => reader.readEntries(res, () => res([])))
      if (!some.length) return
      for (const x of some) await walk(x)
    }
  }
  for (const e of entries) if (e) await walk(e)
  return out.sort((a, b) => (a.path ?? '').localeCompare(b.path ?? ''))
}
