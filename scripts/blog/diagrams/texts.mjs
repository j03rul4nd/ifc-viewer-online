// Words of diagram-figures.mjs, by figure and language. `*text*` takes the accent colour.
export const TEXT = {
  'ifc-file-opens-empty-decision-tree': {
    en: { claim: 'Empty view: *five questions* find the cause', rows: [
      ['Does it open without an error?', 'No', 'Damaged or unsupported file', 'Get it again and compare the size'],
      ['Does the tree list elements?', 'No', 'They were left out on export', 'Check view, phase and filters'],
      ['Are their classes switched on?', 'No', 'They are only hidden', 'Turn them on in the legend'],
      ['Does the view stay empty when you frame one class?', 'No', 'Something is far away', 'Fix coordinates or the stray element'],
      ['Is it empty in another viewer too?', 'No', 'The first viewer is at fault', 'Report it with the file'],
    ], last: ['Yes', 'There is no 3D geometry in the file', 'Export it again with geometry'] },
  },
  'ifc-storey-rule-revit-archicad-tekla': {
    en: { claim: 'Which storey? *Each program has its own rule*', level: 'Level', rules: ['The level it is hosted on', 'The closest story below its bottom edge', 'Where the centre of its geometry falls'] },
  },
  'steel-weight-file-vs-calculated': {
    en: { claim: 'Calculated from the section: *a little less steel*', file: 'Weight in the file', calc: 'Section × length × 7850 kg/m³', total: 'Whole hall: {a} t in the file, {b} t calculated ({p})' },
  },
}
