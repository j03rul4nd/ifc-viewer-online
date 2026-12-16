// Writes public/scenes/grandvalira.scene.json from the ski layer styles, so the
// scene file and the code that styles it cannot drift (a test checks it).
//   npx tsx scripts/ski/write-grandvalira-scene.ts
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { grandvaliraSceneDoc } from '../../src/lib/ski/ski-scene'

writeFileSync(resolve(process.cwd(), 'public/scenes/grandvalira.scene.json'), JSON.stringify(grandvaliraSceneDoc(), null, 2) + '\n')
