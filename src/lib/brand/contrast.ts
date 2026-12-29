// Contrast between two colours (WCAG 2.x), and which letters go on one. Pure, and small: the viewer and the page of a link bring it too.

function channel(c: number): number { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16)
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
}
export function contrastRatio(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

const INK = '#111111' // theme-allow-color: text on a user accent, printed
const PAPER = '#ffffff' // theme-allow-color: text on a user accent, printed

/** Text colour for a label on the accent: whichever of near-black / white reads better. */
export function textOn(accent: string): string {
  return contrastRatio(accent, INK) >= contrastRatio(accent, PAPER) ? INK : PAPER
}

/** Whether text on this accent reaches WCAG AA for normal text (4.5:1). */
export function accentReadable(accent: string): boolean {
  return contrastRatio(accent, textOn(accent)) >= 4.5
}
