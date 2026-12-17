// Words of the 3D scenes (src/lib/blog-scenes.ts) in this language.
import { registerSceneCopy } from './blog-scenes'

registerSceneCopy('en', {
  clips: {
    breaks: ["What a bad export does to a good model", "An office building taken apart storey by storey: 36 pieces of furniture land on the storey below, 21 walls go missing, a whole storey turns into IfcBuildingElementProxy and the model ends up far from its plot."],
    storeys: ["How IFC organises a building into storeys", "The four storeys lift apart to show the tree inside the file. When the 36 pieces of furniture of storey 02 are assigned to storey 01, they disappear from one schedule and swell the other."],
    classes: ["Every object in an IFC file has a class", "The same building sorted by class: 167 IfcWindow, 88 IfcWall, 144 IfcFurniture, 11 IfcSlab, 49 IfcDoor and 6 IfcStairFlight. The class is what lets you filter, count and check."],
    guid: ["Two objects with the same GlobalId", "Two desks carry one identifier. A BCF comment that refers to that GlobalId points to both, and may open on the wrong one."],
    revisions: ["Stable and regenerated GlobalIds between revisions", "While identifiers hold, every window of revision 2 finds itself in revision 3. When the export regenerates them, all the links are cut and everything looks new."],
    coords: ["How a map conversion places an IFC model", "The model is exported at 0, 0, 0 and sits away from its plot. IfcMapConversion carries it to the surveyed point, here E 292082.40, N 5630531.30."],
    severity: ["Many small warnings against one structural error", "Windows and doors with warnings leave a usable model. One storey that loses its place in the structure makes the file unfit to send."],
    lighten: ["A lighter IFC: leave out what nobody asked for", "144 pieces of furniture and 49 doors leave the model. Structure and envelope stay, and the file is lighter for whoever receives it."],
    wallpset: ["What an IFC file knows about one wall", "An exterior wall steps out with its properties. IsExternal and LoadBearing come from its type; FireRating is not there."],
  },
  stills: {
    'ifc-export-missing-walls': ["Office building with its storeys separated; the walls of storey 01 are gone and a label reads IfcWall", "The 21 walls of one storey did not make it through the export. Without a count by class it is easy to miss."],
    'ifc-model-far-from-plot': ["Office building standing far from the green outline that marks its plot", "The model is intact, but it was written with the wrong origin: it lies far from the plot it belongs to."],
    'ifc-storey-building-element-proxy': ["Top storey of an office building in flat grey, labelled IfcBuildingElementProxy", "The geometry is there but the class is not: as IfcBuildingElementProxy, this storey drops out of schedules and rules."],
    'ifc-structural-error-storey': ["One storey in red pulled out of an office building, labelled IfcRelAggregates", "A broken IfcRelAggregates relation leaves a whole storey outside the building. This one error weighs more than a hundred empty names."],
    'ifc-duplicate-globalid-two-desks': ["Ground floor with two desks lifted up under the same GlobalId and an orange BCF comment joined to both", "One GlobalId on two desks: the comment cannot tell which one it was written about."],
    'ifc-spatial-structure-four-storeys': ["Office building split into four storeys labelled Storey 00 to Storey 03", "The spatial structure of an IFC file: every element belongs to one storey, and the storeys hang from the building."],
    'ifc-desks-in-wrong-storey': ["Furniture in red on storey 01 of an office building while storey 02 is empty", "The 36 pieces of furniture were modelled for storey 02 but are assigned to 01. Both storeys now report wrong quantities."],
    'ifc-wall-property-set-fire-rating-missing': ["Exterior wall in front of a building with a card: IsExternal TRUE, LoadBearing TRUE, FireRating missing", "Two values reach the wall through its type. The fire rating is in neither the wall nor the type, so a fire check has nothing to read."],
    'ifc-revisions-stable-globalids': ["Two revisions of an office building joined by green lines from window to window", "With stable GlobalIds each window is recognised in the next revision, so comments and comparisons hold."],
    'ifc-revisions-changed-globalids': ["Two revisions of an office building with the lines between their windows red and cut", "With new GlobalIds nothing is recognised: the comparison shows everything deleted and everything added."],
    'ifc-classes-sorted-office-building': ["Office building separated into six groups: windows, walls, furniture, slabs, doors and stair flights, each with its count", "537 elements sorted by IFC class. This is the structure that a filter, a schedule or a script reads."],
    'ifc-export-structure-only-lighter': ["Office building split by storeys with no furniture or doors, reduced to structure and envelope", "What is left after removing 144 pieces of furniture and 49 doors: enough to coordinate the structure, with far fewer objects to load."],
    'ifc-health-score-small-warnings': ["Office building with windows and doors in amber on all four storeys", "Amber marks elements with small warnings, such as an empty name. They lower the score, but the model still works."],
  },
  ads: {
    'ad-health': ["Health Score: what to fix first", "One score for the model’s health, and the rules behind it."],
    'ad-clash': ["Clash detection between models", "Clashes between disciplines, grouped and ready to assign."],
    'ad-bcf': ["Clashes to BCF in one click", "Issues out as BCF, with the view that shows each one."],
    'ad-ids': ["IDS check in the browser", "Check the model against the client’s IDS in the browser."],
    'ad-mep': ["Every duct and pipe, in the browser", "Services models checked for missing systems and types."],
    'ad-bridge': ["A 31 km bridge model, in the browser", "Infrastructure models in IFC 4.3, checked like buildings."],
    'ad-files': ["Drop a ZIP, get a tidy CDE", "Drop a ZIP and get folders, previews and assignments."],
    'ad-roles': ["Free seats for reviewers", "Roles from templates, in plain words."],
    'ad-tender': ["Tender clauses, checked against the model", "Every tender requirement with its source and evidence."],
    'ad-brand': ["Your brand on every report", "Your logo and colours on every report."],
  },
})
