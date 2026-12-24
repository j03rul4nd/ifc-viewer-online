// Rights metadata inside the .jpg captures of home-open.cjs (creator, credit,
// licence, "screen capture"), with the description in each language. Run after it.
import { readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { HOME_LANGS } from '../../../src/components/landing/home-copy'
import { HOME_IMAGE_DIR, SHOT_IMAGES, SHOWCASE_COPY, imageIn, type ShotId } from '../../../src/components/landing/home-showcase'
import { buildXmp, withXmpJpeg } from '../image-metadata'

const SITE = 'https://www.ifcvieweronline.eu'
for (const l of HOME_LANGS) for (const id of ['section', 'properties', 'measure', 'together'] as ShotId[]) {
  const file = join('public', HOME_IMAGE_DIR, `${imageIn(SHOT_IMAGES[id], l).file}.jpg`)
  const model = id === 'together' ? '' : ' · model: TU Wien, CC BY 4.0'
  writeFileSync(file, withXmpJpeg(readFileSync(file), buildXmp({
    creator: 'IFC Viewer Online',
    credit: `IFC Viewer Online${model} · map data © OpenStreetMap contributors`,
    copyright: '© 2026 IFC Viewer Online · map data © OpenStreetMap contributors (ODbL)',
    webStatement: `${SITE}/terms/`, licensorUrl: `${SITE}/terms/`,
    description: SHOWCASE_COPY[l].shots[id].alt, sourceType: 'screenCapture',
  })))
}
