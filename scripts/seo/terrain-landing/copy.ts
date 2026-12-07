import type { Lang, TerrainCopy } from './types'
import { en } from './copy-en'
import { es } from './copy-es'
import { de } from './copy-de'
import { fr } from './copy-fr'
import { pt } from './copy-pt'
import { it } from './copy-it'
import { ca } from './copy-ca'
import { zh } from './copy-zh'
import { ja } from './copy-ja'
import { th } from './copy-th'

export const COPY: Record<Lang, TerrainCopy> = { en, es, de, fr, pt, it, ca, zh, ja, th }
