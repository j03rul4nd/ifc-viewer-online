// The Team screen: with the round on, the people of the person's own projects;
// otherwise, and with accounts on the server, ./team with its roles and seats.
import { Suspense, lazy } from 'react'
import { usePaidLive } from '../../../hooks/usePaidQuery'
import type { SectionProps } from '../registry'
import { Skeleton } from '../ui'
import { inDemo } from './Overview'
import { useRoundOn } from './round/on'
import TeamAccess from './team/TeamAccess'

const TeamPage = lazy(() => import('./round/TeamPage'))

export default function Team(props: SectionProps) {
  const live = usePaidLive(), real = useRoundOn() && !live && !inDemo()
  return real ? <Suspense fallback={<Skeleton rows={4} />}><TeamPage /></Suspense> : <TeamAccess {...props} />
}
