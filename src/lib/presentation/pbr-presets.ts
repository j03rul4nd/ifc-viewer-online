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
  concrete: { color: 0xA39A8E, opacity: 1, roughness: 0.85, metalness: 0 },
  glass:    { color: 0x2F4A5A, opacity: 0.55, roughness: 0.04, metalness: 0.1 },
  steel:    { color: 0x3A3F44, opacity: 1, roughness: 0.4, metalness: 0.85 },
  timber:   { color: 0xB08155, opacity: 1, roughness: 0.6, metalness: 0 },
  brick:    { color: 0xA4583F, opacity: 1, roughness: 0.8, metalness: 0 },
  plaster:  { color: 0xE6E0D6, opacity: 1, roughness: 0.9, metalness: 0 },
  mep:      { color: 0x4F7FA6, opacity: 1, roughness: 0.45, metalness: 0.3 },
  default:  { color: 0xC9C1B5, opacity: 1, roughness: 0.7, metalness: 0 },
}
