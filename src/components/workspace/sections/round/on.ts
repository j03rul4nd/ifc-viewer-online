// Whether this screen may offer rounds: the switch is on and the plan has them.
// False everywhere else, so with it off nothing of this reaches a screen.

import { createContext, useContext } from 'react'

export const RoundContext = createContext(false)
export const useRoundOn = (): boolean => useContext(RoundContext)
