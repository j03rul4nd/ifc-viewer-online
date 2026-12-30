// After a BCF is made: what could not go in it, by its name.

import { Banner } from '../../ui'
import { useB } from './bcf-strings'

export const listed = (l: readonly string[], lang: string): string => { const F = (Intl as unknown as { ListFormat?: new (l: string, o: object) => { format: (x: readonly string[]) => string } }).ListFormat; return F ? new F(lang, { type: 'conjunction' }).format(l) : l.join(', ') }
export default function Went({ missing, className }: { missing: readonly string[]; className?: string }) {
  const w = useB(); return missing.length ? <div role="status" className={className}><Banner tone="warn" title={w.b('The BCF is made, without these files: {{files}}', { files: listed(missing, w.lang) })} /></div> : null
}
