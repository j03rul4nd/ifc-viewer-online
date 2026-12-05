// Renders every lead mail (es + en, light + dark) to HTML for reading before sending.
// Usage: npx tsx scripts/leads/render-lead-mails.ts [outDir]
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { renderLeadMail, MAIL_KINDS } from '../../src/lib/leads/lead-mail-copy'

const out = process.argv[2] ?? '.orchestra/tasks/T-397-emails'
mkdirSync(out, { recursive: true })
const index: string[] = []
for (const kind of MAIL_KINDS) {
  for (const lang of ['en', 'es']) {
    for (const scheme of ['light', 'dark'] as const) {
      const m = renderLeadMail(kind, lang, { base: 'https://www.ifcvieweronline.eu/', unsubscribeUrl: 'https://example.invalid/unsubscribe', scheme })
      const file = `${kind}.${lang}.${scheme}.html`
      writeFileSync(join(out, file), m.html)
      if (scheme === 'light') writeFileSync(join(out, `${kind}.${lang}.txt`), `Subject: ${m.subject}\nPreheader: ${m.preheader}\n\n${m.text}\n`)
      index.push(`<li><a href="${file}">${file}</a> — ${m.subject}</li>`)
    }
  }
}
writeFileSync(join(out, 'index.html'), `<!DOCTYPE html><meta charset="utf-8"><title>Lead mails</title><ul>${index.join('')}</ul>`)
console.log(`${index.length} files in ${out}`)
