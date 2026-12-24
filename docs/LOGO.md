# Logo

The logo is a turquoise wax seal with the symbol in white. It is a Blender render, so the files below are the source of truth in this repository: do not redraw it.

| File | Use |
| --- | --- |
| `public/favicon.ico`, `favicon.svg`, `favicon-*.png`, `apple-touch-icon.png` | Browser tab, search results, phone home screen |
| `public/favicon-maskable-512.png` | Android, which crops the icon to a circle |
| `public/brand/mark-72.webp` | Header of the site and the app (18 to 24 px) |
| `public/brand/logo-512.png`, `logo-512.webp` | The seal on a transparent background |
| `public/brand/logo.svg`, `logo-mono.svg` | Flat vectors: structured data, small print, engraving, one colour |

- `favicon.svg` wraps two PNGs (32 px for the tab, 96 px above that), because browsers prefer it over the other icons and a vector cannot show the wax.
- Keep the symbol white. The all-turquoise version was rejected: it is hard to recognise when small.
- Covers, videos and store screenshots made before December 2026 keep the old triangle. New ones use the seal.
- The icons under `integrations/wordpress/wp-org-assets` and `integrations/shopify/listing` have to be uploaded to each store by hand.
