const T = require('./sample-texts.cjs')

// A tender requirement register as a BIM manager would keep it (seeded into
// localStorage before /delivery/ loads): clauses from an EIR, how each is
// verified, and evidence from checked models.
const tenderSeed = (lang) => {
  const t = T[lang]
  const at = '2026-12-09T10:00:00.000Z'
  const gid = (i) => ('2O2Fr$t4X7Zf8NOew3FL' + 'ABCDEFGHIJ'[i] + 'k').slice(0, 22)
  const ids = (id, entity, property, pset) => ({ kind: 'ids', rule: { id, type: 'requiredProperty', entity, property, ...(pset ? { pset } : {}), severity: 'error' } })
  const ev = (passed, detail, extra = {}) => [{ at, kind: 'ids', fileName: 'HN-ARC-ZZ-XX-M3-A-0001.ifc', passed, detail, ...extra }]
  const sign = (passed, by) => [{ at, kind: 'signoff', passed, by }]
  return {
    format: 'ifc-requirement-register', version: 1, id: 'hn-eir', title: 'Hospital Norte: EIR rev C',
    sources: [{ id: 'eir', name: 'EIR_Hospital_Norte_revC.pdf' }], updatedAt: at,
    records: [
      { id: 'R-001', ref: '4.2.1', source: { doc: 'eir', page: 12, quote: t[8] }, text: t[0], category: 'model_data', method: ids('w', 'IfcWall', 'FireRating', 'Pset_WallCommon'), owner: t[10], due: '2026-12-20', status: 'not_met', evidence: ev(false, t[9], { failing: [0, 1, 2, 3, 4, 5, 6, 7, 8].map(gid) }) },
      { id: 'R-002', ref: '4.2.3', source: { doc: 'eir', page: 12 }, text: t[1], category: 'model_data', method: ids('d', 'IfcDoor', 'FireRating', 'Pset_DoorCommon'), owner: t[10], status: 'met', evidence: ev(true, '14 of 14 doors pass') },
      { id: 'R-003', ref: '4.3.2', source: { doc: 'eir', page: 13 }, text: t[2], category: 'model_data', method: ids('s', 'IfcSpace', 'Name'), owner: t[10], status: 'met', evidence: ev(true, '21 of 21 spaces pass') },
      { id: 'R-004', ref: '5.1', source: { doc: 'eir', page: 15 }, text: t[3], category: 'naming', method: { kind: 'naming' }, owner: t[11], status: 'met', evidence: [{ at, kind: 'naming', fileName: 'HN-ARC-ZZ-XX-M3-A-0001.ifc', passed: true }] },
      { id: 'R-005', ref: '6.2', source: { doc: 'eir', page: 18 }, text: t[4], category: 'delivery', method: { kind: 'manual' }, owner: t[13], status: 'met', evidence: sign(true, 'L. Méndez') },
      { id: 'R-006', ref: '6.4', source: { doc: 'eir', page: 19 }, text: t[5], category: 'quality', method: { kind: 'manual' }, owner: t[11], due: '2026-12-15', status: 'open', evidence: [] },
      { id: 'R-007', ref: '7.1', source: { doc: 'eir', page: 22 }, text: t[6], category: 'document', method: { kind: 'document' }, owner: t[12], due: '2027-01-15', status: 'open', evidence: [] },
      { id: 'R-008', ref: '7.3', source: { doc: 'eir', page: 23 }, text: t[7], category: 'delivery', method: { kind: 'manual' }, owner: t[12], status: 'not_applicable', override: { status: 'not_applicable', reason: 'Stage 3 delivery: COBie is due at handover', by: 'L. Méndez', at }, evidence: [] },
    ],
  }
}

module.exports = { tenderSeed }
