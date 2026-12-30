// ─── A page that is a picture ────────────────────────────────────────────────
// A page with hardly a letter is a scan, a drawing, or the back of the sheet
// before. Only the first two have something to say, so what is painted on it is
// looked at: a picture over a good part of it, or many lines.
//
// Pure: `ops` are the numbers of pdf.js, given by who has it.

type Six = readonly [number, number, number, number, number, number]
export interface Painted { fnArray: ArrayLike<number>; argsArray: ArrayLike<unknown> }

const times = (a: Six, b: Six): Six => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]]
const PICTURES = ['paintImageXObject', 'paintInlineImageXObject', 'paintImageMaskXObject', 'paintImageXObjectRepeat', 'paintImageMaskXObjectRepeat', 'paintInlineImageXObjectGroup', 'paintImageMaskXObjectGroup']
/** A logo is less than a tenth of the page; a frame and a rule, a few lines. */
const COVERS = 0.25, LINES = 200

export function drawn({ fnArray, argsArray }: Painted, area: number, ops: Readonly<Record<string, number>>): boolean {
  const picture = new Set(PICTURES.map((n) => ops[n]).filter((n) => n !== undefined)), kept: Six[] = []
  let now: Six = [1, 0, 0, 1, 0, 0], lines = 0
  for (let i = 0; i < fnArray.length; i++) {
    const f = fnArray[i], a = argsArray[i] as unknown[] | null
    if (f === ops.save) kept.push(now)
    else if (f === ops.restore || f === ops.paintFormXObjectEnd) now = kept.pop() ?? now
    else if (f === ops.transform) now = times(now, a as unknown as Six)
    else if (f === ops.paintFormXObjectBegin) { kept.push(now); if (a?.[0]) now = times(now, a[0] as Six) }
    else if (f === ops.constructPath) { if (++lines >= LINES) return true }
    // A picture is painted on a square of one by one, stretched to its place.
    else if (picture.has(f) && Math.abs(now[0] * now[3] - now[1] * now[2]) >= COVERS * area) return true
  }
  return false
}
