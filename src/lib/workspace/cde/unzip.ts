// ─── ZIP unpacking in the browser ─────────────────────────────────────────────
// A dropped .zip becomes a folder of the same name with the archive's tree
// inside. fflate runs locally; nothing is uploaded. Archive junk (macOS
// resource forks, Thumbs.db) is skipped, and so are entries that try to climb
// out of the folder ("../"). Nested zips stay as files: unpacking is one level.

import { unzipSync } from 'fflate'

export interface UnzippedEntry { path: string; data: Uint8Array }

const JUNK = /(^|\/)(__MACOSX\/|\.DS_Store$|Thumbs\.db$|desktop\.ini$)/i

export const isZip = (name: string) => /\.zip$/i.test(name)

export function unzipEntries(bytes: Uint8Array): UnzippedEntry[] {
  const out = unzipSync(bytes, { filter: (f) => !f.name.endsWith('/') && !JUNK.test(f.name) })
  return Object.entries(out)
    .map(([path, data]) => ({ path: path.replace(/\\/g, '/').split('/').filter((p) => p && p !== '.' && p !== '..').join('/'), data }))
    .filter((e) => e.path)
}

/** The folder a zip unpacks into: its name without ".zip". */
export const zipFolderName = (name: string) => name.replace(/\.zip$/i, '') || 'Archive'
