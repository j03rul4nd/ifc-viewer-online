// Ten tasks half given, and what is missing in each, written before the code
// that looks at them (docs/ASK_AND_CLAUDE.md, part 5). What is proposed comes
// only from what the project knows, and each proposal says from where: where
// nothing is known, nothing is proposed.
//
// missing: now (what there is) · should (what it should be) · known (how it will
// be known) · out (what is not included) · about (models, pieces, papers, rules)
// · until (its day). propose: the part, and where it comes from.

export interface Half {
  /** What it is, for whoever reads the test. */ is: string
  kind: 'task' | 'problem' | 'question'
  title: string; text?: string; due?: string
  /** Points to tick that the task already had. */ list?: string[]
  /** What it is tied to: a set of rules, a file. */ links?: Array<{ type: 'rules' | 'file' | 'scene' | 'project'; id: string; label: string }>
  /** Of an issue: the check that made it, in which version, and its pieces. */ rule?: { rule: string; label: string; pieces: number }
  /** Papers that hang from it. */ papers?: string[]
  /** What somebody said already of the six. */ said?: { now?: string; should?: string; known?: string[]; out?: string; about?: string[] }
  /** The day its project has to be finished. */ goal?: string
  /** The last version of its project. */ version?: string
  missing: string[]
  propose: Record<string, string[]>
}
export const HALVES: Half[] = [
  { is: 'only a title', kind: 'task', title: 'Doors', missing: ['now', 'should', 'known', 'out', 'about', 'until'], propose: {} },
  { is: 'a title and a day', kind: 'task', title: 'Doors', due: '2027-01-08', missing: ['now', 'should', 'known', 'out', 'about'], propose: {} },
  { is: 'an issue made by a check', kind: 'problem', title: 'Doors without fire rating', text: 'Three doors of the stairs have no fire rating.', rule: { rule: 'RULE_FIRE', label: 'P02', pieces: 3 }, missing: ['now', 'should', 'known', 'out', 'about', 'until'], propose: { now: ['text'], known: ['rule'], about: ['pieces', 'version'] } },
  { is: 'a description, that says what there is and not what it should be', kind: 'task', title: 'Stairs', text: 'The stairs of the north wing do not reach the second floor.', due: '2027-01-08', version: 'P03', missing: ['now', 'should', 'known', 'out', 'about'], propose: { now: ['text'], about: ['version'] } },
  { is: 'a list inside of its text', kind: 'task', title: 'Drawings for the licence', text: 'For the town hall.\n- plans at 1:100\n- two sections\n- signed by the architect', missing: ['now', 'should', 'known', 'out', 'about', 'until'], propose: { now: ['text'], known: ['list'] } },
  { is: 'points to tick already there', kind: 'task', title: 'Check the delivery', list: ['the file opens', 'the levels are named'], due: '2027-01-04', missing: ['now', 'should', 'known', 'out', 'about'], propose: { known: ['list'] } },
  { is: 'tied to a set of rules and with a paper', kind: 'task', title: 'Write the rules of the doors', links: [{ type: 'rules', id: 'r1', label: 'Doors of the campus' }], papers: ['Fire report.pdf'], goal: '2027-03-31', missing: ['now', 'should', 'known', 'out', 'about', 'until'], propose: { about: ['link', 'paper'], until: ['goal'] } },
  { is: 'everything but how it will be known', kind: 'task', title: 'Doors of the stairs', due: '2027-01-08', said: { now: 'Three doors have no rating.', should: 'All of them EI 60.', out: 'The doors of the flats.', about: ['P02'] }, missing: ['known'], propose: {} },
  { is: 'everything but what is not included', kind: 'question', title: 'Which glass', due: '2027-01-08', said: { now: 'Two kinds are drawn.', should: 'One, with its reason.', known: ['the supplier has it'], about: ['Glass.pdf'] }, missing: ['out'], propose: {} },
  { is: 'all said, and without a day', kind: 'task', title: 'Doors of the stairs', goal: '2027-02-26', said: { now: 'Three doors have no rating.', should: 'All of them EI 60.', known: ['the check of fire finds none'], out: '-', about: ['P02'] }, missing: ['until'], propose: { until: ['goal'] } },
]
