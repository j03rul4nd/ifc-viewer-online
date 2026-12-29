// ─── Plan detail pages ×10: /pricing/<plan>/ ──────────────────────────────────
// One page per paid plan on /pricing/ (one-off report, Pro, Project): what each
// part of the plan removes from the reader's week, shown on real captures of
// the app with the Wukang Mansion IFC (scripts/seo/plan-captures/capture.cjs).
// Prices are never written here: the generator fills {p} {y} {t} {s} {n} {k}
// from pricing-data.ts. Figures quoted from captures (score 83, 2,621 issues,
// 64 clashes in 57 groups, 12 s) are what the app printed in that run. Its
// estimate of rework in euros is not quoted: nobody measured it.
// Nothing here may promise a feature that is not on the plan's card (D-370).

import type { PricingLang } from '../../../src/lib/pricing/pricing-paths'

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
  problemLabel: 'Common problem',
  savedLabel: 'Result',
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
      title: 'Send a verifiable IFC report | IFC Viewer Online',
      description: 'Give your client the corrected IFC and a link to check the results for that exact file. Pay once, without a subscription.',
      h1: 'Send a verifiable IFC report',
      lead: 'Give your client the corrected IFC and a link to check the results for that exact file. Pay once, without a subscription.',
      priceLine: '{p} per model · 5 models for {q} · no subscription',
      proof: [
        { n: '83', label: 'Health Score, out of 100' },
        { n: '2,621', label: 'findings sorted by impact' },
        { n: '≈ 12 s', label: 'to check 2,610 elements' },
      ],
      features: [
        { h: 'Show what you checked',
          problem: 'A client faced with a long list of warnings may struggle to see what matters.',
          body: 'The report starts with a score out of 100. It shows the results of the checks and highlights which fixes to tackle first.',
          saved: 'Your client can look up the result of each check.',
          alt: 'Real capture: Wukang Mansion in 3D with the validation drawer, Health Score 83 and the fix-first list: missing type 2,113, space without floor area 497' },
        { h: 'Find the affected elements',
          problem: 'One door can be hard to find among hundreds of elements.',
          body: 'Select an issue to see the affected elements in 3D. Group them by storey or type and consult the fix guides for your design software.',
          saved: 'You know what to review before exporting the IFC again.',
          alt: 'Real clip: clicking “Show in 3D” on the first findings of the Wukang Mansion model frames the affected elements' },
        { h: 'Identify the exact file',
          problem: 'Two versions can have the same file name.',
          body: 'A digital fingerprint identifies the file you checked. Your client can follow the link to verify that the IFC they received matches the report. The link stays available for {k} months.',
          saved: 'You can both refer back to the same results.',
          alt: 'Real capture: delivery report of a passing file with each check, the file SHA-256 and how to verify it' },
      ],
      compare: [
        { row: 'Find what is wrong in a model', hand: 'Hours of clicking through elements', generic: 'You see geometry, not quality', plan: '45 rules in seconds, sorted by impact' },
        { row: 'Explain it to the client', hand: 'Screenshots in an email', generic: 'Screenshots in an email', plan: 'One link with score, findings and fixes' },
        { row: 'Prove it later', hand: 'Find the original files', generic: 'Check the file name and date', plan: 'Report kept {k} months with file fingerprint' },
        { row: 'Cost', hand: 'Your time', generic: 'A licence per seat', plan: '{p} once, no subscription' },
      ],
      faq: [
        { q: 'What does the report add to the free check?', a: 'You can check the model and its IDS requirements for free. The one-off payment adds the IFC with the available automatic fixes and a report with a verifiable link for {k} months.' },
        { q: 'Where is my model stored?', a: 'The original IFC stays on your device. Only the report, the fixed file and the link are kept, in the EU, for {k} months. You can delete them at any time.' },
        { q: 'Can I buy several?', a: 'Yes: five reports cost {q}, to use over any models you deliver.' },
        { q: 'When can I buy it?', a: 'Payments are not open yet. Leave your email and you hear first, with the founding terms.' },
      ],
    },
    pro: {
      title: 'Pro · Organise your BIM projects and versions',
      description: 'Your personal workspace for models, drawings and documents. See what changed since the last delivery and what still needs work.',
      h1: 'Organise your projects and versions',
      lead: 'Your personal workspace for models, drawings and documents. See what changed since the last delivery and what still needs work.',
      priceLine: '{p} per month · {y} per month billed yearly · 1 person',
      proof: [
        { n: '64', label: 'clashes found in one model' },
        { n: '12 s', label: 'to test 2,505 elements in the browser' },
        { n: '57', label: 'groups to decide on, not 64 loose clashes' },
      ],
      features: [
        { h: 'Review disciplines together',
          problem: 'A pipe and a beam can each look fine in isolation.',
          body: 'Bring structural and services models into one view. When two elements intersect, find the storey and see how far they overlap.',
          saved: 'Review related issues together and decide which need changes.',
          alt: 'Reviewing an intersection between two elements in the Wukang Mansion model.' },
        { h: 'Follow an issue into the next version',
          problem: 'It can be hard to tell from screenshots whether a problem is still there.',
          body: 'Isolate the elements and inspect the same spot in 3D. If the problem remains, export the issue as BCF to open in a compatible tool.',
          saved: 'Check the fix before you close the issue.',
          alt: 'Real clip: stepping through clash issues on the Wukang Mansion model, each one framed in see-through' },
        { h: 'Prepare a client delivery',
          problem: 'Each client asks for different information. It is easy to miss a requirement.',
          body: 'Reuse the client’s template. Link tender or EIR requirements to rules you can check and documents you need to review. Prepare a report with the results.',
          saved: 'See what was checked and what needs manual review.',
          alt: 'Real capture: the HTML clash report exported from the Wukang Mansion model' },
        { h: 'Find the version you delivered',
          problem: 'Email threads and similar file names can make it hard to find what you sent.',
          body: 'Organise each project’s models, drawings and documents by discipline. Open the history to compare the latest delivery with earlier versions.',
          saved: 'Pick up the review without piecing the project back together from emails.',
          alt: 'Real capture: the Wukang Mansion IFC in the viewer, light theme, 3/4 view' },
      ],
      compare: [
        { row: 'Organise projects', hand: 'Folders and attachments', generic: 'Separate files', plan: 'Models and documents by project' },
        { row: 'Compare versions', hand: 'Find earlier copies', generic: 'Open two files', plan: 'Version history and changes in 3D' },
        { row: 'Repeat a review', hand: 'Read the brief again', generic: 'Set up the rules', plan: 'Client templates' },
        { row: 'Review issues', hand: 'Compare screenshots', generic: 'Visual inspection', plan: 'Issues located in 3D and BCF export' },
        { row: 'Prepare a delivery', hand: 'Write a summary', generic: 'Model screenshots', plan: 'Report with the results' },
      ],
      faq: [
        { q: 'Do I need Pro to compare two files?', a: 'You can compare two IFC files for free. Pro keeps the project history, requirements and tasks so you can pick up the review when a new version arrives.' },
        { q: 'Can I keep using my design software?', a: 'Yes. Keep modelling in your usual application. Export the IFC to review it here and send issues back to compatible tools using BCF.' },
        { q: 'When should I choose Project?', a: 'Use Pro to manage your own deliveries. Choose Project if several people need to share files, assign tasks and approve versions.' },
        { q: 'Monthly or yearly?', a: 'Monthly is {p}. Yearly lowers it to {y} a month, {t} a year.' },
        { q: 'When can I buy it?', a: 'Payments are not open yet. Leave your email and you hear first, with the founding terms.' },
      ],
    },
    project: {
      title: 'Project · Coordinate BIM deliveries with your team',
      description: 'Share projects with your team. Everyone can see who needs to fix what, when it’s due and which version was approved.',
      h1: 'Coordinate your team’s deliveries',
      lead: 'Share projects with your team. Everyone can see who needs to fix what, when it’s due and which version was approved.',
      priceLine: '{p} a month for your company, all projects included · {y} billed yearly · {s} seats',
      proof: [
        { n: '1 of 4', label: 'deliveries accepted in the demo, three sent back with the reason' },
        { n: 'IDS 1.0', label: 'requirements, checked on every delivery' },
        { n: '0', label: 'seats used by subcontractors' },
      ],
      features: [
        { h: 'Collect models in one place',
          problem: 'Each discipline sends files through a different channel.',
          body: 'Share a project link with your suppliers. When a file arrives, see which requirements it meets and where to request changes.',
          saved: 'The team can find the submission and the reason it was returned.',
          alt: 'Real capture: delivery control, 1 of 4 deliveries accepted, three rejected with the reason and the fix' },
        { h: 'Give everyone the same requirements',
          problem: 'Architects and engineers are working from different copies of the brief.',
          body: 'Set the project requirements and share the IDS file. Each supplier can check their model against the same rules before sending it.',
          saved: 'The person preparing the model and the reviewer use the same criteria.',
          alt: 'Real capture: the IDS editor with the requirement the deliveries are checked against' },
        { h: 'Give each task an owner and a deadline',
          problem: 'After a meeting nobody remembers who agreed to fix the issue.',
          body: 'Assign the issue, point to the exact spot in the model and set a due date. The plan includes {s} internal users. Suppliers who only send files do so for free without using a seat.',
          saved: 'Everyone can see what is outstanding before the next meeting.',
          alt: 'Real capture: delivery control in dark theme, the same four deliveries decided' },
        { h: 'See who approved which version',
          problem: 'An email approval might refer to an earlier file.',
          body: 'Record each decision against the file you reviewed. Explain any request for changes. Choose which models and updates to display on the client page.',
          saved: 'The team keeps the full history and the client sees the updates you select.',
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
        { q: 'Is there a separate charge for each project?', a: 'For {p} a month, your company shares {s} seats and 150 monthly checks across all projects.' },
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

export const DETAIL_COPY: Record<PricingLang, DetailCopy> = { en, ...DETAIL_I18N } as Record<PricingLang, DetailCopy>
export const DETAIL_EN = en
