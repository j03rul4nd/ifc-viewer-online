import type { PageCopy } from '../types'

// LAS, LAZ and COPC in the viewer. Limits: src/lib/pointcloud (las-reader, laz-reader, copc-reader, pc-types).
// The scan readers send nothing; the IFC beside it can be sent or converted if the reader chooses to.
export const las: PageCopy = {
  title: 'LAS, LAZ and COPC Viewer Online — Free, in the Browser',
  desc: 'Open LAS, LAZ and COPC point clouds in your browser. Colour by class, height or intensity, read coordinates and add the IFC model. The scan is not uploaded.',
  nav: 'LAS and LAZ viewer',
  kicker: 'LAS 1.0 to 1.4 · LAZ · COPC · No account · Free',
  h1: ['LAS and LAZ viewer', 'that runs in the browser, with your IFC beside the scan'],
  lead: 'Yes, you can open a LAS, LAZ or COPC file without installing anything: add it to the viewer and colour it by class, height or intensity. Click a point to read its coordinates, measure distances on the scan, then add the IFC model to compare the two. The scan is read in your browser tab and is not uploaded.',
  cta: 'Open the viewer',
  cta2: 'or open a sample scan with its IFC',
  note: 'No account. The IFC you add beside the scan can be up to 1.5 GB.',
  shots: [
    { alt: 'COPC point cloud of Notre-Dame and the streets around it in the browser viewer, coloured by classification: buildings in salmon, vegetation in green and ground in brown, with the Point cloud panel and its Colour by buttons on the right', cap: 'A COPC file over Notre-Dame in Paris, coloured by classification. The file holds 1,498,742 points; the panel counts the ones loaded so far. Source of the scan:' },
    { alt: 'LAS survey of a building plot with trees and neighbouring facades, and the structural IFC model standing in its place inside the scan; the Placement tab says Georeferenced, Exact, EPSG:25831', cap: 'Our sample survey (synthetic, 150,000 points) and the structural IFC of the same plot. Both state EPSG:25831, so the scan lands on the model by itself.' },
  ],
  sections: [
    {
      kind: 'steps', label: 'How to open it', h2: 'From the file to the scan with its IFC, in four steps',
      steps: [
        ['Add the scan', 'Drop the LAS, LAZ or COPC file on the [home page](viewer), or press “Open an IFC file” there and choose it. The viewer opens with the scan.'],
        ['Colour it', 'In the Appearance tab choose Scan colour, Intensity, Height or Classification. A mode the file has no data for is greyed out.'],
        ['Read and measure', 'In the Analyze tab press “Click a point” to get the coordinates as the file has them, with the class and the intensity when they exist. You can also keep only a height band. Distance, area and angle snap to the points of the scan.'],
        ['Add the IFC', 'Drop the model on the view. If the scan was there first, press “Re-run alignment” in the Placement tab.'],
      ],
    },
    {
      kind: 'table', label: 'Formats', h2: 'What the viewer reads from each format',
      head: ['Format', 'What to expect'],
      rows: [
        ['LAS', 'Versions 1.0 to 1.4, point formats 0 to 10.'],
        ['LAZ', 'Decompressed in the browser. The whole file has to be in memory, so the limit is 600 MB.'],
        ['COPC', 'Read in pieces, the coarse points first, with more detail as you move closer. It is the best choice for a large survey.'],
        ['More than 20 million points', 'From a LAS or LAZ the viewer keeps the first 20 million points of the file, and the panel says how many of the total are shown.'],
      ],
    },
    { kind: 'shot', label: 'With the model', h2: 'The scan and the IFC in the same place', sub: 'When both files state the same coordinate system, the viewer places the scan on the model. You can [open this scene](scanScene) or [download the sample LAS](scanFile) (3.9 MB) and try it with your own steps.' },
    {
      kind: 'cols', label: 'Limits', h2: 'What it does, and what it does not',
      cols: [
        { h: 'It does', items: [
          'Shows several scans at once, each with its own visibility.',
          'Places the scan by its coordinate system, or lets you move, turn and scale it by hand in the Placement tab.',
          'Hides classes, for example vegetation, when the file is classified.',
          'Draws contour lines and cuts the scan to a height band.',
          'Measures distances, areas and angles on the points of the scan, with or without an IFC.',
        ] },
        { h: 'It does not', items: [
          'Edit, classify or export the point cloud.',
          'Know where a scan goes if the file has no coordinate system: it is centred on the model, with a warning.',
          'Open RCP, RCS or FARO projects. Export them to [E57](e57), LAS or LAZ first.',
        ] },
      ],
    },
  ],
  faq: [
    ['Is my scan uploaded?', 'No. LAS, LAZ and COPC files are read in your browser tab. The IFC you add beside the scan is not uploaded unless you choose to send it or convert it.'],
    ['Can I open a LAZ without converting it to LAS?', 'Yes, up to 600 MB. Above that, save it as COPC, which is read in pieces. A few old LAZ files use a compression the viewer cannot read; it says so, and saving them again as LAS or COPC solves it.'],
    ['Can I open a scan without an IFC?', 'Yes. The scan is placed on its own, and you can colour it, cut it by height, read coordinates and measure distances, areas and angles.'],
    ['Why does the panel show fewer points than my file has?', 'A COPC loads more points as you move closer. A LAS or LAZ with more than 20 million points is read up to that number.'],
    ['Is it free?', 'Yes. Opening, colouring and aligning scans is free and needs no account.'],
  ],
  bottom: ['Open your LAS or LAZ file', 'In the browser, without an account.'],
}
