import type { HelpCopy } from './types'

export const en: HelpCopy = {
  ui: {
    hub: 'Help: the paid workspace',
    hubIntro: 'Short guides for the paid workspace: receiving deliveries, files, workflows, the team, search, your brand, delivery checks and integrations.',
    preview: 'Preview: these features are not open for sign-up yet. The guides describe how they work today.',
    local: 'Until the paid backend is live, what you create with these tools stays in this browser: nothing is sent to our servers, and another browser or device will not see it.',
    all: 'All guides',
    home: 'IFC Viewer Online',
    pricing: 'Plans',
  },
  topics: {
    setup: {
      title: 'Set up a project',
      desc: 'From an empty workspace to the first checked delivery, in five steps.',
      sections: [
        ['1. Create the project', 'A project is one site or one contract. Give it a name, a short code (2 to 6 capital letters, used at the start of every file name) and the minimum score a delivery needs. You can change all of it later.'],
        ['2. Set the requirements', 'Choose a template (an EIR profile) or upload your own IDS. Suppliers are checked against it before they send, and again on the server when the file arrives.'],
        ['3. Invite the suppliers', 'Each supplier gets an upload link of their own; no account is needed. The link is shown once: copy the ready message and send it from your own e-mail.'],
        ['4. Connect a folder or a webhook', 'Deliveries can also arrive from a watched SharePoint or Drive folder, and every verdict can be sent to your tools by webhook. Both are optional.'],
        ['5. Send a test delivery', 'The getting-started list sends a small public IFC through the same checks a supplier\'s file goes through, so you see a verdict in the inbox before anyone delivers.'],
      ],
    },
    suppliers: {
      title: 'Get your suppliers ready',
      desc: 'What a supplier sees, what they must get right, and what each error means.',
      sections: [
        ['Their link', 'The link opens a page with the project\'s requirements, the file name rule and the next due date. Anyone with the link can deliver in that supplier\'s name, so it should not be shared. If it leaks, make a new one from the supplier\'s card: the old one stops working at once.'],
        ['The free check', 'When a supplier chooses a file, it is checked in their own browser: whether it is a complete IFC, the name rule and the score. They see what to fix, with a free guide for each rule, before anything is sent.'],
        ['The file name', 'Names follow ISO 19650: project code, the supplier\'s own code, volume, level, type, role, number, status (S0 to S4) and revision, for example `TNO-ESTRUC-ZZ-02-M3-S-0001-S2-P01.ifc`. A name that breaks the rule is refused by the server too.'],
        ['When something fails', 'Too large: export without unused elements or split the model. Not an IFC: export again as IFC, as a renamed native file will not work. Damaged: the file was cut short during export or download, so export it again. Too many attempts: wait a minute; nothing is lost.'],
      ],
    },
    verdict: {
      title: 'Read a verdict',
      desc: 'The file\'s state, the automatic verdict and your review are three different things.',
      sections: [
        ['The file', 'Every delivery first gets a file state: ok, damaged (cut short or not closed, never scored), not an IFC, or not the file that was declared (its SHA-256 differs).'],
        ['The automatic verdict', 'A file that opens is scored from 0 to 100 against your requirements. At or above the project\'s minimum it is accepted automatically; below it, rejected with the reason. This verdict is the server\'s, and it is kept.'],
        ['Your review', 'A person can accept or return any delivery with a reason, and that decision is sealed in the register with the file\'s fingerprint. A delivery cannot be accepted before it has been validated; returning it early stays possible.'],
        ['The register', 'Every receipt and decision is kept in order, with who did it and when. Export it at any time from the project tab, as ZIP (JSON and CSV) or JSON.'],
      ],
    },
    api: {
      title: 'API and webhooks',
      desc: 'Deliveries, verdicts and events for your own tools.',
      sections: [
        ['Deliveries', 'The list of deliveries returns, for each one, the file state, the automatic verdict (`auto`) and a person\'s review (`review`) as separate fields. `verdict` stays the effective value for older integrations. The full contract is described in OpenAPI.'],
        ['Webhooks', 'Choose the events (received, validated, accepted, returned) and an https address. Each call is signed with HMAC-SHA256 over the timestamp and the body; the secret is shown once. Addresses on private networks are refused.'],
        ['Watched folders', 'A SharePoint or Drive folder can deliver on a supplier\'s behalf. Several files are handled at once, and the report is written next to each model. A file that failed on the network is retried on the next check.'],
        ['Limits', 'Public pages allow 60 requests a minute per address, and the signed-in API allows 600 a minute per user. Above that, the answer is a 429 with `Retry-After: 60`.'],
      ],
    },
    security: {
      title: 'Security and your data',
      desc: 'How one company\'s data is kept apart, and how to take it all out.',
      sections: [
        ['Each company apart', 'Every query is filtered by company, and the database itself enforces it as well (row-level security): a company never reads or changes another\'s data, even by asking for a known id.'],
        ['Roles', 'Owners and admins manage people, suppliers\' links, webhooks and project deletion. Editors review deliveries, reviewers comment and viewers read. A supplier only ever sees their own deliveries.'],
        ['Audit log', 'Inviting or revoking a supplier, decisions, client links, webhooks, automations, roles, the logo, exports and deletions each leave a line with who did it and when.'],
        ['Taking it out', 'From the project tab, export everything (deliveries with both verdicts, the register and the issues) or delete the project. Deleting needs the project name typed, removes the files too, and leaves only a line in the audit log.'],
      ],
    },
    files: {
      title: 'Files: your project files in one place',
      desc: 'Upload files, folders and ZIP archives, keep them in folders, pin what matters and hand a file to a colleague.',
      sections: [
        ['Add files', 'Open Files and use Upload files, Upload folder, or drop files, folders or a ZIP onto the list. A ZIP is unpacked into a folder of the same name, on this device. A ZIP that is damaged or protected by a password cannot be unpacked; the other files are still added. A ZIP already in the list can be opened and unpacked with Unpack here.'],
        ['Folders', 'New folder creates one where you are; the path above the list takes you back up. Drag items onto a folder or onto a part of the path to move them, or select them and use Move. Colour and icon gives a folder a colour and an icon so it is easy to spot.'],
        ['Pins, flags and status', 'Pin to top keeps a file or folder above the rest. Mark as important flags a file, and the Important filter shows only those. Select files and use Set status to mark them WIP, Shared, Published or Archived, as in ISO 19650. Search, the type and assignee filters and Sort by help you find a file in a long list.'],
        ['Hand a file to someone', 'Assign opens a short form: the person, a comment saying what they should do, and an optional due date. They see it under Assigned to me, with your comment, and close it with Mark as done. Select several files to assign them at once.'],
      ],
    },
    workflows: {
      title: 'Guided workflows and client templates',
      desc: 'Typical jobs step by step, and one template per client built from their IDS, EIR PDF or Excel list.',
      sections: [
        ['Start a workflow', 'Open Workflows. Under Start a workflow, pick a typical job, such as receiving a subcontractor delivery or preparing a tender requirement register, and press Start. The bar shows how many steps are done, and Next opens the right tool for the next step.'],
        ['Steps that tick themselves', 'Steps marked Ticks on its own are ticked when you do the job in the free tools in this browser, for example saving a quality gate or recording a decision. Any step can also be ticked by hand. Save as my template keeps the same steps under your own name; Stop this workflow removes it.'],
        ['A template per client', 'In the Client templates tab, choose New client template, enter the client and a name, and add what the client gave you: an IDS, an EIR PDF, or an Excel or CSV list of requirements. You can also start from an earlier template. Propose reads the files in this browser and suggests the requirements, the quality gate checks, a checklist and the workflow steps; check them and press Save template.'],
        ['Start a project from it', 'Start a project loads the requirements and gate checks into the register in /delivery/, starts the workflow and creates the project checklist. If a register is already in this browser it is replaced, so export it first if you need it.'],
        ['Copy between clients', 'Duplicate for another client copies everything under a new client name. Copy puts the template on the clipboard as text; in another browser or workspace, Paste a template adds it. Compare and paste shows what is only in one template or different, and lets you add what is missing or replace whole parts.'],
      ],
    },
    checklists: {
      title: 'Checklists and goals',
      desc: 'Lists of things to do and measurable targets, for you, the team or one project.',
      sections: [
        ['Create a checklist', 'Open Workflows, then the Checklists & goals tab, and choose New checklist. Give it a name and choose who it is shared with: Only me, The team, or A project. Add items with an assignee and a due date, and tick them as they are done.'],
        ['Set a goal', 'New goal asks for a name, a target number, a unit (for example models or requirements), who it is shared with and an optional due date. Update the current value as you go; the bar shows how close you are to the target.'],
        ['Your own list on the overview', 'My checklist on the overview gathers the open items that are yours: your personal lists, and shared items assigned to you. Overdue items come first, and you can tick them right there.'],
        ['Filter', 'Show narrows the tab to one list, so a project list does not get lost among personal ones.'],
      ],
    },
    team: {
      title: 'Team roles and permissions',
      desc: 'Who is in the workspace, what each role can do, and exceptions for one project.',
      sections: [
        ['Invite people', 'Open Team and press Invite people. Paste one or more e-mail addresses, separated by commas or new lines, and pick a role. A role takes a paid seat only if it uploads, publishes, changes the standard or manages people; reviewers, clients and subcontractors are free.'],
        ['Roles in plain words', 'The Roles tab lists ready templates: owner, BIM manager, BIM coordinator, modeller, reviewer, client and subcontractor, each with a sentence on what it is for. Templates stay as they are; Duplicate one to change it, or Create a role and start from a template. For each area (projects, files, quality, delivery, team, billing) choose whether the role can view, edit or approve, and read the summary of what the person will and will not be able to do.'],
        ['Exceptions for one project', 'In the People tab, the Projects column opens that person\'s projects. Give them another role in one project, or hide a project from them. Who can do what shows, for one project, the role each person has there with the exceptions applied.'],
        ['Bulk changes', 'Select several people to change their role at once, or to remove them. The workspace always keeps at least one owner, and a change that needs more paid seats than you have is refused.'],
      ],
    },
    search: {
      title: 'Search, favourites and recents',
      desc: 'Find any section, project, file or person with one shortcut, and keep what you use close.',
      sections: [
        ['Open search', 'Press `Ctrl+K` (or `Cmd+K` on a Mac) anywhere in the workspace, or use the search button in the header. Type part of a name: sections, projects, files, people, features and guided tours are searched together.'],
        ['Use the keyboard', 'The up and down arrows move through the results, Enter opens the highlighted one, and Esc closes the box. With nothing typed, the box shows your favourites and recent pages.'],
        ['Favourites', 'Star a section, project or file to pin it. Favourites appear in the sidebar on a computer and on the overview; the star again removes it.'],
        ['Recents and most used', 'The pages you open are listed under Recent, and what you open most appears under Most used once you have used the workspace a while. Both are kept in this browser.'],
      ],
    },
    brand: {
      title: 'Your brand on reports',
      desc: 'Your logo, company name, colour and footer on the reports and links you share.',
      sections: [
        ['Where to set it', 'Open Settings and find Your brand on viewer and report. Enter the company name, upload a logo (PNG, SVG or JPG, up to 512 KB), pick an accent colour and write a footer line, such as your address or a disclaimer. The preview beside it shows how it will look; press Save.'],
        ['Where it appears', 'Set it once: the validation report and certificate, the quality gate report, the compliance matrix, BCF issues and shared viewer links carry it. Shared links show a "Shared by" bar with your name and colour.'],
        ['Readable colours', 'If text on your colour would be hard to read, the screen says so; pick a darker or lighter one. No colour goes back to the default.'],
        ['Plans', 'The brand is part of the Project plan. On other plans the reports are printed without a brand. Clear brand removes it everywhere.'],
      ],
    },
    delivery: {
      title: 'Delivery & QA and the tender requirement register',
      desc: 'Check models before they reach you, and keep every tender requirement with its source and evidence.',
      sections: [
        ['The overview', 'Delivery & QA in the workspace shows, for this browser, how many requirements the register holds, how many are met and not met, how many proposed ones wait for review, and how many gate policies are saved. From there, open delivery control, the register, the quality gate demo or revision compare.'],
        ['Start the register', 'In /delivery/, under Requirement register, choose Start a register. Add requirements by hand, or bring them in: Read tender PDF turns sentences that oblige (shall, must) into proposed requirements with page and quote; Import Excel/CSV reads the column headed Requirement or Description; Import IDS turns each specification into a requirement checked by that rule. Everything is read in this browser.'],
        ['Review what was proposed', 'Imported requirements arrive as proposed. Accept, edit or discard each one, or press Accept all. Only accepted requirements count. Each keeps its source document, page, clause, owner, due date and how it is verified.'],
        ['Use it and report', 'Use in package turns the checkable requirements into the package\'s IDS, minimum score and quality gate. Statuses come only from evidence: the checks that ran on the named files. Export the compliance matrix to Excel or print it to PDF, and send the supplier one BCF issue per unmet requirement. Export register saves the whole register as a file.'],
      ],
    },
    integrations: {
      title: 'Audit log and webhooks',
      desc: 'Who did what and when, and events sent to your chat or your automations.',
      sections: [
        ['The audit log', 'Open Quality gate and scroll to Audit log. Each line says what happened, who did it and when. Filter by event, and use Export CSV to open it in a spreadsheet.'],
        ['Add a webhook', 'Open Integrations and find Add a webhook. Paste a Slack or Teams incoming-webhook address to get chat messages, or any other https address (for example n8n, Zapier, Make or Power Automate) to receive signed JSON. Tick the events and press Add webhook. Only public https addresses are accepted.'],
        ['The events', 'You can choose `delivery.received`, `delivery.accepted`, `delivery.rejected`, `validation.completed`, `score.dropped`, `issue.created`, `issue.closed`, `link.opened` and `automation.fired`. The Webhook events list says when each one is sent.'],
        ['Check the signature', 'The signing secret is shown once, when you add the webhook: keep it with the receiver. Each request is signed with HMAC-SHA256 in the `X-Signature` header, and a failed call is retried for about two days. Remove stops a webhook at once.'],
      ],
    },
  },
}
