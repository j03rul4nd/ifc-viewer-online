// How a file gets here without anyone opening the app: a shared folder, a
// pipeline or the customer's own code. All three use public/cli/ifc-validate.mjs
// or the same four calls it makes.
import { useState } from 'react'
import { paidApiBase } from '../../../lib/cloud/paid-client'
import { Field, Panel, Quiet, SectionLabel, Tabs, inputClass } from '../ui'
import { useTx } from '../i18n'

export type ConnectKind = 'folder' | 'ci' | 'api'

/** Ready to paste, with this server's address. Never contains a key. */
export function connectSnippet(kind: ConnectKind, api: string, site: string, min: string): string {
  const flag = min ? ` --min ${min}` : ''
  const script = `${site}/cli/ifc-validate.mjs`
  if (kind === 'folder') return `curl -fsSLO ${script}
export IFC_API_URL=${api}
export IFC_API_KEY=ifck_…
node ifc-validate.mjs /path/to/04_Shared --watch${flag}`
  if (kind === 'ci') return `- name: Check the IFC models
  env:
    IFC_API_URL: ${api}
    IFC_API_KEY: \${{ secrets.IFC_API_KEY }}
  run: |
    curl -fsSLO ${script}
    node ifc-validate.mjs models/${flag}`
  const auth = `-H "Authorization: Bearer $IFC_API_KEY"`
  return `# 1. Declare the file
curl -X POST ${api}/v1/validations ${auth} \\
  -H "Content-Type: application/json" \\
  -d "{\\"file_name\\":\\"model.ifc\\",\\"file_hash\\":\\"$(sha256sum model.ifc | cut -d' ' -f1)\\",\\"size_bytes\\":$(stat -c%s model.ifc)}"

# 2. Upload it to the address in the answer (upload.url), without the key
curl -T model.ifc "<upload.url>"

# 3. Start, then ask for the result
curl -X POST ${api}/v1/validations/<id>/start ${auth}
curl ${api}/v1/validations/<id> ${auth}`
}

export default function ApiConnect({ first = 'folder' }: { first?: ConnectKind }) {
  const tx = useTx()
  const [kind, setKind] = useState<ConnectKind>(first)
  const [min, setMin] = useState('')
  const [copied, setCopied] = useState(false)
  const tabs = [{ id: 'folder' as const, label: tx('Shared folder') }, { id: 'ci' as const, label: tx('Pipeline') }, { id: 'api' as const, label: tx('Your own code') }]
  const about = {
    folder: tx('Run this on a computer that sees the folder, with Node 20 or later. It sends each new or changed IFC file and prints its result.'),
    ci: tx('A step for GitHub Actions; other systems run the same two commands. Save the key as a secret. The step fails when a model does not pass.'),
    api: tx('Four calls: declare the file, upload it, start, read the result. The same file is charged once.'),
  }
  const code = connectSnippet(kind, paidApiBase(), location.origin, min)
  const copy = () => { void navigator.clipboard.writeText(code).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) }) }
  return (
    <section className="mb-8">
      <SectionLabel>{tx('Connect')}</SectionLabel>
      <Tabs tabs={tabs} value={kind} onChange={setKind} label={tx('Connect')} />
      <Panel className="p-4 min-w-0">
        <p className="text-[13px] text-[var(--text-dim)]">{about[kind]}</p>
        {kind !== 'api' && (
          <Field className="mt-3 max-w-[260px]" label={`${tx('Minimum score')} · ${tx('optional')}`} hint={tx('Empty: your quality standard.')}>
            <input className={`${inputClass} tabular-nums`} inputMode="numeric" value={min} onChange={(e) => { const d = e.target.value.replace(/\D/g, ''); setMin(d && String(Math.min(100, Number(d)))) }} />
          </Field>
        )}
        <pre className="mt-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] p-3 text-[12px] leading-[1.55] overflow-x-auto"><code>{code}</code></pre>
        <div className="mt-3"><Quiet onClick={copy}>{copied ? tx('Copied') : tx('Copy')}</Quiet></div>
      </Panel>
    </section>
  )
}
