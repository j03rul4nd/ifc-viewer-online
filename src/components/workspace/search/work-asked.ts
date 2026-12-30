// "Aufgabe 25", "qué vence mañana", "what does Luis have to do": questions about
// the work, answered with the tasks themselves. The day and the person are read
// by the same reader as the line that writes a task (lib/workspace/suggest). It
// is a question of the work only when nothing else is asked.

import { inCompany } from '../../../lib/workspace/share/number'
import { fold } from '../../../lib/command-search/fold'
import { DENSE, DENSE_FILLER, fillerOf } from '../../../lib/workspace/help/filler'
import { understand } from '../../../lib/workspace/suggest/understand'
import { counts, isLate, isOpen, ME, type Entry } from '../../../lib/workspace/work/work-all'
import { dueText } from '../dates'
import { colText, kindText } from '../sections/all-work/pick'
import { allT, type At } from '../sections/all-work/strings'
import type { SearchItem } from './items'
import { laneOf } from '../../../lib/workspace/theirs/steps'
import { lanesAt } from '../theirs/use'
import { theirWord } from '../../../lib/workspace/theirs/my-words'

export interface WorkAsked { n?: number; /** `ME` or a name. */ who?: string; due?: string; late?: boolean }

// en|es|ca|fr|de|it|pt|ja|zh|th, without accents.
const LANG = ['en', 'es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th'], row = (s: string): Record<string, string[]> => Object.fromEntries(s.split('|').map((x, k) => [LANG[k], fold(x).split(/[ ,]+/).filter(Boolean)]))
/** What has a number. */
const THING = row('task,issue,problem,question,number|tarea,incidencia,problema,pregunta,numero|tasca,incidencia,problema,pregunta,numero|tache,probleme,question,numero|aufgabe,issue,problem,frage,nummer|attivita,problema,domanda,numero|tarefa,ocorrencia,problema,pergunta,numero|タスク,課題,質問,番号|任务,问题,编号|งาน,ประเด็น,คำถาม')
/** Said of the work and of nothing else, or of nothing without a person or a day. */
const WORK = row('do does doing due task tasks work pending left finish end ends issues problems deadline deadlines assigned busy open|hacer hace haciendo vence vencen tarea tareas trabajo pendiente pendientes toca falta acabar acaba terminar termina termino entrega entregar incidencias problemas plazo plazos asignado asignadas ocupado abiertas|fer fa fent venc vencen tasca tasques feina pendent pendents toca falta acabar acaba lliurar incidencies problemes termini terminis assignat|faire fait echeance echeances echoit tache taches travail reste finir termine rendre problemes delai delais retard ouvertes|tun macht machen fallig faellig aufgabe aufgaben arbeit arbeitet offen offene ansteht steht issues probleme frist fristen erledigen fertig ende endet|fare fa facendo scade scadono scadenza scadenze attivita lavoro resta manca finire finisce consegnare problemi aperte|fazer faz fazendo vence vencem prazo prazos tarefa tarefas trabalho pendente pendentes falta acabar acaba entregar ocorrencias problemas abertas|仕事 タスク 期限 締切 締め切り 予定 課題 やること 作業 未完了|任务 工作 到期 截止 要做 做 待办 问题 完成|งาน ครบกำหนด กำหนด ต้องทำ ทำ ค้าง ประเด็น ที่ ถึง')
/** Its day went by. */
const LATE = row('late overdue behind delayed|retraso retrasada retrasadas retrasado atrasada atrasadas tarde vencida vencidas|retard retardada retardades endarrerida endarrerides tard vencuda vencudes|retard retards|uberfallig ueberfaellig verspatet verspatung spat|ritardo ritardi scadute scaduta tardi|atraso atrasada atrasadas atrasado vencida vencidas|遅れ 遅延 期限切れ|逾期 延误 迟|ล่าช้า เลยกำหนด')
/** The one who asks. */
const I = row('i my me|yo mi mis me tengo|jo meu meva meus meves tinc|je j ai mon ma mes moi|ich mir mein meine meinen|io mio mia miei mie ho devo|eu meu minha meus minhas tenho|私 自分|我|ฉัน ผม')

/** The words of the question that say something, once the ones of a list are out. */
const without = (text: string, lang: string, ...lists: string[][]): { left: string[]; had: boolean[] } => {
  const t = fold(text)
  if (DENSE.test(text)) { let rest = t; const had = lists.map((l) => { let any = false; for (const w of [...l].sort((a, b) => b.length - a.length)) if (rest.includes(w)) { rest = rest.split(w).join(' '); any = true } return any }); return { left: rest.replace(DENSE_FILLER, ' ').replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').replace(/[\u3041-\u309f]/g, ' ').trim().split(/\s+/).filter(Boolean), had } }
  const words = t.split(/[^\p{L}\p{N}]+/u).filter(Boolean), filler = fillerOf(lang)
  return { left: words.filter((w) => !lists.some((l) => l.includes(w)) && !filler.has(w)), had: lists.map((l) => words.some((w) => l.includes(w))) }
}

export function workAsked(query: string, lang: string, people: ReadonlyArray<{ id: string; name: string }>, now = new Date()): WorkAsked | null {
  const l = LANG.includes(lang.slice(0, 2)) ? lang.slice(0, 2) : 'en', q = query.trim(), called2 = ['issue', 'task'].flatMap((x) => { const w = theirWord(x, l); return w ? [fold(w.one), fold(w.more)] : [] }), both = (r: Record<string, string[]>): string[] => [...(l === 'en' ? r.en : [...r[l]!, ...r.en!]), ...called2]
  const num = /^(.*?)[\s#º°.:]*(\d{1,5})(?:番|号)?$/u.exec(fold(q)); if (num && num[1]) { const x = num[1].replace(/\b(n|no|nr|num)\b/g, ' ').trim(); if (both(THING).includes(x)) return { n: Number(num[2]) } }
  if (q.length < 4) return null
  const u = understand(q.replace(/[¿?？]/g, ' ').trim(), { people: people as never, projects: [], locale: l, now }), said = [...u.parts, ...u.asks].find((p) => p.kind === 'who'), day = u.parts.find((p) => p.kind === 'day')
  // "The tasks of Luis": the line that writes a task leaves him in the title. When two are called that, it is nobody.
  const first = (n: string): string => fold(n.trim().split(/\s+/)[0]), here = (n: string): boolean => (DENSE.test(n) ? fold(q).includes(fold(n)) : ` ${fold(q).replace(/[^\p{L}\p{N}]+/gu, ' ')} `.includes(` ${fold(n)} `)), some = people.filter((p) => here(p.name)), called = some.length ? some : people.filter((p) => here(first(p.name)))
  const who = said?.kind === 'who' ? said.who : called.length === 1 ? called[0].id : undefined, name = people.find((p) => p.id === who)?.name
  let text = fold(said || day ? u.title : q)
  if (name) for (const w of [name, name.split(/\s+/)[0]]) text = ` ${text} `.replace(new RegExp(`([^\\p{L}])${fold(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:'?s)?(?=[^\\p{L}])`, 'gu'), '$1 ')
  const { left, had: [work, late, mine] } = without(text, l, both(WORK), both(LATE), I[l]); if (left.length) return null
  // "Due tomorrow": the day took its word with it.
  if (!(work || late || without(q, l, both(WORK)).had[0])) return null
  const person = who ?? (mine ? ME : undefined)
  return person || day || late ? { ...(person ? { who: person } : {}), ...(day?.kind === 'day' ? { due: day.day } : {}), ...(late && !day ? { late: true } : {}) } : null
}

const MOST = 6
/** What it is about, and the work itself; the last line opens all of it. */
export function workAnswer(q: WorkAsked, list: readonly Entry[], lang: string, today: string, name: (id: string) => string): { title: string; items: SearchItem[] } {
  const a: At = (text, vars) => allT(lang, text, vars), same = (x: string): boolean => x === q.who || fold(name(x)) === fold(name(q.who!))
  const l = q.n !== undefined ? list.filter((e) => e.n === q.n) : list.filter((e) => isOpen(e) && (!q.who || e.who.some(same)) && (!q.due || (e.due === q.due)) && (!q.late || isLate(e, today))).sort((x, y) => Number(counts(y)) - Number(counts(x)) || (x.due || '9').localeCompare(y.due || '9'))
  const title = q.n !== undefined ? `#${q.n}` : [q.who ? name(q.who) : '', q.due ? dueText(q.due) : q.late ? a('Late') : ''].filter(Boolean).join(' · ')
  const items = l.slice(0, MOST).map((e): SearchItem => ({ key: `asked:${e.key}`, kind: 'task', label: e.title, hint: [e.n === null || inCompany(e.projectId) ? '' : `${kindText(a, e.kind, e.as)} ${e.n}`, isOpen(e) ? (e.due ? dueText(e.due) : '') : laneOf(e, lanesAt(e.projectId)).name ?? colText(a, e.col), q.who ? '' : e.who.map(name).join(', '), e.project, e.aside ? a('Of options that do not count') : ''].filter(Boolean).join(' · '), target: { type: 'path', path: `work?view=list&mine=0&open=${encodeURIComponent(e.key)}` } }))
  const all = `work?view=list&mine=0${q.who ? (q.who === ME ? '&mine=1' : `&who=${encodeURIComponent(name(q.who))}`) : ''}${q.late ? '&late=1' : ''}`.replace('&mine=0&mine=1', '&mine=1')
  if (!l.length) items.push({ key: 'asked:none', kind: 'task', label: q.n !== undefined ? a('Nothing has the number {{n}}', { n: q.n }) : a('Nothing left'), hint: a('See everything'), target: { type: 'path', path: all } })
  else if (l.length > MOST) items.push({ key: 'asked:all', kind: 'task', label: a('See all {{n}}', { n: l.length }), target: { type: 'path', path: all } })
  return { title, items }
}
