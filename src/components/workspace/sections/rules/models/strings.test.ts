// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { DICT } from './strings'

const dir = 'src/components/workspace/sections/rules/models/', source = [...readdirSync(dir).filter((f) => /\.tsx?$/.test(f) && !/strings|\.test\./.test(f)).map((f) => readFileSync(dir + f, 'utf8')), readFileSync(dir + '../RuleForm.tsx', 'utf8'), readFileSync(dir + '../RulesStudio.tsx', 'utf8').replace('byModels(', 't(')].join('\n')
it('each text is in the ten languages, with the same blanks, none missing and none left over', () => {
  const blanks = (s: string): string => [...new Set([...s.matchAll(/\{\{\w+\}\}/g)].map((m) => m[0]))].sort().join()
  for (const [en, l] of Object.entries(DICT)) { expect(l, en).toHaveLength(9); for (const x of l) { expect(x.trim(), en).toBeTruthy(); expect(blanks(x), en).toBe(blanks(en)) }; expect(l[3]).not.toMatch(/\b(du|dein\w*|dich|dir)\b/i) }
  const said = new Set([...source.matchAll(/\bt\('((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]))
  expect([...said].filter((k) => !DICT[k])).toEqual([]); expect(Object.keys(DICT).filter((k) => !said.has(k))).toEqual([])
})
