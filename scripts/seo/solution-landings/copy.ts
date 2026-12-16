// Every language of the solution pages' copy, by language code.
import type { Lang, LangCopy } from './types'
import { resolvePriceTokensDeep } from '../../../src/lib/pricing/plans'
import { copy as en } from './copy-en'
import { copy as es } from './copy-es'
import { copy as de } from './copy-de'
import { copy as fr } from './copy-fr'
import { copy as pt } from './copy-pt'
import { copy as it } from './copy-it'
import { copy as ca } from './copy-ca'
import { copy as zh } from './copy-zh'
import { copy as ja } from './copy-ja'
import { copy as th } from './copy-th'

// Prices are written as {{price.…}} placeholders and filled from src/lib/pricing/plans.ts.
export const COPY: Record<Lang, LangCopy> = Object.fromEntries(
  Object.entries({ en, es, de, fr, pt, it, ca, zh, ja, th }).map(([l, c]) => [l, resolvePriceTokensDeep(c, l)]),
) as Record<Lang, LangCopy>
