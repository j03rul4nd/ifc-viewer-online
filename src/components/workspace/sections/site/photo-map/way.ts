// Which way a photo looked, said from the north.

/** On a map there are north and south; on a plan, up and down. */
export const wayText = (t: (text: string) => string, deg: number): string => [t('Looking north'), t('Looking north-east'), t('Looking east'), t('Looking south-east'), t('Looking south'), t('Looking south-west'), t('Looking west'), t('Looking north-west')][Math.round(deg / 45) % 8]
/** The same beside a word that already says that it looked. */
export const sideText = (t: (text: string) => string, deg: number): string => [t('To the north'), t('To the north-east'), t('To the east'), t('To the south-east'), t('To the south'), t('To the south-west'), t('To the west'), t('To the north-west')][Math.round(deg / 45) % 8]
