// ─── city palette ─────────────────────────────────────────────────────────────
// ONE FAMILY OF TONES FOR THE WHOLE CITY.
//
// The palettes that know a place (barris, regions, uses) were each chosen to be
// recognisable, and side by side they shouted: brick next to slate next to
// white, every block a different material sample. A map wants the opposite —
// the streets and the IFC model carry the reading, the buildings are the
// quiet mass behind it, varied enough not to look cast from one mould.
//
// So every generated tone passes through here last: its hue survives, its
// chroma drops by a fifth and its distance from the common value by about half.
// (At half the chroma, brick came out pink and Barcelona came out nowhere.) A tone
// somebody SURVEYED (`building:colour`) only has its chroma capped, because it
// is a fact about that building.
//
// PURE. Components are 0–1 in the space the mesh writes its vertex colours in.

export type Rgb = [number, number, number]

const lum = (c: Readonly<Rgb>): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v)

/** The city's stone: what a tone leans to when its own colour is turned down. */
const STONE: Rgb = [0.70, 0.68, 0.64]
const STONE_LUM = lum(STONE)

function settle(c: Readonly<Rgb>, centre: number, spread: number, chroma: number): Rgb {
  const y = Math.max(0.02, lum(c))
  const target = centre + (y - centre) * spread
  const own = target / y
  const stone = target / STONE_LUM
  return [
    clamp01(c[0] * own * chroma + STONE[0] * stone * (1 - chroma)),
    clamp01(c[1] * own * chroma + STONE[1] * stone * (1 - chroma)),
    clamp01(c[2] * own * chroma + STONE[2] * stone * (1 - chroma)),
  ]
}

/** A generated wall tone, brought into the family. */
export function settleWall(c: Readonly<Rgb>): Rgb {
  return settle(c, 0.64, 0.58, 0.8)
}

/**
 * A generated roof. From above roofs ARE the city, so they are a step lighter
 * than the paving, and far lighter than tarmac. They keep all
 * of their colour: with a fifth taken out, a quarter of tiled roofs was one pink sheet.
 */
export function settleRoof(c: Readonly<Rgb>): Rgb {
  return settle(c, 0.74, 0.67, 1.12)
}

/** Most chroma (max − min) a surveyed colour keeps. */
export const TAGGED_CHROMA_CAP = 0.3

/** A surveyed colour: hue and value as stated, chroma under the cap. */
export function settleTagged(c: Readonly<Rgb>): Rgb {
  const chroma = Math.max(...c) - Math.min(...c)
  if (chroma <= TAGGED_CHROMA_CAP) return [c[0], c[1], c[2]]
  const keep = TAGGED_CHROMA_CAP / chroma
  const y = lum(c)
  return [
    clamp01(y + (c[0] - y) * keep), clamp01(y + (c[1] - y) * keep), clamp01(y + (c[2] - y) * keep),
  ]
}
