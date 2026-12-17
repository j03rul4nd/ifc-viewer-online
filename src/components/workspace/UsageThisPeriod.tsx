import type { WorkspaceData } from './sample-data'
import { Panel } from './ui'
import { useTx } from './i18n'

/** Where the credits of this period went, by tool. */
export default function UsageThisPeriod({ data }: { data: WorkspaceData }) {
  const tx = useTx()
  // Net of refunds: a job that failed on our side cost nothing.
  const byFeature = new Map<string, number>()
  for (const e of data.ledger.filter((x) => x.kind === 'usage' || x.kind === 'refund')) {
    const k = e.description.split(/ · | failed/)[0]
    byFeature.set(k, (byFeature.get(k) ?? 0) - e.credits)
  }
  const rows = [...byFeature.entries()].filter((r) => r[1] > 0).sort((a, b) => b[1] - a[1])
  const max = Math.max(1, ...rows.map((r) => r[1]))
  return (
    <Panel className="p-4 sm:p-5">
      <p className="text-[12px] text-[var(--text-dim)]">{tx("Credits used, by tool · refunds deducted")}</p>
      {rows.length === 0 ? <p className="mt-2 text-[13px] text-[var(--text-dim)]">{tx("Nothing yet.")}</p> : (
        <ul className="mt-3 space-y-2">
          {rows.map(([k, v]) => (
            <li key={k} className="text-[12.5px]">
              <div className="flex justify-between gap-2"><span className="min-w-0 [overflow-wrap:anywhere]">{tx(k)}</span><span className="tabular-nums text-[var(--text-dim)]">{v}</span></div>
              <div className="mt-1 h-1 rounded-full bg-[var(--surface-2)]"><div className="h-full rounded-full bg-[var(--text-dim)]" style={{ width: `${(v / max) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}
