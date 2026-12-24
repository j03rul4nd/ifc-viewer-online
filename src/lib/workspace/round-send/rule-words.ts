// The usual rules, said for somebody who never saw a model. The others keep the
// name they have in the app. By itself: the page of the link loads it too.

export const RULE: Record<string, string> = {
  RULE_EMPTY_NAME: 'Elements without a name', RULE_EMPTY_LONGNAME: 'Spaces, storeys or buildings without a full name', RULE_DUPLICATE_NAME: 'Repeated names', RULE_NAMING_CONVENTION: 'Names that do not follow the agreed form', RULE_DUPLICATE_GUID: 'Repeated identifiers',
  RULE_MISSING_TYPE: 'Elements without an assigned type', RULE_MISSING_MATERIAL: 'Elements without a material', RULE_MISSING_CLASSIFICATION: 'Elements without a classification', RULE_EMPTY_PROPERTY_VALUE: 'Data left empty', RULE_MISSING_PROPERTY_SET: 'Elements without the data asked for',
  RULE_ORPHAN_ELEMENT: 'Elements without a storey', RULE_EMPTY_STOREY: 'Storeys with nothing in them', RULE_ELEMENT_CLASH: 'Elements that overlap', RULE_CLASH_MEP_STRUCTURAL: 'Services that run into the structure', RULE_INVALID_IFC_VERSION: 'Version of the file format',
}
