// A BCF of several files, before it comes in: the models that are here under
// another name, the ones that are not, and the pieces that are in two.

import type { Sorted } from '../../../../lib/workspace/bcf/models'
import type { Project } from '../../../../lib/workspace/projects/model'
import { useProjectModels } from '../../groups/useProjectModels'
import { inputClass } from '../../ui'
import { useB } from './bcf-strings'
import { Names } from './BcfCame'
import { listed } from './Went'

const FEW = 6
export default function BcfModels({ project, s, answers, set }: { project: Project; s: Sorted; answers: ReadonlyMap<string, string>; set: (key: string, stream: string | null) => void }) {
  const w = useB(), { b, many } = w, models = useProjectModels(project), name = (x: string): string => models.find((m) => m.stream === x)?.name ?? x
  if (!s.renamed.length && !s.away.length && !s.twice.length) return null
  const pieces = (ids: readonly string[], stream: string): string => (ids.length > FEW ? many('{{n}} element/{{n}} elements', ids.length) : listed(ids.map((g) => s.of(g, stream)?.n || g), w.lang))
  return (
    <div data-testid="bcf-models" className="flex flex-col gap-3 text-[13px]">
      {s.away.map((x) => <div key={x.file} data-testid="bcf-away">
        <p className="font-medium [overflow-wrap:anywhere]">{b('{{file}} is not in this project.', { file: x.file })}</p>
        {x.whole.length > 0 && <><p className="text-[var(--text-dim)]">{many('{{n}} issue is only about it. It comes in, and is not seen in 3D until the model is here:/{{n}} issues are only about it. They come in, and are not seen in 3D until the model is here:', x.whole.length)}</p><Names list={x.whole} /></>}
        {x.part.length > 0 && <><p className="text-[var(--text-dim)]">{many('{{n}} issue misses some of its elements:/{{n}} issues miss some of their elements:', x.part.length)}</p><Names list={x.part.map((y) => `${y.title} (${y.ids.length})`)} /></>}
      </div>)}
      {s.renamed.map((x) => <p key={x.file} data-testid="bcf-renamed" className="[overflow-wrap:anywhere]">{b('{{file}} is here with another name: {{other}}. It was found by its elements.', { file: x.file, other: x.d.fileName })}</p>)}
      {s.twice.map((t) => <label key={t.key} data-testid="bcf-twice" className="flex flex-col gap-1.5 rounded-[8px] border border-[var(--border)] p-3">
        <span className="[overflow-wrap:anywhere]">{many('{{pieces}} is in {{models}}. Of which one is it?/{{pieces}} are in {{models}}. Of which one are they?', t.ids.length, { pieces: pieces(t.ids, t.streams[0]), models: listed(t.streams.map(name), w.lang) })}{t.hint !== undefined && <span className="block text-[var(--text-dim)]">{b('The file names {{model}}.', { model: name(t.hint) })}</span>}</span>
        <select className={inputClass} value={answers.has(t.key) ? String(t.streams.indexOf(answers.get(t.key)!)) : ''} onChange={(e) => set(t.key, e.target.value ? t.streams[Number(e.target.value)] : null)}><option value="">{b('I will say it later')}</option>{t.streams.map((x, k) => <option key={x} value={k}>{name(x)}</option>)}</select>
      </label>)}
    </div>
  )
}
