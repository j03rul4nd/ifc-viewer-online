// ─── DashboardNav ─────────────────────────────────────────────────────────────
// Moving around the account. Computer: a labelled sidebar on the left, with where
// you are first, tools next, and leaving at the bottom. Phone: the same places as a
// bar at the bottom, within reach of the thumb, four at most; the rest is in Settings
// and in the site menu. Rules: docs/SITE_NAVIGATION.md.

import type { ComponentType } from 'react'
import { useTranslation } from 'react-i18next'
import { Box, CreditCard, LayoutGrid, LifeBuoy, LogOut, Settings, ShieldCheck, UserRound } from 'lucide-react'
import { NAV_COPY, asNavLang, siteNav } from '../../lib/site-nav/site-nav'
import { helpPath } from '../../lib/help-paths'

export type DashboardTab = 'overview' | 'settings'
type Icon = ComponentType<{ size?: number; className?: string; 'aria-hidden'?: boolean }>

interface Props {
  tab: DashboardTab
  onTab: (t: DashboardTab) => void
  email: string | null
  planLabel: string
  isAdmin?: boolean
  onViewer: () => void
  onNavigate: (path: string) => void
  onSignOut: () => void
}

const focus = 'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent)]'
const rowClass = (on: boolean) => `w-full flex items-center gap-2.5 min-h-[40px] px-3 rounded-lg text-left text-[14px] active:scale-[.985] motion-reduce:active:scale-100 no-underline cursor-pointer transition-[color,background-color,transform] duration-150 ${focus} ${on ? 'bg-[var(--surface-2)] text-[var(--text)] font-semibold' : 'text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]'}`

export default function DashboardNav({ tab, onTab, email, planLabel, isAdmin, onViewer, onNavigate, onSignOut }: Props) {
  const { t, i18n } = useTranslation('pro')
  const lang = asNavLang(i18n.language), c = NAV_COPY[lang]

  const Row = ({ icon: I, label, on = false, onClick, href }: { icon: Icon; label: string; on?: boolean; onClick?: () => void; href?: string }) => (
    <li>
      {href
        ? <a href={href} className={rowClass(on)}><I size={17} aria-hidden className="shrink-0" />{label}</a>
        : <button type="button" onClick={onClick} aria-current={on ? 'page' : undefined} className={rowClass(on)}><I size={17} aria-hidden className="shrink-0" />{label}</button>}
    </li>
  )
  const Tab = ({ icon: I, label, on = false, onClick }: { icon: Icon; label: string; on?: boolean; onClick: () => void }) => (
    <button type="button" onClick={onClick} aria-current={on ? 'page' : undefined}
      className={`min-w-0 flex-1 flex flex-col items-center justify-center gap-1 px-1 text-[12px] cursor-pointer ${focus} ${on ? 'text-[var(--dash-link)] font-semibold' : 'text-[var(--text-dim)]'}`}>
      <I size={20} aria-hidden /><span className="max-w-full truncate">{label}</span>
    </button>
  )

  return (
    <>
      <nav aria-label={t('dash.navAria')} className="hidden md:flex flex-col sticky top-[88px] self-start h-[calc(100dvh-112px)] overflow-y-auto">
        <ul className="flex flex-col gap-0.5">
          <Row icon={LayoutGrid} label={t('dash.tabs.overview')} on={tab === 'overview'} onClick={() => onTab('overview')} />
          <Row icon={Box} label={t('dash.openViewer')} onClick={onViewer} />
          <Row icon={Settings} label={t('dash.tabs.settings')} on={tab === 'settings'} onClick={() => onTab('settings')} />
        </ul>
        <ul className="flex flex-col gap-0.5 mt-3 pt-3 border-t border-[var(--border)]">
          <Row icon={CreditCard} label={c.pricing} href={siteNav(lang).pricing.href} />
          <Row icon={LifeBuoy} label={c.help} href={helpPath(null, lang)} />
          {isAdmin && <Row icon={ShieldCheck} label={t('dash.admin')} onClick={() => onNavigate('/admin')} />}
        </ul>
        <div className="mt-auto pt-3 border-t border-[var(--border)]">
          <p className="px-3 pb-1.5 text-[13px] leading-snug text-[var(--text-dim)]">
            {email && <span className="block truncate" title={email}>{email}</span>}{planLabel}
          </p>
          <ul className="flex flex-col gap-0.5">
            <Row icon={UserRound} label={c.profile} onClick={() => onNavigate('/account')} />
            <Row icon={LogOut} label={t('signOut')} onClick={onSignOut} />
          </ul>
        </div>
      </nav>

      <nav aria-label={t('dash.navAria')} className="md:hidden fixed inset-x-0 bottom-0 z-20 border-t border-[var(--border)] bg-[var(--bg)] pb-[env(safe-area-inset-bottom)]">
        <div className="flex h-[60px]">
          <Tab icon={LayoutGrid} label={t('dash.tabs.overview')} on={tab === 'overview'} onClick={() => onTab('overview')} />
          <Tab icon={Box} label={c.viewer} onClick={onViewer} />
          <Tab icon={Settings} label={t('dash.tabs.settings')} on={tab === 'settings'} onClick={() => onTab('settings')} />
          <Tab icon={UserRound} label={c.profile} onClick={() => onNavigate('/account')} />
        </div>
      </nav>
    </>
  )
}
