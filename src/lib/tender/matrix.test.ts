// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { compileRegister } from './compile'
import { acceptRecord, recordsFromIds } from './import'
import { buildMatrixHtml, buildMatrixXlsx, matrixRows, type MatrixStrings } from './matrix'
import { newRegister } from './register'
import type { RequirementRegister } from './types'

const S: MatrixStrings = {
  sheet: 'Matrix', title: 'Compliance matrix', generated: 'Generated',
  columns: { id: 'ID', ref: 'Clause', text: 'Requirement', source: 'Source', category: 'Category', method: 'Verified by', owner: 'Owner', due: 'Due', status: 'Status', evidence: 'Evidence', sha: 'SHA-256', date: 'Date', note: 'Note' },
  status: { open: 'Open', in_progress: 'In progress', met: 'Met', not_met: 'Not met', waived: 'Waived', not_applicable: 'N/A' },
  method: { ids: 'IDS', naming: 'Name', gate: 'Gate', manual: 'Manual', document: 'Document' },
  category: { model_data: 'Model data', naming: 'Naming', quality: 'Quality', coordination: 'Coordination', delivery: 'Delivery', document: 'Document', other: 'Other' },
  totals: '{{total}} · {{met}} met · {{notMet}} not met · {{open}} open', footer: 'Not a certificate.',
}

function reg(): RequirementRegister {
  const r = newRegister('Hospital <EIR>')
  r.sources.push({ id: 'd1', name: 'EIR.pdf' })
  r.records.push(
    { id: 'R-001', ref: '4.3', text: 'Doors <rated>', category: 'model_data', method: { kind: 'manual' }, status: 'met', origin: 'manual', source: { doc: 'd1', page: 12, quote: 'All doors' },
      evidence: [{ at: '2026-12-10T10:00:00Z', kind: 'signoff', passed: true, by: 'Ana' }] },
    { id: 'R-002', text: 'COBie', category: 'delivery', method: { kind: 'manual' }, status: 'waived', origin: 'manual', evidence: [], override: { status: 'waived', reason: 'Client dropped it', at: '2026-12-10T10:00:00Z' } },
    { id: 'R-003', text: 'Proposed', category: 'other', method: { kind: 'manual' }, status: 'open', origin: 'proposed', evidence: [] },
  )
  return r
}

const IDS = `<?xml version="1.0" encoding="UTF-8"?>
<ids xmlns="http://standards.buildingsmart.org/IDS" xmlns:xs="http://www.w3.org/2001/XMLSchema"><info><title>Client IDS</title></info><specifications>
<specification name="Walls psets" ifcVersion="IFC4"><applicability minOccurs="0" maxOccurs="unbounded"><entity><name><simpleValue>IFCWALL</simpleValue></name></entity></applicability>
<requirements><property cardinality="required"><propertySet><simpleValue>Pset_WallCommon</simpleValue></propertySet><baseName><simpleValue>FireRating</simpleValue></baseName></property></requirements></specification>
</specifications></ids>`

describe('compliance matrix (TC-4)', () => {
  it('lists accepted records with source, status, evidence and waiver reason', () => {
    const rows = matrixRows(reg(), S)
    expect(rows.map((r) => r.id)).toEqual(['R-001', 'R-002'])
    expect(rows[0]).toMatchObject({ source: 'EIR.pdf, p. 12 — “All doors”', statusLabel: 'Met', evidence: 'Ana', date: '2026-12-10' })
    expect(rows[1]).toMatchObject({ statusLabel: 'Waived', note: 'Client dropped it' })
  })

  it('escapes the printable page and says it is not a certificate', () => {
    const html = buildMatrixHtml(reg(), S, new Date('2026-12-10'))
    expect(html).toContain('Hospital &lt;EIR&gt;')
    expect(html).toContain('Doors &lt;rated&gt;')
    expect(html).not.toContain('<rated>')
    expect(html).toContain('Not a certificate.')
  })

  it('writes an xlsx', async () => {
    const bytes = await buildMatrixXlsx(reg(), S)
    expect(bytes[0]).toBe(0x50) // PK zip
    const { Workbook } = await import('exceljs')
    const wb = new Workbook(); await wb.xlsx.load(bytes.buffer as ArrayBuffer)
    const ws = wb.getWorksheet('Matrix')!
    expect(ws.getRow(4).getCell(1).value).toBe('ID')
    expect(ws.getRow(5).getCell(1).value).toBe('R-001')
  }), 20_000)
})

describe('IDS import into the register (TC-4)', () => {
  it('adds proposed records that only compile once accepted', () => {
    const out = recordsFromIds(newRegister('X'), IDS)!
    expect(out.added).toBe(1)
    const r = out.register.records[0]
    expect(r).toMatchObject({ id: 'R-001', origin: 'proposed', method: { kind: 'ids' } })
    expect(compileRegister(out.register).payload).toBeNull()
    const accepted = acceptRecord(out.register, 'R-001')
    expect(compileRegister(accepted).compiled.get('R-001')).toBe('ids')
  })

  it('rejects text that is not an IDS', () => {
    expect(recordsFromIds(newRegister('X'), 'not xml')).toBeNull()
  })
})
