// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import {
  buildClientTemplate, diffTemplates, diffCount, duplicateTemplate, pasteParts, parseTemplateText, templateToText,
  workflowOf, registerOf, proposeSteps, PARTS,
} from './client-templates'
import { loadClientTemplates, saveClientTemplates } from './store'

const IDS = `<?xml version="1.0" encoding="UTF-8"?>
<ids xmlns="http://standards.buildingsmart.org/IDS" xmlns:xs="http://www.w3.org/2001/XMLSchema"><info><title>Client IDS</title></info><specifications>
<specification name="Walls psets" ifcVersion="IFC4"><applicability minOccurs="0" maxOccurs="unbounded"><entity><name><simpleValue>IFCWALL</simpleValue></name></entity></applicability>
<requirements><property cardinality="required"><propertySet><simpleValue>Pset_WallCommon</simpleValue></propertySet><baseName><simpleValue>FireRating</simpleValue></baseName></property></requirements></specification>
</specifications></ids>`

const SHEET = [['Ref', 'Requirement', 'Owner', 'Due'], ['1.1', 'Deliver the federated model every Friday', 'Ana', '2027-01-10'], ['1.2', 'Classify every space with Uniclass', '', '']]
const NOW = new Date('2026-12-10T10:00:00Z')

describe('client templates', () => {
  it('builds a proposal from an IDS and an Excel list', () => {
    const { template: t, warnings } = buildClientTemplate('Hospital', 'Salut', { ids: [{ xml: IDS, name: 'client.ids' }], sheet: [{ rows: SHEET, name: 'list.xlsx' }, { rows: [['x']], name: 'empty.csv' }] }, NOW, 't1')
    expect(warnings).toEqual(['empty.csv'])
    expect(t.sources).toEqual(['ids', 'sheet'])
    expect(t.records).toHaveLength(3)
    expect(t.records.every((r) => r.evidence.length === 0 && r.status === 'open')).toBe(true)
    expect(t.gate.map((c) => c.kind)).toContain('ids_pass')
    expect(t.steps.map((s) => s.id)).toEqual(['ids', 'sheet', 'gate', 'check', 'decide', 'issues', 'send'])
    expect(t.checklist).toEqual([{ text: 'Deliver the federated model every Friday', assignee: 'Ana' }])
    expect(workflowOf(t).steps).toHaveLength(7)
    const reg = registerOf(t, 'P1', NOW)
    expect(reg.records.map((r) => r.method.kind)).toEqual(['ids', 'manual', 'manual', 'gate', 'gate', 'gate', 'gate'])
    expect(reg.records.map((r) => r.id)).toEqual(['R-001', 'R-002', 'R-003', 'R-004', 'R-005', 'R-006', 'R-007'])
  })

  it('proposes an import step when nothing was brought, and no IDS check without IDS', () => {
    const { template: t } = buildClientTemplate('', 'Acme', {}, NOW, 't0')
    expect(t.name).toBe('Acme')
    expect(t.steps[0].id).toBe('import')
    expect(t.gate.some((c) => c.kind === 'ids_pass')).toBe(false)
    expect(proposeSteps(['template', 'pdf'], [])[0].id).toBe('reuse')
  })

  it('reuses an earlier template and duplicates for another client', () => {
    const { template: a } = buildClientTemplate('A', 'Salut', { ids: [{ xml: IDS, name: 'client.ids' }] }, NOW, 'a')
    const { template: b } = buildClientTemplate('B', 'Other', { base: a, sheet: [{ rows: SHEET, name: 'l.csv' }] }, NOW, 'b')
    expect(b.from).toBe('a')
    expect(b.records).toHaveLength(3)
    expect(b.gate).toEqual(a.gate)
    const c = duplicateTemplate(a, 'Hotel', undefined, NOW, 'c')
    expect(c).toMatchObject({ id: 'c', client: 'Hotel', name: 'A · Hotel', from: 'a' })
    c.records.pop()
    expect(a.records).toHaveLength(1)
  })

  it('diffs two templates and pastes parts', () => {
    const { template: a } = buildClientTemplate('A', 'X', { ids: [{ xml: IDS, name: 'i.ids' }] }, NOW, 'a')
    const { template: b } = buildClientTemplate('B', 'Y', { sheet: [{ rows: SHEET, name: 'l.csv' }] }, NOW, 'b')
    const d = diffTemplates(a, b)
    expect(d.records.added).toHaveLength(2)
    expect(d.records.removed).toHaveLength(1)
    expect(d.gate.removed).toEqual(['Every IDS requirement passes'])
    const dd = diffTemplates(a, a); expect(PARTS.map((p) => diffCount(dd[p]))).toEqual([0, 0, 0, 0])

    const merged = pasteParts(a, b, ['records'], 'merge', NOW)
    expect(merged.records.map((r) => r.id)).toEqual(['R-001', 'R-002', 'R-003'])
    expect(merged.gate).toEqual(a.gate)
    expect(pasteParts(merged, b, ['records'], 'merge').records).toHaveLength(3)
    const replaced = pasteParts(a, b, ['gate', 'steps'], 'replace')
    expect(replaced.gate).toEqual(b.gate)
    expect(replaced.steps).toEqual(b.steps)
    expect(diffTemplates(replaced, b).steps.added).toEqual([])
  })

  it('round-trips through text and storage, rejecting junk', () => {
    const { template: a } = buildClientTemplate('A', 'X', { ids: [{ xml: IDS, name: 'i.ids' }], sheet: [{ rows: SHEET, name: 'l.csv' }] }, NOW, 'a')
    const back = parseTemplateText(templateToText(a), NOW, 'z')!
    expect({ ...back, id: 'a' }).toEqual(a)
    expect(parseTemplateText('{"format":"other"}')).toBeNull()
    expect(parseTemplateText('nope')).toBeNull()
    const evil = parseTemplateText(JSON.stringify({ ...a, steps: [{ id: 'x', title: 't', target: { kind: 'url', href: 'javascript:alert(1)' } }] }))!
    expect(evil.steps).toEqual([])
    const m = new Map<string, string>()
    const kv = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
    saveClientTemplates([a], kv)
    expect(loadClientTemplates(kv)).toEqual([a])
  })
})
