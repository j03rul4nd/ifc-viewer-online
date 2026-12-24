// ─── Scan entry ───────────────────────────────────────────────────────────────
// Where a scan may open the viewer by itself: dropped on the home page, picked
// in the upload dialog, or named by a `?scan=` link that carries no model.
// Names only, no reader: this runs on the home page, which loads no scan code.

import { classifyFiles, fileExtensionOf, SPLAT_EXTENSIONS } from './drop-routing'

/** The survey formats nobody mistakes for anything else (`.copc.laz` reads as `.laz`). */
export const SCAN_FILE_EXTENSIONS = ['.las', '.laz', '.copc', '.e57'] as const

/** `accept` of the upload dialog: models, zipped or not, and the scans that go with them. */
export const UPLOAD_ACCEPT = ['.ifc', '.ifczip', ...SCAN_FILE_EXTENSIONS].join(',')

const SCANS: ReadonlySet<string> = new Set(SCAN_FILE_EXTENSIONS)

export function isScanFileName(name: string): boolean {
  return SCANS.has(fileExtensionOf(name))
}

/**
 * Whether something in a home page drop opens in the viewer. Same routing as a
 * drop on the open dialog, except that a lone text file is not taken for a point
 * list: on the home it is far more often a stray note.
 */
export function homeTakesDrop(files: readonly File[]): boolean {
  const r = classifyFiles(files)
  return r.ifc.length + r.ids.length + r.bcf.length + r.mesh.length + r.vector.length + r.video.length + r.scene.length > 0
    || r.pointcloud.some((f) => !['.txt', '.csv'].includes(fileExtensionOf(f.name)))
    || files.some((f) => (SPLAT_EXTENSIONS as readonly string[]).includes(fileExtensionOf(f.name)))
}

/**
 * A `?scan=` link that opens on its own. With a model in the link the scan waits
 * for it, to be aligned against it; in an embed the host may still send one.
 */
export function scanLinkStandsAlone(p: { scanUrls: readonly string[]; modelUrls: readonly string[]; embed?: boolean }, sharedModel = false): boolean {
  return p.scanUrls.length > 0 && p.modelUrls.length === 0 && !p.embed && !sharedModel
}
