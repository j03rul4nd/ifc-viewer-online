// ─── sheet-geometry ───────────────────────────────────────────────────────────
// The arithmetic of the mobile bottom sheet (components/mobile/MobileSheet),
// apart from React so it can be tested.
//
// The sheet is always as tall as its largest detent and is translated DOWN to
// the others. Its content lives in a band as tall as the part on screen.

/** A settle that has not finished by now did not get its frames: finish it. */
export const SETTLE_DEADLINE_MS = 700

/**
 * Height of the content band.
 *
 * @param sheetH full height of the sheet
 * @param y      how far it is translated down now
 * @param restY  where it is settling to, or null while a finger holds it
 */
export function sheetBandHeight(sheetH: number, y: number, restY: number | null): number {
  // Rising: take the destination's height now, so the scroller is right even if
  // the spring stalls. Lowering: follow `y`, or the content would jump.
  const top = restY === null ? y : Math.min(y, restY)
  // Never taller than the sheet: the elastic overshoot gives y < 0.
  return Math.min(sheetH, Math.max(0, sheetH - top))
}
