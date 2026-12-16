// Renders every lead/lifecycle mail (kind × 10 languages) to HTML for reading before sending.
// Usage: npx tsx scripts/leads/render-lead-mails.ts [outDir] [--dark]
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { renderLeadMail, MAIL_KINDS, MAIL_LANGS } from '../../src/lib/leads/lead-mail-copy'

const args = process.argv.slice(2)
const out = args.find((a) => !a.startsWith('--')) ?? '.orchestra/tasks/T-398-emails'
const schemes = args.includes('--dark') ? (['light', 'dark'] as const) : (['light'] as const)
mkdirSync(out, { recursive: true })
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))
const rows: string[] = []
let n = 0
for (const kind of MAIL_KINDS) {
  const cells: string[] = []
  for (const lang of MAIL_LANGS) {
    for (const scheme of schemes) {
      const m = renderLeadMail(kind, lang, { base: 'https://www.ifcvieweronline.eu/', unsubscribeUrl: 'https://example.invalid/unsubscribe', scheme })
      const file = `${kind}.${lang}.${scheme}.html`
      writeFileSync(join(out, file), m.html)
      if (scheme === 'light') writeFileSync(join(out, `${kind}.${lang}.txt`), `Subject: ${m.subject}\nPreheader: ${m.preheader}\n\n${m.text}\n`)
      cells.push(`<a href="${file}" title="${esc(m.subject)}">${lang}${scheme === 'dark' ? ' (dark)' : ''}</a> <small>${esc(m.subject)}</small>`)
      n++
    }
  }
  rows.push(`<h2>${kind}</h2><ul>${cells.map((c) => `<li>${c}</li>`).join('')}</ul>`)
}
writeFileSync(join(out, 'index.html'), `<!DOCTYPE html><meta charset="utf-8"><title>Mails</title><body style="font-family:sans-serif;max-width:900px;margin:2em auto">${rows.join('')}</body>`)
console.log(`${n} mails in ${out}`)
