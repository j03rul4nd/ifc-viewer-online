// What a view hides, read from the topic as it came, in the three versions, and written when a view is saved here.
import { strToU8, unzipSync } from 'fflate'
import { expect, it } from 'vitest'
import type { BcfViewpoint } from '../../../types'
import { exportBcfZip } from '../../bcf'
import { convert } from './convert'
import { seenIn } from './seen'
import { bring, FILE21, G, H, T1, V1, VIEW21 } from './test-file'

const view = (visibility: string): Record<string, Uint8Array> => ({ ...FILE21, [`${T1}/Vista.bcfv`]: strToU8(VIEW21.replace(/<Visibility[\s\S]*<\/Visibility>/, visibility)) })
const seen = async (f: Record<string, Uint8Array>): Promise<BcfViewpoint['seen']> => seenIn((await bring(f)).kept[0], V1)

it('reads both ways of hiding, and a field left empty hides nothing', async () => {
  expect(await seen(FILE21)).toEqual({ all: false, except: [H] })
  expect(await seen(view(`<Visibility DefaultVisibility="true"><Exceptions><Component IfcGuid="${H}" /><Component IfcGuid="${G}" /></Exceptions></Visibility>`))).toEqual({ all: true, except: [H, G] })
  for (const v of ['<Visibility DefaultVisibility="false" />', '<Visibility DefaultVisibility="true" />', '']) expect(await seen(view(v))).toBeUndefined()
})
it('says the same once the topic is written in 3.0', async () => {
  const k = convert((await bring(FILE21)).kept[0], '3.0', {}, new Map())
  expect(k.v).toBe('3.0'); expect(seenIn(k, V1)).toEqual({ all: false, except: [H] })
})
it('in 2.0 each element says it of itself', async () => {
  const f = { ...FILE21, 'bcf.version': strToU8('<Version VersionId="2.0" />'), [`${T1}/Vista.bcfv`]: strToU8(VIEW21.replace(/<Components>[\s\S]*<\/Components>/, `<Components><Component IfcGuid="${G}" Selected="true" Visible="true" /><Component IfcGuid="${H}" Visible="false" /></Components>`)) }
  expect(await seen(f)).toEqual({ all: true, except: [H] })
})
it.each(['2.1', '3.0'] as const)('a view saved here takes with it what was hidden: %s', async (v) => {
  const vp: BcfViewpoint = { guid: V1, cameraPosition: { x: 1, y: 2, z: 3 }, cameraDirection: { x: 0, y: 0, z: -1 }, cameraUp: { x: 0, y: 1, z: 0 }, seen: { all: true, except: [H] } }
  const z = unzipSync(exportBcfZip([{ guid: T1, title: 'A', status: 'Open', viewpoints: [vp], comments: [], creationDate: '2026-12-01T10:00:00Z', creationAuthor: 'a' } as never], v))
  expect(await seen(z)).toEqual({ all: true, except: [H] })
})
