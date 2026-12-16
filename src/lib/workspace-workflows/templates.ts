// ─── Guided workflows: the built-in templates ────────────────────────────────
// Typical jobs of a BIM coordinator as step lists. Each step says where to go
// (a workspace section, /delivery/ or the viewer) and, where the tool leaves a
// trace in this browser, which signal ticks it on its own (see signals.ts).
// Visible text is English and translated where it is shown (workspace i18n).

export type SignalId = 'register-saved' | 'register-reviewed' | 'gate-policy-saved' | 'delivery-decided' | 'opencde-connected' | 'opencde-bcf-synced' | 'opencde-documents'

export type StepTarget =
  | { kind: 'section'; section: string }
  | { kind: 'url'; href: string }

export interface WorkflowStep {
  id: string
  title: string
  body: string
  /** Button text for the next action. */
  label: string
  target: StepTarget
  signal?: SignalId
}

export interface WorkflowTemplate {
  id: string
  title: string
  summary: string
  steps: WorkflowStep[]
  /** Built-in templates are translated; the user's own are shown as typed. */
  builtIn: boolean
}

export const TEMPLATES: WorkflowTemplate[] = [
  {
    id: 'receive-delivery', builtIn: true,
    title: 'Receive a subcontractor delivery',
    summary: 'Check what came in against your requirements and answer the same day.',
    steps: [
      { id: 'gate', title: 'Set the quality gate for the package', body: 'Minimum score, profile and naming rules the delivery must pass.', label: 'Open the quality gate', target: { kind: 'url', href: '/delivery/' }, signal: 'gate-policy-saved' },
      { id: 'check', title: 'Check the delivered models', body: 'Drop the files in. Nothing is uploaded; the check runs in this browser.', label: 'Check the models', target: { kind: 'url', href: '/delivery/' } },
      { id: 'decide', title: 'Accept or reject the delivery', body: 'Record the decision so the supplier knows where they stand.', label: 'Record the decision', target: { kind: 'url', href: '/delivery/' }, signal: 'delivery-decided' },
      { id: 'issues', title: 'Send the failures back as issues', body: 'Each failure as a BCF issue with the rule and the element.', label: 'Open issues', target: { kind: 'section', section: 'issues' } },
    ],
  },
  {
    id: 'tender-register', builtIn: true,
    title: 'Prepare a tender requirement register',
    summary: 'Turn the tender or EIR into a register every model is checked against.',
    steps: [
      { id: 'import', title: 'Bring in the tender documents', body: 'PDF, Excel or IDS. The requirements are proposed for you to review.', label: 'Import the documents', target: { kind: 'url', href: '/delivery/' }, signal: 'register-saved' },
      { id: 'review', title: 'Review the proposed requirements', body: 'Accept, edit or drop each one until nothing is left to review.', label: 'Review the register', target: { kind: 'url', href: '/delivery/' }, signal: 'register-reviewed' },
      { id: 'gate', title: 'Use the register in the quality gate', body: 'The checkable requirements become the rules of the package.', label: 'Open the quality gate', target: { kind: 'url', href: '/delivery/' }, signal: 'gate-policy-saved' },
      { id: 'status', title: 'Follow the compliance on the overview', body: 'Met, not met and overdue requirements, always up to date.', label: 'Go to the overview', target: { kind: 'section', section: 'overview' } },
    ],
  },
  {
    id: 'issue-to-client', builtIn: true,
    title: 'Issue a model to the client',
    summary: 'Check, certify and send a version the client can trust.',
    steps: [
      { id: 'check', title: 'Check the model against the requirements', body: 'Nothing goes out that fails the gate.', label: 'Check the model', target: { kind: 'url', href: '/delivery/' } },
      { id: 'look', title: 'Look through it in the viewer', body: 'A last visual pass: storeys, classes and properties.', label: 'Open the viewer', target: { kind: 'url', href: '/' } },
      { id: 'certify', title: 'Certify the version', body: 'A verifiable certificate with the score and the file fingerprint.', label: 'Open certificates', target: { kind: 'section', section: 'certificates' } },
      { id: 'send', title: 'Send the update to the client', body: 'Score, accepted models and closed issues in one message.', label: 'Write the update', target: { kind: 'section', section: 'mail' } },
    ],
  },
  {
    id: 'weekly-coordination', builtIn: true,
    title: 'Weekly coordination round',
    summary: 'The same five checks every week, so nothing slips between meetings.',
    steps: [
      { id: 'status', title: 'Read the delivery status', body: 'What is not met and what is overdue.', label: 'Go to the overview', target: { kind: 'section', section: 'overview' } },
      { id: 'compare', title: 'Compare this week’s revisions', body: 'What was added, removed or changed since the last round.', label: 'Compare revisions', target: { kind: 'url', href: '/delivery/' } },
      { id: 'issues', title: 'Go through the open issues', body: 'Close what is fixed and chase what is late.', label: 'Open issues', target: { kind: 'section', section: 'issues' } },
      { id: 'checklist', title: 'Update the team checklist', body: 'Owners and dates for next week.', label: 'Open checklists', target: { kind: 'section', section: 'workflows/checklists' } },
      { id: 'notes', title: 'Send the minutes to the team', body: 'Decisions and actions, with their owners.', label: 'Write the update', target: { kind: 'section', section: 'mail' } },
    ],
  },
  {
    id: 'opencde-exchange', builtIn: true,
    title: 'Exchange issues and documents with another CDE',
    summary: 'Connect an OpenCDE server, sync BCF issues both ways and move documents into Files and back.',
    steps: [
      { id: 'connect', title: 'Connect the OpenCDE server', body: 'Its address and your sign-in. If the server blocks this website, use the files below instead.', label: 'Open Integrations', target: { kind: 'section', section: 'integrations' }, signal: 'opencde-connected' },
      { id: 'issues', title: 'Pull and push the BCF issues', body: 'Topics and comments by GUID. Nothing on the server is overwritten.', label: 'Sync issues', target: { kind: 'section', section: 'integrations' }, signal: 'opencde-bcf-synced' },
      { id: 'documents', title: 'Bring the documents into Files', body: 'Pick them on the other CDE; they land in a folder named after it.', label: 'Pick documents', target: { kind: 'section', section: 'integrations' }, signal: 'opencde-documents' },
      { id: 'check', title: 'Check the models that came in', body: 'Run them through the quality gate before you answer.', label: 'Check the models', target: { kind: 'url', href: '/delivery/' } },
      { id: 'back', title: 'Send the model or report back', body: 'Upload it to the other CDE, or export BCF 3.0 and a Files manifest.', label: 'Open Integrations', target: { kind: 'section', section: 'integrations' } },
    ],
  },
]
