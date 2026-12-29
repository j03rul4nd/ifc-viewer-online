// ─── The help, once ───────────────────────────────────────────────────────────
// What each page, field and word is, for somebody who does not know what an IFC
// is and for somebody who does it all day. The "?" of the pages, the page Help
// and the search (Ctrl K) all read this list: nothing is said twice.
//
// The first line of a function is the one of its cover (covers/functions) or of
// its tool (tools/list); it is taken from there and not written here again.
// What an example says is true: entries.test.ts gives each one to the function
// that reads the field.

import type { FunctionId } from '../../../components/covers/functions'
import type { SectionId } from '../../../components/workspace/registry'

/** An example is written once: the help shows it and so does the error of its field. */
export const EXAMPLES = {
  score: '70', scoreBad: '150',
  pattern: 'FF-[0-9]+', patternBad: 'FF-*', patternFits: 'FF-12',
  set: 'Pset_WallCommon', setBad: 'Pset wall common',
  data: 'FireRating', dataBad: 'Fire rating',
  number: '0,35', numberBad: '1.200,5',
  file: 'CAS-ARQ-01-00-M3-A-0001-S2-P01', fileBad: 'house final 2',
  station: '3+240', stationBad: '3240',
  place: '41.4036, 2.1744', placeBad: '41.4036',
  height: '−5.40', heightBad: '-2 garage',
  price: '12.5', priceBad: '1.200',
  ground: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', groundBad: 'http://tile.openstreetmap.org/{z}/{x}/{y}.png',
  land: 'https://www.ign.es/wfs-inspire/unidades-administrativas', landBad: 'http://www.ign.es/wfs-inspire/unidades-administrativas',
  days: '7',
  hours: '1:30', hoursBad: '1:20', firm: 'Montajes Sur',
  /** The one that depends on the language: its words are in ./strings. */
  quick: 'Check the beams friday Marta',
  each: 'Send the site report every monday',
} as const

export type HelpGoal = 'start' | 'check' | 'ask' | 'site' | 'show' | 'order' | 'others' | 'words'
/** In this order. Without a title, it is the one that the page Tools gives to the same goal. */
export const HELP_GOALS: ReadonlyArray<{ id: HelpGoal; title?: string }> = [
  { id: 'start', title: 'Start here' }, { id: 'check' }, { id: 'ask', title: 'Ask somebody for something' }, { id: 'site' }, { id: 'show' }, { id: 'order' }, { id: 'others' }, { id: 'words', title: 'What the words mean' },
]

export interface HelpValue {
  /** What is expected, in words. */
  text: string
  good?: string
  bad?: string
  /** Why the wrong one is wrong: always with `bad`. */
  why?: string
}
export interface HelpEntry {
  id: string
  kind: 'page' | 'field' | 'word'
  goal: HelpGoal
  /** Without it, the name that the function or the section already has. */
  title?: string
  /** One line. Without it, the one of `fn`, or of `tool`. */
  what?: string
  /** Its clip, and its line. */
  fn?: FunctionId
  /** The picture of another function, when it has none of its own. */
  picture?: FunctionId
  /** What it does, seen working: for what is not about a model. */
  clip?: 'hours' | 'send'
  /** The tool of the page Tools that it explains. */
  tool?: string
  section?: SectionId
  steps?: readonly string[]
  value?: HelpValue
  /** What a file looks like inside: some of its own text, and what that says. */
  inside?: { text: string; says: string }
  /** What to write to whoever has it. We do not say where each program keeps it: only what we have tried could be said. */
  ask?: string
  then?: string
  related?: readonly string[]
  /** The search takes the person there at once: a place says more than its explanation. */
  direct?: true
  /** Its place, inside the workspace. */
  to?: string
}

const E = EXAMPLES
/** A line of our own example (scripts/example/building.mjs), as it is in the file. */
// theme-allow-color: they are not colours, but the numbers of the lines of an IFC
const IFC_LINE = "#251=IFCDOOR('1sGPfwL3lOC6HygsLzVykX',#17,'D-0.06',$,$,#247,#250,'D-0.06',2.5,1.1,.DOOR.,.SINGLE_SWING_LEFT.,$);"
const IDS_LINES = '<applicability><entity><name><simpleValue>IFCDOOR</simpleValue></name></entity></applicability>\n<requirements><property><propertySet><simpleValue>Pset_DoorCommon</simpleValue></propertySet><baseName><simpleValue>FireRating</simpleValue></baseName></property></requirements>'
const LIST: readonly HelpEntry[] = [
  // ── The five places of the menu
  { id: 'today', kind: 'page', goal: 'start', section: 'overview', to: 'overview', what: 'What is waiting for you in all your projects, in one list.', steps: ['Drop a model here, or press the first line of the list.', 'Give it to somebody, accept it or leave it for later.'], then: 'When nothing is left, it says so. What you take off the list stays in its project.', related: ['projects', 'review', 'work'] },
  { id: 'first-steps', kind: 'page', goal: 'start', title: 'The first steps', what: 'Four things to try it with your own model. Each one ticks itself.', to: 'overview?steps=1', steps: ['Bring a model.', 'Give one of its problems to somebody, and send them their message.', 'Bring the next version.'], related: ['projects', 'review', 'send'] },
  { id: 'projects', kind: 'page', goal: 'start', section: 'projects', fn: 'projects', to: 'projects', steps: ['Drop the file of the building. If it is not clear which project it is of, you are asked.', 'Drop each new version in the same place.'], then: 'Each new version is compared with the one before: what is new, gone or changed.', related: ['review', 'version', 'ifc'] },
  { id: 'review', kind: 'page', goal: 'start', title: 'The review of a version', what: 'What has changed in this version, and what you have to decide.', picture: 'compare', to: 'projects', steps: ['Start the review: the things to decide come one by one.', 'Give each one to somebody, accept it with a reason, or leave it for later.', 'Send each person their list.'], then: 'The next version says by itself what is fixed and what fails again.', related: ['clashes', 'rules', 'send'] },
  { id: 'work', kind: 'page', goal: 'ask', section: 'work', fn: 'work', to: 'work', steps: ['Write one line: what, for when and who. Press Enter and it is in the list.', 'Press the line to change it, or drag it on the board and in the timeline.', 'When it is finished, press its circle.'], then: 'No mail goes out by itself. In a project shared with your company the others see it; if not, tell them yourself.', related: ['quick-line', 'send', 'issues', 'work-keys'] },
  { id: 'rules', kind: 'page', goal: 'check', section: 'rules', fn: 'rules', to: 'rules', steps: ['Drop the document of your client, choose a published list, or tick what is usually asked.', 'Read each sentence and untick what you do not need.', 'Save them and use them in a project.'], then: 'Each new version is checked with them, and what fails is seen in red on the model.', related: ['rule', 'eir', 'pattern'] },
  { id: 'team', kind: 'page', goal: 'ask', section: 'team', what: 'Who has work, and what is late.', to: 'team', steps: ['Give something to somebody in Work or in a review: they appear here by themselves.', 'Press the button next to their name and copy their message.', 'In “Hours”, each person writes what they worked.'], then: 'Your colleagues already have what is in a shared project: the message is for whoever is outside your company.', related: ['send', 'work', 'hours'] },
  { id: 'tools', kind: 'page', goal: 'start', what: 'Everything that is not in the menu, by what you want to do.', to: 'tools', related: ['compare', 'clashes', 'photos'] },
  // ── Check
  { id: 'compare', kind: 'page', goal: 'check', fn: 'compare', tool: 'compare', to: 'tools', steps: ['Choose the project.', 'Choose what to compare its last version with.'], then: 'Green is new, red is gone, blue has moved and orange has changed.', related: ['version', 'review'] },
  { id: 'options', kind: 'page', goal: 'check', title: 'Two solutions of the same thing', what: 'Two solutions side by side: what each one costs and breaks, and the button to choose.', picture: 'compare', to: 'projects', steps: ['Drop the other solution in the project, and say that it is an option.', 'Compare them. Press a number and you see what it counts.', 'Ask who you want, and press “This is the one”.'], then: 'It becomes the next version. The others are put away, with their files, and can be studied again.', related: ['compare', 'version', 'review'] },
  { id: 'clashes', kind: 'page', goal: 'check', fn: 'clashes', tool: 'clashes', to: 'tools', steps: ['Keep the models of one building in the same project: architecture, structure, pipes…', 'Open the last version and look at its clashes. If they are not worked out yet, press the button.'], value: { text: 'Less than 1 cm is not counted: that is drawing, not building. It is always the same.' }, then: 'They come grouped by cause. With one press, each group is a problem for somebody.', related: ['clash', 'discipline', 'issues'] },
  { id: 'jobs', kind: 'page', goal: 'check', fn: 'jobs', tool: 'jobs', section: 'jobs', to: 'jobs', steps: ['Choose the rules and the lowest score.', 'Choose a folder, or a .zip with the files.'], then: 'You get one table, with the worst first. The files do not leave your computer.', related: ['min-score', 'rules'] },
  { id: 'quality', kind: 'page', goal: 'check', fn: 'quality', tool: 'quality', section: 'quality', to: 'quality', steps: ['Say the lowest score that a version needs.', 'Open a version and publish it if it passes.'], then: 'If it does not pass, somebody can accept it with a reason: only that file, and it is written down.', related: ['min-score', 'score', 'guid'] },
  // ── The site, and what is shown
  { id: 'photos', kind: 'page', goal: 'site', fn: 'photos', tool: 'photos', to: 'tools', steps: ['Drop the photos, or take them with your phone.', 'If the phone kept the place and the model is on the map, they go to the plan. If not, press where.', 'Say which floor they are of.'], then: 'From a photo you can write a problem and give it to somebody.', related: ['issues', 'place', 'station'] },
  { id: 'documents', kind: 'page', goal: 'site', title: 'Documents', what: 'PDF, tables, videos and other files, each one linked to what it is about.', to: 'projects', steps: ['Drop them on the project, on a piece or on an issue. A ZIP with everything mixed also works.', 'Open one and point at the part that matters: whoever opens it from there goes straight to it.', 'Open a table and join it to the model: each piece shows its row.'], then: 'The files stay in this browser. The original never changes.', related: ['photos', 'bcf', 'hand-over'] },
  { id: 'built', kind: 'page', goal: 'site', title: 'What is built', what: 'Which pieces of the model are already done on the site, and since when.', to: 'tools', steps: ['Choose a storey, a kind or single pieces.', 'Put the day and press Built.'], then: 'If a new version changes something already built, the review asks about it first.', related: ['photos', 'version'] },
  { id: 'day', kind: 'page', goal: 'site', title: 'How everything was', what: 'The models, photos, issues and what was built, as they were on one day.', to: 'projects', steps: ['Open a project and press “See another day”.', 'Go from one day to another with the arrows, or press one in the list.'], then: 'A photo is on the day it was taken, also when it was brought later. You can add a photo that was missing; the rest is only to look at.', related: ['photos', 'built'] },
  { id: 'issues', kind: 'page', goal: 'ask', fn: 'issues', section: 'issues', to: 'issues', steps: ['Write what is wrong, or make it from the review of a version.', 'Choose a person and a day.'], then: 'When the next version arrives, you see which ones are fixed.', related: ['send', 'bcf', 'fix-days'] },
  { id: 'minutes', kind: 'page', goal: 'show', fn: 'minutes', tool: 'minutes', to: 'tools', steps: ['Open the project and choose what goes in.', 'Print it or save it as PDF.'], then: 'Your name and your logo come from Settings.', related: ['scenes', 'value'] },
  { id: 'hand-over', kind: 'page', goal: 'show', title: 'Hand over the job', what: 'One folder for the client with the models, the photos, the documents and the issues of the job.', to: 'projects', steps: ['Open the project, press More and then “Hand over the job”.', 'Look at what goes in. A video, or a document linked to nothing, goes only if you tick it.', 'Make the folder, open its first page once, and give it.'], then: 'The client opens it in any browser, without internet and without an account.', related: ['documents', 'minutes', 'copies'] },
  { id: 'scenes', kind: 'page', goal: 'show', fn: 'scenes', tool: 'scenes', section: 'scenes', to: 'scenes', steps: ['Open a model.', 'Move to what you want to show and save the view.'], then: 'The saved views are your presentation, one after another.', related: ['minutes', 'files'] },
  { id: 'value', kind: 'page', goal: 'show', fn: 'value', tool: 'value', section: 'value', to: 'value', steps: ['Choose which days to count.', 'Print it, or copy the summary into a mail.'], related: ['minutes', 'price'] },
  { id: 'copies', kind: 'page', goal: 'order', title: 'Backup copies', what: 'A file with all your projects, to keep them safe or to change computer.', to: 'projects', steps: ['In Projects, press More and then “Backup copies”.', 'Make the full copy and keep it out of this computer.', 'To bring it back, drop the file on any page of the workspace.'], then: 'Bringing a copy back adds what is missing. What changed in both places keeps the last change, and you see which one.', related: ['hand-over', 'files'] },
  { id: 'undo', kind: 'page', goal: 'order', title: 'Undo', what: 'How to take back what you have just done.', to: 'work', steps: ['Right after, press “Undo” in the notice.', 'In Work and in the hours, Ctrl + Z also takes back the last thing.', 'A task deleted days ago: in Work, More and “Deleted”.'], then: 'A photo that was deleted comes back only with “Undo”, right after. A project does not come back.', related: ['delete', 'copies', 'work-keys'] },
  { id: 'delete', kind: 'page', goal: 'order', title: 'Delete something', what: 'A task, an issue, a photo or a project that you do not need any more.', to: 'work', steps: ['A task or an issue: open it in Work and press “Delete”, at the end.', 'A photo: open it and press “Delete the photo”.', 'A project: open it, press More, then “Settings”, and “Delete project”.'], then: 'A task or an issue comes back for 30 days: in Work, More and “Deleted”. A photo, only with “Undo”, right after. A project does not come back.', related: ['undo', 'copies'] },
  { id: 'kept', kind: 'page', goal: 'order', title: 'Where everything is kept', what: 'In this browser, on this computer: your projects, your photos and your tasks.', to: 'projects', then: 'On your phone or on another computer you do not see them. Take them there with a full copy, or share the project with your company.', related: ['copies', 'team', 'no-internet'] },
  { id: 'no-internet', kind: 'page', goal: 'order', title: 'Without internet', what: 'The app needs internet to open its pages. What you write is kept in this browser.', to: 'projects', then: 'If it goes while you work, a line at the top says what is waiting to reach your company, and it goes by itself.', related: ['hand-over', 'kept'] },
  { id: 'excel', kind: 'page', goal: 'order', title: 'Take it to Excel', what: 'Your lists as a table that Excel opens.', to: 'work', steps: ['In Work, press More and then “Download this list for Excel (CSV)”.', 'In the totals of the hours, press “Take it to Excel”.'], related: ['documents', 'hours'] },
  { id: 'graphs', kind: 'page', goal: 'order', title: 'Graphs', what: 'How the work goes, and what each figure is made of.', to: 'work/figures', steps: ['Point at any place: you see its value and what changed.', 'Press it: you see what it is made of, and you can go there.', 'With “Compare with” you put another one beside it.'], then: 'When you keep one, you can also see it in Today, in its project and in its report.', related: ['excel', 'work', 'hours'] },
  { id: 'theme', kind: 'page', goal: 'order', title: 'Light or dark', what: 'Press your initials, at the top, and choose “Light”, “Dark” or “System”.', then: '“System” does as your phone or your computer.', related: ['language'] },
  { id: 'language', kind: 'page', goal: 'order', title: 'Language', what: 'Choose yours in Settings. It changes here and in the viewer.', to: 'settings', direct: true, then: 'What you have written does not change.' },
  { id: 'my-name', kind: 'page', goal: 'order', title: 'Your name', what: 'The one that signs your tasks, your issues and your photos. It is in Settings, in your profile.', to: 'settings', direct: true, related: ['minutes'] },
  { id: 'quantities', kind: 'page', goal: 'check', title: 'Areas and volumes', what: 'How many pieces of each kind there are, and their square and cubic metres.', to: 'projects', steps: ['Open the version in 3D.', 'In the search of the viewer, write “See quantities”.'], then: 'The numbers are the ones that the model has. If it has none for a kind, that kind has no metres.', related: ['files', 'price'] },
  { id: 'files', kind: 'page', goal: 'order', fn: 'files', tool: 'files', section: 'files', to: 'files', steps: ['Choose your files, or drop them on the page.'], then: 'A model opens in 3D right here, with nothing to install.', related: ['ifc', 'file-name'] },
  { id: 'certificates', kind: 'page', goal: 'order', tool: 'certificates', section: 'certificates', to: 'certificates', then: 'Anybody with its link can check it. The model is not published.', related: ['score', 'version'] },
  // Tools that only have their line: they are not in everybody's list yet, and the page Help shows only the ones that are.
  ...([['pages', 'show'], ['data', 'show'], ['mail', 'show'], ['delivery', 'check'], ['workflows', 'order'], ['automations', 'order'], ['reception', 'others'], ['integrations', 'others'], ['api', 'others'], ['middleware', 'others'], ['ai', 'others']] as const).map(([id, goal]): HelpEntry => ({ id: `tool-${id}`, kind: 'page', goal, tool: id, section: id, to: id, ...(id === 'pages' ? { fn: 'pages' as const } : {}) })),
  { id: 'send', kind: 'page', goal: 'ask', title: 'Ask somebody for something', what: 'A message with a link: the other person sees the problem and answers.', clip: 'send', to: 'work', steps: ['Give a problem to somebody when you review a version, or in Work with its project.', 'In Team, press the button next to their name and copy the message.', 'Send it by mail or chat: nothing is sent by itself, and there are no notices on the phone.'], then: 'They answer from its link, without an account. You paste their answer in Today, under “More”.', related: ['work', 'issues', 'delivery-who'] },
  { id: 'meeting', kind: 'page', goal: 'ask', title: 'The daily meeting', what: 'What was finished, what is late and what waits for somebody, on a big screen.', to: 'work', steps: ['In Work, or in a project, press More and then “Meeting”.', 'Go from one person to another with the arrows, and decide there who does what.', 'At the end, copy the summary and paste it in the chat of your team.'], then: 'The next meeting begins from what was finished since this one.', related: ['work', 'link', 'agenda'] },
  { id: 'agenda', kind: 'page', goal: 'ask', title: 'What has to be decided', what: 'The agenda of a project, made by itself from what several people have to decide.', to: 'projects', steps: ['In a project, press More, then “Meeting” and “What to decide”.', 'Take out or add what you want, press Begin and decide each point there, with its picture.', 'At the end you see what was agreed and what was left. Copy it for those who were not there.'], then: 'What was left without a decision comes back in the next meeting.', related: ['meeting', 'work'] },
  { id: 'link', kind: 'page', goal: 'ask', title: 'Send a link to one thing', what: 'A link that opens a task, a photo or a version exactly where it is.', to: 'projects', steps: ['Press the chain next to its name, or the key y.', 'Paste it in the chat or in a mail: its name and its state go with it.'], then: 'Only the people of your company open it, and only when the project is shared. The button says it each time.', related: ['send', 'meeting'] },
  { id: 'say-it', kind: 'page', goal: 'ask', title: 'Say it in the search', what: 'Write what to do with a task, and it is done.', to: 'work', steps: ['Press Ctrl + K and write it, with the number or the name of the task.', 'Read the line: it says exactly what will happen.', 'Press Enter. If it was not that, press “Undo”.'], then: 'What is not understood is not done. To delete, to invite or to pay, it only opens the place where you do it.', related: ['work', 'undo', 'work-keys'] },
  { id: 'ready-task', kind: 'page', goal: 'ask', title: 'A task that can be given', what: 'What a task has to say so that somebody does it without asking you.', to: 'work', steps: ['Open the task and press “To give it to somebody”.', 'Write what is missing. What the project already knows is offered to you.', 'In “How it stands”, choose “Ready to be given”.'], then: 'In Filter, “To be given” shows the ones that are ready. What comes back is accepted by a person.', related: ['work', 'send', 'say-it'] },

  { id: 'hours', kind: 'page', goal: 'ask', title: 'Hours', what: 'What each person says they worked, by project and by task.', clip: 'hours', to: 'team', steps: ['Write the hours of each day. With the arrows and Enter you go from one to another.', 'If the week is like the last one, press “The same as last week”.', 'In the totals you see them by person, project or company.'], value: { text: 'Hours in quarters. 1:30 is one hour and a half, and 1.5 also works.', good: E.hours, bad: E.hoursBad, why: 'It is not a quarter of an hour: write 1:15 or 1:30.' }, then: 'It is not the legal record of the working day.', related: ['hours-numbers', 'hours-company', 'team'] },

  // ── Fields that have a form, a limit or a doubt
  { id: 'hours-company', kind: 'field', goal: 'ask', title: 'The company of a person', what: 'For somebody who is not of your company: a subcontractor.', value: { text: 'The name of their company, always the same one. Empty: they are of your own team.', good: E.firm }, then: 'In the totals, the hours of each company go together.', related: ['hours', 'hours-numbers'], to: 'team' },
  { id: 'min-score', kind: 'field', goal: 'check', title: 'Lowest score accepted', what: 'A version with fewer points than this does not pass.', value: { text: 'A whole number from 0 to 100. With 100, nothing of what is checked fails.', good: E.score, bad: E.scoreBad, why: 'It goes up to 100.' }, then: 'Each version says if it reaches it. Start low and raise it later.', related: ['score', 'quality'], to: 'quality' },
  { id: 'pattern', kind: 'field', goal: 'check', title: 'The form of a code', what: 'How a code has to be written when only its number or some letters change.', value: { text: '[0-9]+ is any number and [A-Z] is one capital letter. The rest is written as it is. This one accepts FF-12.', good: E.pattern, bad: E.patternBad, why: 'The * alone does not mean “anything”. For that, write FF-.*' }, then: 'The whole code has to have that form, from beginning to end.', related: ['data-name', 'file-name'], to: 'rules' },
  { id: 'data-set', kind: 'field', goal: 'check', title: 'Group of data (property set)', what: 'The folder, inside the model, where a piece of data is kept.', value: { text: 'Its exact name. Leave it empty to look in all of them.', good: E.set, bad: E.setBad, why: 'With a space or another capital letter it is another name, and nothing is found.' }, related: ['data-name', 'element'], to: 'rules' },
  { id: 'data-name', kind: 'field', goal: 'check', title: 'Name of the data', what: 'What the data is called inside the model.', value: { text: 'Its exact name, often in English. The list shows the ones of your last model.', good: E.data, bad: E.dataBad, why: 'With a space or another capital letter it is another name, and nothing is found.' }, related: ['data-set', 'pattern'], to: 'rules' },
  { id: 'rule-number', kind: 'field', goal: 'check', title: 'A number in a rule', what: 'The limit that the data has to respect.', value: { text: 'Only the number, in the unit of the model. A comma or a point for the decimals.', good: E.number, bad: E.numberBad, why: 'Do not separate the thousands: write 1200,5.' }, related: ['data-name', 'pattern'], to: 'rules' },
  { id: 'severity', kind: 'field', goal: 'check', title: 'If one does not meet it', what: 'How serious it is not to meet the rule.', value: { text: 'Choose “It has to be corrected” for what the contract asks, and a warning for your own advice.' }, related: ['rules', 'except'], to: 'rules' },
  { id: 'except', kind: 'field', goal: 'check', title: 'Except', what: 'What the rule does not look at: a floor, a type or a code.', then: 'Other programs that read the IDS do not know the exceptions and check everything.', related: ['ids', 'severity'], to: 'rules' },
  { id: 'file-name', kind: 'field', goal: 'order', title: 'The name of a file', what: 'How files have to be called: parts, in order, with a sign between them.', value: { text: 'Project, company, zone, floor, type, trade, number, state and revision. M3 is a 3D model; A is architecture.', good: E.file, bad: E.fileBad, why: 'The parts are missing, and nobody knows which one is the good one.' }, related: ['discipline', 'pattern'] },
  { id: 'station', kind: 'field', goal: 'site', title: 'How far along the axis', what: 'How far it is from the beginning of the road or the line.', value: { text: 'Kilometres, a + and three digits for the metres. 3240 m also works.', good: E.station, bad: E.stationBad, why: 'Without the unit it could be metres or kilometres.' }, related: ['photos', 'place'] },
  { id: 'place', kind: 'field', goal: 'site', title: 'Where the building is', what: 'A point on the map of the world, in two numbers.', value: { text: 'First the latitude, then the longitude. The link of a map also works.', good: E.place, bad: E.placeBad, why: 'One number is missing: both are needed.' }, ask: 'Hello. When you are on the site, can you send me your location from your phone, or the two numbers of the map?', related: ['photos', 'ground'] },
  { id: 'height', kind: 'field', goal: 'site', title: 'Height of a level', what: 'How high a floor is, measured from the zero of the model.', value: { text: 'Metres. With a minus sign if it is under the zero.', good: E.height, bad: E.heightBad, why: 'Only a number: the name of the floor goes in its own box.' }, related: ['photos'] },
  { id: 'ground', kind: 'field', goal: 'site', title: 'Your own map under the model', what: 'Photos or drawings of the ground that somebody publishes on the internet.', value: { text: 'The address that the publisher gives, with {z}, {x} and {y} left as they are.', good: E.ground, bad: E.groundBad, why: 'It has to begin with https.' }, related: ['place', 'land'] },
  { id: 'land', kind: 'field', goal: 'site', title: 'Data of the land', what: 'Plots, limits or roads that a public office publishes, drawn around the building.', value: { text: 'The address of the service, of the kind called WFS.', good: E.land, bad: E.landBad, why: 'It has to begin with https.' }, related: ['ground', 'place'] },
  { id: 'bring', kind: 'field', goal: 'site', title: 'Bring a map or a drawing', what: 'An address that you were given, or a file: you see it in its place before keeping it.', value: { text: 'The whole address, as it was given to you. Or a file: PNG, JPG, TIFF, SVG, PDF or DXF.' }, then: 'If a drawing does not say where it goes, you press two or three points of it.', related: ['ground', 'land', 'place'] },
  { id: 'price', kind: 'field', goal: 'show', title: 'Price of one unit', what: 'What one piece or one cubic metre costs you. You write it: we do not know prices.', value: { text: 'A number, with a comma or a point for the cents.', good: E.price, bad: E.priceBad, why: 'It could be 1200 or 1,2. Write 1200.' }, then: 'The cost of what changed is counted with your prices, in this browser.', related: ['compare', 'value'] },
  { id: 'fix-days', kind: 'field', goal: 'ask', title: 'Days to fix it', what: 'The date of each problem, counted from the day the version arrives.', value: { text: 'A whole number of days. Empty: without a date.', good: E.days }, related: ['issues', 'send'] },
  { id: 'quick-line', kind: 'field', goal: 'ask', title: 'Write it all in one line', what: 'Write as you would say it. The day and the person are understood.', value: { text: 'What has to be done, for when and who. If the person is new, you are asked.', good: E.quick }, then: '@ for the person, # for a label and ! for urgent also work. “2h” is what it takes.', related: ['work', 'repeat'], to: 'work' },
  { id: 'repeat', kind: 'field', goal: 'ask', title: 'Something that comes back', what: 'A task of every day, every week, every two weeks or every month.', value: { text: 'Say it at the end of the line, or choose it in the task.', good: E.each }, then: 'When you finish it, the next one is written by itself, for the same people. The ones of every day skip the weekend.', related: ['quick-line', 'work'], to: 'work' },
  { id: 'delivery-kind', kind: 'field', goal: 'ask', title: 'Kind of delivery', what: 'What you want from whoever looks at it.', value: { text: '“Final” is what you hand over; “to ask for an opinion” is not finished yet.' }, related: ['delivery-who', 'delivery'], to: 'work' },
  { id: 'delivery-who', kind: 'field', goal: 'ask', title: 'Who looks at a delivery', what: 'The person who says yes, or sends it back and says why.', then: 'It is accepted when everybody you asked says yes.', related: ['delivery-kind', 'delivery'], to: 'work' },

  // ── The words. Those that everybody writes the same keep their letters.
  { id: 'work-keys', kind: 'word', goal: 'ask', title: 'The keyboard in Work', what: 'c goes to the line, j and k go through the list, and Ctrl + Z undoes.', related: ['work', 'say-it'] },
  { id: 'hours-numbers', kind: 'word', goal: 'ask', title: 'Planned, booked and effective hours', what: 'Planned is what a task needs; booked, what was worked; effective, what went into finished tasks.', then: 'If a finished task is opened again, what is booked from then on is done twice. Within ten minutes, by the same person, it was a slip.', related: ['hours', 'work'], to: 'team' },
  { id: 'ifc', kind: 'word', goal: 'words', title: 'IFC', what: 'The file of a building in 3D, with what each piece is. Any BIM program can save it.', inside: { text: IFC_LINE, says: 'It is text: one line for each piece. This one is a door, with its name, its height and its width.' }, ask: 'Hello. Can you send me the building as an IFC file? If your program has “Export”, look for IFC in its list.', related: ['element', 'version'] },
  { id: 'rule', kind: 'word', goal: 'words', title: 'Rule', what: 'Something that every piece has to meet: that each door says how long it resists fire.', related: ['rules', 'ids'] },
  { id: 'ids', kind: 'word', goal: 'words', title: 'IDS', what: 'A list of rules that a computer can check in a model.', inside: { text: IDS_LINES, says: 'It is text too: this piece asks each door how long it resists fire.' }, ask: 'Hello. Which data do you ask for in the model? If you have it as an IDS file, that one; if not, the document where it is written.', related: ['rules', 'eir'] },
  { id: 'eir', kind: 'word', goal: 'words', title: 'EIR', what: 'The document where the client says which information they want in the model.', related: ['rules', 'ids'] },
  { id: 'bcf', kind: 'word', goal: 'words', title: 'BCF', what: 'A file with problems of a model, to pass them from one program to another.', related: ['issues'] },
  { id: 'clash', kind: 'word', goal: 'words', title: 'Clash', what: 'Two pieces in the same place: a pipe that goes through a beam.', related: ['clashes', 'element'] },
  { id: 'version', kind: 'word', goal: 'words', title: 'Version', what: 'The same model on another day, after somebody changed it.', related: ['projects', 'compare'] },
  { id: 'delivery', kind: 'word', goal: 'words', title: 'Delivery', what: 'A version that is given to somebody so that they accept it or send it back.', related: ['delivery-kind', 'version'] },
  { id: 'discipline', kind: 'word', goal: 'words', title: 'Discipline', what: 'The part of the building that a model is about: architecture, structure, pipes…', related: ['clashes'] },
  { id: 'element', kind: 'word', goal: 'words', title: 'Element', what: 'Each piece of the model: a door, a wall, a beam.', related: ['guid', 'data-set'] },
  { id: 'guid', kind: 'word', goal: 'words', title: 'GlobalId', what: 'The number that each piece carries inside. If two have the same one, they get mixed up.', related: ['element', 'quality'] },
  { id: 'score', kind: 'word', goal: 'words', title: 'Health Score', what: 'From 0 to 100, how well a model is made. The higher, the better.', related: ['min-score', 'quality'] },
  { id: 'lod', kind: 'word', goal: 'words', title: 'LOD', what: 'How finished the pieces are. At 300, with their real size and place; at 100, only an idea.', related: ['element', 'eir'] },
  { id: 'iso-19650', kind: 'word', goal: 'words', title: 'ISO 19650', what: 'The international standard about how a team names, checks and hands over the information of a building.', related: ['eir', 'version'] },
  { id: 'class-code', kind: 'word', goal: 'words', title: 'Classification code', what: 'A number for each kind of piece, taken from a shared list. Uniclass and guBIMclass are two.', related: ['element', 'rules'] },
  { id: 'load-bearing', kind: 'word', goal: 'words', title: 'Load-bearing', what: 'A piece that holds up others. The model says it with the data LoadBearing.', related: ['element', 'data-name'] },
  { id: 'no-kind', kind: 'word', goal: 'words', title: 'Element without a type', what: 'A piece saved without saying what it is. No rule about walls or doors finds it.', related: ['element', 'quality'] },
  { id: 'video-360', kind: 'word', goal: 'words', title: '360 video', what: 'A video that looks to all sides at once. It is to look at, not to measure.', related: ['built', 'day'] },
]
export const ENTRIES: readonly HelpEntry[] = LIST
const BY_ID = new Map(LIST.map((e) => [e.id, e]))
export const entryOf = (id: string): HelpEntry | undefined => BY_ID.get(id)
