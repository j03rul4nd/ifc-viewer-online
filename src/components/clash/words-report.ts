// ─── The report of the clashes, for whoever receives it ──────────────────────
// Each one is a sentence, a picture with its two pieces in two colours, and where
// it is. Money is only there when it is asked for: nobody has measured it. What
// nobody has is not listed as missing. Used in the workspace; the report of the
// free viewer is ../../lib/clash/export.

import { isSafeLogoDataUrl } from '../../lib/brand/brand-logo'
import { estimateCost } from '../../lib/clash/cost'
import type { ClashRecord, ClashResult } from '../../lib/clash/model'
import { DUPLICATE_TEST } from '../../lib/clash/quality'
import { fill } from '../../lib/workspace/fill'
import { bareName } from '../../lib/workspace/round/element-name'
import { lengthText } from '../../lib/workspace/round/length'
import { own } from '../../lib/workspace/theirs/words'
import type { ClashCause, ClashElement, ClashRun } from '../../lib/workspace/round-clash/types'
import { CLASH_COLORS } from '../workspace/sections/round/viewer/colors'
import { causeText, clashT, classText } from '../workspace/sections/round/viewer/clash-strings'
import { form } from '../workspace/sections/round/strings'

const LANGS = ['es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th']
/** en|es|ca|fr|de|it|pt|ja|zh|th */
export const SHEET = `
What gets in the way of what|Lo que choca en el proyecto|El que xoca en el projecte|Ce qui se gêne dans le projet|Was sich im Projekt im Weg ist|Che cosa si scontra nel progetto|O que colide no projeto|ぶつかっているところ|项目中互相冲突的地方|สิ่งที่ชนกันในโครงการ
{{n}} still to be solved/{{n}} still to be solved|{{n}} por resolver/{{n}} por resolver|{{n}} per resoldre/{{n}} per resoldre|{{n}} à résoudre/{{n}} à résoudre|{{n}} noch zu lösen/{{n}} noch zu lösen|{{n}} da risolvere/{{n}} da risolvere|{{n}} por resolver/{{n}} por resolver|未解決 {{n}} 件|{{n}} 处待解决|ยังต้องแก้ {{n}} จุด
{{n}} already solved/{{n}} already solved|{{n}} ya resuelto/{{n}} ya resueltos|{{n}} ja resolt/{{n}} ja resolts|{{n}} déjà résolu/{{n}} déjà résolus|{{n}} schon gelöst/{{n}} schon gelöst|{{n}} già risolto/{{n}} già risolti|{{n}} já resolvido/{{n}} já resolvidos|解決済み {{n}} 件|{{n}} 处已解决|แก้แล้ว {{n}} จุด
{{n}} left as it is/{{n}} left as they are|{{n}} se deja como está/{{n}} se dejan como están|{{n}} es deixa com està/{{n}} es deixen com estan|{{n}} laissé tel quel/{{n}} laissés tels quels|{{n}} bleibt, wie es ist/{{n}} bleiben, wie sie sind|{{n}} resta com’è/{{n}} restano come sono|{{n}} fica como está/{{n}} ficam como estão|そのままにする {{n}} 件|{{n}} 处保持原样|ปล่อยไว้ตามเดิม {{n}} จุด
They share {{d}}|Se meten {{d}} uno en otro|Es fiquen {{d}} l’un dins l’altre|Ils se pénètrent de {{d}}|Sie überschneiden sich um {{d}}|Si compenetrano di {{d}}|Sobrepõem-se {{d}}|重なり {{d}}|重叠 {{d}}|ซ้อนกัน {{d}}
There is {{d}} between them|Hay {{d}} entre los dos|Hi ha {{d}} entre els dos|Il y a {{d}} entre les deux|Dazwischen sind {{d}}|Tra i due ci sono {{d}}|Há {{d}} entre os dois|間隔 {{d}}|两者相距 {{d}}|ห่างกัน {{d}}
{{a}} and {{b}}, too close|{{a}} y {{b}}, demasiado cerca|{{a}} i {{b}}, massa a prop|{{a}} et {{b}}, trop proches|{{a}} und {{b}}, zu nah beieinander|{{a}} e {{b}}, troppo vicini|{{a}} e {{b}}, demasiado perto|{{a}}と{{b}}が近すぎます|{{a}}与{{b}}距离过近|{{a}}และ{{b}}ใกล้กันเกินไป
{{who}} has it|Lo lleva {{who}}|Ho porta {{who}}|C’est {{who}} qui s’en charge|Zuständig: {{who}}|Se ne occupa {{who}}|Está com {{who}}|担当：{{who}}|负责人：{{who}}|ผู้รับผิดชอบ: {{who}}
For {{day}}|Para el {{day}}|Per al {{day}}|Pour le {{day}}|Bis {{day}}|Per il {{day}}|Para {{day}}|期限：{{day}}|截止：{{day}}|ภายใน {{day}}
The rest|Los demás|La resta|Les autres|Die übrigen|Gli altri|Os restantes|そのほか|其余|ที่เหลือ
≈ {{n}} € to change it on site: an estimate, not a quote|≈ {{n}} € cambiarlo en obra: una estimación, no un presupuesto|≈ {{n}} € canviar-ho a l’obra: una estimació, no un pressupost|≈ {{n}} € pour le changer sur le chantier : une estimation, pas un devis|≈ {{n}} €, um es auf der Baustelle zu ändern: eine Schätzung, kein Angebot|≈ {{n}} € per cambiarlo in cantiere: una stima, non un preventivo|≈ {{n}} € para o mudar em obra: uma estimativa, não um orçamento|現場で直すと約 {{n}} €：推定で、見積りではありません|现场修改约 {{n}} €：仅为估算，并非报价|แก้ที่หน้างานประมาณ {{n}} €: เป็นค่าประมาณ ไม่ใช่ใบเสนอราคา
Compared: {{files}}|Comparados: {{files}}|Comparats: {{files}}|Comparés : {{files}}|Verglichen: {{files}}|Confrontati: {{files}}|Comparados: {{files}}|比較したファイル：{{files}}|已比较：{{files}}|ไฟล์ที่เทียบ: {{files}}
With what it costs, estimated|Con lo que cuesta, estimado|Amb el que costa, estimat|Avec le coût estimé|Mit geschätzten Kosten|Con il costo stimato|Com o custo estimado|推定費用を入れる|包含估算费用|ใส่ค่าใช้จ่ายโดยประมาณ
`
export const DICT: Record<string, string[]> = Object.fromEntries(SHEET.trim().split('\n').map((l) => { const [en, ...rest] = l.split('|'); return [en, rest] }))
export const reportText = (lang: string, text: string, vars?: Record<string, unknown>, n?: number): string => {
  const i = LANGS.indexOf(lang.slice(0, 2)), said = own(lang, text, (i >= 0 && DICT[text]?.[i]) || text)
  return fill(n === undefined ? said : form(said, n, lang), n === undefined ? vars : { n: n.toLocaleString(lang), ...vars }, lang)
}

/** The two sides of a clash, as in the rest of the workspace. */
export const PAIR = CLASH_COLORS
const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)
const place = (r: ClashResult): string => r.a.storey || r.b.storey

/** What it is, in a sentence of the language: "A pipe across a stair", and which models when the two are of the same kind. */
export function clashSentence(r: ClashResult, lang: string): string {
  const tr = clashT(lang), end = (e: ClashResult['a'], d: number): ClashElement => ({ d, g: '', n: '', c: e.category })
  if (r.kind !== 'hard') return capital(reportText(lang, '{{a}} and {{b}}, too close', { a: classText(lang, r.a.category, 1), b: classText(lang, r.b.category, 1) }))
  const same = r.a.modelId === r.b.modelId, sides = (same ? [r.a] : [r.a, r.b]).map((e) => ({ fileName: e.fileName, label: '', stream: '', t: e.discipline }))
  if (r.test === DUPLICATE_TEST) return causeText({ id: '', kind: 'duplicates', clashes: [0], classes: [r.a.category, r.b.category], storeys: [], params: { n: 1, sideA: 0 }, show: 0 } as ClashCause, { sides, clashes: [] } as unknown as ClashRun, tr, []).title
  const run = { sides, clashes: [{ a: end(r.a, 0), b: end(r.b, same ? 0 : 1), kind: 'hard' }] } as unknown as ClashRun
  return causeText({ id: '', kind: 'single', clashes: [0], classes: [r.a.category, r.b.category], storeys: [], params: {}, show: 0 } as ClashCause, run, tr, []).title
}
/** The ones that go deepest first: it is measured, and it is what is hardest to leave as it is. */
export const deepestFirst = (l: readonly ClashResult[]): ClashResult[] => [...l].sort((a, b) => Number(b.kind === 'hard') - Number(a.kind === 'hard') || (a.kind === 'hard' ? b.depth - a.depth : a.distance - b.distance))
export const isLeft = (r: ClashResult, records: Record<string, ClashRecord>): boolean => { const s = records[r.key]?.status ?? 'new'; return s === 'new' || s === 'active' }

/** Two pieces that cross are also "too close": it is one problem, said once. What somebody wrote or gave on the other row is kept. */
export function onePerPair(results: readonly ClashResult[], records: Record<string, ClashRecord>): ClashResult[] {
  const pair = (r: ClashResult): string => [r.a, r.b].map((e) => `${e.modelId}#${e.localId}`).sort().join('|')
  const cross = new Set(results.filter((r) => r.kind === 'hard' && r.test !== DUPLICATE_TEST && (isLeft(r, records) || records[r.key]?.status === 'approved')).map(pair))
  return results.filter((r) => r.kind === 'hard' || !cross.has(pair(r)) || !!records[r.key]?.note || !!records[r.key]?.assignee)
}

/** It is a sheet to send or print, always light. */
const INK = '#1b1d1f', SOFT = '#5c6166', LINE = '#e2e4e6' // theme-allow-color: paper
export function clashReportHtml({ lang, files, results: all, records, shots = {}, logo, costs = false, now = new Date() }: {
  lang: string; files: readonly string[]; results: readonly ClashResult[]; records: Record<string, ClashRecord>
  /** Clash key → picture (data URL). */ shots?: Record<string, string>
  logo?: string | null; /** Only when somebody asks for it. */ costs?: boolean; now?: Date
}): string {
  const t = (text: string, vars?: Record<string, unknown>, n?: number): string => esc(reportText(lang, text, vars, n)), day = (d: Date): string => d.toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' })
  const results = onePerPair(all, records), left = deepestFirst(results.filter((r) => isLeft(r, records))), as = (s: string): number => Object.values(records).filter((r) => r.status === s).length, solved = as('resolved'), kept = results.filter((r) => records[r.key]?.status === 'approved').length
  const far = (r: ClashResult): string => (r.test === DUPLICATE_TEST ? '' : r.kind === 'hard' ? t('They share {{d}}', { d: lengthText(r.depth, lang) }) : t('There is {{d}} between them', { d: lengthText(r.distance, lang) }))
  const whose = (r: ClashResult): string => { const x = records[r.key]; return [x?.assignee && t('{{who}} has it', { who: x.assignee }), x?.due && t('For {{day}}', { day: day(new Date(x.due)) })].filter(Boolean).join(' · ') }
  const names = (r: ClashResult): string => [r.a, r.b].map((e, k) => `<span class="k" style="background:${PAIR[k]}"></span>${esc([capital(classText(lang, e.category, 'label')), e.name && bareName(e.name)].filter(Boolean).join(' '))}`).join('<br>')
  const says = (r: ClashResult): string => [place(r) && esc(place(r)), far(r)].filter(Boolean).join(' · ')
  const cost = (r: ClashResult): string => (costs ? `<p class="d">${t('≈ {{n}} € to change it on site: an estimate, not a quote', { n: estimateCost(r).toLocaleString(lang) })}</p>` : '')
  const note = (r: ClashResult): string => (records[r.key]?.note ? `<p>${esc(records[r.key]!.note!)}</p>` : '')
  const seen = left.filter((r) => shots[r.key]), rest = left.filter((r) => !shots[r.key])
  return `<!doctype html>
<html lang="${esc(lang.slice(0, 2))}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${t('What gets in the way of what')}</title>
<style>
  body{font:15px/1.5 system-ui,-apple-system,Segoe UI,sans-serif;color:${INK};margin:0 auto;padding:40px 24px;max-width:860px;overflow-wrap:anywhere}
  h1{font-size:26px;line-height:1.2;letter-spacing:-.02em;margin:0 0 4px} h2{font-size:18px;line-height:1.3;margin:0 0 4px} p{margin:4px 0} .d{color:${SOFT};font-size:13px}
  .logo{display:block;max-height:56px;max-width:260px;margin:0 0 28px} .n{font-size:18px;margin:12px 0 0}
  .c{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:20px;align-items:center;padding:20px 0;border-top:1px solid ${LINE};break-inside:avoid} .c:first-of-type{margin-top:24px}
  .c img{width:100%;height:auto;border-radius:8px;display:block} .k{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:8px}
  ul{list-style:none;margin:24px 0 0;padding:0} li{padding:10px 0;border-top:1px solid ${LINE};break-inside:avoid} footer{margin-top:32px}
  @media (max-width:600px){body{padding:24px 16px} .c{grid-template-columns:1fr;gap:12px}}
  @media print{body{padding:0;max-width:none} @page{margin:14mm}}
</style></head><body>
  ${isSafeLogoDataUrl(logo) ? `<img class="logo" src="${logo}" alt="">` : ''}<h1>${t('What gets in the way of what')}</h1>
  <p class="d">${esc(day(now))}</p>
  <p class="n"><strong>${t('{{n}} still to be solved/{{n}} still to be solved', undefined, left.length)}</strong>${[solved > 0 && t('{{n}} already solved/{{n}} already solved', undefined, solved), kept > 0 && t('{{n}} left as it is/{{n}} left as they are', undefined, kept)].filter(Boolean).map((x) => ` · ${x}`).join('')}</p>
  ${seen.map((r) => `<section class="c"><img src="${esc(shots[r.key])}" alt=""><div><h2>${esc(clashSentence(r, lang))}</h2><p>${says(r)}</p><p class="d">${names(r)}</p>${whose(r) && `<p>${whose(r)}</p>`}${note(r)}${cost(r)}</div></section>`).join('\n  ')}
  ${rest.length ? `<ul>${seen.length ? `<li><h2>${t('The rest')}</h2></li>` : ''}${rest.slice(0, 500).map((r) => `<li><strong>${esc(clashSentence(r, lang))}</strong><p>${[says(r), whose(r)].filter(Boolean).join(' · ')}</p><p class="d">${names(r)}</p>${note(r)}${cost(r)}</li>`).join('')}</ul>` : ''}
  <footer class="d">${t('Compared: {{files}}', { files: files.join(', ') })}</footer>
</body></html>`
}
