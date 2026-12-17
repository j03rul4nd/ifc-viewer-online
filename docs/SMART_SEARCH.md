# Smart search (Ctrl+K)

One box that finds tools, searches the open model and starts fixes. Local rules, no
language model: nothing typed leaves the page.

| Piece | Where |
|---|---|
| Commands: what the app can do, with the words people use | `src/lib/command-search/commands.ts` |
| Matching (typos, stopwords, ten languages) | `match.ts`, `stopwords.ts`, `fold.ts` |
| Sentences ("hide the doors on level 2", "sun at 18:00") | `intents.ts`, `ifc-words.ts` |
| Elements, storeys, GlobalIds | `model-index.ts` |
| Rows and dialog | `src/components/search/` |
| What each row does | `src/hooks/useSearchActions.ts` |
| Labels | `src/locales/*/search.json` |

The folder `src/lib/command-search/` stays pure: the MCP server bundles it for
`find_feature`, so the assistant and the box answer the same.

**Add a command:** an entry in `commands.ts` (words in any language, unaccented), its
`commands.<id>` label and description in the ten `search.json`, its case in
`useSearchActions.ts`, and a phrase in `command-search.test.ts`.

**Rules.** A link (`?find=`) opens the box and never runs it. A fix always shows its
preview and waits for the person. Analytics record the kind of row chosen, never the text.
