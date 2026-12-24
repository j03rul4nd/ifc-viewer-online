// ─── Plan detail pages ×10: /pricing/<plan>/ ──────────────────────────────────
// One page per paid plan on /pricing/ (one-off report, Pro, Project): what each
// part of the plan removes from the reader's week, shown on real captures of
// the app with the Wukang Mansion IFC (scripts/seo/plan-captures/capture.cjs).
// Prices are never written here: the generator fills {p} {y} {t} {s} {n} {k}
// from pricing-data.ts. Figures quoted from captures (score 83, 2,621 issues,
// 64 clashes in 12 s, ≈ 98,250 € rework) are what the app printed in that run.
// Nothing here may promise a feature that is not on the plan's card (D-370).

import type { PricingLang } from '../../../src/lib/pricing/pricing-paths'
import { fillConversionDeep } from '../../../src/lib/plans/conversion-limits'
import { BUY_ONLINE } from '../buy-online'

export const DETAIL_PLANS = ['report', 'pro', 'project'] as const
export type DetailPlan = (typeof DETAIL_PLANS)[number]

export interface Feature { h: string; problem: string; body: string; saved: string; alt: string }
export interface CompareRow { row: string; hand: string; generic: string; plan: string }
export interface PlanText {
  title: string
  description: string
  h1: string
  lead: string
  priceLine: string
  proof: { n: string; label: string }[]
  features: Feature[]
  compare: CompareRow[]
  faq: { q: string; a: string }[]
}
export interface DetailCopy {
  back: string
  seeAll: string
  early: string
  realCapture: string
  clipNote: string
  problemLabel: string
  savedLabel: string
  proofH: string
  proofNote: string
  compareH: string
  colTask: string
  colHand: string
  colGeneric: string
  faqH: string
  ctaH: string
  ctaSub: string
  ctaBtn: string
  ctaFree: string
  otherH: string
  plans: Record<DetailPlan, PlanText>
}

const en: DetailCopy = {
  back: 'All plans',
  seeAll: 'See everything in {name}',
  early: 'Early access: not on sale yet',
  realCapture: 'Real capture of the app, Wukang Mansion IFC (14.7 MB)',
  clipNote: 'Clip of the real app. Paused when you prefer reduced motion.',
  problemLabel: 'What it removes',
  savedLabel: 'What you get back',
  proofH: 'Measured on one real model',
  proofNote: 'Wukang Mansion, Shanghai: reference IFC, LOD 200/300, 2,610 elements. Numbers as the app printed them.',
  compareH: 'Compared with the usual way',
  colTask: 'Task',
  colHand: 'By hand',
  colGeneric: 'A generic viewer',
  faqH: 'Questions',
  ctaH: 'Hear first when {name} opens',
  ctaSub: 'Payments are not open yet. Leave your email on the pricing page and we write once when the plan opens, with the founding terms.',
  ctaBtn: 'Tell me when {name} opens',
  ctaFree: 'Try the free viewer now',
  otherH: 'Other plans',
  plans: {
    report: {
      title: 'One-off report — IFC quality report you can share | IFC Viewer Online',
      description: 'One IFC model checked in your browser, with a report and a verifiable link kept {k} months. {p} per model, no subscription. The original IFC is never stored.',
      h1: 'Prove one model’s quality to your client, without a subscription.',
      lead: 'Send one model with proof that it passes: the fixed IFC, a report with every check, and a link your client can verify. Once, no subscription.',
      priceLine: '{p} per model · 5 models for {q} · no subscription',
      proof: [
        { n: '83', label: 'Health Score, out of 100' },
        { n: '2,621', label: 'findings sorted by impact' },
        { n: '≈ 12 s', label: 'to check 2,610 elements' },
      ],
      features: [
        { h: 'A score the client understands',
          problem: 'Long lists of warnings nobody on the client side can read, and a back-and-forth to explain them.',
          body: '45 rules on schema, spatial structure, data quality and ISO 19650 naming give one Health Score. The report opens with the score and the three fixes that recover the most points.',
          saved: 'One link replaces the call where you explain what a warning means.',
          alt: 'Real capture: Wukang Mansion in 3D with the validation drawer, Health Score 83 and the fix-first list: missing type 2,113, space without floor area 497' },
        { h: 'Every finding, located',
          problem: 'Searching a model element by element to find the one wall without a type.',
          body: 'Each finding points at the elements in 3D and groups them by rule, storey and class. Fix guides say what to change in the authoring tool.',
          saved: 'The modeller fixes in one pass instead of three rounds of comments.',
          alt: 'Real clip: clicking “Show in 3D” on the first findings of the Wukang Mansion model frames the affected elements' },
        { h: 'Checked in your browser, kept {k} months',
          problem: 'A check that only exists on your screen, which nobody else can verify later.',
          body: 'The model is checked in your browser. The report and the link stay online for {k} months with the file fingerprint, so anyone can confirm it is the same file. The original IFC is never stored.',
          saved: 'When a dispute comes up months later, the report is still there.',
          alt: 'Real capture: delivery report of a passing file with each check, the file SHA-256 and how to verify it' },
      ],
      compare: [
        { row: 'Find what is wrong in a model', hand: 'Hours of clicking through elements', generic: 'You see geometry, not quality', plan: '45 rules in seconds, sorted by impact' },
        { row: 'Explain it to the client', hand: 'Screenshots in an email', generic: 'Screenshots in an email', plan: 'One link with score, findings and fixes' },
        { row: 'Prove it later', hand: 'Not possible', generic: 'Not possible', plan: 'Report kept {k} months with file fingerprint' },
        { row: 'Cost', hand: 'Your time', generic: 'A licence per seat', plan: '{p} once, no subscription' },
      ],
      faq: [
        { q: 'Is the free check not enough?', a: 'The free Health Score runs in your browser and shows the same rules. The paid report adds the fixed file and a link that stays online for {k} months, which is what a client or a contract needs as evidence.' },
        { q: 'Where is my model stored?', a: 'Nowhere: the original IFC is never stored. Only the report, the fixed file and the link are kept, in the EU, for {k} months. You can delete them at any time.' },
        { q: 'Can I buy several?', a: 'Yes: five reports cost {q}, to use over any models you deliver.' },
        { q: 'When can I buy it?', a: 'Payments are not open yet. Leave your email and you hear first, with the founding terms.' },
      ],
    },
    pro: {
      title: 'Pro plan — clash detection, client reports and heavy files | IFC Viewer Online',
      description: 'Pro for one person: clash detection with BCF, CSV and HTML, heavy files up to {convMax} MB opened for you{soon| (coming)}. {p}/month, {y} yearly.',
      h1: 'Deliver checked models to your clients, on your own.',
      lead: 'For the person who sends models out: every revision checked, every change marked, every report with your name on it.',
      priceLine: '{p} per month · {y} per month billed yearly ({t} a year) · 1 person',
      proof: [
        { n: '64', label: 'clashes found in one model' },
        { n: '12 s', label: 'to test 2,505 elements in the browser' },
        { n: '≈ 98,250 €', label: 'rework estimated before it reaches site' },
      ],
      features: [
        { h: 'Clash detection across models',
          problem: 'Clashes discovered by the client, or on site, after the model has been accepted.',
          body: 'Test a model against itself or against the other disciplines. Results are grouped into issues, with the overlap in millimetres, the storey and an estimated rework cost per clash. Ignore rules and a test matrix keep the noise out.',
          saved: 'On this model: 64 clashes in 57 groups, 543 false positives filtered, in 12 seconds.',
          alt: 'Real capture: clash detection on the Wukang Mansion IFC, 64 clashes in 57 groups, 2,505 elements in 12 s, estimated rework 98,250 €, one clash expanded with a 298 mm overlap' },
        { h: 'Walk the clashes, decide, export',
          problem: 'Copying clashes one by one into a spreadsheet and screenshots for the meeting.',
          body: 'Step through issues with the keyboard, see each one in see-through, isolate or in a section box, mark it approved or resolved, and export BCF 2.1, BCF 3.0, CSV or an HTML report.',
          saved: 'The coordination meeting starts from a list, not from screenshots.',
          alt: 'Real clip: stepping through clash issues on the Wukang Mansion model, each one framed in see-through' },
        { h: 'Reports with your logo',
          problem: 'Sending a client a report that looks like someone else’s tool.',
          body: 'The clash and quality reports carry your name and logo. The client gets one file that opens anywhere, with the summary first and every issue listed.',
          saved: 'Your check becomes a deliverable the client can forward.',
          alt: 'Real capture: the HTML clash report exported from the Wukang Mansion model' },
        { h: 'Heavy files opened for you',
          problem: 'Models scattered across laptops, email attachments and transfer links that expire.',
          body: 'Files up to {convMax} MB are opened on our servers, {convMonth} a month{soon| (coming)}, and your deliverables are kept online in the EU. 20 GB for your projects is coming. The viewer itself stays free and local.',
          saved: 'Open the last version of any project from any machine.',
          alt: 'Real capture: the Wukang Mansion IFC in the viewer, light theme, 3/4 view' },
      ],
      compare: [
        { row: 'Find clashes', hand: 'Section by section, by eye', generic: 'Usually not included', plan: 'Automatic, grouped into issues, with rework estimate' },
        { row: 'Filter false positives', hand: 'Your judgement, every time', generic: 'Not included', plan: 'Ignore rules and a test matrix, saved' },
        { row: 'Hand results to the team', hand: 'Spreadsheet and screenshots', generic: 'Screenshots', plan: 'BCF 2.1 / 3.0, CSV, HTML report' },
        { row: 'Look professional to the client', hand: 'Depends on your template', generic: 'Another brand on the report', plan: 'Your logo on every report' },
        { row: 'Keep projects', hand: 'Local folders and email', generic: 'Local files', plan: 'Your deliverables; 20 GB (coming)' },
      ],
      faq: [
        { q: 'Can I try clash detection now?', a: 'Yes. The preview in the free viewer runs the full test and shows every count; the first 20 issues are listed and exports are part of Pro.' },
        { q: 'Are my models uploaded to run clashes?', a: 'No. Clash detection runs in your browser. Only opening a heavy file in Pro uploads it, and only when you choose to.' },
        { q: 'How is the rework cost estimated?', a: 'From the overlapping element types and a cost per intervention that you can change. It is an order of magnitude to prioritise, not a quote.' },
        { q: 'Monthly or yearly?', a: 'Monthly is {p}. Yearly lowers it to {y} a month, {t} a year.' },
        { q: 'When can I buy it?', a: 'Payments are not open yet. Leave your email and you hear first, with the founding terms.' },
      ],
    },
    project: {
      title: 'Project plan — delivery control with IDS for your supply chain | IFC Viewer Online',
      description: 'Project: one upload link per project checks every IFC against your requirements. Free subcontractors, 5 people. Guided pilot. {p}/month, all projects.',
      h1: 'Only accept deliveries that meet your requirements.',
      lead: 'For whoever receives models: subcontractors check against your requirements before sending, and you only open what passes.',
      priceLine: '{p} a month for your company, all projects included · {y} billed yearly ({t} a year) · {s} seats',
      proof: [
        { n: '1 of 4', label: 'deliveries accepted in the demo, three sent back with the reason' },
        { n: 'IDS 1.0', label: 'requirements, checked on every delivery' },
        { n: '0', label: 'seats used by subcontractors' },
      ],
      features: [
        { h: 'A delivery link that checks before you accept',
          problem: 'Opening every incoming model to discover, again, that names, classifications or property sets are missing.',
          body: 'Subcontractors upload to one link. Each file is checked against the project’s requirements and you see which ones meet them, which do not, why, and the fix to send back.',
          saved: 'You review only files that already pass; the rest go back with the reason attached.',
          alt: 'Real capture: delivery control, 1 of 4 deliveries accepted, three rejected with the reason and the fix' },
        { h: 'Your IDS requirements, per project',
          problem: 'Requirements in a PDF that nobody checks until the model is already wrong.',
          body: 'Write or import IDS 1.0 requirements per project in an editor, and every delivery is checked against exactly that. The same IDS can go to the subcontractors before they model.',
          saved: 'The requirement and the check are the same file, so there is nothing to argue about.',
          alt: 'Real capture: the IDS editor with the requirement the deliveries are checked against' },
        { h: 'Unlimited subcontractors, free',
          problem: 'Paying a seat for every company that only needs to send you a file.',
          body: 'People who deliver do not count as seats and never pay. {s} people on your team are included, with 150 checks a month.',
          saved: 'The whole supply chain, on every project, for one price.',
          alt: 'Real capture: delivery control in dark theme, the same four deliveries decided' },
        { h: 'A record of every delivery',
          problem: 'No record of who delivered what, when, and why it was accepted.',
          body: 'Every delivery, check result and decision is kept with the file fingerprint. A data contract for your legal team is available on request.',
          saved: 'When a claim comes, the history answers it.',
          alt: 'Real capture: Wukang Mansion model with the Health Score drawer, the check every delivery goes through' },
      ],
      compare: [
        { row: 'Receive models', hand: 'Email and transfer links', generic: 'Shared folder', plan: 'One delivery link per project' },
        { row: 'Check requirements', hand: 'Open each file, compare with a PDF', generic: 'Not included', plan: 'IDS checked on every delivery, automatically' },
        { row: 'Send back what fails', hand: 'Write an email per file', generic: 'Write an email per file', plan: 'Reason and fix attached to the rejection' },
        { row: 'Subcontractor cost', hand: '—', generic: 'A seat per company', plan: 'Free and unlimited' },
        { row: 'Prove what happened', hand: 'Search your inbox', generic: 'File dates', plan: 'Auditable history with fingerprints' },
      ],
      faq: [
        { q: 'Does the price go up with each project?', a: 'No. {p} a month covers your whole company, with all its projects. The {s} seats, the storage and the 150 checks a month are shared between them.' },
        { q: 'Do subcontractors need an account?', a: 'They need the delivery link and an email. They never pay and do not count as seats.' },
        { q: 'Can I use my own IDS?', a: 'Yes. Import any IDS 1.0 file or write the requirements in the editor; the free viewer already checks IDS in your browser.' },
        { q: 'Is there a launch offer?', a: 'Founding customers get {d}% off the first year on yearly billing, for Pro and Project. {f} places; the offer closes on 31 January 2027.' },
        { q: 'When can I start?', a: 'Project starts as a guided pilot, with a call. Leave your email and we set it up with you.' },
      ],
    },
  },
}

// Other languages are filled in below; a missing language falls back to English
// only in development (the i18n test fails if one is missing).
import { DETAIL_I18N } from './plan-detail-i18n'

export const DETAIL_COPY: Record<PricingLang, DetailCopy> = fillConversionDeep({ en, ...DETAIL_I18N } as Record<PricingLang, DetailCopy>, BUY_ONLINE)
export const DETAIL_EN = DETAIL_COPY.en
