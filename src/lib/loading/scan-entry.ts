// ─── Scan entry ───────────────────────────────────────────────────────────────
// Where a scan may open the viewer by itself: dropped on the home page, picked
// in the upload dialog, or named by a `?scan=` link that carries no model.
// Names only, no reader: this runs on the home page, which loads no scan code.

import { fileExtensionOf } from './drop-routing'

/** The survey formats nobody mistakes for anything else (`.copc.laz` reads as `.laz`). */
export const SCAN_FILE_EXTENSIONS = ['.las', '.laz', '.copc', '.e57'] as const

/** `accept` of the upload dialog: models, and the scans that go with them. */
export const UPLOAD_ACCEPT = ['.ifc', ...SCAN_FILE_EXTENSIONS].join(',')

const SCANS: ReadonlySet<string> = new Set(SCAN_FILE_EXTENSIONS)

export function isScanFileName(name: string): boolean {
  return SCANS.has(fileExtensionOf(name))
}

/** The home page takes a drop that carries a scan, and leaves every other one alone. */
export function homeTakesDrop(files: readonly { name: string }[]): boolean {
  return files.some((f) => isScanFileName(f.name))
}

/**
 * A `?scan=` link that opens on its own. With a model in the link the scan waits
 * for it, to be aligned against it; in an embed the host may still send one.
 */
export function scanLinkStandsAlone(p: { scanUrls: readonly string[]; modelUrls: readonly string[]; embed?: boolean }, sharedModel = false): boolean {
  return p.scanUrls.length > 0 && p.modelUrls.length === 0 && !p.embed && !sharedModel
}
