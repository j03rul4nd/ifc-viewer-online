// ─── Workspace sections ───────────────────────────────────────────────────────
// The one list a new paid screen is added to: its URL segment, label, icon,
// the plan it needs and the component. Navigation (sidebar, tablet rail and
// phone tab bar), routing and plan gating all read from here, so shipping a
// feature is one entry plus its component — nothing else changes.

import type { ComponentType } from 'react'
import type { LucideIcon } from 'lucide-react'
import { ProjectSign, RuleSign } from './signs/menu'
import { LayoutGrid, FolderKanban, Cpu, BadgeCheck, CreditCard, Users, Settings as SettingsIcon, ShieldCheck, LifeBuoy, Clapperboard, Plug, ListTodo, ShieldHalf, Inbox, Blocks, Code2, Sparkles, Boxes, TrendingUp, Workflow, Send, ListChecks, ClipboardCheck, Route, FolderOpen, FolderSearch, Globe, CircleCheck, Wrench } from 'lucide-react'
import type { WorkspaceData, TicketKind } from './sample-data'
import type { CheckoutItem } from '../../lib/pricing/checkout'
import { isRoundOn } from '../../lib/workspace/round/flag'
import { page } from './page'
import Overview from './sections/Overview'
import Projects from './sections/Projects'
import Jobs from './sections/Jobs'
import Certificates from './sections/Certificates'
import Billing from './sections/Billing'
import Team from './sections/Team'
import Settings from './sections/Settings'
import Privacy from './sections/Privacy'
import Support from './sections/Support'
import Scenes from './sections/Scenes'
import DataSources from './sections/DataSources'
import Issues from './sections/IssuesHome'
import Quality from './sections/Quality'
import Reception from './sections/Reception'
import Integrations from './sections/Integrations'
import Api from './sections/Api'
import Ai from './sections/Ai'
import Middleware from './sections/Middleware'
import Automations from './sections/team/TeamAutomations'
import Value from './sections/Value'
import ClientMail from './sections/mail/ClientMail'
import Rules from './sections/rules/RulesStudio'
import DeliveryQa from './sections/DeliveryQa'
import Workflows from './sections/Workflows'
import Files from './sections/Files'
import ClientPages from './sections/ClientPages'
import WorkBoard from './sections/Work'

export type SectionId = 'overview' | 'delivery' | 'projects' | 'jobs' | 'certificates' | 'team' | 'billing' | 'settings' | 'privacy' | 'support' | 'scenes' | 'data'
  | 'issues' | 'quality' | 'reception' | 'integrations' | 'api' | 'ai' | 'middleware' | 'automations' | 'value' | 'mail' | 'rules' | 'workflows' | 'files' | 'pages' | 'work' | 'tools'

/** Plans in rank order; 'team' is the internal id of the plan sold as Project (lib/pricing/catalog.ts). a section is open to its plan and every plan above. */
export const PLAN_RANK = { pro: 1, team: 2 } as const
export type PaidPlan = keyof typeof PLAN_RANK

export interface SectionActions {
  go: (s: SectionId) => void
  newJob: () => void
  topUp: () => void
  buy: (item: CheckoutItem) => void
  /** Opens the contact form; `ref` names the job, project or certificate it is about. */
  contact: (kind: TicketKind, ref?: string) => void
  openProject: (id: string) => void
  /** Starts a guided tour by id (lib/workspace-tours), navigating to its page first. */
  tour: (id: string) => void
}

export interface SectionProps { data: WorkspaceData; actions: SectionActions }

/** The sidebar, in order: what a small firm opens every week. Everything else
 *  stays one click away under "More sections" and in search (Ctrl+K). */
export const MAIN_NAV: readonly SectionId[] = ['overview', 'projects', 'files', 'scenes', 'work', 'pages', 'delivery']
/** Phone tab bar: the first four, then "More". */
export const PHONE_TABS: readonly SectionId[] = ['overview', 'projects', 'files', 'work']

/** With La Ronda on, the menu is five places (docs/CLEAN_WORKSPACE.md). The rest is in
 *  Tools, in the search and where it is needed (sections/round/SectionLinks). */
export const ROUND_NAV: readonly SectionId[] = ['overview', 'projects', 'work', 'rules', 'team']
/** They still show made-up data next to the person's own: with the round on they go last, and it is said. */
export const SAMPLE_ONLY: ReadonlySet<SectionId> = new Set<SectionId>(['reception', 'automations', 'mail', 'middleware', 'api', 'ai', 'integrations'])
/** Next to real work they lead to a preview or to another page of the menu: not in it until the server does what they say. Their address, and what was kept in them, are still there. */
export const NOT_YET: ReadonlySet<SectionId> = new Set<SectionId>(['pages', 'delivery', 'data', 'workflows'])

/** Sidebar headings, in order. 'home' has no heading. */
export type AreaId = 'home' | 'quality' | 'models' | 'team' | 'connect'
export const AREAS: Array<{ id: AreaId; label: string }> = [
  { id: 'home', label: '' },
  { id: 'quality', label: 'Quality & delivery' },
  { id: 'models', label: 'Models & files' },
  { id: 'team', label: 'Team' },
  { id: 'connect', label: 'Connections' },
]

export interface SectionDef {
  id: SectionId
  label: string
  /** Shorter label for the phone tab bar. */
  short?: string
  icon: LucideIcon
  requires: PaidPlan
  /** Kept out of the phone tab bar (reached from "More"). */
  secondary?: boolean
  /** 'account' sections sit apart, at the bottom of the nav and in the account menu. */
  group?: 'work' | 'account'
  /** Where it sits in the sidebar: work sections are listed under these headings, in AREAS order. */
  area?: AreaId
  /** One line shown to plans that can't open it yet: what they would get. */
  pitch?: string
  /** Designed but not built: the nav marks it "Soon" and the screen says so (lib/plans/features). */
  soon?: boolean
  Component: ComponentType<SectionProps>
}

/** Set when FEATURE_MAIL_SEND is on in the API (docs/GO_LIVE_CHECKLIST.md): takes "Soon" off. */
const CLIENT_MAIL_OPEN = import.meta.env.VITE_FEATURE_CLIENT_MAIL === 'true'
const AUTOMATIONS_OPEN = import.meta.env.VITE_FEATURE_AUTOMATIONS === 'true'
const API_OPEN = import.meta.env.VITE_FEATURE_API === 'true'

export const SECTIONS: SectionDef[] = [
  { id: 'overview', area: 'home', label: 'Overview', short: 'Home', icon: LayoutGrid, requires: 'pro', Component: Overview },
  { id: 'work', area: 'home', label: 'Tasks', icon: CircleCheck, requires: 'pro', Component: WorkBoard },
  { id: 'workflows', area: 'home', label: 'Workflows', short: 'Flows', icon: Route, requires: 'pro', secondary: true, Component: Workflows },
  { id: 'delivery', area: 'quality', label: 'Delivery & QA', short: 'QA', icon: ClipboardCheck, requires: 'pro', Component: DeliveryQa },
  { id: 'quality', area: 'quality', label: 'Quality gate', short: 'Quality', icon: ShieldHalf, requires: 'team', secondary: true, pitch: 'Validate every upload with your house standard and publish only what passes.', Component: Quality },
  { id: 'rules', area: 'quality', label: 'Rules', icon: ListChecks, requires: 'pro', secondary: true, soon: true, pitch: 'Write, test and govern your own rules, exported as IDS 1.0.', Component: Rules },
  { id: 'issues', area: 'quality', label: 'Issues', icon: ListTodo, requires: 'team', secondary: true, soon: true, pitch: 'BCF issues for the whole team, assigned and tracked, with reviewers and guests free.', Component: Issues },
  { id: 'reception', area: 'quality', label: 'Reception', icon: Inbox, requires: 'team', secondary: true, pitch: 'Receive supplier models that already meet your requirements, and see who delivers well.', Component: Reception },
  { id: 'projects', area: 'models', label: 'Projects', icon: FolderKanban, requires: 'pro', Component: Projects },
  { id: 'files', area: 'models', label: 'Files', icon: FolderOpen, requires: 'pro', Component: Files },
  { id: 'jobs', area: 'models', label: 'Cloud jobs', short: 'Jobs', icon: Cpu, requires: 'pro', Component: Jobs },
  { id: 'certificates', area: 'models', label: 'Certificates', short: 'Certs', icon: BadgeCheck, requires: 'pro', secondary: true, Component: Certificates },
  { id: 'scenes', area: 'models', label: 'Scenes', icon: Clapperboard, requires: 'pro', secondary: true, Component: Scenes },
  { id: 'data', area: 'models', label: 'Data sources', short: 'Data', icon: Plug, requires: 'pro', secondary: true, Component: DataSources },
  { id: 'team', area: 'team', label: 'Team', icon: Users, requires: 'team', secondary: true, pitch: 'Share projects, credits and certificates with your studio — one bill, a login per person.', Component: Team },
  { id: 'automations', area: 'team', label: 'Automations', icon: Workflow, requires: 'team', secondary: true, soon: !AUTOMATIONS_OPEN, pitch: 'The routine checks and chasing of a BIM coordinator, done every time, by rules you own.', Component: Automations },
  { id: 'mail', area: 'team', label: 'Client updates', short: 'Updates', icon: Send, requires: 'pro', secondary: true, soon: !CLIENT_MAIL_OPEN, pitch: 'Keep clients up to date with real project data: Health Score, accepted models, closed issues and milestones.', Component: ClientMail },
  { id: 'pages', area: 'team', label: 'Client pages', short: 'Pages', icon: Globe, requires: 'team', secondary: true, pitch: 'Branded pages for your clients: your logo and colours, the models, certificates and delivery status you choose.', Component: ClientPages },
  { id: 'value', area: 'team', label: 'Value report', short: 'Value', icon: TrendingUp, requires: 'team', secondary: true, soon: true, pitch: 'Hours and money saved, on measured counts, ready for the board.', Component: Value },
  { id: 'integrations', area: 'connect', label: 'Integrations', icon: Blocks, requires: 'pro', secondary: true, Component: Integrations },
  { id: 'api', area: 'connect', label: 'API', icon: Code2, requires: 'pro', secondary: true, soon: !API_OPEN, Component: Api },
  { id: 'middleware', area: 'connect', label: 'Middleware', icon: Boxes, requires: 'team', secondary: true, soon: true, pitch: 'Verified containers that feed the twin from your data. By agreement with our team.', Component: Middleware },
  { id: 'ai', area: 'connect', label: 'AI credits', short: 'AI', icon: Sparkles, requires: 'pro', secondary: true, soon: true, Component: Ai },
  { id: 'billing', label: 'Credits & billing', short: 'Billing', icon: CreditCard, requires: 'pro', group: 'account', Component: Billing },
  { id: 'settings', label: 'Settings', icon: SettingsIcon, requires: 'pro', secondary: true, group: 'account', Component: Settings },
  { id: 'privacy', label: 'Privacy & data', icon: ShieldCheck, requires: 'pro', secondary: true, group: 'account', Component: Privacy },
  { id: 'support', label: 'Help & support', short: 'Help', icon: LifeBuoy, requires: 'pro', secondary: true, group: 'account', Component: Support },
]

/** Only with La Ronda on: everything that is not in the menu, by what it is for (./tools). Not one of SECTIONS, so with the round off there is no such page. */
export const TOOLS: SectionDef = { id: 'tools', label: 'Tools', icon: Wrench, requires: 'pro', Component: page(() => import('./tools/ToolsPage')) }

/** Every section the person may see, in the one place of the menu it has. Together they are all of them. */
export function menuOf(visible: readonly SectionDef[], round: boolean): { main: SectionDef[]; tabs: SectionDef[]; others: SectionDef[]; account: SectionDef[] } {
  const nav = round ? ROUND_NAV : MAIN_NAV, pick = (ids: readonly SectionId[]): SectionDef[] => ids.flatMap((id) => visible.filter((s) => s.id === id))
  return {
    main: pick(nav), tabs: pick(round ? ROUND_NAV : PHONE_TABS),
    // What the sidebar folds away, what is built before what is still coming.
    others: AREAS.flatMap((a) => visible.filter((s) => s.group !== 'account' && !nav.includes(s.id) && (s.area ?? 'home') === a.id)).sort((a, b) => Number(!!a.soon) - Number(!!b.soon)),
    account: visible.filter((s) => s.group === 'account'),
  }
}
/** The signs of the menu are the ones of the things (./signs). */
const signed = (s: SectionDef): SectionDef => (s.id === 'projects' ? { ...s, icon: ProjectSign } : s.id === 'work' ? { ...s, icon: ListChecks } : s.id === 'rules' ? { ...s, icon: RuleSign } : s)
/** The first screen is a list of what to do today, and the tasks are where all the work is. The value report says no hours or money saved: nobody has measured them. */
export const forRound = (s: SectionDef): SectionDef => signed(s.id === 'overview' ? { ...s, label: 'Today', short: 'Today' } : s.id === 'work' ? { ...s, label: 'Work' } : s.id === 'value' ? { ...s, soon: false, pitch: undefined } : s.id === 'issues' || s.id === 'rules' ? { ...s, soon: false } : s)

/** With the person's own work: a page that cannot do its job yet says what it does, or is not in the menu (its address still opens). The ones with made-up data neither, until the server answers them (`live`). */
export const forOwn = (s: SectionDef, certificates: boolean, live = false): SectionDef[] => (!live && (SAMPLE_ONLY.has(s.id) || NOT_YET.has(s.id)) ? [] : s.id === 'jobs' ? [{ ...s, label: 'Check a folder', short: undefined, icon: FolderSearch }] : s.id === 'certificates' && !certificates ? [] : [s])

/** What the search finds: also what is not in Tools yet, and it says that it is to come. */
export const forSearch = (visible: readonly SectionDef[], all: readonly SectionDef[]): SectionDef[] => [...visible, TOOLS, ...all.filter((s) => !visible.some((v) => v.id === s.id)).map((s) => ({ ...forRound(s), soon: SAMPLE_ONLY.has(s.id) || NOT_YET.has(s.id) }))]

export function canUse(plan: PaidPlan, s: SectionDef): boolean {
  return PLAN_RANK[plan] >= PLAN_RANK[s.requires]
}

export function sectionFromPath(pathname: string): SectionId {
  const seg = pathname.split('/workspace')[1]?.replace(/^\/+/, '').split('/')[0]
  if (seg === TOOLS.id && isRoundOn()) return TOOLS.id
  // The meeting is of the work, and a link is of nothing until it is opened (./links/LinkDoor).
  if (seg === 'meeting' && isRoundOn()) return 'work'
  // The review of a version has its own address (sections/round/review), inside the projects.
  return SECTIONS.find((s) => s.id === seg)?.id ?? (seg === 'round' && isRoundOn() ? 'projects' : 'overview')
}
