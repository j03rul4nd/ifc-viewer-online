// One-off/maintenance: replaces our plan figures written literally in content
// sources by {{price.…}} placeholders (src/lib/pricing/plans.ts). Strings about
// competitors' prices are skipped (FOREIGN_PRICE_CONTEXT).
//   npx tsx scripts/seo/pricing/tokenize-prices.ts          # dry run, lists hits
//   npx tsx scripts/seo/pricing/tokenize-prices.ts --write  # rewrites files
import { readFileSync, writeFileSync } from 'node:fs'
import { literalPlanPrices, tokenizePlanPrices } from '../../../src/lib/pricing/plans'
import { CONTENT_SOURCES, stringLiterals } from './content-sources'

const write = process.argv.includes('--write')
let total = 0
for (const file of CONTENT_SOURCES()) {
  const src = readFileSync(file, 'utf8')
  let hits = 0
  let out = ''
  let last = 0
  for (const { start, end, body } of stringLiterals(src)) {
    const found = literalPlanPrices(body)
    if (!found.length) continue
    hits += found.length
    out += src.slice(last, start) + tokenizePlanPrices(body)
    last = end
  }
  out += src.slice(last)
  if (hits) {
    total += hits
    console.log(`${hits}\t${file}`)
    if (write) writeFileSync(file, out)
  }
}
console.log(`${total} literal plan prices${write ? ' replaced' : ''}`)
