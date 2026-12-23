import type { BlogPost } from './blog-posts'

// The MCP server in mcp/ (mcp/README.md). Screens are captures of the real app
// at the links the tools build. Tool names and outputs are the server's own:
// keep them in step with mcp/src/tools.ts.

const shot = (name: string) => ({ type: 'image' as const, src: `blog/images/${name}.jpg`, width: 1600, height: 900 })
/** A screen captured once per language (blog-localized-shots.ts). */
const screen = (name: string) => ({
  ...shot(name),
  srcSet: [{ src: `blog/images/${name}-800.webp`, width: 800 }, { src: `blog/images/${name}.webp`, width: 1600 }],
  localized: true as const, sizes: '(max-width: 860px) 100vw, 820px',
})

export const MCP_POSTS_EN: BlogPost[] = [
  {
    slug: 'ifc-mcp-server-claude-bim-3d-viewer',
    date: '2026-11-02',
    dateModified: '2026-11-02',
    author: 'IFC Viewer Team',
    category: 'Tools & comparisons',
    categorySlug: 'tools',
    title: 'An IFC MCP Server for Claude: Validate BIM Models and Open Them in 3D',
    seoTitle: 'IFC MCP Server for Claude: Validate BIM and View in 3D',
    seoDescription: 'Install a free MCP server that lets Claude validate IFC files, check IDS, give a Health Score and open models, drawings, sketches and digital twins in 3D.',
    excerpt: 'Ask Claude whether a model is fit to deliver and get a scored answer, the failing elements and a link to see them in 3D. The checks run on your own machine.',
    readTimeMin: 6,
    heroImage: 'blog/images/ifc-mcp-server-3d-viewer-health-score.jpg',
    heroAlt: 'IFC building model in the browser 3D viewer with its Health Score and validation issues, opened from a link an AI assistant made',
    keywords: ['IFC MCP server', 'BIM MCP server', 'MCP server 3D viewer', 'Claude IFC', 'validate IFC with AI', 'IDS check AI', 'Model Context Protocol BIM', 'Claude Desktop BIM', 'digital twin MCP', 'DXF MCP'],
    faqs: [
      { q: 'What is an IFC MCP server?', a: 'A small program that gives an AI assistant tools for IFC files through the Model Context Protocol. This one lets Claude or any MCP client validate a model, check it against IDS, read DXF drawings and open models, drawings, sketches and digital twins in a browser 3D viewer.' },
      { q: 'Is it free?', a: 'Yes. It is open source under the MIT licence, needs no account and no API key, and runs with npx. The 3D viewer it links to is free as well.' },
      { q: 'Are my IFC files uploaded?', a: 'No. Validation, IDS and DXF reading run in Node.js on your machine with the same engine as the browser viewer. Only the FIWARE tool talks to the outside, and only to the broker you name.' },
      { q: 'Which clients does it work with?', a: 'Any client that runs local MCP servers over stdio: Claude Desktop, Claude Code, Cursor, VS Code, Windsurf, Cline and others. They all take the same command: npx -y ifc-viewer-mcp.' },
      { q: 'Can Claude open my local IFC in the 3D viewer?', a: 'Not directly. The browser has to download the file, so the viewer link needs a public URL. With a local file, Claude validates it on your machine and you drop the file on the viewer page to see the issues in 3D.' },
      { q: 'Does it give the same Health Score as the website?', a: 'Yes. It bundles the viewer\'s own validator and scoring code, so the score, the issue counts and the fix guides match what the browser shows for the same file and rules.' },
    ],
    content: [
      { type: 'p', text: 'The Model Context Protocol (MCP) lets an AI assistant call tools on your computer. The IFC Viewer Online MCP server gives Claude and other assistants ten tools for BIM work: validate an IFC and score it, check it against an IDS, read a DXF, and open models, drawings, 3D sketches and live digital twins in a free browser 3D viewer.' },
      { type: 'takeaways', items: [
        'Install with one command: npx -y ifc-viewer-mcp. Free, MIT, no account.',
        'Validation, IDS and DXF run on your machine; files are not uploaded.',
        'Same Health Score and rules as the browser viewer, with links to fix guides.',
        'Links open models, plans, sketches and city twins in 3D, ready to share or embed.',
      ] },
      { type: 'h2', text: 'How do I install the IFC MCP server?' },
      { type: 'p', text: 'You need Node.js 20 or later. Every client starts the server with the same command, npx -y ifc-viewer-mcp, which downloads it the first time.' },
      { type: 'steps', items: [
        { title: 'Claude Code', body: 'Run claude mcp add ifc-viewer -- npx -y ifc-viewer-mcp in a terminal. The tools are there in the next session.' },
        { title: 'Claude Desktop', body: 'Open Settings, then Developer, then Edit config, and add the block below to claude_desktop_config.json. Restart Claude.' },
        { title: 'Cursor, VS Code, Windsurf, Cline', body: 'Add a server with command npx and arguments -y and ifc-viewer-mcp in the client\'s MCP settings. The JSON is the same.' },
      ] },
      { type: 'code', lang: 'json', text: '{\n  "mcpServers": {\n    "ifc-viewer": { "command": "npx", "args": ["-y", "ifc-viewer-mcp"] }\n  }\n}' },
      { type: 'h2', text: 'What tools does it give Claude?' },
      { type: 'table', headers: ['Tool', 'What it returns', 'Runs'], rows: [
        ['validate_ifc', 'Health Score 0–100, issue counts, costliest rules, issues with fix guides', 'Your machine'],
        ['list_validation_rules', 'Every rule with its category, severity and standard', 'Your machine'],
        ['check_ids', 'Pass or fail per IDS specification, with the failing elements', 'Your machine'],
        ['open_in_3d_viewer', 'Viewer link and an iframe to embed', 'Browser'],
        ['open_drawings', 'Model with a floor plan cut beside it', 'Browser'],
        ['read_dxf', 'Layers, entity counts, extents, units and texts', 'Your machine'],
        ['open_3d_sketch', 'The 3D sketch studio', 'Browser'],
        ['list_digital_twins', 'Live city twins and the twin builder', 'Browser'],
        ['read_fiware_entities', 'FIWARE broker entities as flat records', 'Your machine to the broker'],
        ['search_port_library', 'Port de Barcelona IFC objects with 3D links', 'Your machine'],
      ] },
      { type: 'h2', text: 'How do I validate an IFC file with Claude?' },
      { type: 'p', text: 'Give Claude a path or a URL and ask. validate_ifc runs the viewer\'s rule set — schema, spatial structure, names, GlobalIds, ISO 19650, classification, MEP — and returns the Health Score with what cost the most points.' },
      { type: 'code', lang: 'text', text: 'Validate C:/projects/duplex/ARC.ifc and tell me the three things that cost the most points.' },
      { type: 'p', text: 'On the Duplex sample this returns a Health Score of 77 with 168 issues, led by 119 elements without a type, 21 spaces without floor area and 12 elements without a material, each with a link to its fix guide. A model with a public URL also gets a link that opens it in the viewer with the same issues.' },
      { ...screen('ifc-mcp-server-3d-viewer-health-score'), alt: 'Hotel Vela IFC model in the 3D viewer with the Health Score badge and the validation panel listing issues by rule', caption: 'The link from validate_ifc or open_in_3d_viewer: the same model, score and issues in the browser.' },
      { type: 'h2', text: 'Can it check a model against IDS requirements?' },
      { type: 'p', text: ['Yes. check_ids takes the IFC and an .ids file (a path, a URL or the XML itself) and returns, for each specification, whether it passed, how many elements applied and which failed and why. It uses the same IDS 1.0 engine as the browser viewer; see the ', { text: 'IDS guide', to: 'ids-information-delivery-specification-guide' }, '.'] },
      { type: 'code', lang: 'text', text: 'Check model.ifc against requirements.ids and list the walls that fail, with their GlobalId.' },
      { type: 'h2', text: 'How do I open a model in 3D from a chat?' },
      { type: 'p', text: 'Ask for it. open_in_3d_viewer builds a link with the options you name: several models as one federated scene, placed on the city map, seen from the top, with one IFC class isolated or a point cloud alongside. It also returns an iframe for a wiki, an intranet or a dashboard.' },
      { type: 'code', lang: 'text', text: 'Open https://example.com/site/ARC.ifc and STR.ifc on the map, seen from the top, and give me an embed for our wiki.' },
      { type: 'callout', variant: 'info', title: 'Why the viewer needs a public URL', text: 'The 3D viewer runs in the browser and downloads the file itself, so the link works for files on a public server that allows cross-origin requests. A local file is validated on your machine; to see it, open the viewer and drop the file on the page.' },
      { type: 'h2', text: 'Can it work with technical drawings?' },
      { type: 'p', text: ['Two ways. read_dxf tells you what a DXF holds — layers, entity counts, size in metres and the texts on it, such as room names — without opening a CAD program. open_drawings opens the model with a floor plan already cut from it, where you can drop a DXF or PDF, align it and export DXF, SVG or PDF, as described in ', { text: 'opening DXF and PDF plans next to an IFC model', to: 'open-dxf-pdf-plans-next-to-ifc-model-online' }, '.'] },
      { type: 'code', lang: 'text', text: 'What layers are in ground-floor.dxf, how big is it, and which rooms are labelled?' },
      { ...screen('ifc-mcp-server-drawings-floor-plan'), alt: 'IFC model in 3D beside a floor plan cut from it in the drawings pane', caption: 'open_drawings: the plan is cut from the model as the page opens.' },
      { type: 'h2', text: 'Can it start a 3D sketch?' },
      { type: 'p', text: ['open_3d_sketch links to the sketch studio, where you draw in 3D with a pen, a finger or a mouse and export SVG, PSD, ORA or a Blender script. There is a two-pane layout for foldables. More in ', { text: 'drawing in 3D online', to: '3d-sketching-online-draw-in-3d' }, '.'] },
      { ...shot('ifc-mcp-server-3d-sketch-studio'), alt: '3D sketch studio in the browser with strokes drawn in space around a grid', caption: 'The sketch studio that open_3d_sketch links to.' },
      { type: 'h2', text: 'Which digital twin tools are there?' },
      { type: 'p', text: 'list_digital_twins returns the city twins that ship with the viewer — Barcelona, Helsinki and two in Tokyo — each with a link and an embed link, plus the twin builder for your own warehouse or import twin. read_fiware_entities reads a FIWARE context broker over NGSI-LD or NGSIv2 and returns flat records, the shape the twin panel binds to IFC elements. search_port_library finds objects in the Port de Barcelona IFC library, such as cranes and bollards, with a link to see each in 3D.' },
      { type: 'code', lang: 'text', text: 'Show me a live digital twin of Barcelona, then find a crane in the Port de Barcelona library and open it in 3D.' },
      { ...shot('ifc-mcp-server-barcelona-digital-twin'), alt: 'Plaça de Catalunya in Barcelona as a 3D digital twin with IFC buildings on the city map and live open data', caption: 'The Barcelona scene from list_digital_twins, with live bikes, chargers, traffic and air quality.' },
      { ...shot('ifc-mcp-server-port-barcelona-crane'), alt: 'Port de Barcelona crane IFC model from the open BIM library shown in the 3D viewer', caption: 'A crane from search_port_library (Port de Barcelona, CC BY 4.0).' },
      { type: 'h2', text: 'What does it not do?' },
      { type: 'ul', items: [
        'It does not edit or fix IFC files; it reports and links to fix guides.',
        'It does not upload anything or keep a history; every call starts fresh.',
        'It cannot open a local file in the browser viewer; that needs a public URL or a drag and drop.',
        'DWG is detected but not read; save it as DXF first.',
      ] },
      { type: 'tool', id: 'viewer', why: 'Open the viewer to see any model the assistant checks.' },
    ],
  },
]
