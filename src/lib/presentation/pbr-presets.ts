// Material table for the photo look (T-408). Colours in sRGB.

export type PbrKey = 'concrete' | 'glass' | 'steel' | 'timber' | 'brick' | 'plaster' | 'mep' | 'default'

export interface PbrPreset {
  color: number
  opacity: number
  roughness: number
  metalness: number
}

/** Tuned, untextured PBR parameters (colour in sRGB). */
export const PBR_PRESETS: Readonly<Record<PbrKey, PbrPreset>> = {
  concrete: { color: 0xB9B5AE, opacity: 1, roughness: 0.85, metalness: 0 },
  glass:    { color: 0x9FB8BE, opacity: 0.32, roughness: 0.05, metalness: 0 },
  steel:    { color: 0x8A9096, opacity: 1, roughness: 0.35, metalness: 0.9 },
  timber:   { color: 0xB08155, opacity: 1, roughness: 0.6, metalness: 0 },
  brick:    { color: 0xA4583F, opacity: 1, roughness: 0.8, metalness: 0 },
  plaster:  { color: 0xEDEAE3, opacity: 1, roughness: 0.9, metalness: 0 },
  mep:      { color: 0x4F7FA6, opacity: 1, roughness: 0.45, metalness: 0.3 },
  default:  { color: 0xD8D4CC, opacity: 1, roughness: 0.7, metalness: 0 },
}
