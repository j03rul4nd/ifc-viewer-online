// "Draw as pipes" and "draw as pits": which fields of the record hold the size and
// the levels. The names are guessed when it is switched on; the person corrects them.

import React from 'react'
import type { FieldSchema } from '../lib/twin/flatten-props'
import type { LineStyle, PointStyle } from '../lib/layers/style-groups'
import { guessShaft, guessTube, type FieldSample } from '../lib/layers/pipes'
import { lookUnder } from '../lib/layers/look-under'

type T = (k: string, o?: Record<string, unknown>) => string
const row = 'flex items-center gap-1.5 text-[10px] text-[var(--text-dim)]'
const sel = 'min-w-0 px-1.5 py-1 max-md:py-2 rounded-[6px] text-[10px] max-md:text-[12px] bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text)] focus:outline-none focus:border-[var(--accent)]'
const UNITS = [['mm', 0.001], ['cm', 0.01], ['m', 1]] as const

const samplesOf = (schema: FieldSchema[]): FieldSample[] => schema.map((s) => {
  const values = s.examples.map((e) => Number(e.replace(',', '.'))).filter(Number.isFinite)
  return { field: s.field, numeric: s.type === 'number' || (values.length > 0 && values.length === s.examples.length), values }
})

function Pick({ label, value, fields, onChange, t, children }: {
  label: string; value: string | null; fields: FieldSample[]; onChange: (f: string | null) => void; t: T; children?: React.ReactNode
}) {
  return (
    <label className={row}>
      <span className="w-20 shrink-0">{label}</span>
      <select className={`${sel} flex-1`} value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">{t('look.noField')}</option>
        {/* A scene may name a field this sample of the data does not carry. */}
        {value && !fields.some((f) => f.field === value) && <option value={value}>{value}</option>}
        {fields.filter((f) => f.numeric).map((f) => <option key={f.field} value={f.field}>{f.field}</option>)}
      </select>
      {children}
    </label>
  )
}

function Unit({ value, onChange, t }: { value: number; onChange: (m: number) => void; t: T }) {
  return (
    <select className={`${sel} w-14 shrink-0`} aria-label={t('look.unit')} title={t('look.unit')} value={value} onChange={(e) => onChange(Number(e.target.value))}>
      {UNITS.map(([n, m]) => <option key={n} value={m}>{n}</option>)}
    </select>
  )
}

export function PipeLook({ line, schema, onChange, t }: { line: LineStyle; schema: FieldSchema[]; onChange: (l: LineStyle) => void; t: T }) {
  const fields = samplesOf(schema), tube = line.tube
  if (!tube && !fields.some((f) => f.numeric)) return null
  return (
    <>
      <label className={row} title={t('look.asPipeHint')}>
        <input type="checkbox" checked={!!tube} onChange={(e) => {
          const tube = e.target.checked ? guessTube(fields) : undefined
          onChange({ ...line, tube })
          if (tube?.startField || tube?.endField) lookUnder()
        }} />
        {t('look.asPipe')}
      </label>
      {tube && (
        <div className="flex flex-col gap-1 pl-4">
          <Pick label={t('look.diameter')} value={tube.widthField} fields={fields} t={t} onChange={(widthField) => onChange({ ...line, tube: { ...tube, widthField } })}>
            <Unit value={tube.unitM} t={t} onChange={(unitM) => onChange({ ...line, tube: { ...tube, unitM } })} />
          </Pick>
          <Pick label={t('look.levelStart')} value={tube.startField} fields={fields} t={t} onChange={(startField) => onChange({ ...line, tube: { ...tube, startField } })} />
          <Pick label={t('look.levelEnd')} value={tube.endField} fields={fields} t={t} onChange={(endField) => onChange({ ...line, tube: { ...tube, endField } })} />
          <p className="text-[10px] text-[var(--text-dim)] leading-snug">{t('look.asPipeHint')}</p>
        </div>
      )}
    </>
  )
}

export function PitLook({ point, schema, onChange, t }: { point: PointStyle; schema: FieldSchema[]; onChange: (p: PointStyle) => void; t: T }) {
  const fields = samplesOf(schema), shaft = point.shaft
  if (!shaft && !fields.some((f) => f.numeric)) return null
  return (
    <>
      <label className={row} title={t('look.asPitHint')}>
        <input type="checkbox" checked={!!shaft} onChange={(e) => {
          const shaft = e.target.checked ? guessShaft(fields) : undefined
          onChange({ ...point, shaft })
          if (shaft?.topField || shaft?.depthField) lookUnder()
        }} />
        {t('look.asPit')}
      </label>
      {shaft && (
        <div className="flex flex-col gap-1 pl-4">
          <Pick label={t('look.pitWidth')} value={shaft.widthField} fields={fields} t={t} onChange={(widthField) => onChange({ ...point, shaft: { ...shaft, widthField } })}>
            <Unit value={shaft.unitM} t={t} onChange={(unitM) => onChange({ ...point, shaft: { ...shaft, unitM } })} />
          </Pick>
          <Pick label={t('look.pitDepth')} value={shaft.depthField} fields={fields} t={t} onChange={(depthField) => onChange({ ...point, shaft: { ...shaft, depthField } })} />
          <Pick label={t('look.pitTop')} value={shaft.topField} fields={fields} t={t} onChange={(topField) => onChange({ ...point, shaft: { ...shaft, topField } })} />
          <p className="text-[10px] text-[var(--text-dim)] leading-snug">{t('look.asPitHint')}</p>
        </div>
      )}
    </>
  )
}
