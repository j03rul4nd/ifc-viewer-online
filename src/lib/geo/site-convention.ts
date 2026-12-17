// Which point of the model IfcSite.RefLatitude/RefLongitude describes.
//
// It is the file origin, and placement.ts reads it so. Until 17 Dec 2026 this
// app read AND WROTE it as the model's centre, so a file whose location was
// saved here before then says one thing and means another: read by today's rule
// it would stand half a plot away from where its author put it. Those files are
// recognisable, because every export since August 2026 signs FILE_NAME.
//
// So our exports now add a mark to that signature. Signed without the mark is an
// old one, and keeps the old reading. The signature alone cannot tell whether
// the location was saved here or came with the file, so a file only renamed by an
// old version also keeps the old reading: no worse than it was, never moved.

import { readIfcHeader } from '../ifc-header'

/** The tool string every export stamps into FILE_NAME, before the version. */
export const OUR_PREPROCESSOR = 'IFC Viewer Online'
/** Closes the tool string when the site coordinates are the file origin's. */
export const SITE_ORIGIN_MARK = '[site=origin]'

/** True when an old version of this app wrote the file: its site coordinates may be the centre's. */
export function siteMayBeCentre(bytes: Uint8Array): boolean {
  const tool = readIfcHeader(bytes)?.name?.preprocessorVersion ?? ''
  return tool.startsWith(OUR_PREPROCESSOR) && !tool.includes(SITE_ORIGIN_MARK)
}

/**
 * The tool string to stamp on an export of `source`. An old file keeps going
 * without the mark until its location is saved again, otherwise renaming one
 * wall in it would move the building.
 */
export function exportToolString(tool: string, source: Uint8Array, siteRewritten: boolean): string {
  return siteRewritten || !siteMayBeCentre(source) ? `${tool} ${SITE_ORIGIN_MARK}` : tool
}
