// What is wrong with a file of requirements, for whoever has to ask for another
// one (lib/ids/ids-open).

import type { IdsWrong } from '../../../../lib/ids/ids-open'
import type { Jt } from './strings'

export function idsWrongText(j: Jt, w: IdsWrong): string {
  switch (w.why) {
    case 'empty': return j('The file is empty.')
    case 'zip': return j('It is a compressed file. Open it and choose the .ids file inside.')
    case 'pdf': return j('It is a PDF. The rules come in a file that ends in .ids: ask for that one.')
    case 'ifc': return j('It is a model (IFC), not its rules. The rules come in a file that ends in .ids.')
    case 'web': return j('It is a web page, not the file. It happens when the download asked to sign in: download it again.')
    case 'other-xml': return j('It is another kind of file: it begins with “{{root}}”, and a file of rules (IDS) begins with “ids”.', { root: w.root })
    case 'no-rules': return j('It is an IDS file, but there are no rules in it.')
    case 'broken': return w.line ? j('It is badly written at line {{n}}, or it came incomplete. Ask for it again.', { n: w.line }) : j('It is badly written, or it came incomplete. Ask for it again.')
    case 'text': case 'unknown': return j('It is not a file of rules (IDS).')
  }
}
