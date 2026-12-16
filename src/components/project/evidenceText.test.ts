import i18next from 'i18next'
import { describe, expect, it } from 'vitest'
import ca from '../../locales/ca/project.json'
import de from '../../locales/de/project.json'
import en from '../../locales/en/project.json'
import es from '../../locales/es/project.json'
import fr from '../../locales/fr/project.json'
import it_ from '../../locales/it/project.json'
import ja from '../../locales/ja/project.json'
import pt from '../../locales/pt/project.json'
import th from '../../locales/th/project.json'
import zh from '../../locales/zh/project.json'
import { evidenceText, type EvT } from './evidenceText'

const LOCALES: Record<string, unknown> = { ca, de, en, es, fr, it: it_, ja, pt, th, zh }

async function tFor(lng: string, res: unknown): Promise<EvT> {
  const i = i18next.createInstance()
  await i.init({ lng, resources: { [lng]: { project: res as Record<string, unknown> } }, defaultNS: 'project', interpolation: { escapeValue: false } })
  return (k, o) => i.t(k, o as never) as unknown as string
}

describe('evidenceText', () => {
  it('renders function evidence in Spanish', async () => {
    const t = await tFor('es', es)
    expect(evidenceText({ signal: 'signature', weight: 3, detail: 'f.ifc: spaces:29/60', code: 'sig.spaces', params: { hits: 29, total: 60, file: 'f.ifc' } }, t))
      .toBe('f.ifc: 29 de 60 espacios con nombre coinciden')
    expect(evidenceText({ signal: 'signature', weight: 3, detail: 'x', code: 'sig.name', params: { name: 'Hotel Vela', file: 'a.ifc' } }, t)).toBe('a.ifc: nombre «Hotel Vela»')
    expect(evidenceText({ signal: 'signature', weight: 3, detail: 'x', code: 'sig.class', params: { name: 'IfcPile', not: 1 } }, t)).toBe('en contra: clase IfcPile')
  })

  it('renders discipline and relation evidence in Spanish', async () => {
    const t = await tFor('es', es)
    expect(evidenceText({ signal: 'fileRole', weight: 4, detail: 'architecture: role code "A" in file name', code: 'fileRole', params: { role: 'A', discipline: 'architecture' } }, t))
      .toBe('Arquitectura: código de rol «A» en el nombre del archivo')
    expect(evidenceText({ signal: 'projectName', weight: 2, detail: 'x', code: 'share', params: { signal: 'projectName', value: 'hotel vela' } }, t))
      .toBe('todos los modelos comparten el nombre del proyecto «hotel vela»')
  })

  it('falls back to detail without a code', async () => {
    const t = await tFor('en', en)
    expect(evidenceText({ signal: 'grid', weight: 1, detail: 'grid origin Δ 2 m' }, t)).toBe('grid origin Δ 2 m')
  })

  it('every locale has the same ev keys as en', () => {
    const keys = (o: unknown, p = ''): string[] => Object.entries(o as Record<string, unknown>)
      .flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, `${p}${k}.`) : [`${p}${k}`]))
    const want = keys((en as Record<string, unknown>).ev).sort()
    expect(want.length).toBeGreaterThan(30)
    for (const [l, j] of Object.entries(LOCALES)) expect(keys((j as Record<string, unknown>).ev).sort(), l).toEqual(want)
  })
})
