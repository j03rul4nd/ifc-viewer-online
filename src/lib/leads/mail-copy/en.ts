import type { LangPack } from './types'

// English. Image files live in public/blog/images/.
const en: LangPack = {
  frame: {
    reply: 'Just hit reply. It comes to me, and I answer.',
    sign: 'Joel',
    place: 'Written at night, like most of this product.',
    why: 'You get this because you left your email on ifcvieweronline.eu. No newsletter: I write again only when what you asked for is ready.',
    whyAccount: 'You get this because you have an account on ifcvieweronline.eu. I write rarely, and only about what you use.',
    unsub: 'Unsubscribe',
  },
  copy: {
    delivery_control: {
      subject: 'The model that arrives wrong on Friday',
      pre: 'One link that stops it, free, today.',
      open: [
        'You know the moment.',
        'Friday afternoon, the subcontractor\'s model lands, and the first thing you open is broken: wrong file name, no classification, half the properties empty.',
        'Now it is your problem, and the week is gone.',
        'I built delivery control because of exactly that. And the part that fixes it is already free.',
      ],
      stepsTitle: 'What I would do today:',
      steps: [
        { lead: 'Write the package once.', text: 'Your IDS if you have one, a minimum Health Score and the ISO 19650 file name.', link: { label: 'Set it up', path: '/delivery' } },
        { lead: 'Send one link.', text: 'Copy the subcontractor link and send it with their next delivery. Just one, to try.' },
        { lead: 'Let them check first.', text: 'They test their IFC in their own browser and send you the report before the model reaches you.' },
      ],
      image: { file: 'delivery-control-report-verified.jpg', alt: 'Delivery report checked against a requirements package', caption: 'What the subcontractor sends you back. Real capture, not a mock-up.' },
      close: [
        'The check runs on their computer and does not upload the model, so there is no IT conversation to have.',
        'What is not built yet is the hosted side: one reception link for every delivery, history per project, a notice when a new version arrives. That is in early access and not on sale. I will write once when it opens.',
      ],
      ps: 'P.S. Which deliveries keep arriving wrong, and from whom? I am deciding what to build next from the answers.',
    },
    clash: {
      subject: 'Start with the storey that hurts most',
      pre: 'How I read a clash run, and the free check.',
      open: [
        'The first time I ran a clash check on a real hotel model, it found hundreds of clashes.',
        'Hundreds sounds like a disaster. It almost never is.',
        'Most of them are the same mistake, repeated on one storey between the same two disciplines. Fix that once and a whole block disappears.',
        'You asked about clash detection. The check already runs in your browser, on your own models.',
      ],
      stepsTitle: 'Try it like this:',
      steps: [
        { lead: 'Load two disciplines.', text: 'Structure and MEP is the classic pair.', link: { label: 'Open the viewer', path: '/' } },
        { lead: 'Keep it simple.', text: 'Open Clash, leave Hard with the default tolerance, group by storey.' },
        { lead: 'Go where it hurts.', text: 'Start with the storey with the most clashes, and inside it the discipline pair that repeats.' },
      ],
      image: { file: 'clash-groups-by-storey.jpg', alt: 'Clash results grouped by storey', caption: 'Clashes grouped by storey on a hotel model. This is the view I start from.' },
      close: [
        'The free run shows 20 clashes in full and the real total for the rest, so you know the size of the problem before you see all of it. Nothing is uploaded.',
        'The full list, saved runs and BCF export are Pro. Pro is on sale now: {{price.pro.monthly}} a month.',
      ],
      ps: 'P.S. What are you federating, and which tools do the models come from? Revit and Tekla behave very differently here.',
    },
    streaming: {
      subject: 'Your model was too heavy. My fault.',
      pre: 'Three things that open it today, and one more for the heaviest.',
      open: [
        'Your file did not open, and that is on me, not on you.',
        'A browser tab gets a fixed amount of memory. A 400 MB IFC asks for more than many laptops will give it.',
        'There is another way for those: we convert the file and it reaches you in pieces. First, here is what gets most heavy models open today.',
      ],
      stepsTitle: 'Three settings, two minutes:',
      steps: [
        { lead: 'Performance, not Quality.', text: 'Ambient occlusion and edges cost memory the model needs.', link: { label: 'Open the viewer', path: '/' } },
        { lead: 'Hide what you do not need.', text: 'Spaces, furniture, annotations. Or export split by discipline or storey.' },
        { lead: 'Skip the 3D.', text: 'If you need the data, "Validate without 3D" gives you the Health Score and every issue without loading geometry.' },
      ],
      image: { file: 'ifc-model-checker-missing-material-selected.jpg', alt: 'Validating an IFC in the browser without uploading it', caption: 'Everything runs on your machine. That is the reason, and the limit.' },
      close: [
        'Most failed loads we see are files over 300 MB. For those, close other tabs and use a desktop browser.',
        'Streaming converts the model once and sends it in pieces. You can try it free with an account, with files up to 150 MB; with Pro, up to 600 MB. For this the file does get uploaded.',
      ],
      ps: 'P.S. How big is the file, and which tool exports it? If you tell me, I will test that case first.',
    },
    report_19: {
      subject: 'A score is not a grade',
      pre: 'How to read the Health Score, and the three fixes to make first.',
      open: [
        'People open their first report, see 62 out of 100, and feel judged.',
        'Do not. The number is a summary. The useful part is underneath it: which rules fail, and on how many elements.',
        'You asked about the compliance report. The part that helps most is already free.',
      ],
      stepsTitle: 'Do this once, today:',
      steps: [
        { lead: 'Run it.', text: 'Open your IFC and let the validator finish.', link: { label: 'Validate a model', path: '/' } },
        { lead: 'Sort by elements affected.', text: 'Not by severity. The rule that touches 800 elements matters more than the one that touches 3.' },
        { lead: 'Fix the top three.', text: 'In the authoring tool, each rule says how. Empty or duplicate names go in one click with "Fix all". Export and run it again.' },
      ],
      image: { file: 'ifc-model-checker-health-score-issue-in-3d.jpg', alt: 'Health Score with an issue highlighted on the model', caption: 'Click an issue and it lights up on the model. Real capture.' },
      close: [
        'The score comes from 45 rules that run in your browser. The check does not upload the file.',
        'The paid report applies the automatic fixes and gives your client a link to check the results for 12 months. It costs {{price.report.single}} per model, with no subscription.',
      ],
      ps: 'P.S. Who are you checking models for: a client, a BEP, your own QA? It changes which rules matter.',
    },
    project_plan: {
      subject: 'How one delivery flows, start to end',
      pre: 'Three steps you can try today, and the numbers of the plan.',
      open: [
        'You asked about the Project plan, so I will skip the pitch and show you the flow.',
        'Three steps. The first three work today, free. Judge it before it opens.',
      ],
      stepsTitle: 'The flow:',
      steps: [
        { lead: 'One package per delivery.', text: 'IDS, minimum Health Score and file name rule.', link: { label: 'Open the demo', path: '/delivery' } },
        { lead: 'One link per subcontractor.', text: 'They check their IFC in their browser before sending it.' },
        { lead: 'You decide.', text: 'The report arrives with the model, and you accept, return or waive each issue.' },
      ],
      image: { file: 'delivery-control-receiver-summary.jpg', alt: 'Summary table with four IFC files, their Health Score, IDS and file-name results and accept or reject buttons', caption: 'Four submissions against one package: one meets it, two fail the IDS, one fails the file name.' },
      close: [
        'The plan adds the hosted project: a shared link, version history and 5 seats, at {{price.project.monthly}} a month ({{price.project.perMonthYearly}} a month on the annual plan).[[founder: {{founder}}]]',
        'It is in early access and not on sale. I will write once when it opens[[founder:, with those terms]].',
      ],
      ps: 'P.S. How many subcontractors send you models on a typical project? That number decides if this is worth it for you.',
    },
    pro: {
      subject: 'Before you pay me anything',
      pre: 'What already works free, and what Pro adds.',
      open: [
        'You asked about Pro. You can buy it now, but there is no hurry.',
        'I would rather you use the free part until it annoys you that something is missing. Then Pro makes sense.',
      ],
      stepsTitle: 'What you can do today, free:',
      steps: [
        { lead: 'Open and federate.', text: 'Measure, section and load several models at once.', link: { label: 'Open the viewer', path: '/' } },
        { lead: 'Check it.', text: 'Health Score and your own IDS rules.' },
        { lead: 'Hand it over.', text: 'Export the delivery report, or the issues as BCF for your coordination tool.', link: { label: 'See the plans', path: '@pricing' } },
      ],
      image: { file: 'clash-detection-coordination-report.jpg', alt: 'Coordination report exported from the viewer', caption: 'A coordination report, exported in one click.' },
      close: [
        'All of it runs in your browser. Your files are not uploaded unless you choose to.',
        'Pro is {{price.pro.monthly}} a month, or {{price.pro.perMonthYearly}} a month billed yearly. Cancel whenever you like.[[founder: {{founder}}]]',
      ],
      ps: 'P.S. What would make you pay for this tomorrow? One sentence is enough.',
    },
    welcome: {
      subject: 'You are in. Here is what it remembers.',
      pre: 'What your account does today, honestly, and where to start.',
      open: [
        'Thanks for signing in and joining the Pro list. You are one of the first, and I mean that literally.',
        'Let me be straight about what the account does today, because most welcome emails are not.',
        'It keeps what you choose to keep: rule profiles and certificates. And each project now has its Health Score history in your account, so it follows you to any device. The history keeps only the scores; your files are not uploaded unless you choose to.',
      ],
      photo: { file: 'joel-kibune.jpg', caption: 'Kibune, Kyoto, January 2025. Some climbs are better done slowly.' },
      stepsTitle: 'Where I would start:',
      steps: [
        { lead: 'Get your baseline.', text: 'Open a model, let the validator finish and note the Health Score.', link: { label: 'Validate a model', path: '/' } },
        { lead: 'Write your rules once.', text: 'A package (IDS, minimum score, file name) for your next delivery.', link: { label: 'Set the package', path: '/delivery' } },
        { lead: 'Or tell us by email.', text: 'What you deliver and what gets in your way. Write in your language.', link: { label: 'Write to us', path: '/call' } },
      ],
      image: { file: 'ifc-model-checker-open-ifc-file-health-score.jpg', alt: 'An IFC open in the viewer with its Health Score', caption: 'Your first score is not good or bad. It is the line you improve from.' },
      close: [
        'Everything above runs in your browser. Your files are not uploaded unless you choose to.',
        'Pro is on sale now for {{price.pro.monthly}} a month. If you do not need it, what is free stays free.',
      ],
      ps: 'P.S. What do you check models for? Reply with one line and I will tell you what I would set up first.',
    },
    other: {
      subject: 'Got your email. One thing to try.',
      pre: 'While what you asked for is not ready.',
      open: [
        'Got it, thanks for leaving your email.',
        'What you asked for is not ready yet. Rather than make you wait with nothing, here is what already works, free.',
      ],
      stepsTitle: 'Two minutes:',
      steps: [
        { lead: 'Open your IFC.', text: 'Files up to 1.5 GB.', link: { label: 'Open the viewer', path: '/' } },
        { lead: 'Read the list, not the number.', text: 'Which rules fail, and on how many elements.' },
        { lead: 'Take it with you.', text: 'Export the report, or the issues as BCF.' },
      ],
      image: { file: 'ifc-validation-errors-list-fix-guide.jpg', alt: 'List of IFC validation issues with how to fix each one', caption: 'Every issue comes with how to fix it in your authoring tool.' },
      close: [
        'All of it runs in your browser. Your files are not uploaded unless you choose to.',
        'I will write once when what you asked for is ready.',
      ],
      ps: 'P.S. What were you hoping to do with your model? The honest answer helps me more than you think.',
    },
    signin_welcome: {
      subject: 'Your account, and what it keeps',
      pre: 'What is saved today, honestly, and three first steps.',
      open: [
        'Thanks for signing in. I am Joel, the person who builds this.',
        'Let me be straight about what the account does today.',
        'It keeps the Health Score history of each project, and that history follows you to any device. Rule profiles and certificates too.',
        'The history keeps only the scores; your files are not uploaded unless you choose to. Models still open in your browser.',
      ],
      stepsTitle: 'Where I would start:',
      steps: [
        { lead: 'Get your baseline.', text: 'Open a model, let the validator finish and note the Health Score.', link: { label: 'Validate a model', path: '/' } },
        { lead: 'Save a rule profile.', text: 'Keep the rules that matter for your client, so the next check starts from there.' },
        { lead: 'Check a delivery before it lands.', text: 'A package (IDS, minimum score, file name) for your next delivery.', link: { label: 'Set the package', path: '/delivery' } },
      ],
      image: { file: 'screens/proof/certificate-crop.jpg', alt: 'A verifiable quality report of an IFC model', caption: 'A certificate of a check. One of the things your account keeps.' },
      close: [
        'Everything above is free and runs in your browser.',
        'Open the same project on another computer and your earlier scores are there. Nothing to set up.',
      ],
      ps: 'P.S. What made you sign in today? One line is enough, and it tells me what to build next.',
    },
    first_upload: {
      subject: 'Your first score, and what to do next',
      pre: 'How to read the Health Score in two minutes, and the three fixes to make first.',
      open: [
        'You just validated your first model here. Thank you for trying it on a real file.',
        'The number at the top is a summary, not a grade. It comes from 45 rules that ran on your model, in your browser.',
        'The useful part is underneath: which rules fail, and on how many elements.',
      ],
      stepsTitle: 'Two minutes, today:',
      steps: [
        { lead: 'Sort by elements affected.', text: 'Not by severity. The rule that touches 800 elements matters more than the one that touches 3.' },
        { lead: 'Click one issue.', text: 'It lights up on the model, so you see where the problem lives.' },
        { lead: 'Fix the top three.', text: 'In the authoring tool; each rule says how. Then export and run it again.', link: { label: 'Validate again', path: '/' } },
      ],
      image: { file: 'ifc-model-checker-health-score-issue-in-3d.jpg', alt: 'Health Score with an issue highlighted on the model', caption: 'Click an issue and it lights up on the model. Real capture.' },
      close: [
        'Run it again after the fixes and compare the two scores. That difference is what you can show a client.',
        'The check does not upload the file, and the second run will not either.',
      ],
      ps: 'P.S. Which rule failed on most elements? Tell me, and I will tell you how I would fix it in your tool.',
    },
    performance_tips: {
      subject: 'Heavy model? Three settings that help',
      pre: 'What gets most large IFC files open in the browser today.',
      open: [
        'Your model looked like it was struggling. That is the browser running out of memory, not you doing something wrong.',
        'A tab gets a fixed amount of memory, and a large IFC asks for a lot of it.',
        'Here is what gets most heavy models open today.',
      ],
      stepsTitle: 'Three settings, two minutes:',
      steps: [
        { lead: 'Performance, not Quality.', text: 'Ambient occlusion and edges cost memory the model needs.', link: { label: 'Open the viewer', path: '/' } },
        { lead: 'Hide whole categories.', text: 'Spaces, furniture, annotations. What is hidden stops costing you.' },
        { lead: 'Skip the 3D.', text: 'If you need the data, "Validate without 3D" gives you the Health Score and every issue without loading geometry.' },
      ],
      image: { file: 'ifc-model-checker-missing-material-selected.jpg', alt: 'Validating an IFC in the browser without uploading it', caption: 'Everything runs on your machine. That is the reason, and the limit.' },
      close: [
        'Most failed loads we see are files over 300 MB. For those, close other tabs, use a desktop browser, or export the model split by discipline or storey.',
        'For files that still do not open, we can convert them and send them to you in pieces. You can try it free with an account, up to 150 MB. For this the file does get uploaded.',
      ],
      ps: 'P.S. How big was the file, and which tool exported it? I test the real cases first.',
    },
    error_tips: {
      subject: 'Many errors? Start with the biggest one',
      pre: 'Sort by elements affected, follow the guide for your tool, fix names in one click.',
      open: [
        'Your last check showed a long list of issues. It looks worse than it is.',
        'A long list is usually a handful of rules repeated on many elements. Fix the rule once in the authoring tool and hundreds of lines go away.',
      ],
      stepsTitle: 'In this order:',
      steps: [
        { lead: 'Sort by elements affected.', text: 'The top three rules are where your time pays back.', link: { label: 'Open the validator', path: '/' } },
        { lead: 'Follow the guide for your tool.', text: 'Each rule explains the fix for the tool the model came from: Revit, Archicad, Tekla and others.' },
        { lead: '"Fix all" for names.', text: 'Empty or duplicate names go in one click, without touching the authoring model.' },
      ],
      image: { file: 'ifc-validation-errors-how-to-fix-per-tool.jpg', alt: 'An IFC validation issue with the fix for each authoring tool', caption: 'The fix, written for the tool the model came from.' },
      close: [
        'Then export again and run the check, so you see what moved.',
        'All of it runs in your browser. The check does not upload the file.',
      ],
      ps: 'P.S. Which rule had the most elements? Reply with its name and your tool, and I will look at it.',
    },
    checkout_abandoned: {
      subject: 'You stopped at checkout. That is fine.',
      pre: 'No pressure. What you would get, and an open line for doubts.',
      open: [
        'You started checking out and stopped. No countdown here, and no discount trick.',
        'I would rather know why. Maybe the price, maybe a doubt about what is included, maybe just not today. All fine answers.',
      ],
      stepsTitle: 'If it helps you decide:',
      steps: [
        { lead: 'Check what is included.', text: 'The pricing page says what is ready and what is still marked coming.', link: { label: 'See the plans', path: '@pricing' } },
        { lead: 'Keep the free part.', text: 'Viewer, Health Score, IDS and BCF stay free, with or without a plan.' },
        { lead: 'Ask me.', text: 'Reply with the doubt. I answer myself.' },
      ],
      image: { file: 'delivery-control-report-html.jpg', alt: 'A delivery report generated in the viewer', caption: 'A delivery report from the working build. The paid plans build on this.' },
      close: [
        'Nothing was charged.',
        'This is the only email about it. I will not chase you.',
      ],
      ps: 'P.S. What stopped you? One word is enough: price, doubt or timing.',
    },
    purchase_receipt: {
      subject: 'Thank you. Here is what is unlocked.',
      pre: 'What your plan adds, how to get an invoice, and how to reach me.',
      open: [
        'Thank you. You are paying for a tool built by one person, mostly at night, and I do not take that lightly.',
        'Here is what changes from today, and how to get the paperwork.',
      ],
      stepsTitle: 'Three things to know:',
      steps: [
        { lead: 'What is unlocked.', text: 'Your plan shows in your account. Features marked early access are on; the ones marked coming arrive as they are built.', link: { label: 'Open the viewer', path: '/' } },
        { lead: 'Your invoice.', text: 'Reply with your company name, address and VAT number, and I will send it.' },
        { lead: 'If something does not work.', text: 'Reply and tell me. What you paid for gets fixed first.' },
      ],
      image: { file: 'ifc-validation-report-export-formats.jpg', alt: 'Report export formats in the viewer', caption: 'Reports you can hand over. Real capture.' },
      close: [
        'The free part stays free. Your plan adds to it; it does not take anything away.',
        'If you ever want to cancel, reply to this email. No forms.',
      ],
      ps: 'P.S. What made you decide to pay? Your answer shapes what I build next.',
    },
    payments_open: {
      subject: 'Paid plans are open',
      pre: 'The prices,[[founder: the founder terms,]] and nothing you have to do.',
      open: [
        'Some time ago you asked me to write when paid plans opened. They are open now.',
        'This is the one email I promised. No sequence follows it.',
      ],
      stepsTitle: 'What is on the table:',
      steps: [
        { lead: 'Pro, {{price.pro.monthly}} a month.', text: 'For one person. Or {{price.pro.yearly}} a year, which is {{price.pro.perMonthYearly}} a month.' },
        { lead: 'Project, {{price.project.monthly}} a month.', text: 'For your whole company: all projects and 5 seats included, subcontractors free. {{price.project.perMonthYearly}} a month on the annual plan.', link: { label: 'See the plans', path: '@pricing' } },
        { founder: true, lead: 'Founder terms.', text: '{{founder}}' },
      ],
      image: { file: 'delivery-control-receiver-summary.jpg', alt: 'Summary table with four IFC files, their Health Score, IDS and file-name results and accept or reject buttons', caption: 'Four submissions against one package: one meets it, two fail the IDS, one fails the file name.' },
      close: [
        'The viewer, the Health Score, IDS and BCF stay free. Nothing moves behind a paywall.',
        'If none of this fits you, ignore this email. I will not write about it again.',
      ],
      ps: 'P.S. If you are on the fence, what is the one thing missing? Reply and tell me.',
    },
  },
}

export default en
