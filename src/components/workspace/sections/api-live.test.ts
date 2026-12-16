// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { actionToSave, editable } from './Automations'
import { connectSnippet } from './ApiConnect'
import { checkState } from './ApiChecks'
import type { ApiAutomation } from '../../../lib/cloud/paid-client'

const tx = (s: string) => s
describe('connect', () => {
  it('gives commands for this server and never a whole key', () => {
    for (const k of ['folder', 'ci', 'api'] as const) {
      const s = connectSnippet(k, 'https://api.example', 'https://site.example', '80')
      expect(s).toContain('https://api.example'); expect(s).not.toMatch(/ifck_[A-Za-z0-9]/)
    }
    expect(connectSnippet('ci', 'a', 's', '80')).toContain('--min 80')
    expect(connectSnippet('ci', 'a', 's', '')).not.toContain('--min')
    expect(connectSnippet('ci', 'a', 's', '')).toContain('${{ secrets.IFC_API_KEY }}')
  })
})
describe('checks', () => {
  it('never calls a file that was not scored a pass', () => {
    expect(checkState({ status: 'done', passed: true }, tx).label).toBe('Passes')
    for (const status of ['invalid_file', 'failed', 'queued', 'waiting_for_file'] as const) expect(checkState({ status, passed: null }, tx).label).not.toMatch(/^Passes$/)
  })
})
describe('editing a rule', () => {
  const rule = { act: 'issue' as const, name: 'New name', to: undefined }
  it('keeps what the form does not show', () => {
    const before = { type: 'create_issue', title: 'Mine', assignee_id: 'user_2', priority: 'low', due_days: 9 }
    expect(actionToSave(rule, '', before)).toEqual(before)
    expect(actionToSave({ ...rule, act: 'mail', to: 'new@x.example' }, 's', { type: 'queue_mail', to: 'old@x.example', subject: 'Mine' })).toMatchObject({ to: 'new@x.example', subject: 'Mine' })
  })
  it('starts clean when the action changes', () => expect(actionToSave(rule, '', { type: 'notify', message: 'x' })).not.toHaveProperty('message'))
  it('is not offered for rules with several actions', () => {
    expect(editable({ actions: [{}, {}] } as ApiAutomation)).toBe(false); expect(editable({ actions: [{}] } as ApiAutomation)).toBe(true)
  })
})
