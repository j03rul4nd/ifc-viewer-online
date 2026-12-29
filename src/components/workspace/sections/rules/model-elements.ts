// ─── The rules studio on a real model ────────────────────────────────────────
// Tests and Coverage run the rules on a list of elements. In the preview that
// list is the sample; in the workspace it comes from an IFC the person opens:
// the IDS worker (same gather as every IDS check) reads every element and
// spatial object with its attributes and property sets. The catch-all spec
// (entity pattern IFC.*) makes the gather take all classes, not only the ones
// the rules name, so Coverage can say what no rule checks. The rules' own specs
// ride along so the classification / material passes run when a rule needs them.

import { runIds } from '../../../../lib/ids/ids-runner'
import type { IdsDocument, IdsElement, IdsSpecification } from '../../../../lib/ids/ids-types'
import { specOf } from './whole-rule'
import type { EirRule } from '../../../../lib/eir/eir-types'
import { ruleOfKind } from './rules-lib'

const ALL: IdsSpecification = {
  name: 'All elements', cardinality: 'optional',
  applicability: [{ kind: 'entity', name: { restriction: { pattern: 'IFC.*' } } }],
  requirements: [],
}

/** The rule can become a classification one after the model is read: read the codes always, or every element would fail it. */
const READ_CODES = specOf(ruleOfKind('classification', { id: 'codes', entity: 'IfcWall', severity: 'info' }))

/** The same for materials, for what each thing belongs to and for its storey: a rule or an exception about them can be written later. */
const READ_REST: IdsSpecification = {
  name: 'Materials and groups', cardinality: 'optional', applicability: [{ kind: 'entity', name: { simpleValue: 'IFCWALL' } }],
  requirements: [{ facet: { kind: 'material' }, cardinality: 'optional' }, { facet: { kind: 'partOf' }, cardinality: 'optional' }],
  except: [[{ kind: 'storey', name: { simpleValue: '-' } }]],
}

/** Neither an element nor a place, so "all" does not bring it: a rule about the name of the project would say there is none. */
const READ_PROJECT: IdsSpecification = { name: 'Project', cardinality: 'optional', applicability: [{ kind: 'entity', name: { simpleValue: 'IFCPROJECT' } }], requirements: [] }

export function studioDoc(rules: EirRule[]): IdsDocument {
  const specs = rules.map((r) => specOf(r)).filter((s): s is IdsSpecification => Boolean(s))
  return { title: 'Rules studio', specifications: [ALL, READ_REST, READ_PROJECT, ...(READ_CODES ? [READ_CODES] : []), ...specs] }
}

export interface ModelElements { name: string; elements: IdsElement[]; bytes: number; /** As the file says it: IFC2X3, IFC4, IFC4X3_ADD2. */ schema: string; /** The version of a project it was read from. */ from?: { fileId: string; name: string; projectId: string; deliveryId: string } }

/** Read the elements of an IFC in a worker. Throws IdsCheckError when the file does not open. */
export async function modelElements(name: string, buffer: ArrayBuffer, rules: EirRule[], onProgress?: (pct: number) => void): Promise<ModelElements> {
  // Read first: the buffer may go to the worker for good.
  const size = buffer.byteLength, schema = /FILE_SCHEMA\s*\(\s*\(\s*'([^']+)'/i.exec(new TextDecoder('latin1').decode(new Uint8Array(buffer, 0, Math.min(size, 65536))))?.[1].toUpperCase() ?? ''
  const out = await runIds(studioDoc(rules), buffer, { returnElements: true, onProgress })
  return { name, elements: out.elements ?? [], bytes: size, schema }
}
