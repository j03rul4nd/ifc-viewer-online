import type { PseudoWay } from './catastro-fusion'
import type { CatastroBuilding, CatastroParcel, CatastroPool } from './catastro-buildings'

export function gardenPlots(input: {
  parcels: CatastroParcel[]; pools: CatastroPool[]; elements: ReadonlyArray<unknown>; buildings: ReadonlyArray<CatastroBuilding>
}): PseudoWay[] {
  return input.pools.map((p) => ({ type: 'way', id: `cat-pool-${p.id}`, tags: { leisure: 'swimming_pool', access: 'private', location: 'outdoor' }, geometry: [...p.ring, p.ring[0]] }))
}
