// What should come out of the invented job (./job.fixture.ts). Written by hand on
// 27 Dec, before the first line of the code that counts. `null` is a gap: what is
// not known, or what was before there was anything. Of each value the things it is
// made of, by their number; 'a|b' is two of them. Weeks begin on Monday:
// 2, 9, 16, 23 and 30 March, 6 and 13 April (this one has not ended).

/** `[the question in words, the question, the values from left to right, the things of each one]` */
export interface Truth { q: string; ask: string; is: Array<number | null>; things?: string[]; /** Values of each part, by its name. */ parts?: Record<string, Array<number | null>>; /** What was left out: reason and how many. */ left?: Record<string, number>; so?: true }

export const TRUTH: Truth[] = [
  // ── Issues ──
  { q: '1. Hospital, open at the end of each week', ask: 'issues.open.week?project=h', is: [1, 3, 1, 2, 2, 3, 4], things: ['2', '2|3|4', '4', '2|4', '2|4', '2|4|7', '2|4|7|8'], left: { aside: 1, unsaid: 1 }, so: true },
  { q: '2. School, the same: before it began it is not known', ask: 'issues.open.week?project=s&from=2026-03-02', is: [null, null, null, 1, 1, 1, 1], things: ['', '', '', '10', '10', '10', '10'] },
  { q: '3. Everything, the same', ask: 'issues.open.week', is: [1, 3, 1, 3, 3, 4, 5], left: { aside: 1, unsaid: 1, 'no-day': 1 } },
  { q: '4. Hospital, opened in each week: one that comes back is opened again', ask: 'issues.opened.week?project=h', is: [2, 2, 0, 1, 1, 2, 1], things: ['1|2', '3|4', '', '2', '5', '6|7', '8'] },
  { q: '5. Hospital, finished in each week', ask: 'issues.closed.week?project=h', is: [1, 0, 2, 0, 1, 1, 0], things: ['1', '', '2|3', '', '5', '6', ''] },
  { q: '6. Hospital, open at the end of 10 and 11 March: the fourth is of the 11th', ask: 'issues.open.day?project=h&from=2026-03-10&to=2026-03-11', is: [2, 3], things: ['2|3', '2|3|4'] },
  { q: '7. Hospital, open each day around summer time', ask: 'issues.open.day?project=h&from=2026-03-28&to=2026-04-01', is: [2, 2, 3, 3, 2], things: ['2|4', '2|4', '2|4|5', '2|4|5', '2|4'] },
  { q: '8. Hospital, opened in each month', ask: 'issues.opened.month?project=h', is: [6, 3], things: ['1|2|2|3|4|5', '6|7|8'], so: true },
  { q: '9. Hospital, open now by discipline', ask: 'issues.open.discipline?project=h', is: [3, 1], things: ['2|7|8', '4'] },
  { q: '10. Hospital, open at the end of each week by discipline', ask: 'issues.open.week.discipline?project=h', is: [1, 3, 1, 2, 2, 3, 4], parts: { A: [1, 1, 0, 1, 1, 2, 3], S: [0, 1, 1, 1, 1, 1, 1], between: [0, 1, 0, 0, 0, 0, 0] } },
  { q: '11. Hospital, open now by state', ask: 'issues.open.state?project=h', is: [3, 1], things: ['2|4|8', '7'] },
  { q: '12. Hospital, open now by label: one with two labels is in both', ask: 'issues.open.label?project=h', is: [1, 1, 1, 2], things: ['8', '8', '2', '4|7'] },
  { q: '13. Open now by person, in order of name, nobody at the end: here the one without a day counts', ask: 'issues.open.person', is: [2, 1, 1, 2], things: ['2|7', '8', '4', '10|11'] },
  { q: '14. Open now by project', ask: 'issues.open.project', is: [4, 1, 1], things: ['2|4|7|8', '10', '11'] },
  { q: '15. Hospital, how long they take: four are too few to say it', ask: 'issues.took.project?project=h', is: [null], things: ['1|3|5|6'] },
  { q: '16. How long they take, all: half of them in 2 days and 11 and a half hours or less', ask: 'issues.took.all', is: [2 + 11.5 / 24], things: ['1|3|5|6|9'] },
  { q: '17. Hospital, how many of the ones there were are finished, by discipline', ask: 'issues.done.discipline?project=h', is: [2 / 5, 1 / 2, 1], things: ['1|2|6|7|8', '4|5', '3'] },
  { q: '18. Hospital, architecture, open when the next version came', ask: 'issues.open.version?project=h&stream=h/', is: [1, 1, 2, 3], things: ['2', '2', '2|7', '2|7|8'] },
  { q: '19. Hospital, structure, the same', ask: 'issues.open.version?project=h&stream=h/S', is: [1, 1], things: ['4', '4'] },
  { q: '20. Hospital, opened in the last four weeks', ask: 'issues.opened.week?project=h&last=4w', is: [1, 1, 2, 1] },
  { q: '21. Hospital, opened, from a Wednesday to a Friday: the first week and the last are cut', ask: 'issues.opened.week?project=h&from=2026-03-11&to=2026-04-03', is: [1, 0, 1, 1], things: ['4', '', '2', '5'] },
  { q: '22. Hospital, opened in the four weeks before the last four', ask: 'issues.opened.week?project=h&from=2026-02-23&to=2026-03-22', is: [null, 2, 2, 0] },
  // ── Tasks ──
  { q: '23. Tasks open at the end of each week', ask: 'tasks.open.week', is: [1, 0, 0, 1, 1, 1, 3], things: ['1', '', '', '2', '2', '2', '2|3|4'] },
  { q: '24. Tasks finished in each week: one that came back later was finished then', ask: 'tasks.closed.week', is: [0, 1, 0, 0, 1, 1, 0], things: ['', '1', '', '', '5', '3', ''] },
  { q: '25. Open tasks by person: the one of nobody is at the end', ask: 'tasks.open.person', is: [1, 1, 1], things: ['3', '2', '4'] },
  { q: '26. Late now, by project', ask: 'tasks.late.project', is: [1], things: ['2'] },
  { q: '27. Tasks opened in each month', ask: 'tasks.opened.month', is: [3, 3], things: ['1|2|5', '3|3|4'] },
  { q: '28. Open now by state', ask: 'tasks.open.state', is: [2, 1], things: ['2|4', '3'] },
  // ── Hours ──
  { q: '29. Hours booked in each week', ask: 'hours.booked.week', is: [3, 6.5, 0, 3.5, 0, 6, 1.75], so: true },
  { q: '30. Hours of each person, in order of name', ask: 'hours.booked.person', is: [14.75, 0.5, 5.5] },
  { q: '31. Hours of each person in each month', ask: 'hours.booked.month.person', is: [13, 7.75], parts: { ana: [7.5, 7.25], berta: [0, 0.5], luis: [5.5, 0] } },
  { q: '32. Hours by project', ask: 'hours.booked.project', is: [18.25, 2.5] },
  { q: '33. What the hours became', ask: 'hours.booked.fate', is: [9.5, 1.25, 8.5, 1.5] },
  { q: '34. Hours by company: the own team first', ask: 'hours.booked.company', is: [15.25, 5.5] },
  { q: '35. Hours of the school by week: before it began it is not known', ask: 'hours.booked.week?project=s&from=2026-03-02', is: [null, null, null, 2, 0, 0, 0.5] },
  // ── Versions ──
  { q: '36. Score of the architecture: after the second version the rules are others', ask: 'versions.score.version?project=h&stream=h/', is: [60, 72, 55, 70] },
  { q: '37. Its problems: the list of the third is not here', ask: 'versions.problems.version?project=h&stream=h/', is: [5, 3, null, 7], things: ['p1|p2|p3|p4|p5', 'p4|p5|p6', '', 'p10|p11|p4|p6|p7|p8|p9'] },
  { q: '38. Problems of the structure: none is a nought and not a gap', ask: 'versions.problems.version?project=h&stream=h/S', is: [1, 0] },
  { q: '39. Versions that came in each month', ask: 'versions.came.month?project=h', is: [4, 2], things: ['a1|a2|a3|s1', 'a4|s2'] },
  { q: '40. A project without versions has no score', ask: 'versions.score.version?project=s&stream=s/', is: [] },
]

/** What moved a value: from the point before to this one, by the number of each thing. */
export const MOVED = [
  { ask: 'issues.open.week?project=h', at: 2, in: '', out: '2|3', passed: '' },
  { ask: 'issues.open.week?project=h', at: 3, in: '2', out: '', passed: '' },
  { ask: 'issues.open.week?project=h', at: 4, in: '', out: '', passed: '5' },
  { ask: 'issues.open.week?project=h', at: 5, in: '7', out: '', passed: '6' },
  { ask: 'versions.problems.version?project=h&stream=h/', at: 1, in: 'p6', out: 'p1|p2|p3', passed: '' },
]
/** Corrected with a negative line: +8 on 3 March, −2 on the 5th; −3 alone on the 10th. By week. */
export const CORRECTED = [6, -3]
