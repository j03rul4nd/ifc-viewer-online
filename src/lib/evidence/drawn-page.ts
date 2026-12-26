/** A set of drawings begins with its cover. The page to open when nobody has said one: the first, unless hardly anything is drawn on it and another has much more. `read`: the lines of a page, null if it cannot be read. */
export async function drawnPage(first: number, pages: number, read: (page: number) => Promise<number | null>, most = 6): Promise<number> {
  if (pages < 2 || first > 80) return 1
  let best = 1, n = Math.max(first, 10) * 4
  for (let p = 2; p <= Math.min(pages, most); p++) { const l = await read(p); if (l !== null && l > n) { best = p; n = l } }
  return best
}
