// Files a clip drops or uploads, built on the fly so nothing binary sits in
// the repo: a project ZIP as an architect would send it, the client's
// requirement list, a studio logo. The IDS is the public sample from /samples.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { zipSync, strToU8 } = require('fflate') as typeof import('fflate')
const ROOT = join(import.meta.dirname, '..', '..')

const ifc = (name: string, kb: number) => {
  const head = `ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('ViewDefinition [ReferenceView]'),'2;1');\nFILE_NAME('${name}','2026-12-01T09:00:00',(''),(''),'','','');\nFILE_SCHEMA(('IFC4'));\nENDSEC;\nDATA;\n`
  return strToU8(head + '/* sample */\n'.repeat(Math.max(1, Math.round((kb * 1024) / 13))) + 'ENDSEC;\nEND-ISO-10303-21;\n')
}

export function fixture(name: string): { name: string; mime: string; bytes: Buffer } {
  switch (name) {
    case 'zip': {
      const z = zipSync({
        // A real model, so the quick preview has something to show.
        'HCA-NOR-ZZ-XX-M3-A-0004.ifc': new Uint8Array(readFileSync(join(ROOT, 'public/Ifc2x3_Duplex_Architecture.ifc'))),
        'HCA-NOR-ZZ-XX-M3-S-0002.ifc': ifc('HCA-NOR-ZZ-XX-M3-S-0002.ifc', 260),
        'HCA-NOR-ZZ-XX-M3-M-0003.ifc': ifc('HCA-NOR-ZZ-XX-M3-M-0003.ifc', 300),
        'Drawings/HCA-NOR-00-DR-A-1001 Plantas.pdf': strToU8('%PDF-1.4\n% sample\n'.repeat(400)),
        'Drawings/HCA-NOR-00-DR-A-2001 Alzados.pdf': strToU8('%PDF-1.4\n% sample\n'.repeat(300)),
        'Schedules/Room schedule R4.csv': strToU8('Room,Name,Area\n0.01,Hall,42.5\n0.02,Waiting,31.0\n'),
        'Transmittal R4.txt': strToU8('Transmittal R4: models, drawings and schedules for review.\n'),
      }, { level: 6 })
      return { name: 'HCA_Delivery_R4.zip', mime: 'application/zip', bytes: Buffer.from(z) }
    }
    case 'ids':
      return { name: 'Hospital_Norte_requirements.ids', mime: 'application/xml', bytes: readFileSync(join(ROOT, 'public/samples/ids/subcontractor-delivery-baseline.ids')) }
    case 'csv':
      return {
        name: 'EIR_Hospital_Norte_checklist.csv', mime: 'text/csv', bytes: Buffer.from([
          'Ref,Requirement,Owner',
          '4.2.1,All walls carry a fire rating in Pset_WallCommon,Architecture',
          '4.3.2,Every space has a name and a number,Architecture',
          '5.1,File names follow ISO 19650-2,All disciplines',
          '6.2,Models are delivered in IFC 4 Reference View,BIM manager',
          '6.4,No duplicate GlobalIds in any model,All disciplines',
          '7.1,A BIM execution plan is submitted within 30 days of award,Contractor',
        ].join('\n')),
      }
    case 'logo':
      return {
        name: 'estudio-norte.svg', mime: 'image/svg+xml', bytes: Buffer.from(
          '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="64" viewBox="0 0 240 64"><rect width="64" height="64" rx="14" fill="#1d4ed8"/><path d="M16 46V18h8l16 18V18h8v28h-8L24 28v18z" fill="#fff"/><text x="76" y="41" font-family="Arial,Helvetica,sans-serif" font-size="22" font-weight="700" fill="#1e293b">Estudio Norte</text></svg>'),
      }
    default: throw new Error(`Unknown fixture ${name}`)
  }
}
