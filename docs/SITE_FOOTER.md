# Site footer

One footer for every public page: `src/lib/site-nav/site-footer.ts` (markup, links, CSS) and `footer-copy.ts` (ten languages).

- **The drawing.** Six IFC models from the demo gallery, all at one scale (`--m`, pixels per metre). Each silhouette is
  projected from the geometry of its own file by `scripts/brand/build-footer-elevations.mjs`, which also measures its
  height (`elevations.json`). Nothing is drawn by hand: to change a model, run the script with its id. Shanghai Tower
  needs a run of its own (94 MB): `node --max-old-space-size=3500 scripts/brand/build-footer-elevations.mjs shanghai-tower`.
- **React pages** use `<SiteFooter lang langs related onLink />` (`src/components/site-header/SiteFooter.tsx`).
- **Landings in TypeScript** get it from `landing-chrome.ts` (`withSiteFooter`), which swaps the page's `<footer>`, keeps
  its links that exist nowhere else as "related pages", and takes the languages from the page's `hreflang`.
- **Plain Node generators** import `siteFooter()` from `scripts/site-header.mjs`.
- After changing it: `npm run seo:chrome`, the pricing, plan and integrations generators, `npm run seo:help`,
  `npm run build:embed` and `npm run build:track`.
- The SDK documentation keeps its own footer, with its version links.
