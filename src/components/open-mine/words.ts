// What could not be put, in one line, and the name of what a rule says.

import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { ELEMENT_KINDS } from '../../lib/command-search/ifc-words'
import { ifcClassNameFromUpper } from '../../lib/ifc-class-names'
import { classOf } from '../../lib/open-mine/see'
import type { Told } from '../../lib/open-mine/state'
import { many, useA } from './strings'

/** «Muros», or IfcXxx when people have no word for it. */
export function useClassName(): (cls: string) => string {
  const { t } = useTranslation('search')
  return useMemo(() => (cls) => {
    const c = classOf(cls), k = ELEMENT_KINDS.find((x) => x.classes[0] === c)
    return k ? t(`kinds.${k.id}` as never) as string : ifcClassNameFromUpper(c) ?? c
  }, [t])
}
export function useTold(): (x: Told) => string {
  const a = useA(), name = useClassName(), { t } = useTranslation('layers')
  return useMemo(() => (x) => {
    switch (x.k) {
      case 'rule': {
        const r = x.rule, said = r.class && name(r.class), cls = said && a.lang !== 'de' && !said.startsWith('Ifc') ? said.toLocaleLowerCase(a.lang) : said
        if (r.layer) return a('The layer {{name}} is not in this model.', { name: r.layer })
        if (r.system) return a('The system {{name}} is not in this model.', { name: r.system })
        if (r.classification) return a('The classification {{name}} is not in this model.', { name: r.classification })
        if (r.property) return a('The property {{name}} is not in this model.', { name: `${r.property.name} = ${r.property.value}` })
        if (r.storey && !cls) return a('The storey {{name}} is not in this model.', { name: r.storey })
        return a('This model has no {{name}}.', { name: r.storey ? `${cls} (${r.storey})` : cls })
      }
      case 'lost': return many(a('{{n}} element is not in this model./{{n}} elements are not in this model.'), x.n, a.lang)
      case 'unread': return a('What is hidden in {{name}} could not be read.', { name: x.model })
      case 'model': return a('{{name}} is not here. The scene opens without it.', { name: x.name })
      case 'key': return x.of === 'map' ? a('The map was from your own source. Choose it in {{where}}.', { where: a('Map') }) : a('The key of {{name}} is not here. Put it in {{where}}.', { name: x.name, where: x.of === 'layer' ? t('title') : t('devices.title') })
      case 'map': return x.declined ? a('Without the map, as you chose.') : a('The map could not be opened.')
      case 'data': return a('Without its live data, as you chose.')
      case 'aside': return many(a('{{n}} model is hidden: it is not of this scene./{{n}} models are hidden: they are not of this scene.'), x.n, a.lang)
    }
  }, [a, name, t])
}
export const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]'
export const quiet = `inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[34px] px-3 rounded-[8px] border border-[var(--border)] text-[13px] hover:bg-[var(--surface-2)] disabled:opacity-50 ${ring}`
export const strong = `inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-4 rounded-[9px] bg-[var(--accent)] text-[var(--accent-contrast)] text-[13.5px] font-medium hover:brightness-95 disabled:opacity-50 ${ring}`
export const field = `w-full h-[44px] sm:h-[36px] px-2.5 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-[14px] text-[var(--text)] ${ring}`
