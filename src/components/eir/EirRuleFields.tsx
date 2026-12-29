// ─── EIR rule fields ──────────────────────────────────────────────────────────
// The per-rule editing controls, shared by the EIR profile editor and the
// requirement register in /delivery/ (no viewer stores here: /delivery/ loads
// this without the 3D app).

import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import * as Icons from '../Icons'
import type { EirRule, EirRuleType, EirSeverity, NumericOperator } from '../../lib/eir'
import { isRoundOn } from '../../lib/workspace/round/flag'
import { patternIs } from '../../lib/workspace/help/checks'
import { entryOf, EXAMPLES } from '../../lib/workspace/help/entries'
import { helpT } from '../../lib/workspace/help/strings'

export const RULE_TYPES: EirRuleType[] = [
  'entityExists', 'requiredProperty', 'requiredPropertySet', 'propertyNotEmpty',
  'propertyEquals', 'numeric', 'allowedValues', 'regex', 'classification',
]

export const SEVERITIES: EirSeverity[] = ['error', 'warning', 'info', 'ignored']
export const SEV_COLOR: Record<EirSeverity, string> = {
  error: 'var(--danger)', warning: 'var(--warn)', info: 'var(--accent)', ignored: 'var(--text-faint)',
}
export const OPERATORS: NumericOperator[] = ['>', '>=', '<', '<=', '=']

// Static authoring vocabulary for autocomplete (common IFC classes / standard
// psets / frequent properties). A starting point — users can type anything.
export const ENTITY_SUGGESTIONS = [
  'IfcWall', 'IfcSlab', 'IfcColumn', 'IfcBeam', 'IfcDoor', 'IfcWindow', 'IfcRoof',
  'IfcStair', 'IfcRailing', 'IfcCovering', 'IfcCurtainWall', 'IfcSpace', 'IfcZone',
  'IfcBuildingStorey', 'IfcBuilding', 'IfcSite', 'IfcFurniture', 'IfcSanitaryTerminal',
  'IfcPipeSegment', 'IfcDuctSegment', 'IfcFlowTerminal', 'IfcBuildingElementProxy',
]
export const PSET_SUGGESTIONS = [
  'Pset_WallCommon', 'Pset_SlabCommon', 'Pset_ColumnCommon', 'Pset_BeamCommon',
  'Pset_DoorCommon', 'Pset_WindowCommon', 'Pset_RoofCommon', 'Pset_CoveringCommon',
  'Pset_SpaceCommon', 'Pset_ZoneCommon', 'Pset_BuildingCommon', 'Pset_BuildingStoreyCommon',
  'Pset_ManufacturerTypeInformation', 'Pset_ManufacturerOccurrence', 'Pset_Warranty',
]
export const PROP_SUGGESTIONS = [
  'FireRating', 'LoadBearing', 'IsExternal', 'ThermalTransmittance', 'AcousticRating',
  'Combustible', 'Reference', 'Status', 'Manufacturer', 'ModelLabel', 'SerialNumber',
  'InstallationDate', 'WarrantyStartDate', 'NetFloorArea', 'GrossFloorArea',
]

let _idSeq = 0
export const newRuleId = (): string =>
  (typeof crypto !== 'undefined' && 'randomUUID' in crypto) ? `rule-${crypto.randomUUID()}` : `rule-${Date.now()}-${_idSeq++}`

/** Defaults when a rule's type changes, preserving the shared base fields. */
export function defaultsForType(type: EirRuleType, base: Pick<EirRule, 'id' | 'entity' | 'severity' | 'message' | 'predefinedType' | 'where' | 'optional'>): EirRule {
  const b = {
    id: base.id, entity: base.entity, severity: base.severity, message: base.message, predefinedType: base.predefinedType,
    where: base.where, optional: base.optional,
  }
  switch (type) {
    case 'entityExists':        return { ...b, type }
    case 'requiredProperty':    return { ...b, type, property: '' }
    case 'requiredPropertySet': return { ...b, type, pset: '' }
    case 'propertyNotEmpty':    return { ...b, type, property: '' }
    case 'propertyEquals':      return { ...b, type, property: '', value: '' }
    case 'numeric':             return { ...b, type, property: '', operator: '>', value: 0 }
    case 'allowedValues':       return { ...b, type, property: '', values: [] }
    case 'regex':               return { ...b, type, property: '', pattern: '' }
    case 'classification':      return { ...b, type }
  }
}

export const inputCls = 'h-7 px-2 rounded-md bg-[var(--surface-2)] border border-[var(--border-control)] text-[11px] text-[var(--text)] placeholder:text-[var(--text-faint)] outline-none focus:border-[var(--accent)]'

/** Autocomplete lists used by the rule fields (render once per page). */
export function EirDatalists() {
  return (
    <>
      <datalist id="eir-entities">{ENTITY_SUGGESTIONS.map((s) => <option key={s} value={s} />)}</datalist>
      <datalist id="eir-psets">{PSET_SUGGESTIONS.map((s) => <option key={s} value={s} />)}</datalist>
      <datalist id="eir-props">{PROP_SUGGESTIONS.map((s) => <option key={s} value={s} />)}</datalist>
    </>
  )
}

export function RuleFields({ rule, set }: { rule: EirRule; set: (patch: Partial<EirRule>) => void }) {
  const { t } = useTranslation('eir')
  // Narrow per-type. Each branch reads only fields valid for that type.
  switch (rule.type) {
    case 'entityExists':
      return <Row><Field label={t('fields.predefinedType')} value={rule.predefinedType ?? ''} onChange={(v) => set({ predefinedType: v || undefined })} placeholder="(optional)" /></Row>
    case 'requiredProperty':
    case 'propertyNotEmpty':
      return <Row><PsetField rule={rule} set={set} /><Field label={t('fields.property')} list="eir-props" value={rule.property} onChange={(v) => set({ property: v })} placeholder="FireRating" /></Row>
    case 'requiredPropertySet':
      return <Row><Field label={t('fields.propertySet')} list="eir-psets" value={rule.pset} onChange={(v) => set({ pset: v })} placeholder="Pset_WallCommon" /></Row>
    case 'propertyEquals':
      return <Row><PsetField rule={rule} set={set} /><Field label={t('fields.property')} list="eir-props" value={rule.property} onChange={(v) => set({ property: v })} placeholder="Status" /><Field label={t('fields.equals')} value={rule.value} onChange={(v) => set({ value: v })} placeholder="New" /></Row>
    case 'numeric':
      return (
        <Row>
          <PsetField rule={rule} set={set} />
          <Field label={t('fields.property')} list="eir-props" value={rule.property} onChange={(v) => set({ property: v })} placeholder="Area" />
          <label className="flex flex-col gap-0.5">
            <span className="text-[9.5px] text-[var(--text-faint)] uppercase tracking-wide">{t('fields.op')}</span>
            <select value={rule.operator} onChange={(e) => set({ operator: e.target.value as NumericOperator })} className={`${inputCls} w-[60px]`}>
              {OPERATORS.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-0.5">
            <span className="text-[9.5px] text-[var(--text-faint)] uppercase tracking-wide">{t('fields.value')}</span>
            <input type="number" value={rule.value} onChange={(e) => set({ value: Number(e.target.value) })} className={`${inputCls} w-[90px]`} />
          </label>
        </Row>
      )
    case 'allowedValues':
      return <Row><PsetField rule={rule} set={set} /><Field label={t('fields.property')} list="eir-props" value={rule.property} onChange={(v) => set({ property: v })} placeholder="FireRating" /><Field label={t('fields.allowed')} wide value={rule.values.join(', ')} onChange={(v) => set({ values: v.split(',').map((s) => s.trim()).filter(Boolean) })} placeholder="EI30, EI60, EI90" /></Row>
    case 'regex':
      return (
        <Row>
          <label className="flex flex-col gap-0.5">
            <span className="text-[9.5px] text-[var(--text-faint)] uppercase tracking-wide">{t('fields.target')}</span>
            <select value={rule.target ?? 'property'} onChange={(e) => set({ target: e.target.value as 'property' | 'attribute' })} className={`${inputCls} w-[90px]`}>
              <option value="property">property</option>
              <option value="attribute">attribute</option>
            </select>
          </label>
          {(rule.target ?? 'property') === 'property' && <PsetField rule={rule} set={set} />}
          <Field label={(rule.target ?? 'property') === 'attribute' ? t('fields.attribute') : t('fields.property')} list="eir-props" value={rule.property} onChange={(v) => set({ property: v })} placeholder="Reference" />
          <Field label={t('fields.pattern')} wide value={rule.pattern} onChange={(v) => set({ pattern: v })} placeholder={isRoundOn() ? EXAMPLES.pattern : '^[A-Z]{2}-[0-9]+$'} />
          <PatternWords pattern={rule.pattern} />
        </Row>
      )
    case 'classification':
      return <Row><Field label={t('fields.system')} value={rule.system ?? ''} onChange={(v) => set({ system: v || undefined })} placeholder="Uniclass (optional)" /><Field label={t('fields.classValue')} value={rule.value ?? ''} onChange={(v) => set({ value: v || undefined })} placeholder="(optional)" /></Row>
  }
}

/** With the round on, what a pattern is in plain words: "^…$" means nothing to who writes it, and other programs take it literally. */
function PatternWords({ pattern }: { pattern: string }) {
  const { i18n } = useTranslation(), h = (s: string, v?: Record<string, unknown>): string => helpT(i18n.language || 'en', s, v)
  if (!isRoundOn()) return null
  const broken = !!pattern.trim() && patternIs(pattern) === 'broken'
  return <p className={`basis-full m-0 text-[11px] leading-snug [overflow-wrap:anywhere] ${broken ? 'text-[var(--danger)]' : 'text-[var(--text-dim)]'}`}>{broken ? h('This form is not complete. One that works: {{good}}', { good: EXAMPLES.pattern }) : h(entryOf('pattern')!.value!.text)}</p>
}

/**
 * Which elements the rule checks beyond its entity: an optional property
 * condition ("only when Pset_WindowCommon.IsExternal = true") and whether a
 * model without any of them fails (IDS cardinality required vs optional).
 */
export function RuleScope({ rule, set }: { rule: EirRule; set: (patch: Partial<EirRule>) => void }) {
  const { t } = useTranslation('eir')
  const w = rule.where
  return (
    <div className="flex items-end gap-1.5 flex-wrap">
      {w ? (
        <>
          <span className="h-7 flex items-center text-[10.5px] text-[var(--text-faint)]" title={t('where.hint')}>{t('where.label')}</span>
          <Field label={t('fields.propertySet')} list="eir-psets" value={w.pset ?? ''} onChange={(v) => set({ where: { ...w, pset: v || undefined } })} placeholder="(any)" />
          <Field label={t('fields.property')} list="eir-props" value={w.property} onChange={(v) => set({ where: { ...w, property: v } })} placeholder="IsExternal" />
          <Field label={t('fields.equals')} narrow value={w.value} onChange={(v) => set({ where: { ...w, value: v } })} placeholder="true" />
          <button
            onClick={() => set({ where: undefined })}
            title={t('where.remove')}
            aria-label={t('where.remove')}
            className="w-7 h-7 grid place-items-center rounded-md text-[var(--text-faint)] hover:text-[var(--danger)]"
          ><Icons.X size={12} /></button>
        </>
      ) : (
        <button
          onClick={() => set({ where: { property: '', value: '' } })}
          title={t('where.hint')}
          className="h-6 px-1.5 rounded-md text-[10.5px] text-[var(--text-faint)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]"
        >+ {t('where.add')}</button>
      )}
      {rule.type !== 'entityExists' && (
        <label className="ml-auto h-6 flex items-center gap-1 text-[10.5px] text-[var(--text-faint)] cursor-pointer select-none" title={t('optional.hint')}>
          <input type="checkbox" checked={!!rule.optional} onChange={(e) => set({ optional: e.target.checked || undefined })} className="accent-[var(--accent)]" />
          {t('optional.label')}
        </label>
      )}
    </div>
  )
}

export const Row = ({ children }: { children: ReactNode }) => <div className="flex items-end gap-1.5 flex-wrap">{children}</div>

export function PsetField({ rule, set }: { rule: { pset?: string }; set: (patch: Partial<EirRule>) => void }) {
  const { t } = useTranslation('eir')
  return <Field label={t('fields.propertySet')} list="eir-psets" value={rule.pset ?? ''} onChange={(v) => set({ pset: v || undefined } as Partial<EirRule>)} placeholder="(any)" />
}

export function Field({ label, value, onChange, placeholder, wide, narrow, list }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; wide?: boolean; narrow?: boolean; list?: string }) {
  return (
    <label className="flex flex-col gap-0.5">
      <span className="text-[9.5px] text-[var(--text-faint)] uppercase tracking-wide">{label}</span>
      <input value={value} list={list} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={`${inputCls} ${wide ? 'w-[220px]' : narrow ? 'w-[80px]' : 'w-[130px]'}`} />
    </label>
  )
}
