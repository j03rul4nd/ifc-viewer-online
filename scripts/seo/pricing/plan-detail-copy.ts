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
import { fillConversionDeep } from '../../../src/lib/plans/conversion-limits'
import { BUY_ONLINE } from '../buy-online'
import { whenReady } from '../workspace-ready'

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
  problemLabel: 'Common problem',
  savedLabel: 'Result',
  proofH: 'Measured on one real model',
  proofNote: 'Wukang Mansion, Shanghai: reference IFC, LOD 200/300, 2,610 elements. Numbers as the app printed them.',
  compareH: 'How your workflow changes',
  colTask: 'Task',
  colHand: 'By hand',
  colGeneric: 'A generic viewer',
  faqH: 'Frequently asked questions',
  ctaH: 'We write to you when {name} opens',
  ctaSub: 'Payments are not open yet. Leave your email on the pricing page and we write once when the plan opens, with the founding terms.',
  ctaBtn: 'Tell me when {name} opens',
  ctaFree: 'Try the free viewer now',
  otherH: 'Other plans',
  plans: {
    report: {
      title: 'Send a verifiable IFC report | IFC Viewer Online',
      description: 'Give your client the corrected IFC and a link to check the results for that exact file. Pay once, without a subscription.',
      h1: 'Give your client an IFC report they can verify',
      lead: 'Send the corrected IFC with a link to the results for that exact version. Pay once, without a subscription.',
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
          saved: 'Your client knows what to review first and where to find the details.',
          alt: 'Real capture: Wukang Mansion in 3D with the validation drawer, Health Score 83 and the fix-first list: missing type 2,113, space without floor area 497' },
        { h: 'Find the affected elements',
          problem: 'One door can be hard to find among hundreds of elements.',
          body: 'Select an issue to see the affected elements in 3D. Group them by storey or type and consult the fix guides for your design software.',
          saved: 'You know what to review before exporting the IFC again.',
          alt: 'Real clip: clicking “Show in 3D” on the first findings of the Wukang Mansion model frames the affected elements' },
        { h: 'Check which version the report covers',
          problem: 'Two versions can have the same file name.',
          body: 'A digital fingerprint identifies the file you checked. Your client can follow the link to verify that the IFC they received matches the report. The link stays available for {k} months.',
          saved: 'You can both refer back to the same results.',
          alt: 'Real capture: delivery report of a passing file with each check, the file SHA-256 and how to verify it' },
      ],
      compare: [
        { row: 'Find missing data', hand: 'Read properties one by one', generic: 'Visual inspection', plan: 'Results by rule and element' },
        { row: 'Explain it to the client', hand: 'Screenshots in an email', generic: 'Screenshots in an email', plan: 'One link with score, findings and fixes' },
        { row: 'Prove it later', hand: 'Find the original files', generic: 'Check the file name and date', plan: 'Report kept {k} months with file fingerprint' },
        { row: 'Cost', hand: 'Your time', generic: 'Depends on the viewer', plan: '{p} once, no subscription' },
      ],
      faq: [
        { q: 'What does the report add to the free check?', a: 'You can check the model and its IDS requirements for free. The one-off payment adds the IFC with the available automatic fixes and a report with a verifiable link for {k} months.' },
        { q: 'Where is my model stored?', a: 'The original IFC is checked in your browser. The report, corrected file and link are kept in the EU for {k} months.' },
        { q: 'Can I buy several?', a: 'You can buy five reports for {q} and use them for different models.' },
        { q: 'When can I buy it?', a: 'Payments are not open yet. Leave your email and we write when it opens, with the founding terms.' },
      ],
    },
    pro: {
      title: 'Pro · Organise your BIM projects and versions',
      description: 'Organise files, compare versions and review issues. Convert files up to {convMax} MB{soon| (coming)}.',
      h1: 'Organise your projects and versions',
      lead: 'Organise your models, compare the versions you choose and prepare each delivery using your client’s requirements.',
      priceLine: '{p} per month · {y} per month billed yearly ({t} a year) · 1 person',
      proof: [
        { n: '64', label: 'clashes found in one model' },
        { n: '12 s', label: 'to test 2,505 elements in the browser' },
        { n: '57', label: 'groups to decide on, not 64 loose clashes' },
      ],
      features: [
        { h: 'Review models from different disciplines together',
          problem: 'A pipe and a beam can each look fine in isolation.',
          body: 'Bring structural and services models into one view. If a pipe crosses a beam, find the storey and see how far they overlap.',
          saved: 'Review related issues together and decide which need changes.',
          alt: 'Reviewing an intersection between two elements in the Wukang Mansion model.' },
        { h: 'Follow an issue into the next version',
          problem: 'It can be hard to tell from screenshots whether a problem is still there.',
          body: 'Inspect the same spot in both versions. If the issue remains, export a BCF file to open it in a compatible tool.',
          saved: 'Check the fix before you close the issue.',
          alt: 'Real clip: stepping through clash issues on the Wukang Mansion model, each one framed in see-through' },
        { h: 'Verifiable certificates with your logo',
          problem: 'Sending a client a report that looks like someone else’s tool.',
          body: 'The certificate your client opens from a link carries your logo, on screen and in print. On the delivery reports, certificates and version comparisons you download, the logo is already free. On measurement reports it comes with the Project plan.',
          saved: 'Your check becomes a deliverable the client can forward.',
          alt: 'Real capture: the HTML clash report exported from the Wukang Mansion model' },
        { h: 'Heavy files opened for you',
          problem: 'A model too heavy for the computer in front of you.',
          body: 'Files up to {convMax} MB opened on our servers, {convMonth} a month{soon| (coming)}. Today you can try a conversion with a free account. Your deliverables kept online in the EU for 90 days, and 20 GB for your projects, are coming. The viewer itself stays free and local.',
          saved: 'Open a heavy model without your computer running out of memory.',
          alt: 'Real capture: the Wukang Mansion IFC in the viewer, light theme, 3/4 view' },
      ],
      compare: [
        { row: 'Find clashes', hand: 'Section by section, by eye', generic: 'Usually not included', plan: 'Automatic, grouped into issues, with rework estimate' },
        { row: 'Filter false positives', hand: 'Your judgement, every time', generic: 'Not included', plan: 'Ignore rules and a test matrix, saved' },
        { row: 'Hand results to the team', hand: 'Spreadsheet and screenshots', generic: 'Screenshots', plan: 'BCF 2.1 / 3.0, CSV, HTML report' },
        { row: 'Look professional to the client', hand: 'Depends on your template', generic: 'Another brand on the report', plan: 'Your logo on the certificate they verify' },
        { row: 'Keep projects', hand: 'Local folders and email', generic: 'Local files', plan: 'Your deliverables for 90 days; 20 GB (coming)' },
      ],
      faq: [
        { q: 'Can I try clash detection now?', a: 'Yes. The preview in the free viewer runs the full test and shows every count; the first 20 issues are listed and exports are part of Pro.' },
        { q: 'Are my models uploaded to run clashes?', a: 'No. Clash detection runs in your browser. Only opening a heavy file in Pro uploads it, and only when you choose to.' },
        { q: 'How is the rework cost estimated?', a: 'From the overlapping element types and a cost per intervention that you can change. It is an order of magnitude to prioritise, not a quote.' },
        { q: 'Monthly or yearly?', a: 'Pay {p} monthly or {t} yearly, equivalent to {y} a month.' },
        { q: 'When can I buy it?', a: 'Payments are not open yet. Leave your email and we write when it opens, with the founding terms.' },
      ],
    },
    project: {
      title: 'Project · Coordinate BIM deliveries with your team',
      description: 'Project: a link with your requirements, so each subcontractor checks the IFC before sending it. 5 people. Guided pilot. {p}/month, all projects.',
      h1: 'Coordinate your team’s deliveries',
      lead: 'Assign issues, set deadlines and check fixes against the same requirements.',
      priceLine: '{p} a month for your company, all projects included · {y} billed yearly ({t} a year) · {s} seats',
      proof: [
        { n: '1 of 4', label: 'deliveries accepted in the demo, three sent back with the reason' },
        { n: 'IDS 1.0', label: 'requirements, checked when you add each file' },
        { n: '0', label: 'seats used by subcontractors' },
      ],
      features: [
        { h: 'A link that checks before they send',
          problem: 'Opening every incoming model to discover, again, that names, classifications or property sets are missing.',
          body: 'You share one link with your requirements. Each subcontractor opens it and checks their own file in the browser, with no account, before sending it to you. When you add a file, you see whether it meets them, why not, and a report with the fix, ready to send. Uploading through the link · coming.',
          saved: 'Subcontractors see their errors before the file reaches you.',
          alt: 'Real capture: delivery control, 1 of 4 deliveries accepted, three rejected with the reason and the fix' },
        { h: 'Give everyone the same requirements',
          problem: 'Architects and engineers are working from different copies of the brief.',
          body: 'Set the project requirements and share the IDS file. Each supplier can check their model against the same rules before sending it.',
          saved: 'The person preparing the model and the reviewer use the same criteria.',
          alt: 'Real capture: the IDS editor with the requirement the deliveries are checked against' },
        { h: 'Unlimited subcontractors, free',
          problem: 'Paying a seat for every company that only needs to send you a file.',
          body: 'People who deliver do not count as seats and never pay. {s} people on your team are included; invitations and roles · coming. Checks in the browser have no limit.',
          saved: 'The whole supply chain, on every project, for one price.',
          alt: 'Real capture: delivery control in dark theme, the same four deliveries decided' },
        { h: 'A record of every delivery',
          problem: 'No record of who delivered what, when, and why it was accepted.',
          body: 'Every delivery, check result and decision, with the file fingerprint. Today the preview keeps them in your browser, with a backup that you download; online · coming. A data contract for your legal team is available on request.',
          saved: 'You can look up what arrived, when, and why it was accepted.',
          alt: 'Real capture: Wukang Mansion model with the Health Score drawer, the check every delivery goes through' },
      ],
      compare: [
        { row: 'Receive models', hand: 'Email and transfer links', generic: 'Shared folder', plan: 'A link with your requirements; uploading through it (coming)' },
        { row: 'Check requirements', hand: 'Open each file, compare with a PDF', generic: 'Not included', plan: 'IDS checked when you add each file' },
        { row: 'Send back what fails', hand: 'Write an email per file', generic: 'Write an email per file', plan: 'A report with the reason and the fix, ready to send' },
        { row: 'Share out the clashes', hand: 'A list by email', generic: 'Not included', plan: 'Each clash with an owner and a due date' },
        { row: 'Subcontractor cost', hand: '—', generic: 'A seat per company', plan: 'Free and unlimited' },
        { row: 'See what happened', hand: 'Search your inbox', generic: 'File dates', plan: 'A record with file fingerprints in your browser; online (coming)' },
      ],
      faq: [
        { q: 'Does the price go up with each project?', a: 'No. {p} a month covers your whole company, with all its projects. The {s} seats are shared between them, and so is the storage (coming). Checks in the browser have no limit.' },
        { q: 'Do subcontractors need an account?', a: 'No. They open your requirements link and check the file in their browser. They never pay and do not count as seats.' },
        { q: 'Can I use my own IDS?', a: 'Yes. Import any IDS 1.0 file or write the requirements in the editor; the free viewer already checks IDS in your browser.' },
        { q: 'Is there a launch offer?', a: 'Founding customers get {d}% off the first year on yearly billing, for Pro and Project. {f} places; the offer closes on {date}.' },
        { q: 'When can I start?', a: 'Write to us and we set up the first project with your team, by email.' },
      ],
    },
  },
}

// Other languages are filled in below; a missing language falls back to English
// only in development (the i18n test fails if one is missing).
import { DETAIL_I18N } from './plan-detail-i18n'

export const DETAIL_COPY: Record<PricingLang, DetailCopy> = fillConversionDeep(whenReady({ en, ...DETAIL_I18N } as Record<PricingLang, DetailCopy>, 'detail'), BUY_ONLINE)
export const DETAIL_EN = DETAIL_COPY.en
