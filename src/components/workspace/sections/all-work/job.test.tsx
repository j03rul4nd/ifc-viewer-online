import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it } from 'vitest'
import type { RuleSet } from '../rules/rules-lib'
import { isAnswered, JobFields, jobTitle, speaksOfRules, type JobValue } from './Job'
import { allT, type At } from './strings'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const a: At = (k, v) => allT('es', k, v)
const set = (...status: string[]): RuleSet => ({ id: 's', name: 'Doors', discipline: '', comments: [], versions: status.map((x, k) => ({ version: k + 1, status: x, author: '', date: '2026-06-01', note: '', rules: [] })) }) as unknown as RuleSet
describe('work on the rules', () => {
  it('offers to close only when what was waited for has come', () => {
    const fix = { do: 'fix', of: 'ids', from: 1 } as const
    expect(isAnswered(fix, set('approved'))).toBe(false); expect(isAnswered(fix, set('approved', 'review'))).toBe(false); expect(isAnswered(fix, set('approved', 'approved'))).toBe(true)
    expect(isAnswered({ do: 'withdraw', of: 'rules' }, set('approved'))).toBe(false); expect(isAnswered({ do: 'withdraw', of: 'rules' }, { ...set('approved'), withdrawn: { by: 'A', at: '2026-06-02' } })).toBe(true)
    expect(isAnswered({ do: 'fix', of: 'bcf' }, set('approved'))).toBe(false); expect(isAnswered(fix, undefined)).toBe(false)
  })
  it('remembers which version was in force when it was chosen', () => {
    const box = document.createElement('div'), root = createRoot(box); let now: JobValue = { job: { do: 'fix', of: 'eir' }, links: [] }
    act(() => root.render(createElement(JobFields, { value: now, sets: [set('approved', 'draft')], onNone: () => undefined, onChange: (v) => { now = v } })))
    const s = [...box.querySelectorAll('select')].pop()!
    act(() => { s.value = 's'; s.dispatchEvent(new Event('change', { bubbles: true })) })
    expect(now).toEqual({ job: { do: 'fix', of: 'eir', from: 1 }, links: [{ type: 'rules', id: 's', label: 'Doors' }] }); expect(jobTitle(a, now)).toBe('Doors (EIR): corregir'); act(() => root.unmount())
  })
})

it('a task is asked about rules at once only when it speaks of them', () => {
  for (const x of ['Corregir las reglas de puertas', 'Regeln prüfen', 'Enviar el IDS', 'Revoir les règles', 'ルールを直す', '检查规则', 'แก้กฎ', 'EIR, v2']) expect(speaksOfRules(x), x).toBe(true)
  for (const x of ['Medir los huecos de fachada', 'Regular la altura', 'Subir los slides', 'Rulers for the site', '']) expect(speaksOfRules(x), x).toBe(false)
})
