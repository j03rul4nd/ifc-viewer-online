// Somebody has just asked for something that lies under the street (a register of
// sewers connected, lines drawn as pipes): over an opaque ground nothing of it would
// be seen. Whoever holds the map listens and turns the ground to glass. Only for a
// gesture of the person: a scene that opens says itself how it wants its ground.

const heard = new Set<() => void>()

export function onLookUnder(fn: () => void): () => void { heard.add(fn); return () => { heard.delete(fn) } }
export function lookUnder(): void { for (const fn of [...heard]) fn() }
