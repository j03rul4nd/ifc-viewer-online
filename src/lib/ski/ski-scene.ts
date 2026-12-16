// ─── ski-scene ────────────────────────────────────────────────────────────────
// The Grandvalira scene document (`?scene=grandvalira` →
// public/scenes/grandvalira.scene.json), built from code so the bundled file
// always matches the styles in ski-layer.ts.

import { GRANDVALIRA_FILES, SKI_ATTRIBUTION } from './ski-data'
import { skiSceneLayers } from './ski-layer'
import { placePresetById } from '../geo/scene-presets'

export function grandvaliraSceneDoc(): Record<string, unknown> {
  const place = placePresetById('grandvalira')!
  return {
    $schema: 'https://www.ifcvieweronline.eu/schemas/scene-v1.json',
    format: 'ifc-viewer-scene',
    v: 1,
    meta: {
      title: 'Grandvalira — ski area digital twin',
      description: 'Pistes coloured by difficulty, lifts and peaks of Grandvalira (Andorra) on real terrain, from a static OpenStreetMap snapshot. Runs in the browser.',
      license: `CC BY 4.0 (this scene document). Ski data: ${SKI_ATTRIBUTION}.`,
      tags: ['ski', 'andorra', 'grandvalira', 'digital twin', 'open data'],
      place: { name: place.name, lat: place.lat, lon: place.lon },
      notes: ['Piste data is a static snapshot: openings, grooming and snow conditions are not live.'],
    },
    models: [],
    layers: skiSceneLayers(GRANDVALIRA_FILES),
    view: { map: 'terrain' },
  }
}
