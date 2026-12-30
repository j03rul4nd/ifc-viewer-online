// The Team screen: with the round on, the people of the person's own projects;
// with accounts on the server, also who has one (./company). Otherwise ./team.
import { Suspense } from 'react'
import { page } from '../page'
import { usePaidLive } from '../../../hooks/usePaidQuery'
import type { SectionProps } from '../registry'
import { Skeleton } from '../ui'
import { inDemo } from './Overview'
import { useRoundOn } from './round/on'
import TeamAccess from './team/TeamAccess'

const TeamPage = page(() => import('./round/TeamPage'))

export default function Team(props: SectionProps) {
  const live = usePaidLive(), real = useRoundOn() && (live || !inDemo())
  return real ? <Suspense fallback={<Skeleton rows={4} />}><TeamPage /></Suspense> : <TeamAccess {...props} />
}
