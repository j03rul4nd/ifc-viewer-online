// The first instant of the workspace: its bar, its menu and the name of the page,
// on its own ground, while the rest arrives. It is in the first piece the browser
// reads, so it brings nothing of the workspace, and its few words with it
// (shell-first.test.ts checks that they are the ones of the menu).

import { useTranslation } from 'react-i18next'
import { LayoutGrid, ListChecks, Settings, Users, Wrench } from 'lucide-react'
import { ProjectSign, RuleSign } from './signs/menu'
import { isOwnWorkspace, isTrusted } from '../../lib/pricing/door'
import { isRoundOn } from '../../lib/workspace/round/flag'
import './kit/ground.css'

/** en, es, ca, fr, de, it, pt, ja, zh, th. */
const LANGS = ['en', 'es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th']
export const PAGES = [
  { id: '', icon: LayoutGrid, said: 'Today|Hoy|Avui|Aujourd’hui|Heute|Oggi|Hoje|今日|今天|วันนี้' },
  { id: 'projects', icon: ProjectSign, said: 'Projects|Proyectos|Projectes|Projets|Projekte|Progetti|Projetos|プロジェクト|项目|โปรเจกต์' },
  { id: 'work', icon: ListChecks, said: 'Work|Trabajo|Feina|Travail|Arbeit|Lavoro|Trabalho|仕事|工作|งาน' },
  { id: 'rules', icon: RuleSign, said: 'Rules|Reglas|Regles|Règles|Regeln|Regole|Regras|ルール|规则|กฎ' },
  { id: 'team', icon: Users, said: 'Team|Equipo|Equip|Équipe|Team|Team|Equipe|チーム|团队|ทีม' },
  { id: 'tools', icon: Wrench, said: 'Tools|Herramientas|Eines|Outils|Werkzeuge|Strumenti|Ferramentas|ツール|工具|เครื่องมือ', low: true },
  { id: 'settings', icon: Settings, said: 'Settings|Ajustes|Ajustos|Paramètres|Einstellungen|Impostazioni|Configurações|設定|设置|การตั้งค่า', low: true },
] as const

/** Which page of the menu an address is of, and nothing for the ones that are not of the menu (an invitation, a meeting). */
export function shellOf(path: string): { id: string; whole: boolean } | null {
  const m = /^\/workspace(?:\/([a-z-]+))?(\/.*)?$/.exec(path.replace(/\/$/, '')), id = m ? m[1] ?? '' : null
  return id !== null && PAGES.some((p) => p.id === id) ? { id, whole: !m![2] } : null
}

/** Who has their own logo there would see our name and our green go away. */
const branded = (): boolean => { try { return /"look":\{[^}]*"workspace":true/.test(localStorage.getItem('ifc-company-brand-v1') ?? '') } catch { return false } }

/** What the company calls it, as it was kept: this piece brings nothing to work it out (../../lib/workspace/theirs/store). */
function called(id: string, lang: string): string {
  try { const w = id === 'projects' ? 'project' : id === 'rules' ? 'rule' : '', said: unknown = w && JSON.parse(localStorage.getItem('ifc:workspace-theirs:v1') ?? '{}').cells?.[`word/${w}/${lang}`]?.[0]?.more; return typeof said === 'string' ? said.charAt(0).toLocaleUpperCase(lang) + said.slice(1) : '' } catch { return '' }
}

export default function Shell() {
  const { i18n } = useTranslation(), at = shellOf(location.pathname), theirs = branded()
  // Whoever may not be let in is not shown a menu that then goes away.
  if (!at || !isRoundOn() || (isOwnWorkspace() && !isTrusted())) return null
  const n = Math.max(0, LANGS.indexOf((i18n?.language || 'en').slice(0, 2))), word = (p: (typeof PAGES)[number]): string => called(p.id, LANGS[n]!) || (p.said.split('|')[n] ?? '')
  const item = (p: (typeof PAGES)[number]): JSX.Element => { const I = p.icon, on = p.id === at.id; return <span key={p.id} className={`flex items-center gap-2.5 h-[34px] px-2.5 rounded-[8px] text-[13px] ${on ? 'bg-[var(--chosen)] font-medium' : 'text-[var(--text-dim)]'}`}><I aria-hidden size={16} strokeWidth={on ? 2.1 : 1.7} className={on && !theirs ? 'text-[var(--accent-text)]' : ''} />{word(p)}</span> }
  return (
    <div data-kit="" aria-busy="true" data-testid="first-shell" className="min-h-[100dvh] bg-[var(--bg)] text-[var(--text)]">
      <div className="flex items-center px-4 sm:px-6 h-12 box-content border-b border-[var(--border)] pt-[env(safe-area-inset-top)] text-[13px] font-semibold">{theirs ? '' : 'IFC Viewer Online'}</div>
      <div className="flex max-w-[1280px] mx-auto">
        <div aria-hidden className="hidden lg:flex flex-col gap-0.5 w-[228px] shrink-0 h-[calc(100dvh-49px)] py-5 px-3">{PAGES.filter((p) => !('low' in p)).map(item)}<span className="mt-auto" />{PAGES.filter((p) => 'low' in p).map(item)}</div>
        <div aria-hidden className="hidden md:block lg:hidden w-[92px] shrink-0" />
        <div className="flex-1 min-w-0 px-4 sm:px-6 py-5">{at.whole && <h1 className="text-[20px] font-semibold tracking-[-0.015em]">{word(PAGES.find((p) => p.id === at.id)!)}</h1>}</div>
      </div>
    </div>
  )
}
