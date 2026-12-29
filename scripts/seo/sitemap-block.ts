// Replace or insert one generator-owned block in public/sitemap.xml.
// Each block sits between `<!-- NAME:start ... -->` and `<!-- NAME:end -->`.
// A start marker without its own end marker (or with another block's start in
// between) used to make a lazy regex run to a far-away end marker and delete
// thousands of lines; now it stops the generator instead.

export interface SitemapBlockOptions {
  /** Insert after this other block's end marker when NAME is not there yet. */
  after?: string
}

export function replaceSitemapBlock(xml: string, name: string, block: string, opts: SitemapBlockOptions = {}): string {
  const startRe = new RegExp(`^[ \\t]*<!-- ${name}:start\\b[^\\n]*\\n`, 'm')
  const endRe = new RegExp(`^[ \\t]*<!-- ${name}:end -->[^\\S\\n]*\\r?\\n`, 'm')
  const start = startRe.exec(xml)
  const end = endRe.exec(xml)
  if (start && !end) throw new Error(`sitemap.xml: "${name}:start" has no "${name}:end" marker; fix the file before regenerating`)
  if (!start && end) throw new Error(`sitemap.xml: "${name}:end" has no "${name}:start" marker; fix the file before regenerating`)
  if (start && end) {
    if (end.index < start.index) throw new Error(`sitemap.xml: "${name}:end" comes before "${name}:start"`)
    const inner = xml.slice(start.index + start[0].length, end.index)
    const stray = /<!-- ([\w-]+):start\b/.exec(inner)
    if (stray) throw new Error(`sitemap.xml: block "${stray[1]}" starts inside "${name}"; a marker is missing`)
    if (startRe.test(xml.slice(end.index + end[0].length))) throw new Error(`sitemap.xml: "${name}" has two blocks; remove one before regenerating`)
    return xml.slice(0, start.index) + block + xml.slice(end.index + end[0].length)
  }
  if (opts.after) {
    const afterRe = new RegExp(`^[ \\t]*<!-- ${opts.after}:end -->[^\\S\\n]*\\r?\\n`, 'm')
    const m = afterRe.exec(xml)
    if (m) {
      const at = m.index + m[0].length
      return xml.slice(0, at) + block + xml.slice(at)
    }
  }
  if (!xml.includes('</urlset>')) throw new Error('sitemap.xml: no </urlset>')
  return xml.replace('</urlset>', `${block}</urlset>`)
}
