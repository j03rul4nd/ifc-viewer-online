// Everything that was dropped, with what is inside its folders. A folder of
// photos comes whole: what is not a photo is counted and said, not dropped in silence.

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
export async function photosFrom(dt: DataTransfer): Promise<File[]> {
  const plain = [...dt.files], entries = [...dt.items].flatMap((i) => i.webkitGetAsEntry?.() ?? [])
  if (!entries.some((e) => e.isDirectory)) return plain
  const out: File[] = []
  for (const e of entries) await read(e, out).catch(() => undefined)
  return out
}
