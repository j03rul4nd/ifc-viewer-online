/** Added by a person who was asked: they are not asked again when it is loaded. */
const answered = new Set<string>()
export const addedKnowing = (fileName: string): void => { answered.add(fileName) }
export const wasAsked = (fileName: string): boolean => answered.has(fileName)
