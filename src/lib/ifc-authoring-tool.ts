// ─── Authoring tool from the IFC header (legacy adapter) ──────────────────────
// The remediation steps (i18n/rule-remediation.ts) open on the tool the model
// came from. Detection itself lives in lib/autofix (ifc-header.ts parses the
// STEP header, origin.ts names the tool, including Revit's exporter signature
// and IFCAPPLICATION); this module only adapts that result to the narrower
// remediation AuthoringTool type and keeps the old call signatures working.
// Only the first 64 KiB are read; no full-file text decode.

import type { AuthoringTool } from '../i18n/rule-remediation'
import { headerTextFromBuffer, headerToOriginInput, parseIfcHeader } from './autofix/ifc-header'
import { REVIT_EXPORTER_SIGNATURE, detectAuthoringTool as detectOrigin, matchTool } from './autofix/origin'

export interface DetectedAuthoringTool {
  tool: AuthoringTool
  /** The application string as written in the file, e.g. "Autodesk Revit 2024 (ESP)". */
  application: string
}

const REMEDIATION_TOOLS: readonly string[] = ['revit', 'archicad', 'tekla', 'allplan', 'civil3d'] satisfies AuthoringTool[]

const DISPLAY_NAMES: Record<AuthoringTool, string> = {
  revit: 'Autodesk Revit', archicad: 'Archicad', tekla: 'Tekla Structures', allplan: 'Allplan', civil3d: 'Civil 3D',
}

/** The first bytes of a STEP file as text (header plus the first entities). */
export const readStepStart = headerTextFromBuffer

/** The header section of a STEP file (text before DATA;). */
export function readStepHeader(buffer: ArrayBuffer): string {
  const text = readStepStart(buffer)
  const end = text.search(/\bDATA\s*;/)
  return end >= 0 ? text.slice(0, end) : text
}

/**
 * Which supported authoring tool exported the file, if any. `text` is the
 * start of the file (readStepStart). Tools the remediation steps do not cover
 * (Vectorworks, IfcOpenShell, unknown) give null.
 */
export function detectAuthoringTool(text: string): DetectedAuthoringTool | null {
  const input = headerToOriginInput(parseIfcHeader(text))
  const { tool } = detectOrigin(input)
  if (!REMEDIATION_TOOLS.includes(tool)) return null
  const application = [input.originatingSystem, input.applicationName, input.preprocessorVersion, input.author, input.organization]
    .find((s) => matchTool(s) === tool)
  if (application?.trim()) return { tool: tool as AuthoringTool, application: application.trim() }
  // No field names the tool: only Revit's exporter signature gets here for Revit.
  const exporterOnly = tool === 'revit' && REVIT_EXPORTER_SIGNATURE.test(`${input.originatingSystem ?? ''} ${input.preprocessorVersion ?? ''}`)
  return { tool: tool as AuthoringTool, application: exporterOnly ? 'Autodesk Revit' : DISPLAY_NAMES[tool as AuthoringTool] }
}

export function detectAuthoringToolFromBuffer(buffer: ArrayBuffer | null): DetectedAuthoringTool | null {
  return buffer ? detectAuthoringTool(readStepStart(buffer)) : null
}
