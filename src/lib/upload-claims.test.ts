// The product can upload a file when the user asks for it (server conversion,
// sending, sharing, workspace). So copy that speaks about "your files" in
// general must not promise that they never leave the device. Say "not uploaded
// unless you choose to", or speak about one action ("the check does not upload
// the file"). Sentences about one local action live in other files and are fine.
import { describe, expect, it } from 'vitest'

const SURFACES = {
  ...import.meta.glob('/index.html', { query: '?raw', import: 'default', eager: true }),
  ...import.meta.glob('/{README*,readme,ARCHITECTURE,CONTEXT}.md', { query: '?raw', import: 'default', eager: true }),
  ...import.meta.glob('/docs/{GIS_MAP_MODE,INTEGRATIONS}.md', { query: '?raw', import: 'default', eager: true }),
  ...import.meta.glob('/src/lib/ids/{ids-report,ids-report-texts}.ts', { query: '?raw', import: 'default', eager: true }),
  ...import.meta.glob('/public/llms.txt', { query: '?raw', import: 'default', eager: true }),
  ...import.meta.glob('/src/lib/leads/mail-copy/*.ts', { query: '?raw', import: 'default', eager: true }),
  ...import.meta.glob('/src/locales/*/landing.json', { query: '?raw', import: 'default', eager: true }),
  ...import.meta.glob('/scripts/og/{build-og,build-fix-covers}.mjs', { query: '?raw', import: 'default', eager: true }),
  ...import.meta.glob('/scripts/seo/generate-fix-pages.ts', { query: '?raw', import: 'default', eager: true }),
  ...import.meta.glob('/scripts/seo/tool-landings/*.mjs', { query: '?raw', import: 'default', eager: true }),
  ...import.meta.glob('/scripts/ebook/content*.mjs', { query: '?raw', import: 'default', eager: true }),
  ...import.meta.glob('/scripts/sdk/{build-sdk-docs,sdk-docs-i18n}.mjs', { query: '?raw', import: 'default', eager: true }),
  ...import.meta.glob('/cf-worker/{report-texts.json,LICENSE}', { query: '?raw', import: 'default', eager: true }),
} as Record<string, string>

const VALIDATION = import.meta.glob('/src/locales/*/validation.json', { import: 'default', eager: true }) as
  Record<string, { report?: { privacyNote?: string } } & Record<string, unknown>>

const ABSOLUTE: RegExp[] = [
  /\bnever (?:leaves?|left) (?:your|their|the|this) (?:own )?(?:\w+['’]s )?(?:machine|device|computer|browser|boundary)/i,
  /\b(?:files?|models?|bytes) (?:is|are) never uploaded|parsed in the browser, never uploaded|no file is ever uploaded|models never reach a server/i,
  /\bnothing about your model\b|no data leaving the browser|\b100 ?% private\b/i,
  /nunca (?:salen?|salió) de(?:l| tu)|no se suben? nunca|nunca llegan a un servidor|nunca subido|sin que los datos salgan|100 ?% privado/i,
  /(?:verl[aä]ss\w*|verlässt) (?:nie|niemals) |\bnie (?:verlassen|hochgeladen)|erreichen nie einen server|100 ?% privat/i,
  /ne (?:quittent?|sont|franchit) jamais|n[’']est jamais envoyé|n[’']a jamais quitté|n[’']atteignent jamais|jamais téléversé/i,
  /non (?:lascia|lasciano|raggiungono) mai|non (?:viene|vengono) mai caricat|ha mai lasciato|mai caricato\./i,
  /nunca (?:sai|saem|saiu) d|nunca (?:é|são) carregad|nunca chegam a um servidor|nunca enviado|os dados saiam do navegador/i,
  /no (?:surten?|es pugen|es puja|arriben) mai|mai (?:no )?surt(?:en)? del|mai pujat|ha sortit mai|dades surtin del/i,
  /端末から外に出ることはありません|ブラウザ(?:ー)?から(?:外に)?出(?:ません|ていません)|パソコンから出(?:ません|ていません)|データはブラウザの外に出ません|サーバーに一切送信されません|サーバーに届くことはありません/,
  /(?:绝不|永远不会|从不|从未|始终不|仍绝不)离开|文件从不上传|绝不上传|永远不会到达服务器|数据不离开浏览器/,
  /ไม่เคยออกจาก|ไม่เคยถูกอัปโหลด|ไม่เคยไปถึงเซิร์ฟเวอร์|API key ไม่มีข้อมูลออกจากเบราว์เซอร์|ไม่ออกจากอุปกรณ์เลย/,
]

const isComment = (line: string) => /^\s*(?:\/\/|\*|\/\*)/.test(line)

function offenders(): string[] {
  const out: string[] = []
  for (const [file, text] of Object.entries(SURFACES)) {
    const lines = text.split(/\r?\n/)
    lines.forEach((own, i) => {
      if (isComment(own)) return
      // Prose wraps: in Markdown a promise can start on one line and end on the next.
      const line = file.endsWith('.md') ? `${own} ${(lines[i + 1] ?? '').trim()}` : own
      for (const re of ABSOLUTE) {
        const m = re.exec(line)
        if (m) out.push(`${file}:${i + 1} "${m[0]}"`)
      }
    })
  }
  return out
}

const LANGS = ['en', 'es', 'de', 'fr', 'it', 'pt', 'ca', 'ja', 'zh', 'th']

describe('upload claims', () => {
  it('reads every surface', () => {
    const files = Object.keys(SURFACES)
    expect(files.filter((f) => f.includes('/mail-copy/') && !f.endsWith('/types.ts'))).toHaveLength(LANGS.length)
    expect(files.filter((f) => f.endsWith('/landing.json'))).toHaveLength(LANGS.length)
    for (const name of ['/index.html', '/public/llms.txt', '/scripts/og/build-og.mjs', '/cf-worker/report-texts.json', '/src/lib/ids/ids-report.ts', '/src/lib/ids/ids-report-texts.ts', '/docs/GIS_MAP_MODE.md', '/docs/INTEGRATIONS.md']) expect(files).toContain(name)
  })

  it('no general promise that files never leave the device, in any language', () => {
    expect(offenders()).toEqual([])
  })

  it('the patterns catch the sentences this guard replaced', () => {
    const old = [
      'Your models never leave your device.', 'The file is never uploaded.', 'The model never left the browser.', 'the model never leaves the browser.', 'No file is ever uploaded to a server.',
      'Tus archivos no se suben nunca.', 'Tus modelos nunca salen de tu dispositivo.', 'Deine Dateien werden nie hochgeladen.',
      'Ihre Modelle verlassen nie Ihr Gerät.', 'Vos fichiers ne sont jamais envoyés.', 'I tuoi file non vengono mai caricati.',
      'Os seus ficheiros nunca são carregados.', 'Els teus fitxers no es pugen mai.', 'モデルが端末から外に出ることはありません。',
      '你的文件从不上传。', 'ไฟล์ไม่เคยถูกอัปโหลด',
    ]
    for (const s of old) expect(ABSOLUTE.some((re) => re.test(s)), s).toBe(true)
  })

  it('the mails give the real size limit instead of "any size"', () => {
    for (const l of LANGS) expect(SURFACES[`/src/lib/leads/mail-copy/${l}.ts`], l).toMatch(/1[.,]5 G[Bo]/)
  })

  it('the note of a shared report speaks about sharing, not about the whole life of the file', () => {
    const notes = Object.entries(VALIDATION).map(([file, json]) => [file, /"privacyNote":"([^"]+)"/.exec(JSON.stringify(json))?.[1]] as const)
    expect(notes).toHaveLength(LANGS.length)
    for (const [file, note] of notes) {
      expect(note, file).toBeTruthy()
      for (const re of ABSOLUTE) expect(re.test(note!), `${file}: ${note}`).toBe(false)
    }
  })
})
