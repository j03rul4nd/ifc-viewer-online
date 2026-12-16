import type { PageCopy } from '../types'

// Guided workflows, client templates, checklists and goals in the workspace
// (src/components/workspace/sections/Workflows.tsx, ClientTemplates.tsx and
// src/lib/workspace-workflows/). Paid, in early access, kept in this browser.
// Proposals come from the tender importers (sentence rules, no AI).
export const workflows: PageCopy = {
  title: 'BIM Client Workflows and Templates — From IDS or EIR',
  desc: 'Keep what each client asks for as a template: requirements, IDS rules, quality gate, checklist and workflow, proposed from their IDS, EIR PDF or Excel list.',
  nav: 'BIM client workflows and templates',
  kicker: 'IDS · EIR PDF · Excel · Quality gate · Checklists · Early access',
  h1: ['BIM client workflows', 'and templates you reuse'],
  lead: 'Every client asks for the same things in their own way. Bring their IDS, EIR PDF or Excel list once and get a template with the requirements, the quality gate checks, a checklist and the workflow, proposed for you to review. The next project for that client starts from it, and a guided workflow shows the next step as one button.',
  cta: 'Join the early access',
  cta2: '',
  note: 'Part of the paid plans, in early access. Billing opens in January 2027; until then templates and workflows are kept in your browser and nothing is charged.',
  shots: [
    { alt: 'Client templates in the workspace: compare the template Hospitals: EIR rev C with Schools: BIM requirements 2026, part by part — requirements, quality gate, checklist and workflow steps — showing three requirements only in the hospital template, and paste by adding what is missing', cap: 'Two client templates compared part by part. Pick what to bring across and whether to add what is missing or replace.' },
    { alt: 'A guided workflow in progress: Prepare a tender requirement register, 2 of 4 steps, the first two ticked on their own, and the next step, Use the register in the quality gate, with one button to open it', cap: 'A workflow in progress. Steps tick on their own when the work is done in the delivery tools, and the next action is one button away.' },
  ],
  sections: [
    {
      kind: 'steps', label: 'How it works', h2: 'From the client\'s documents to a project that runs itself, in four steps',
      steps: [
        ['Bring what the client gave you', 'Their IDS, the EIR as a PDF, an Excel or CSV list of requirements, or an earlier template. They are read in your browser: sentences that oblige become proposed requirements, with their clause and page, and IDS rules come in as checks.'],
        ['Review the template', 'The register, the quality gate checks, a checklist and the workflow steps are shown before anything is saved. Keep, edit or drop each part.'],
        ['Start a project from it', 'The register is loaded into [delivery control](delivery), its checks are ready to become the rules of the package, the workflow starts and the project checklist is created.'],
        ['Reuse it', 'Duplicate a template for a similar client, copy it as text and paste it in another browser, or compare two templates part by part and paste only what you need.'],
      ],
    },
    {
      kind: 'cols', label: 'What it does', h2: 'What it does, and what it does not',
      cols: [
        { h: 'It does', items: [
          'Ships four workflows for the usual jobs: receive a subcontractor delivery, prepare a tender requirement register, issue a model to the client and the weekly coordination round.',
          'Ticks steps on its own from what the free delivery tools record in this browser, such as a register saved or a delivery decided.',
          'Saves any workflow you ran as your own template.',
          'Keeps checklists for you, the team or one project, with assignee and due date, and goals with a target and progress.',
          "Lets a reviewer see and approve without editing, through a role in plain words, and Ctrl+K jumps to any section, project or file.",
        ] },
        { h: 'It does not', items: [
          'Read the client\'s documents with AI. Proposals come from sentence rules and the IDS itself, and a person reviews them.',
          'Upload the documents. Everything is read in your browser.',
          'Share templates with the team automatically yet. Today you copy and paste them; shared templates come with the paid server.',
          'Charge anything before January 2027.',
        ] },
      ],
    },
    {
      kind: 'text', label: 'Price', h2: 'What it costs',
      ps: [
        'Workflows, client templates, checklists and goals are part of the paid plans. Billing opens in January 2027, and prices are on the [pricing page](pricing). Join the early access there and we will write when it opens.',
        'The tender register, the quality gate and [delivery control](delivery) that these workflows drive stay free.',
      ],
    },
  ],
  faq: [
    ['What is a client template?', 'What you agreed with one client, kept together: the requirement register with its IDS rules, the quality gate checks, a checklist and the workflow. The next project for that client starts from it instead of from a blank page.'],
    ['Can it build the template from the client\'s EIR?', 'It proposes one. Sentences with an obligation (shall, must, is required to…) in the EIR PDF become requirements with their clause and page, an Excel or CSV list is read row by row and an IDS comes in as rules. You review everything before saving. No AI is used.'],
    ['Can I copy a template from one client to another?', 'Yes. Duplicate it, copy it as text and paste it elsewhere, or compare two templates part by part (requirements, gate, checklist, steps) and paste by adding what is missing or replacing.'],
    ['How does a workflow know a step is done?', 'Some steps tick on their own from what the delivery tools leave in this browser: a register saved or reviewed, a gate policy saved, a delivery decision recorded. The rest you tick yourself.'],
    ['Is it available now?', 'It is in early access, in the workspace preview, with everything kept in your browser. Billing opens in January 2027.'],
  ],
  bottom: ['Start every client\'s next project from a template', 'Paid plan in early access. Billing opens in January 2027.'],
}
