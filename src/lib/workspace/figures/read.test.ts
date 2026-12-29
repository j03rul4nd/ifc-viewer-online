import { describe, expect, it } from 'vitest'
import { textOf } from './ask'
import { askSaidIn } from './read'

// The sentences were written before the reader, by hand.
const projects = [{ id: 'h', name: 'Hospital del Mar' }, { id: 'n', name: 'Escuela Norte' }, { id: 's', name: 'Escuela Sur' }]
const at = (lang: string, q: string): string | null => { const a = askSaidIn(q, lang, projects); return a && decodeURIComponent(textOf(a)) }
describe('a graph that is asked for with words', () => {
  it.each([
    ['es', 'incidencias por semana del hospital', 'issues.open.week?project=h'], ['es', 'incidencias cerradas por mes', 'issues.closed.month'], ['es', 'gráfica de tareas', 'tasks.open.week'],
    ['es', 'horas por persona de Escuela Norte', 'hours.booked.person?project=n'], ['es', 'tareas atrasadas por persona', 'tasks.late.person'], ['es', 'incidencias por semana y por disciplina', 'issues.open.week.discipline'],
    ['es', 'incidencias abiertas de las últimas 12 semanas', 'issues.open.week?last=12w'], ['es', 'versiones por mes', 'versions.came.month'], ['es', 'cuánto tardan las incidencias por mes', 'issues.took.month'],
    ['ca', 'incidències per setmana de l’hospital', 'issues.open.week?project=h'], ['en', 'issues by week at the hospital', 'issues.open.week?project=h'], ['en', 'hours per month by person', 'hours.booked.month.person'],
    ['en', 'closed issues last 6 months', 'issues.closed.month?last=6m'], ['fr', 'problèmes par semaine de l’hospital', 'issues.open.week?project=h'], ['de', 'Issues pro Woche Hospital', 'issues.open.week?project=h'], ['de', 'Stunden nach Personen', 'hours.booked.person'],
    ['it', 'problemi per settimana', 'issues.open.week'], ['pt', 'ocorrências por semana', 'issues.open.week'], ['ja', '週ごとの課題', 'issues.open.week'], ['zh', '每周问题', 'issues.open.week'], ['th', 'ประเด็นรายสัปดาห์', 'issues.open.week'], ['de', 'Diagramm der Aufgaben', 'tasks.open.week'],
  ])('%s: %s', (lang, q, said) => { expect(at(lang, q)).toBe(said) })
  // What another part of the search answers, what could be two, and what nobody knows.
  it.each([['es', 'incidencias'], ['es', 'horas de Luis'], ['es', 'hospital'], ['es', 'tareas atrasadas'], ['es', 'crear una tarea por semana para revisar'], ['es', 'incidencias por semana de la escuela'], ['es', 'incidencias por semana del puente'], ['es', 'puertas por planta'], ['en', 'week'], ['en', 'meeting per week'], ['de', 'Aufgabe 25'], ['es', '']])('%s: "%s" asks for no graph', (lang, q) => { expect(at(lang, q)).toBeNull() })
})
