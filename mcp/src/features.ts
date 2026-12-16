// ─── features.ts ──────────────────────────────────────────────────────────────
// "How do I…?" about the viewer, answered from the same catalogue as its own
// search box (src/lib/command-search), so the two never disagree.

import { COMMANDS, type CommandDef, type CommandId } from '../../src/lib/command-search/commands'
import { buildIndex, search } from '../../src/lib/command-search/match'
import en from '../../src/locales/en/search.json'
import es from '../../src/locales/es/search.json'
import ca from '../../src/locales/ca/search.json'
import de from '../../src/locales/de/search.json'
import fr from '../../src/locales/fr/search.json'
import it from '../../src/locales/it/search.json'
import pt from '../../src/locales/pt/search.json'
import ja from '../../src/locales/ja/search.json'
import zh from '../../src/locales/zh/search.json'
import th from '../../src/locales/th/search.json'
import { SITE, assertPublicUrl } from './links'

type Strings = Record<CommandId, { label: string; desc: string }>
const LANGS: Record<string, Strings> = { en: en.commands, es: es.commands, ca: ca.commands, de: de.commands, fr: fr.commands, it: it.commands, pt: pt.commands, ja: ja.commands, zh: zh.commands, th: th.commands }
const NEEDS = { model: 'a loaded model', selection: 'a selected element', issues: 'a validated model', edits: 'a change to undo' } as const

/** The viewer with its search box open and `query` typed. It waits for the person: a link never runs anything. */
export function findUrl(query: string, models: readonly string[] = [], lang?: string): string {
  const p = new URLSearchParams()
  for (const m of models) p.append('model', assertPublicUrl(m))
  p.set('find', query.slice(0, 200))
  if (lang) p.set('lang', lang)
  return `${SITE}/?${p.toString()}`
}

export function findFeatures(query: string, opts: { lang?: string; models?: string[]; limit?: number } = {}) {
  const lang = opts.lang?.toLowerCase().split('-')[0] ?? 'en'
  const s = LANGS[lang] ?? LANGS.en
  const list = COMMANDS as readonly CommandDef[]
  const index = buildIndex(list.map((c) => ({ item: c, label: s[c.id as CommandId].label, description: s[c.id as CommandId].desc, keywords: `${c.words} ${en.commands[c.id as CommandId].label}` })))
  const hits = query.trim() ? search(index, query).slice(0, opts.limit ?? 5).map((h) => h.item) : [...list]
  return {
    features: hits.map((c) => {
      const t = s[c.id as CommandId]
      return { id: c.id, name: t.label, what: t.desc, group: c.group, needs: c.needs ? NEEDS[c.needs] : null, ...(c.link ? { urlParameter: c.link } : {}) }
    }),
    how: 'In the viewer, press Ctrl+K (Cmd+K on a Mac) or the Search button, type the name and press Enter. Sentences work too: "hide the doors on level 2", "sun at 18:00 on 21 June".',
    // Useful only with something to open: on its own the search waits on the start page.
    ...(opts.models?.length ? { openWithSearch: findUrl(query || hits[0]?.id, opts.models, opts.lang) } : {}),
  }
}
