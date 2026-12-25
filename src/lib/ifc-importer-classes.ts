// ─── ifc-importer-classes.ts ──────────────────────────────────────────────────
// IFC classes the converter keeps on top of fragments' IfcImporter defaults.
//
// The importer only stores the entities in its class lists; a relation that
// points at anything else points at nothing — no attributes, no relations.
// Its defaults miss two things an element's data panel needs:
//
//  • IFC2x3's types for windows and doors. IFC2x3 has no IfcWindowType /
//    IfcDoorType: a window is typed by an IfcWindowStyle, a door by an
//    IfcDoorStyle, through the same IfcRelDefinesByType. Without them a 2x3
//    window's type — its name and every manufacturer pset — reads as empty.
//    (The other 2x3 types, IfcWallType and friends, are in the defaults.)
//  • Property shapes other than IfcPropertySingleValue (enumerated, list,
//    bounded, table, complex) and the parts of a unit (derived unit factors,
//    conversion-based units). Catalogue psets use enumerations; a U-value's
//    W/(m²·K) is a derived unit.
//  • The pre-defined property sets of windows and doors (lining, panels):
//    frame depth, panel operation — attributes, not IfcProperty entities.
//
// Type codes rather than imports from web-ifc: this module is read by the
// OPFS cache on the main thread (CONVERTER_REVISION), which must not pull the
// web-ifc bundle in. web-ifc's codes are hashes of the entity name, the same
// in every schema; scripts/ifc-item-data.test.ts checks each against web-ifc.

/** IFC entity name → web-ifc type code, for the classes added to the importer. */
export const EXTRA_IMPORTER_CLASSES: Readonly<Record<string, number>> = {
  IFCWINDOWSTYLE:             1299126871,
  IFCDOORSTYLE:               526551008,
  IFCTYPEOBJECT:              1628702193,
  IFCTYPEPRODUCT:             2347495698,
  IFCPROPERTYENUMERATEDVALUE: 4166981789,
  IFCPROPERTYENUMERATION:     3710013099,
  IFCPROPERTYLISTVALUE:       2752243245,
  IFCPROPERTYBOUNDEDVALUE:    871118103,
  IFCPROPERTYTABLEVALUE:      110355661,
  IFCCOMPLEXPROPERTY:         2542286263,
  IFCDERIVEDUNITELEMENT:      1045800335,
  IFCCONVERSIONBASEDUNIT:     2889183280,
  // Windows' and doors' pre-defined property sets: lining and panels.
  IFCWINDOWLININGPROPERTIES:  336235671,
  IFCWINDOWPANELPROPERTIES:   512836454,
  IFCDOORLININGPROPERTIES:    2963535650,
  IFCDOORPANELPROPERTIES:     1714330368,
  IFCPERMEABLECOVERINGPROPERTIES: 3566463478,
  // IFC 4.3 spatial structure. The defaults keep IfcProject/Site/Building/
  // Storey and, among the elements, IfcRoad and IfcBridgePart, but not the
  // rest of the facility tree: an IfcBridge had no name, no class and no psets
  // in the panel, and the spatial tree skipped it.
  IFCFACILITY:                24185140,
  IFCFACILITYPART:            1310830890,
  IFCFACILITYPARTCOMMON:      4228831410,
  IFCBRIDGE:                  644574406,
  IFCROADPART:                550521510,
  IFCRAILWAY:                 3992365140,
  IFCRAILWAYPART:             1891881377,
  IFCMARINEFACILITY:          525669439,
  IFCMARINEPART:              976884017,
}

/**
 * Products the importer's defaults do not draw: IFC 4.3's, three of IFC2x3, and IfcProxy. They were
 * dropped whole: in the tree, but with no shape and no properties. Classes left
 * undrawn on purpose are in UNDRAWN_CLASSES; scripts/ifc-item-data.test.ts fails
 * when web-ifc's schema has a product that is in neither.
 */
export const EXTRA_DRAWN_CLASSES: Readonly<Record<string, number>> = {
  IFCBEARING:                            4196446775,
  IFCBOREHOLE:                           3314249567,
  IFCCAISSONFOUNDATION:                  3999819293,
  IFCCONVEYORSEGMENT:                    3460952963,
  IFCDEEPFOUNDATION:                     3426335179,
  IFCDISTRIBUTIONBOARD:                  3693000487,
  IFCEARTHWORKSELEMENT:                  1077100507,
  IFCELECTRICFLOWTREATMENTDEVICE:        24726584,
  IFCGEOMODEL:                           2680139844,
  IFCGEOSLICE:                           1971632696,
  IFCGEOTECHNICALSTRATUM:                1594536857,
  IFCIMPACTPROTECTIONDEVICE:             2568555532,
  IFCKERB:                               2696325953,
  IFCLIQUIDTERMINAL:                     1638804497,
  IFCMOBILETELECOMMUNICATIONSAPPLIANCE:  2078563270,
  IFCMOORINGDEVICE:                      234836483,
  IFCNAVIGATIONELEMENT:                  2182337498,
  IFCREFERENT:                           4021432810,
  IFCREINFORCEDSOIL:                     3798194928,
  IFCSIGNAL:                             991950508,
  IFCTENDONCONDUIT:                      3663046924,
  IFCVEHICLE:                            840318589,
  IFCVIBRATIONDAMPER:                    1530820697,
  // IFC2x3 and IFC4: "some object", with a shape like any other. Exporters that
  // write one block per file (port and street furniture) use nothing else.
  IFCPROXY:                              3219374653,
  // IFC2x3 only.
  IFCELECTRICALELEMENT:                  857184966,
  IFCELECTRICDISTRIBUTIONPOINT:          3700593921,
  IFCEQUIPMENTELEMENT:                   1962604670,
}

const ABSTRACT = 'abstract in the schema: no file can hold one'
const CONTAINER = 'spatial container: its name and data are kept, its elements are drawn'
const ROOM = 'a volume of space, not a thing: it would hide the elements inside it'
const ALIGNMENT = 'a line without a surface: needs a drawing of its own'
const ANALYSIS = 'structural analysis model: idealised lines and loads, not elements'

/** Products of IFC2x3, IFC4 and IFC 4.3 that are not drawn, and why. */
export const UNDRAWN_CLASSES: Readonly<Record<string, string>> = {
  IFCELEMENT: ABSTRACT, IFCELEMENTCOMPONENT: ABSTRACT, IFCREINFORCINGELEMENT: ABSTRACT,
  IFCFEATUREELEMENT: ABSTRACT, IFCFEATUREELEMENTADDITION: ABSTRACT, IFCFEATUREELEMENTSUBTRACTION: ABSTRACT,
  IFCGEOTECHNICALELEMENT: ABSTRACT, IFCGEOTECHNICALASSEMBLY: ABSTRACT, IFCTRANSPORTATIONDEVICE: ABSTRACT,
  IFCPORT: ABSTRACT, IFCPOSITIONINGELEMENT: ABSTRACT,
  IFCSPATIALELEMENT: ABSTRACT, IFCSPATIALSTRUCTUREELEMENT: ABSTRACT, IFCEXTERNALSPATIALSTRUCTUREELEMENT: ABSTRACT,
  IFCFACILITYPART: ABSTRACT,
  IFCFACILITY: CONTAINER, IFCFACILITYPARTCOMMON: CONTAINER, IFCBRIDGE: CONTAINER, IFCROADPART: CONTAINER,
  IFCRAILWAY: CONTAINER, IFCRAILWAYPART: CONTAINER, IFCMARINEFACILITY: CONTAINER, IFCMARINEPART: CONTAINER,
  IFCSPATIALZONE: ROOM, IFCEXTERNALSPATIALELEMENT: ROOM,
  IFCOPENINGELEMENT: 'a hole: already cut out of its host',
  IFCBUILDINGELEMENT: ABSTRACT, IFCBUILDINGELEMENTCOMPONENT: ABSTRACT, IFCEDGEFEATURE: ABSTRACT,
  IFCCHAMFEREDGEFEATURE: 'a cut edge of its host', IFCROUNDEDEDGEFEATURE: 'a cut edge of its host',
  IFCDISTRIBUTIONPORT: 'a connection point of an element, not a thing',
  IFCALIGNMENT: ALIGNMENT, IFCALIGNMENTHORIZONTAL: ALIGNMENT, IFCALIGNMENTVERTICAL: ALIGNMENT, IFCALIGNMENTCANT: ALIGNMENT,
  IFCALIGNMENTSEGMENT: ALIGNMENT, IFCLINEARELEMENT: ALIGNMENT, IFCLINEARPOSITIONINGELEMENT: ALIGNMENT,
  IFCSTRUCTURALACTION: ABSTRACT, IFCSTRUCTURALACTIVITY: ABSTRACT, IFCSTRUCTURALCONNECTION: ABSTRACT,
  IFCSTRUCTURALITEM: ABSTRACT, IFCSTRUCTURALMEMBER: ABSTRACT, IFCSTRUCTURALREACTION: ABSTRACT,
  IFCSTRUCTURALCURVEACTION: ANALYSIS, IFCSTRUCTURALCURVECONNECTION: ANALYSIS, IFCSTRUCTURALCURVEMEMBER: ANALYSIS,
  IFCSTRUCTURALCURVEMEMBERVARYING: ANALYSIS, IFCSTRUCTURALCURVEREACTION: ANALYSIS, IFCSTRUCTURALLINEARACTION: ANALYSIS,
  IFCSTRUCTURALPLANARACTION: ANALYSIS, IFCSTRUCTURALPOINTACTION: ANALYSIS, IFCSTRUCTURALPOINTCONNECTION: ANALYSIS,
  IFCSTRUCTURALPOINTREACTION: ANALYSIS, IFCSTRUCTURALSURFACEACTION: ANALYSIS, IFCSTRUCTURALSURFACECONNECTION: ANALYSIS,
  IFCSTRUCTURALLINEARACTIONVARYING: ANALYSIS, IFCSTRUCTURALPLANARACTIONVARYING: ANALYSIS,
  IFCSTRUCTURALSURFACEMEMBER: ANALYSIS, IFCSTRUCTURALSURFACEMEMBERVARYING: ANALYSIS, IFCSTRUCTURALSURFACEREACTION: ANALYSIS,
}

/**
 * Bump when the converter starts keeping data an older `.frag` lacks. A cached
 * entry converted under an older revision is a miss (opfs-cache.ts), so the
 * model is converted again instead of serving fragments without that data.
 *
 * 2 — EXTRA_IMPORTER_CLASSES (IFC2x3 window/door styles, non-single
 *     properties, unit parts, window/door lining and panel properties).
 * 3 — IFC 4.3 facilities and facility parts (IfcBridge, IfcRailway, …).
 * 4 — EXTRA_DRAWN_CLASSES (IfcKerb, IfcSignal, IfcBearing, strata, IfcProxy, …),
 *     and elements web-ifc would misplace left out of the geometry.
 */
export const CONVERTER_REVISION = 4

type ClassSet = { add(code: number): unknown }
/** Add EXTRA_IMPORTER_CLASSES (data) and EXTRA_DRAWN_CLASSES (data and shape) to an IfcImporter. */
export function addImporterClasses(importer: { classes: { abstract: ClassSet; elements: ClassSet } }): void {
  for (const code of Object.values(EXTRA_DRAWN_CLASSES)) importer.classes.elements.add(code)
  for (const code of Object.values(EXTRA_IMPORTER_CLASSES)) importer.classes.abstract.add(code)
}
