// Third-party IFC models for the ads, with their licences. They are downloaded
// to the OS temp folder (never into public/ or the repo) and served on
// localhost:5222 with CORS, so a clip can open them with ?model={models}/<file>.
// Every source here was checked for a licence that allows a screen recording
// to be published; see docs/LAUNCH_VIDEOS.md for the full credits.
import { createServer, type Server } from 'node:http'
import { createReadStream, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, normalize } from 'node:path'

export const MODEL_DIR = process.env.VIDEO_MODEL_DIR ?? join(tmpdir(), 'ifc-models')
const BENCH = 'https://huggingface.co/datasets/ifc-bench/ifc-bench/resolve/main/projects/'
const COMMUNITY = 'https://media.githubusercontent.com/media/buildingsmart-community/Community-Sample-Test-Files/main/'

export const MODELS: Record<string, { url: string; licence: string; credit: string }> = {
  'chesapeake.ifc': {
    url: COMMUNITY + 'IFC 4.3.2.0 (IFC 4.3)/Chesapeake Bay Bridge-Tunnel IFC Model/chesapeake_bay_bridge_tunnel_4x3.ifc',
    licence: 'MIT', credit: 'Sample model: Chesapeake Bay Bridge-Tunnel (synthetic) · © 2026 buildingSMART Community Projects · MIT',
  },
  'clinic_arch.ifc': {
    url: COMMUNITY + 'IFC 2.3.0.1 (IFC 2x3)/Medical-Dental Clinic/Clinic_Architectural.ifc',
    licence: 'CC BY 4.0', credit: 'Model: BSI (2020) "Medical-Dental Test Files," buildingSMART International · CC BY 4.0',
  },
  'clinic_hvac.ifc': {
    url: COMMUNITY + 'IFC 2.3.0.1 (IFC 2x3)/Medical-Dental Clinic/Clinic_HVAC.ifc',
    licence: 'CC BY 4.0', credit: 'Model: BSI (2020) "Medical-Dental Test Files," buildingSMART International · CC BY 4.0',
  },
  'duplex_mep.ifc': {
    url: COMMUNITY + 'IFC 2.3.0.1 (IFC 2x3)/Duplex Apartment/Duplex_MEP_20110907.ifc',
    licence: 'CC BY 4.0', credit: 'Model: BSI (2020) "Duplex Apartment Test Files," buildingSMART International · CC BY 4.0',
  },
  // IFC-Bench (huggingface.co/datasets/ifc-bench/ifc-bench): each project folder carries its own license.txt.
  ...Object.fromEntries(['mech_ifc4', 'sprinkle_ifc4', 'plumb_ifc4', 'str_ifc4', 'str_ifc2x3', 'arc_ifc4', 'elec_ifc4'].map((f) => [`riverside_${f}.ifc`, {
    url: `${BENCH}west_riverside_hospital/${f}.ifc`,
    licence: 'CC BY 3.0', credit: 'Model: West Riverside Hospital · W. Solihin, OpenIFC Model Repository (Univ. of Auckland) · CC BY 3.0',
  }])),
  ...Object.fromEntries(['arc', 'heating', 'plumbing', 'ventilation'].map((f) => [`digitalhub_${f}.ifc`, {
    url: `${BENCH}digital_hub/${f}.ifc`,
    licence: 'MIT', credit: 'Model: Digital Hub · © 2020 RWTH Aachen University – E3D · MIT',
  }])),
  'cityhouse_munich.ifc': {
    url: `${BENCH}city_house_munich/arc.ifc`,
    licence: 'CC BY 4.0', credit: 'Model: City House Munich · © 2025 Sylvain Hellin · CC BY 4.0',
  },
}

/** Download any model that is missing. */
export async function ensureModels(files: string[]) {
  mkdirSync(MODEL_DIR, { recursive: true })
  for (const f of files) {
    const p = join(MODEL_DIR, f)
    if (existsSync(p)) continue
    const m = MODELS[f]
    if (!m) throw new Error(`Unknown model ${f}`)
    console.log(`  downloading ${f}`)
    const r = await fetch(encodeURI(m.url))
    if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`)
    writeFileSync(p, Buffer.from(await r.arrayBuffer()))
  }
}

/** Serve MODEL_DIR on localhost:5222 with CORS. Resolves to null if the port is taken (assumed already serving). */
export function serveModels(port = 5222): Promise<Server | null> {
  const srv = createServer((q, r) => {
    const f = normalize(join(MODEL_DIR, decodeURIComponent((q.url ?? '/').split('?')[0])))
    r.setHeader('Access-Control-Allow-Origin', '*')
    if (!f.startsWith(MODEL_DIR) || !existsSync(f)) { r.statusCode = 404; r.end(); return }
    r.setHeader('Content-Type', 'application/octet-stream')
    createReadStream(f).pipe(r)
  })
  return new Promise((res) => { srv.once('error', () => res(null)); srv.listen(port, () => res(srv)) })
}
