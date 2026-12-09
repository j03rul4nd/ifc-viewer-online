/**
 * Authoring-tool detection from IFC header fields and OwnerHistory (T-453 F1).
 * Pure: callers pass whatever strings they have; missing fields are fine.
 */

export type AuthoringTool =
  | 'revit' | 'tekla' | 'archicad' | 'allplan' | 'vectorworks'
  | 'civil3d' | 'ifcopenshell' | 'other' | 'unknown'

export interface OriginInput {
  /** FILE_NAME.originating_system */
  originatingSystem?: string | null
  /** FILE_NAME.preprocessor_version */
  preprocessorVersion?: string | null
  /** FILE_NAME.author (joined) */
  author?: string | null
  /** FILE_NAME.organization (joined) */
  organization?: string | null
  /** IfcOwnerHistory.OwningApplication.ApplicationFullName */
  applicationName?: string | null
  /** IfcOwnerHistory.OwningApplication.Version */
  applicationVersion?: string | null
  /** FILE_SCHEMA, e.g. IFC2X3 / IFC4 / IFC4X3_ADD2 */
  schema?: string | null
}

export interface AuthoringOrigin {
  tool: AuthoringTool
  /** Version of the authoring application, e.g. "2024" */
  version?: string
  /** Version of the IFC exporter, e.g. "24.2.20" */
  exporterVersion?: string
  /** 0..1 */
  confidence: number
  schema?: string
}

interface Pattern { tool: Exclude<AuthoringTool, 'other' | 'unknown'>; re: RegExp; version?: RegExp }

// Order matters: Civil 3D before Revit (both Autodesk).
const PATTERNS: Pattern[] = [
  { tool: 'civil3d', re: /civil\s*3d|autocad\s+civil/i, version: /(20\d\d)/ },
  { tool: 'revit', re: /revit/i, version: /revit\s*(20\d\d)/i },
  { tool: 'tekla', re: /tekla/i, version: /tekla\s+structures\s*(?:version\s*)?(20\d\d(?:\s*sp\d+)?|\d+(?:\.\d+)*)/i },
  { tool: 'archicad', re: /archicad|graphisoft/i, version: /archicad(?:[-\s]*64)?[-\s]*(\d{2}(?:\.\d+)*)/i },
  { tool: 'allplan', re: /allplan/i, version: /allplan\s*(20\d\d(?:[-.]\d+)*)/i },
  { tool: 'vectorworks', re: /vectorworks/i, version: /vectorworks\s*(20\d\d)/i },
  { tool: 'ifcopenshell', re: /ifcopenshell|blenderbim|bonsai/i, version: /(?:ifcopenshell|blenderbim|bonsai)\D*(\d+\.\d+(?:\.\d+)*)/i },
]

export const REVIT_EXPORTER_SIGNATURE = /exporter\b.*alternate ui/i

const clean = (s?: string | null) => (s ?? '').trim()

/** Tool whose name pattern matches `text` (shared with the legacy adapter). */
export function matchTool(text: string | null | undefined): AuthoringTool | undefined {
  return match(clean(text))?.tool
}

function match(text: string): Pattern | undefined {
  return text ? PATTERNS.find((p) => p.re.test(text)) : undefined
}

function versionFrom(p: Pattern, ...texts: string[]): string | undefined {
  if (!p.version) return undefined
  for (const t of texts) {
    const m = t.match(p.version)
    if (m?.[1]) return m[1].trim()
  }
  return undefined
}

function exporterVersionFrom(...texts: string[]): string | undefined {
  // Revit IFC exporter stamps e.g. "Exporter 24.2.20.0"
  const m = texts.join(' ').match(/exporter\s*(?:version\s*)?(\d+\.\d+(?:\.\d+)*)/i)
  return m?.[1]
}

export function detectAuthoringTool(input: OriginInput): AuthoringOrigin {
  const orig = clean(input.originatingSystem)
  const pre = clean(input.preprocessorVersion)
  const app = clean(input.applicationName)
  const appVer = clean(input.applicationVersion)
  const meta = `${clean(input.author)} ${clean(input.organization)}`.trim()
  const schema = clean(input.schema) || undefined

  const pOrig = match(orig)
  const pApp = match(app)
  const pPre = match(pre)
  let p: Pattern | undefined
  let confidence = 0
  if (pOrig && pApp && pOrig.tool === pApp.tool) { p = pOrig; confidence = 0.95 }
  else if (pOrig) { p = pOrig; confidence = 0.85 }
  else if (pApp) { p = pApp; confidence = 0.8 }
  else if (pPre) { p = pPre; confidence = 0.6 }
  else {
    const pMeta = match(meta)
    if (pMeta) { p = pMeta; confidence = 0.4 }
  }

  // Revit's exporter leaves its own name out of FILE_NAME ("21.1.0.0 - Exporter
  // 21.1.0.0 - Alternate UI 21.1.0.0"); that signature alone still means Revit.
  if (!p && REVIT_EXPORTER_SIGNATURE.test(`${orig} ${pre}`)) {
    p = PATTERNS.find((x) => x.tool === 'revit')
    confidence = 0.6
  }

  if (!p) {
    return orig || app || pre
      ? { tool: 'other', confidence: 0.5, schema }
      : { tool: 'unknown', confidence: 0, schema }
  }

  const version = versionFrom(p, orig, app, pre) ?? (/\d/.test(appVer) ? appVer : undefined)
  const exporterVersion = exporterVersionFrom(orig, pre, app)
  return {
    tool: p.tool,
    confidence,
    schema,
    ...(version ? { version } : {}),
    ...(exporterVersion ? { exporterVersion } : {}),
  }
}
