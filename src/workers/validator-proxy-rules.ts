/**
 * Validator rules that evaluate IfcBuildingElementProxy: the rule functions in
 * validator.worker.ts whose body iterates CONTAINMENT_ELEMENT_TYPES or reads
 * IFCBUILDINGELEMENTPROXY directly. The autofix verify loop uses this to tell
 * a real regression on a reclassified proxy from a rule that simply never
 * looked at the element while it was a proxy.
 *
 * Kept in sync with the worker by validator-proxy-rules.test.ts, which derives
 * the same set from the worker source and fails when the two differ.
 */
export const RULES_CHECKING_PROXIES: ReadonlySet<string> = new Set([
  'RULE_DUPLICATE_GUID', 'RULE_ORPHAN_ELEMENT', 'RULE_WRONG_CONTAINER', 'RULE_PROXY_OVERUSE',
])
