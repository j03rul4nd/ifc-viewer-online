import type { PageCopy } from '../types'

// The workspace's Files, Team and search (src/components/workspace/sections/
// Files.tsx, sections/team/, search/). Part of the Project plan,
// which starts with an email. Today everything stays on this device
// (src/lib/workspace/cde/store.ts): do not promise files kept online for the team.
export const cde: PageCopy = {
  title: 'Lightweight CDE for Small BIM Studios — Files and Roles',
  desc: "Models, drawings, site photos and tasks of a small BIM studio in one place. Everybody knows which file is the good one, who has what, and for when.",
  nav: 'Lightweight CDE for small studios',
  kicker: "Models · Drawings · Photos · Tasks · One search",
  h1: ['Lightweight CDE', 'for small BIM studios'],
  lead: "The models, the drawings, the photos of the site and the tasks, in one place. No more looking for the latest version in your email, or asking who has the good drawing: you write one word and it turns up.",
  cta: "Ask for it for my studio",
  cta2: "or open the sample model",
  note: "Part of the Project plan: we set it up with you, one studio at a time. Leave your email and we write to you.",
  sections: [
    {
      kind: 'steps', label: 'How it works', h2: "From loose folders and emails to a project in order",
      steps: [
        ["Drop what you have", "Files, whole folders or a ZIP. They arrive in their folders, just as they were."],
        ["Say which one is the good one", "Each file says whether it is a draft, shared or the final one, with the ISO 19650 statuses. Pin the ones you open every day."],
        ["Hand it over", "Give a file to a colleague with a comment and a date. They see it in their own list, without another email."],
        ["Find it in seconds", "One search looks in the building, in the problems and inside the documents. One click opens the model in the [viewer](viewer)."],
      ],
    },
    {
      kind: 'text', label: "Included", h2: "What comes with the workspace",
      ps: [
        "Files you understand without opening them. The cover of each one comes from what is inside: the first lines of the minutes, the drawing, the total of the delivery note. See the [files guide](helpFiles).",
        "Everybody sees what they need. You choose who can view, edit or approve, and the screen says it in plain words. Clients and subcontractors take no paid seat. See the [team guide](helpTeam).",
        "It carries your name. Your logo and your colour go on the reports and on what your client opens. See the [brand guide](helpBrand) and the [search guide](helpSearch).",
        "Nobody needs a course. Each part has a short tour, and there are guides for [workflows](helpWorkflows), [checklists](helpChecklists), [delivery](helpDelivery) and [integrations](helpIntegrations).",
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
          "Keep the files online for the whole team yet: that part is on its way. Today each person keeps their own in their browser.",
          'Upload anything to read your files: covers, quick look and ZIP unpacking run in your browser.',
        ] },
      ],
    },
    {
      kind: 'text', label: 'Price', h2: 'What it costs',
      ps: [
        "The workspace on this page is part of the Project plan: one price for your company, with all your projects. It starts with an email, and we set it up with you. If you work on your own, Pro is bought online today. Both are on the [pricing page](pricing).",
        'The viewer, the validator and [delivery control](delivery) stay free and keep running in your browser.',
      ],
    },
  ],
  faq: [
    ['What is a lightweight CDE?', 'A common data environment kept simple: one place for a project\'s files, with folders, statuses, owners and who can do what, without the setup and training of an enterprise platform. It is meant for studios and small firms that today use a shared drive.'],
    ['Can I upload a ZIP with the whole project?', 'Yes. Drop the ZIP and it is unpacked into a folder of the same name with its subfolders, in the browser. Nested ZIPs stay as files and can be unpacked from quick look.'],
    ['How do roles work?', 'Each person gets a role. A role is a set of switches by area (projects, files, quality, delivery, team, billing) at three levels: view, edit and approve. The screen says in plain words what the person will and will not be able to do, and whether the role takes a paid seat.'],
    ['Is it available now?', "The paid plans are open. Pro and the one-off report are bought online. This workspace is part of Project, which we set up with each studio: leave your email on the [pricing page](pricing) and we write to you. Keeping files online for the whole team is still on its way."],
    ['Are my files sent anywhere?', "No. Files are kept in this browser and their covers are drawn on your computer. When files can be kept online for the team, they will be on servers in the EU."],
  ],
  bottom: ['Put your studio\'s files in order', "Tell us how you work today and we set it up with you."],
}
