import type { PageCopy } from '../types'

// The tender requirement register (/delivery/). What it does is what
// src/lib/tender does: no AI, nothing uploaded, stored in the browser.
export const tender: PageCopy = {
  title: 'Tender Requirements Register for BIM — EIR to Evidence',
  desc: 'Turn the tender or EIR into a register of requirements, each with its clause and how it is verified, filled in by the IFC models you check. Free.',
  nav: 'Tender requirements register',
  kicker: 'EIR · Tender documents · IDS · ISO 19650 · Free, in the browser',
  h1: ['Tender requirements register', 'with evidence from the models'],
  lead: 'Every clause the client wrote becomes a line: where it comes from, who owns it, when it is due and how it is verified. Check an IFC and the lines it covers are filled in with the result. At any moment you can say what is met, what is not, and show it.',
  cta: 'Open the register',
  cta2: '',
  note: 'No account. The register is kept in your browser and exported as a file; tender documents and models are not uploaded.',
  shots: [
    { alt: 'Requirement register for a hospital EIR: eight clauses with their section number, how each is verified (IDS rule, file name, manual sign-off, document) and status met, not met, open or not applicable', cap: 'A register built from an EIR. Each line keeps its clause, the way it is verified and a status that comes from the evidence, not from a tick box.' },
    { alt: 'One requirement opened: the quote from page 12 of the EIR, the IDS rule IfcWall Pset_WallCommon FireRating, and the evidence from the checked IFC: failed, 9 of 57 walls', cap: 'The unmet requirement opened: the sentence from the document, the IDS rule that checks it and the result on the last model checked, with the walls that fail.' },
  ],
  sections: [
    {
      kind: 'steps', label: 'How it works', h2: 'From the tender document to proof, in four steps',
      steps: [
        ['Bring in the requirements', 'Read the tender PDF: sentences that oblige (shall, must, deberá, muss…) are proposed as requirements, with their clause and page. Or import the client\'s Excel or CSV list, or an IDS. Nothing counts until a person accepts it.'],
        ['Say how each one is verified', 'An IDS rule on the model, the ISO 19650 file name, a quality gate check, a manual sign-off or a document delivered. The first three are checked automatically.'],
        ['Check the models', 'Use the register as the requirements of a [delivery check](delivery): every IFC checked against it adds evidence to the lines it covers, with the file, the date and the elements that fail.'],
        ['Report', 'Export the compliance matrix to Excel or print it, and send one BCF issue per unmet requirement with the failing elements selected, for the author\'s BIM tool.'],
      ],
    },
    {
      kind: 'cols', label: 'What it does', h2: 'What the register does, and what it does not',
      cols: [
        { h: 'It does', items: [
          'Keeps the source of each requirement: document, page, clause and the sentence quoted.',
          'Derives the status from the evidence: met, not met, open. A person can waive a requirement or mark it not applicable, always with a reason and a name.',
          'Takes newer revisions of the same model over older ones, so an old failure does not hide a fix.',
          'Exports the register as a file you can share, import and keep with the project.',
          "Puts your logo, name and colour on the compliance matrix, on the Project plan.",
        ] },
        { h: 'It does not', items: [
          'Read the tender with AI. Proposals come from sentence rules, and each one waits for a person to accept it.',
          'Upload the tender or the models. Everything runs in the browser; the register lives in this browser until you export it.',
          'Decide what is acceptable for you: the requirements and the evidence are yours, and a waiver is recorded as a decision, not as a pass.',
          'Share the register with a team in real time. That is planned for the paid plans.',
        ] },
      ],
    },
    {
      kind: 'text', label: 'Price', h2: 'What it costs',
      ps: [
        'Nothing. The register, the matrix, the BCF export and the delivery check run in your browser, so they cost us nothing to run and stay free. Paid plans that add a shared server are on the [pricing page](pricing).',
      ],
    },
  ],
  faq: [
    ['What is a tender requirements register?', 'A list of every requirement in the tender or the EIR, each with its source, who is responsible, its due date, how it is verified and the evidence that it is met. It is what you show the client when they ask whether the delivery complies.'],
    ['Can it read the requirements from the tender PDF?', 'It proposes them: sentences with an obligation (shall, must, is required to, deberá, muss, doit…) in ten languages become proposed requirements with their clause and page. Each proposal has to be accepted by a person before it counts. No AI is used and the PDF is not uploaded.'],
    ['How is a requirement marked as met?', 'By evidence. A requirement verified by an IDS rule, a file name or a gate check is met when the last model checked passes it. Manual requirements are signed off by a person with their name. Nobody ticks a box.'],
    ['Can I send the unmet requirements to the model author?', 'Yes. The BCF export writes one issue per unmet requirement, with the clause, the owner, the due date and the failing elements selected, which opens in Revit, Archicad or any other BCF tool.'],
    ['Where is the register stored?', 'In your browser. Export it as a file to keep it with the project or send it to someone, and import it on another computer.'],
  ],
  bottom: ['Turn the tender into a register', 'Free, in the browser, with nothing uploaded.'],
}
