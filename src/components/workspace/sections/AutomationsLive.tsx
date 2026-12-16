// Automations on a real workspace: what ran, how files arrive, and the rules.
// The minimum score lives in Quality and the webhooks in Integrations; this
// screen points there instead of editing the same thing twice.
import type { SectionProps } from '../registry'
import { Head, Panel, Quiet, Tabs, useSubTab } from '../ui'
import { useTx } from '../i18n'
import ApiChecks from './ApiChecks'
import ApiConnect from './ApiConnect'
import ApiKeys from './ApiKeys'
import Automations from './Automations'

const TABS = [{ id: 'checks', label: 'Checks' }, { id: 'rules', label: 'Rules' }, { id: 'connect', label: 'Connect' }] as const

export default function AutomationsLive(props: SectionProps) {
  const tx = useTx()
  const [tab, setTab] = useSubTab<(typeof TABS)[number]['id']>('automations', TABS)
  const labels = { checks: tx('Checks'), rules: tx('Rules'), connect: tx('Connect') }
  return (
    <>
      <Head title={tx('Automations')} sub={tx('Every file is checked when it arrives, and your rules decide what happens next.')} />
      <Tabs tabs={TABS.map((t) => ({ id: t.id, label: labels[t.id] }))} value={tab} onChange={setTab} label={tx('Automations')} />
      {tab === 'checks' && <ApiChecks />}
      {tab === 'rules' && <Automations {...props} embedded />}
      {tab === 'connect' && <><ApiConnect /><ApiKeys /></>}
      <Panel className="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
        <p className="flex-1 m-0 text-[13px] text-[var(--text-dim)]">{tx('The minimum score is set in Quality. Alerts to Teams, Slack or your own system are set in Integrations.')}</p>
        <div className="flex gap-2"><Quiet onClick={() => props.actions.go('quality')}>{tx('Quality')}</Quiet><Quiet onClick={() => props.actions.go('integrations')}>{tx('Integrations')}</Quiet></div>
      </Panel>
    </>
  )
}
