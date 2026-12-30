// Photos and plans dropped where no project is open: they are asked for, and not
// refused. Whoever comes from the site has them in one folder and starts here.

import { useProjects } from '../../../../lib/workspace/projects/store'
import { bring } from '../../attach/heap/bring'
import { photosOut } from './intake'
import { useS } from './strings'
import WhichProject from './WhichProject'

export default function Stray({ files, onEnd }: { files: readonly File[]; onEnd: () => void }) {
  const { t, many } = useS(), own = useProjects().some((p) => !p.example && !p.archived)
  return <WhichProject testid="site-stray" onEnd={onEnd} onGive={(id) => { if (files.some((f) => /\.pdf$/i.test(f.name))) bring({ plain: [...files], entries: [] }, id, (l) => photosOut(l, id)); else photosOut(files, id) }}
    title={own ? many('{{n}} photo or plan. Which project is it from?/{{n}} photos and plans. Which project are they from?', files.length) : t('Photos and plans go in a project, and there is none yet.')} />
}
