# «What is this?»: every mention can be opened

When a text, a row or a dialog names something of the project, the person can press the name and read what it is without leaving what they were doing.

## What can be asked about
`About` (`src/lib/workspace/what/about.ts`): an **element** of a version, a **piece of data** (a property, with or without the element), a **version**, a **file**, a **folder**, a **project**, a **rule** of the project and a **person** by the name that is written. One piece shows them all: `<What of={…}>its name</What>` (`src/components/workspace/what/`). Nothing else draws its own card.

## What it says, always in this order
1. Its picture, when there is one that is true (`Cover`).
2. One sentence for somebody who does not know what an IFC is: "A beam: a horizontal piece that carries weight and takes it to the columns."
3. **Where it is**: project › folder › file and version › storey. Each step can be pressed and opens in the same card, with a way back.
4. **Where this comes from**: which file, which version, who brought it and when. For a piece of data, also the group of the file where it is written. What we work out ourselves is said as worked out.
5. At most two buttons: see it (3D, or its page) and its story. The rest goes under "All that the file says".

## Rules
- **It never takes the person away from what they were doing.** The card opens beside the name (from below on a phone), over a dialog too. The 3D opens over it. What leads to another page opens in another tab when there is a dialog open.
- **Truth.** What is not known is said ("This browser does not keep what the file says of this element"), never filled in. An element that is not in that version any more is said to be gone. An identifier that several elements share says so. A missing value is "empty", and is not the same as "the file does not have that data".
- A rule (`rule.ts`) says what it asks for, in words, from the copy of the rules that the project keeps; the data it needs, each of which can be pressed; how many times it is not met in that version; and the sentence, the document and the page it was taken from, only when they are written down. With another set of rules now, it says so.
- A person (`Person.tsx`): what they have open, in which projects, and the last file they brought. Never a total of what was finished, a mark or a comparison. The name in the browser is said to be "you".
- A picture that somebody pressed to see does not wait for a 3D that is open (`<Cover asked>`). When there is none, the card says why.
- It reads the light copy of each version (`getSnapshot`), not the model: it is there in less than a second, and with no network.
- Keyboard: Tab reaches the name, Enter opens, Escape closes and the focus goes back. 44 px on a phone. Ten languages. With the round off, `What` is only the name.
- A name inside something that is a button already cannot be a button too: there it is `<What mark …>`, a small mark at the side.
- Sentences of kinds of element and of properties: `src/lib/workspace/what/words.ts`. A test asks for the ten languages, and that every kind with a name in the clashes has its sentence.
