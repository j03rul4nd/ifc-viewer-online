import type { PageCopy } from '../types'

// E57 in the viewer: src/lib/pointcloud/e57-reader.ts. What it reads and skips is what that file does.
export const e57: PageCopy = {
  title: 'E57 Viewer Online — Free, in the Browser, With Your IFC',
  desc: 'Open E57 laser scans in your browser: every scan in its position, with colour. Read coordinates and add the IFC model. The E57 is not uploaded. Free.',
  nav: 'E57 viewer',
  kicker: 'E57 (ASTM E2807) · All the scans of the file · No account · Free',
  h1: ['E57 viewer', 'that runs in the browser, with your IFC beside the scan'],
  lead: 'Yes, you can open an E57 without installing anything: add it to the viewer and you see all the scans of the file in their positions, with their colour. Click a point to read its coordinates, measure distances on the scan, then add the IFC model. The E57 is read in your browser tab and is not uploaded.',
  cta: 'Open the viewer',
  cta2: 'or open a sample scan (LAS) with its IFC',
  note: 'No account. The IFC you add beside the scan can be up to 1.5 GB.',
  shots: [
    { alt: 'E57 laser scan of an industrial test room in the browser viewer: robot arms, desks, screens and chairs in their real colour, with the Point cloud panel showing 4.9 M points, E57, and the Colour by buttons', cap: 'A 73.8 MB E57 from a Leica BLK360 with 4,896,310 points. Intensity and Classification are greyed out because this file does not carry them. Source of the scan:' },
    { alt: 'Close view of a robot bench in an E57 scan, with the Analyze tab open on the right showing the scene position, the file coordinates and the distance from the camera of one clicked point', cap: 'One point of the robot bench: its position in the scene, its coordinates in the file and its distance from the camera. Source of the scan:' },
  ],
  sections: [
    {
      kind: 'steps', label: 'How to open it', h2: 'From the E57 to the scan with its IFC, in four steps',
      steps: [
        ['Add the scan', 'Drop the E57 on the [home page](viewer), or press “Open an IFC file” there and choose it. The viewer opens with the scan.'],
        ['Colour it', 'In the Appearance tab choose Scan colour, Intensity, Height or Classification. A mode the file has no data for is greyed out.'],
        ['Read and measure', 'In the Analyze tab press “Click a point” to get its coordinates. In the same tab you can keep only a height band, for example to look at a plan of the room. Distance, area and angle snap to the points of the scan.'],
        ['Add the IFC', 'Drop the model on the view. If the scan was there first, press “Re-run alignment” in the Placement tab.'],
      ],
    },
    {
      kind: 'cols', label: 'What is read', h2: 'What the viewer reads from an E57, and what it skips',
      cols: [
        { h: 'It reads', items: [
          'All the scans in the file, each placed with its own position and rotation.',
          'Points in cartesian or spherical coordinates.',
          'Colour, intensity and classification, when the file has them. Points without colour are drawn in grey.',
          'The coordinate system, when the file states it. Units are metres and Z is up, as the standard sets.',
        ] },
        { h: 'It skips', items: [
          'The photos stored in the E57. Only the points are shown.',
          'Points the scanner marked as invalid.',
          'Part of the points above 20 million: they are thinned evenly across all the scans, and the panel says how many are shown.',
          'Damaged files: the viewer checks the file as it reads it and tells you if it is damaged or incomplete.',
        ] },
      ],
    },
    { kind: 'shot', label: 'Coordinates', h2: 'Read the coordinates of any point', sub: 'It works on the scan alone, with no model loaded. You can copy the coordinates or cut the scan at that height.' },
    {
      kind: 'text', label: 'With the model', h2: 'Put the IFC and the E57 together',
      ps: [
        'If the E57 states the same coordinate system as the IFC, the scan lands on the model. Many E57 files state none: then the scan is centred on the model with a warning, and you move and turn it in the Placement tab.',
        'You can measure distances, areas and angles on the scan, with or without an IFC. The tool takes the point of the scan nearest to the cursor, so move close before you click: from far away it can take a point behind the one you wanted.',
        'If your file is LAS, LAZ or COPC, see the [LAS and LAZ viewer](las).',
      ],
    },
  ],
  faq: [
    ['Is my E57 uploaded?', 'No. It is read in your browser tab. The IFC you add beside it is not uploaded unless you choose to send it or convert it.'],
    ['How large can the E57 be?', 'The viewer keeps up to 20 million points and thins the rest evenly. We have tried it with a 73.8 MB E57 of 4,896,310 points. A very large file depends on the memory of your computer.'],
    ['Does it show the panoramic photos?', 'No. It reads the points and their colour, and ignores the images stored in the file.'],
    ['Can I open a ReCap or FARO project?', 'Not directly. Export it to E57, LAS or LAZ from ReCap or FARO SCENE and open that file.'],
    ['Is it free?', 'Yes. Opening, colouring and aligning scans is free and needs no account.'],
  ],
  bottom: ['Open your E57 file', 'In the browser, without an account.'],
}
