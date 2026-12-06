# Pricing: one source

- Change a price = edit `PRICES` in `src/lib/pricing/plans.ts`, then regenerate: `npx tsx scripts/seo/generate-pricing-pages.ts && npm run seo:core && npm run seo:offers && npm run seo:solutions` (blog and mail resolve at `npm run build`).
- Content never writes a plan price: use `{{price.<plan>.<field>}}`, `{{n.<plan>.<field>}}` or `{{plan.<id>}}`; `npx tsx scripts/seo/pricing/tokenize-prices.ts --write` migrates literals.
- Rename/retire a plan = edit `PLAN_NAMES`, add the old term to `RETIRED_PLAN_TERMS`, run `npx vitest run src/lib/pricing` — the guard lists every place left to fix.
