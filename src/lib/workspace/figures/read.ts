// "Incidencias por semana del hospital": a question about how the work goes,
// said with words. It is one only when it says of what and by what, or asks for
// a graph; a word that nobody knows, or a name that could be two, makes it none.

import { fold } from '../../command-search/fold'
import { DENSE, DENSE_FILLER, fillerOf } from '../help/filler'
import { ask, canOf, mend } from './ask'
import type { Ask, By, Dim, Span, Subject, TimeStep } from './types'

const LANG = ['en', 'es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th'] as const
const row = (s: string): Record<string, string[]> => Object.fromEntries(s.split('|').map((x, k) => [LANG[k], fold(x).split(',').map((w) => w.trim()).filter(Boolean).sort((a, b) => b.length - a.length)]))
const SUBJECT: Array<[Subject, Record<string, string[]>]> = [
  ['issues', row('issues,issue,problems|incidencias,incidencia,problemas|incidencies,incidencia,problemes|problemes,probleme,incidents|issues,issue,probleme,mangel|problemi,problema|ocorrencias,ocorrencia,problemas|課題,問題|问题|ประเด็น,ปัญหา')],
  ['tasks', row('tasks,task|tareas,tarea|tasques,tasca|taches,tache|aufgaben,aufgabe|attivita,compiti|tarefas,tarefa|作業,タスク|任务|งาน')],
  ['hours', row('hours,hour|horas,hora|hores,hora|heures,heure|stunden,arbeitsstunden|ore|horas,hora|時間,工数|工时,小时|ชั่วโมง')],
  ['photos', row('photos,photo,pictures|fotos,foto|fotos,foto|photos,photo|fotos,foto|foto|fotos,foto|写真|照片|รูปถ่าย,ภาพถ่าย')],
  ['papers', row('documents,document|documentos,documento|documents,document|documents,document|dokumente,dokument|documenti,documento|documentos,documento|書類,文書|文件|เอกสาร')],
  ['versions', row('versions,version|versiones,version|versions,versio|versions,version|versionen,version|versioni,versione|versoes,versao|版,バージョン|版本|เวอร์ชัน')],
]
const STEP: Array<[TimeStep, Record<string, string[]>]> = [
  ['day', row('by day,per day,daily,a day|por dias,por dia,al dia,diarias|per dies,per dia,al dia|par jour|pro tag,nach tagen,taglich|per giorno,al giorno|por dia,por dias|日ごと,毎日|每天,每日,按天|รายวัน,ต่อวัน')],
  ['week', row('by week,per week,weekly,a week,by weeks|por semanas,por semana,a la semana,semanales|per setmanes,per setmana,setmanals|par semaine,par semaines|pro woche,nach wochen,wochentlich|per settimana,a settimana,settimanali|por semana,por semanas,semanais|週ごと,毎週,週別|每周,按周|รายสัปดาห์,ต่อสัปดาห์')],
  ['month', row('by month,per month,monthly,a month,by months|por meses,por mes,al mes,mensuales|per mesos,per mes,al mes|par mois|pro monat,nach monaten,monatlich|per mese,al mese,mensili|por mes,por meses,mensais|月ごと,毎月,月別|每月,按月|รายเดือน,ต่อเดือน')],
]
const KIND: Array<[Dim, Record<string, string[]>]> = [
  ['project', row('by project,per project|por proyectos,por proyecto|per projectes,per projecte|par projet|nach projekten,pro projekt|per progetto|por projeto,por projetos|プロジェクトごと,プロジェクト別|按项目,每个项目|ตามโครงการ')],
  ['discipline', row('by discipline,per discipline,by trade|por disciplinas,por disciplina|per disciplines,per disciplina|par discipline|nach gewerken,pro gewerk,nach gewerk|per disciplina|por disciplina,por disciplinas|分野ごと,分野別|按专业|ตามสาขา')],
  ['person', row('by person,per person,by people|por personas,por persona|per persones,per persona|par personne|nach personen,pro person|per persona|por pessoa,por pessoas|人ごと,担当者別|按人员,按人,每人|ตามบุคคล,รายคน')],
  ['company', row('by company,per company|por empresas,por empresa|per empreses,per empresa|par entreprise|nach firmen,pro firma|per azienda,per impresa|por empresa,por empresas|会社ごと,会社別|按公司|ตามบริษัท')],
  ['label', row('by label,per label|por etiquetas,por etiqueta|per etiquetes,per etiqueta|par etiquette|nach etiketten,nach etikett|per etichetta|por etiqueta,por etiquetas|ラベルごと,ラベル別|按标签|ตามป้ายกำกับ')],
  ['state', row('by state,by status|por estado,por estados|per estat|par etat,par statut|nach status|per stato|por estado|状態ごと,状態別|按状态|ตามสถานะ')],
]
const WHAT: Array<[string, Record<string, string[]>]> = [
  ['closed', row('closed,finished,done,resolved|cerradas,cerrada,terminadas,resueltas,hechas,se cierran,se terminan|tancades,acabades,resoltes,fetes|fermes,termines,terminees,resolus,finies|geschlossene,geschlossen,erledigte,erledigt|chiusi,chiuse,finite,risolti|fechadas,terminadas,resolvidas|完了,終わった|已完成,已关闭,完成的|เสร็จแล้ว,ปิดแล้ว')],
  ['opened', row('opened,new,created|se abren,nuevas,creadas|s obren,noves,creades|ouverts,nouveaux,nouvelles,crees|neue,neu,erstellte|nuovi,nuove,creati|novas,criadas,abrem|新しい,新規|新增,新建|ใหม่')],
  ['late', row('late,overdue|atrasadas,con retraso,retrasadas,vencidas|endarrerides,amb retard,vencudes|en retard|uberfallige,uberfallig,verspatete|in ritardo,scadute|atrasadas,em atraso,vencidas|遅れている,遅れ,期限切れ|逾期,延迟|เลยกำหนด,ล่าช้า')],
  ['took', row('how long take,how long do,how long,take|cuanto tardan,cuanto tarda,lo que tardan,lo que tarda|quant triguen,quant triga,el que triga|combien de temps prennent,combien de temps|wie lange dauern,wie lange|quanto ci mettono,quanto tempo|quanto demoram,quanto demora,quanto tempo|かかる時間,所要時間|需要多久,耗时|ใช้เวลานานเท่าใด')],
  ['open', row('open|abiertas,abierta,pendientes|obertes,oberta,pendents|ouverts,ouvertes,en cours|offene,offen,offenen|aperti,aperte|abertas,aberta,pendentes|未完了,開いている|未完成,打开的|ที่เปิดอยู่')],
]
const GRAPH = row('graph of,graph,chart of,chart,figures|grafica de,grafica,grafico de,grafico,graficas|grafica de,grafica,grafic|graphique,courbe,graphiques|diagramm,diagramme,kurve|grafico,grafici|grafico,graficos|グラフ|图表,图|กราฟ')
const LAST = row('last,past|ultimas,ultimos,ultima,ultimo|ultimes,ultims,darreres,darrers|dernieres,derniers,dernier,derniere|letzten,letzte,letzter|ultime,ultimi,ultimo,ultima|ultimas,ultimos,ultima,ultimo|直近,過去|最近,过去|ล่าสุด')
const UNIT: Array<[TimeStep, Record<string, string[]>]> = [
  ['day', row('days,day|dias,dia|dies,dia|jours,jour|tage,tagen,tag|giorni,giorno|dias,dia|日間,日|天|วัน')], ['week', row('weeks,week|semanas,semana|setmanes,setmana|semaines,semaine|wochen,woche|settimane,settimana|semanas,semana|週間,週|周|สัปดาห์')], ['month', row('months,month|meses,mes|mesos,mes|mois|monate,monaten,monat|mesi,mese|meses,mes|か月,ヶ月|个月,月|เดือน')],
]
const esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** `projects`: the ones that are here. The words of a name are enough when they are of one alone. */
export function askSaidIn(text: string, lang: string, projects: ReadonlyArray<{ id: string; name: string }>): Ask | null {
  const l = LANG.find((x) => x === lang.slice(0, 2)) ?? 'en', dense = DENSE.test(text)
  let left = dense ? fold(text) : ` ${fold(text).replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim()} `; if (left.trim().length < 4) return null
  /** Takes it out of what is left, the longest first. */
  const take = (r: Record<string, string[]>): boolean => { for (const w of l === 'en' ? r.en : [...r[l], ...r.en]) { const at = left.indexOf(dense ? w : ` ${w} `); if (at >= 0) { left = `${left.slice(0, at)}  ${left.slice(at + w.length + (dense ? 0 : 2))}`; return true } } return false }
  const first = <T,>(m: Array<[T, Record<string, string[]>]>): T | undefined => m.find(([, r]) => take(r))?.[0]

  const last = take(LAST), num = last ? /(\d{1,3})/.exec(left) : null; let span: Span = 'all'
  if (last) { if (num) left = left.replace(num[1], ' '); const unit = first(UNIT); if (!unit) return null; span = { last: Math.max(1, num ? Number(num[1]) : 1), unit } }
  const step = first(STEP), one = first(KIND), two = one ? first(KIND) : undefined, graph = take(GRAPH), what = first(WHAT), of = first(SUBJECT); if (!of) return null
  if (!step && !one && !graph && span === 'all') return null

  // Of one project: some words of its name, that are of no other.
  const where: Ask['where'] = {}, said = left.split(/\s+/).filter(Boolean), cut = projects.map((p) => ({ p, words: fold(p.name).split(/[^\p{L}\p{N}\p{M}]+/u).filter(Boolean) })), filler = fillerOf(l)
  if (dense) { const its = projects.filter((p) => left.includes(fold(p.name))); if (its.length > 1) return null; if (its.length) { where.project = [its[0].id]; left = left.replace(new RegExp(esc(fold(its[0].name)), 'g'), ' ') } if (left.replace(DENSE_FILLER, ' ').replace(/[のをはがにと的在การของแต่ละใน\s\p{P}]/gu, '')) return null } else {
    const strong = said.filter((w) => !filler.has(w)); if (strong.length) { const its = cut.filter((c) => strong.every((w) => c.words.includes(w))); if (its.length !== 1) return null; where.project = [its[0].p.id] }
  }
  const usual = of === 'hours' ? 'booked' : of === 'versions' || of === 'papers' ? 'came' : of === 'photos' ? 'taken' : 'open', w = what && canOf(of, what) ? what : what ? null : usual; if (!w) return null
  const can = canOf(of, w)!, by: By = step ?? one ?? (span !== 'all' && can.by.includes(span.unit) ? span.unit : can.usual); if (!can.by.includes(by)) return null
  const split = step ? one : two; if (split && !can.split.includes(split)) return null
  return mend(ask(of, w, by, { where, span, ...(split ? { split } : {}) }))
}
