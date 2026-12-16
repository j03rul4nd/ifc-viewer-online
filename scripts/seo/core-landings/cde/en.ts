import type { PageCopy } from '../types'

// The workspace's Files, Team and search (src/components/workspace/sections/
// Files.tsx, sections/team/, search/). Paid, in early access: today the
// preview keeps everything on this device (src/lib/workspace/cde/store.ts);
// sharing with the team comes with the paid server. Billing opens January 2027.
export const cde: PageCopy = {
  title: 'Lightweight CDE for Small BIM Studios — Files and Roles',
  desc: 'Project files, folders, pins and assignments for a small BIM team, with roles in plain language and Ctrl+K search. Paid plan in early access.',
  nav: 'Lightweight CDE for small studios',
  kicker: 'Files · ZIP · ISO 19650 status · Roles · Ctrl+K search · Early access',
  h1: ['Lightweight CDE', 'for small BIM studios'],
  lead: 'One place for the project files of a small studio: drop a ZIP and it unpacks into folders, pin what matters, flag what is urgent and hand a file to a colleague with a comment and a date. Roles say in plain words who can see, edit or approve, and Ctrl+K finds any file, person or screen.',
  cta: 'Join the early access',
  cta2: '',
  note: 'Part of the paid plans, in early access. Billing opens in January 2027; until then the preview keeps your files on this device and nothing is charged.',
  shots: [
    { alt: 'Files section of the workspace: the folder 02 Shared of a hospital project, an IFC model flagged important and assigned to Marta Soler with the comment “Clashes with structure on level 2 — please review before Friday” and a due date, and a spreadsheet, both with ISO 19650 status Shared', cap: 'A shared folder of a project: the MEP model is flagged, assigned with a comment and a due date, and both files carry their ISO 19650 status.' },
    { alt: 'Create a role dialog: areas Projects, Files, Quality, Delivery, Team and Billing with view, edit and approve switches, a summary of what the person will and will not be able to do, the paid seat it takes and a warning about deletion', cap: 'A role built from switches. The summary says in plain words what the person can and cannot do, and which seat it takes.' },
  ],
  sections: [
    {
      kind: 'steps', label: 'How it works', h2: 'From a ZIP to an ordered project, in four steps',
      steps: [
        ['Drop the files', 'Files, whole folders or ZIP archives. A ZIP becomes a folder with its tree inside, unpacked in the browser; system junk and paths that try to leave the folder are skipped.'],
        ['Put them in order', 'Folders with a colour and an icon, files with an ISO 19650 status (work in progress, shared, published, archived), pins for what you open every day and an important flag. Drag to move, select several to act on all of them.'],
        ['Hand them over', 'Assign a file to a colleague with a comment and a due date. Each person has an “Assigned to me” view with what is waiting for them.'],
        ['Find and open', 'Every file has a cover drawn from its own contents and a quick look: PDF pages, spreadsheet rows, the contents of a ZIP or the key facts of an IFC. Open takes the IFC to the [viewer](viewer). Ctrl+K (Cmd+K on a Mac) searches files, projects, people and screens, with favourites and recent items.'],
      ],
    },
    {
      kind: 'text', label: "Included", h2: "What comes with the workspace",
      ps: [
        "Files: ZIP archives unpacked in the browser, folders with a colour and an icon, pins, an important flag, a file assigned with a comment and a due date, and a quick look that also works on a phone. See the [files guide](helpFiles).",
        "Team: roles in plain words, a role builder with view, edit and approve switches by area, and a different role for one person on one project. See the [team guide](helpTeam).",
        "Search and brand: Ctrl+K (Cmd+K on a Mac) finds files, projects, people, screens and guides, with favourites and recent items. On the Project plan your logo, name and colour go on reports, the certificate, the gate report, the compliance matrix, BCF issues and shared viewer links. See the [search guide](helpSearch) and the [brand guide](helpBrand).",
        "Every section has a short guided tour, and the help centre has guides for [workflows](helpWorkflows), [checklists](helpChecklists), [delivery](helpDelivery) and [integrations](helpIntegrations), with the audit log, its CSV export and webhooks signed with HMAC-SHA256. In the early access all of it stays in this browser.",
      ],
    },
    {
      kind: 'cols', label: 'What it does', h2: 'What it does, and what it does not',
      cols: [
        { h: 'It does', items: [
          'Keeps the files of every project in folders a small team can follow without training.',
          'Gives roles in plain language: templates for BIM manager, coordinator, modeller, reviewer, client and subcontractor, or your own role built from view, edit and approve switches by area.',
          'Changes a person\'s role on one project only, changes or removes several people at once, and always keeps an owner.',
          'Counts the seats a role takes: reviewers, clients and subcontractors are free seats.',
        ] },
        { h: 'It does not', items: [
          'Replace a large enterprise CDE with transmittals and approval workflows across companies. It is built for the files of one studio.',
          'Share files with the team yet. In the early access everything stays on this device; shared storage comes with the paid server.',
          'Upload anything to read your files: covers, quick look and ZIP unpacking run in your browser.',
          'Charge anything before January 2027.',
        ] },
      ],
    },
    {
      kind: 'text', label: 'Price', h2: 'What it costs',
      ps: [
        'Files and search are part of the paid plans; roles for a team are part of the Project plan. Billing opens in January 2027, and prices are on the [pricing page](pricing). Join the early access there and we will write when it opens.',
        'The viewer, the validator and [delivery control](delivery) stay free and keep running in your browser.',
      ],
    },
  ],
  faq: [
    ['What is a lightweight CDE?', 'A common data environment kept simple: one place for a project\'s files, with folders, statuses, owners and who can do what, without the setup and training of an enterprise platform. It is meant for studios and small firms that today use a shared drive.'],
    ['Can I upload a ZIP with the whole project?', 'Yes. Drop the ZIP and it is unpacked into a folder of the same name with its subfolders, in the browser. Nested ZIPs stay as files and can be unpacked from quick look.'],
    ['How do roles work?', 'Each person gets a role. A role is a set of switches by area (projects, files, quality, delivery, team, billing) at three levels: view, edit and approve. The screen says in plain words what the person will and will not be able to do, and whether the role takes a paid seat.'],
    ['Is it available now?', 'It is in early access: you can try it in the workspace preview, where files stay on this device. Billing opens in January 2027, and sharing with your team comes with the paid server.'],
    ['Are my files sent anywhere?', 'Not in the early access. Files are kept in this browser\'s storage and covers are drawn locally. When shared storage opens, the paid plans keep projects on servers in the EU.'],
  ],
  bottom: ['Put your studio\'s files in order', 'Paid plan in early access. Billing opens in January 2027.'],
}
