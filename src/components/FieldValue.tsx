// One value of a record. Linked data writes a concept as its web address
// ("http://data.gwsw.nl/1.5/totaal/Beton"): shown is the word, and the address is a click away.

import React from 'react'
import { conceptWord } from '../lib/layers/concept-word'

export function FieldValue({ text }: { text: string }) {
  if (!/^https?:\/\/\S+$/i.test(text)) return <>{text}</>
  return <a href={text} target="_blank" rel="noopener noreferrer nofollow" title={text} className="underline decoration-dotted underline-offset-2 hover:text-[var(--accent)]">{conceptWord(text) ?? text}</a>
}
