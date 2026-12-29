// Two files written by hand, with what the app does not understand in them: the
// official samples may not be copied, and what they have in them is here.

import { strToU8, zipSync } from 'fflate'
import { parseBcfZip } from '../../../workers/bcf-parser.worker'
import type { BcfTopic } from '../../../types'
import type { Kept, Whole } from './kept'
import { openBcf } from './open'

export const T1 = 'a1b2c3d4-0000-4000-8000-000000000001', V1 = 'a1b2c3d4-0000-4000-8000-0000000000a1', C1 = 'a1b2c3d4-0000-4000-8000-0000000000c1', G = '3PdB7CsOLuFMTHHDjU2s$l', H = '2m0rx2KVjbbCCY_IdUanMj'
/** One white point. */
export const PNG = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGP4DwABAQEAsTj2FAAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0))
const camera = '<CameraViewPoint><X>1</X><Y>2</Y><Z>3</Z></CameraViewPoint><CameraDirection><X>0</X><Y>1</Y><Z>0</Z></CameraDirection><CameraUpVector><X>0</X><Y>0</Y><Z>1</Z></CameraUpVector>'

export const MARKUP21 = `<?xml version="1.0" encoding="utf-8"?>
<!-- made by another program -->
<Markup xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <Header><File IfcProject="0h$ksovXH3Jeg0w$H7a1Xc" isExternal="false"><Filename>Casa.ifc</Filename><Date>2026-12-01T10:00:00+02:00</Date></File></Header>
  <Topic Guid="${T1}" TopicType="Clash" TopicStatus="In review">
    <ReferenceLink>https://example.com/1</ReferenceLink>
    <Title>Muro &amp; tubo</Title>
    <Priority>Medium</Priority>
    <Index>7</Index>
    <Labels>MEP</Labels>
    <Labels>Structure</Labels>
    <CreationDate>2026-12-01T10:00:00+02:00</CreationDate>
    <CreationAuthor>ana@example.com</CreationAuthor>
    <Stage>Design</Stage>
    <Description><![CDATA[a < b]]></Description>
    <BimSnippet SnippetType="JSON" isExternal="true"><Reference>https://example.com/x.json</Reference><ReferenceSchema>https://example.com/s</ReferenceSchema></BimSnippet>
    <DocumentReference Guid="a1b2c3d4-0000-4000-8000-0000000000d1" isExternal="false"><ReferencedDocument>nota.pdf</ReferencedDocument><Description>La nota</Description></DocumentReference>
    <RelatedTopic Guid="a1b2c3d4-0000-4000-8000-000000000002" />
  </Topic>
  <Comment Guid="${C1}">
    <Date>2026-12-02T09:00:00Z</Date>
    <Author>ana@example.com</Author>
    <Comment>Mira esto</Comment>
    <Viewpoint Guid="${V1}" />
    <ModifiedDate>2026-12-03T09:00:00Z</ModifiedDate>
  </Comment>
  <Viewpoints Guid="${V1}">
    <Viewpoint>Vista.bcfv</Viewpoint>
    <Snapshot>Foto.png</Snapshot>
    <Index>3</Index>
  </Viewpoints>
</Markup>`
export const VIEW21 = `<?xml version="1.0"?><VisualizationInfo Guid="${V1}"><Components><ViewSetupHints SpacesVisible="true" OpeningsVisible="false" /><Selection><Component IfcGuid="${G}"><OriginatingSystem>X</OriginatingSystem></Component></Selection><Visibility DefaultVisibility="false"><Exceptions><Component IfcGuid="${H}" /></Exceptions></Visibility><Coloring><Color Color="FF0000"><Component IfcGuid="${G}" /></Color></Coloring></Components><OrthogonalCamera>${camera}<ViewToWorldScale>12.5</ViewToWorldScale></OrthogonalCamera><Bitmap><Bitmap>PNG</Bitmap><Reference>sello.png</Reference><Location><X>0</X><Y>0</Y><Z>0</Z></Location><Normal><X>0</X><Y>0</Y><Z>1</Z></Normal><Up><X>0</X><Y>1</Y><Z>0</Z></Up><Height>2</Height></Bitmap></VisualizationInfo>`
const version = (v: string): Uint8Array => strToU8(`<Version VersionId="${v}" />`)

export const FILE21: Record<string, Uint8Array> = {
  'bcf.version': version('2.1'), [`${T1}/markup.bcf`]: strToU8(MARKUP21), [`${T1}/Vista.bcfv`]: strToU8(VIEW21), [`${T1}/Foto.png`]: PNG, [`${T1}/nota.pdf`]: strToU8('PDF'), [`${T1}/sello.png`]: strToU8('SELLO'),
  'project.bcfp': strToU8('<ProjectExtension><Project ProjectId="P-1"><Name>Casa</Name></Project><ExtensionSchema>extensions.xsd</ExtensionSchema></ProjectExtension>'),
  'extensions.xsd': strToU8('<schema xmlns="http://www.w3.org/2001/XMLSchema"><redefine schemaLocation="markup.xsd"><simpleType name="TopicStatus"><restriction base="TopicStatus"><enumeration value="In review" /><enumeration value="Done" /></restriction></simpleType></redefine></schema>'),
}
export async function bring(files: Record<string, Uint8Array>): Promise<{ topics: BcfTopic[]; kept: Kept[]; whole: Whole | null; broken: string[] }> {
  const b = zipSync(files), { topics, kept, broken } = await openBcf(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, parseBcfZip, async (x) => `w${x.length}`)
  return { topics, broken, kept: kept?.kept ?? [], whole: kept?.whole ?? null }
}
