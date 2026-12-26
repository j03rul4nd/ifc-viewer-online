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
// chroma drops by a fifth and its distance from the common value by a fifth. A tone
// somebody SURVEYED (`building:colour`) only has its chroma capped, because it
// is a fact about that building.
//
// THE TABLES ARE WRITTEN AS ONE SEES THEM, and vertex colours are light: brick is
// (0.60, 0.38, 0.30) on a screen and reflects (0.33, 0.12, 0.07) of the sun. Read
// as light they were, all of them, one pale beige with a pink one in it, and no
// amount of sun could tell a wall from the pavement. So a tone is decoded first.
//
// PURE. Tones come in as display values, 0–1, and go out as LINEAR reflectance,
// which is what the mesh writes its vertex colours in.

export type Rgb = [number, number, number]

const lum = (c: Readonly<Rgb>): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v)

/** The city's stone: what a tone leans to when its own colour is turned down. */
const STONE: Rgb = [0.46, 0.44, 0.405]
const STONE_LUM = lum(STONE)

/** Display value → light. */
export function toLinear(c: Readonly<Rgb>): Rgb {
  const f = (v: number): number => (v <= 0.04045 ? Math.max(0, v) / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  return [f(c[0]), f(c[1]), f(c[2])]
}
/** Light → display value: how a tone travels as '#rrggbb'. */
export function toDisplay(c: Readonly<Rgb>): Rgb {
  const f = (v: number): number => (v <= 0.0031308 ? Math.max(0, v) * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)
  return [f(c[0]), f(c[1]), f(c[2])]
}

/** Values are brought together in stops, not in steps: an eye counts ratios. */
function settle(shown: Readonly<Rgb>, centre: number, spread: number, chroma: number): Rgb {
  const c = toLinear(shown)
  const y = Math.max(0.008, lum(c))
  const target = centre * (y / centre) ** spread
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
  return settle(c, 0.43, 0.8, 0.70)
}

/**
 * A generated roof. From above roofs ARE the city: a clay one is clay, a gravel one
 * is a step over the paving, and the spread between them is what makes a quarter
 * read as many houses.
 */
export function settleRoof(c: Readonly<Rgb>): Rgb {
  return settle(c, 0.42, 0.62, 0.74)
}

/** Most chroma (max − min, as displayed) a surveyed colour keeps. */
export const TAGGED_CHROMA_CAP = 0.36

/** A surveyed colour: hue and value as stated, chroma under the cap. */
export function settleTagged(c: Readonly<Rgb>): Rgb {
  const chroma = Math.max(...c) - Math.min(...c)
  if (chroma <= TAGGED_CHROMA_CAP) return toLinear(c)
  const keep = TAGGED_CHROMA_CAP / chroma
  const y = lum(c)
  return toLinear([
    clamp01(y + (c[0] - y) * keep), clamp01(y + (c[1] - y) * keep), clamp01(y + (c[2] - y) * keep),
  ])
}
