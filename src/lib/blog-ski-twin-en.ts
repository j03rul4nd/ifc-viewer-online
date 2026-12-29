import type { BlogPost, ContentBlock } from './blog-posts'
import { SKI_VIDEO_SHOTS, type SkiShotId } from './blog-ski-video-shots.ts'

// Six posts about the Grandvalira ski-resort twin (E-SKI, design in
// docs-planning/40-ski-twin-grandvalira.md §5). They are UNLISTED: published
// at their URL with noindex, kept out of the blog list, the sitemap and
// llms.txt, because their videos are recorded after the capture trip. The
// video files come from blog-ski-video-shots.ts; until a shot is recorded its
// block shows the pending poster.
//
// Honesty rules for these posts:
//   - The free ski layers are LIVE at /?scene=grandvalira; paid server features
//     (lift-status feed, sector weather, footage → 3D) are on request.
//   - Free = runs in the reader's browser. Paid = processing on our servers
//     (footage → 3D, georeferencing, lift-status feed, satellite snow cover).
//   - Lift status in the videos comes from a recorded demo snapshot and says so.
//   - No logos, no implied partnership: "Grandvalira" names the place.
//   - Credits: OpenStreetMap (ODbL) via OpenSkiMap, Copernicus, Open-Meteo.
//
// Structure lives here once; the words come from a table. English below, the
// nine translations in blog-i18n/ski-twin-<lang>.ts, built with this function
// so a translation cannot drift from the English shape.

const SITE = 'https://www.ifcvieweronline.eu'
const DATE = '2026-12-04'

export const SKI_KEYS = ['day', 'peaks', 'pistes', 'ops', 'georef', 'b2b'] as const
export type SkiKey = typeof SKI_KEYS[number]

const SLUGS: Record<SkiKey, string> = {
  day: 'ski-day-to-3d-twin-360-camera',
  peaks: 'identify-mountain-peaks-from-photo',
  pistes: 'ski-pistes-lifts-3d-open-data',
  ops: 'ski-resort-operations-snow-wind-sector',
  georef: 'georeference-360-video-without-survey',
  b2b: 'digital-twins-ski-resorts-lift-engineering',
}

/** The shots of each post, in reading order: shot i follows section i. */
const SHOTS: Record<SkiKey, SkiShotId[]> = {
  day: ['ski-video:raw-360-clip', 'ski-video:frames-grid', 'ski-video:sfm-sparse-timelapse', 'ski-video:grau-roig-flythrough', 'ski-video:real-vs-splat'],
  peaks: ['ski-video:peak-photo-overlay', 'ski-video:peak-labels', 'ski-video:dem-horizon-360'],
  pistes: ['ski-video:domain-orbit', 'ski-video:slope-classes', 'ski-video:pylon-line-vs-footage'],
  ops: ['ski-video:sector-weather-cards', 'ski-video:freezing-level-plane', 'ski-video:lift-status-colours', 'ski-video:ndsi-snow-cover'],
  georef: ['ski-video:gpx-track-map', 'ski-video:aligner-before-after', 'ski-video:icp-vertical-shift', 'ski-video:osmo-three-points'],
  b2b: ['ski-video:twin-montage', 'ski-video:lift-asbuilt-closeup'],
}

/** Posts each one points to at its end. */
const RELATED: Record<SkiKey, SkiKey[]> = {
  day: ['georef', 'pistes'],
  peaks: ['pistes', 'day'],
  pistes: ['ops', 'peaks'],
  ops: ['b2b', 'pistes'],
  georef: ['day', 'b2b'],
  b2b: ['ops', 'georef'],
}

/** These also point to the later article on a station at work beside measured snow. */
const NEXT_TO_READ: readonly SkiKey[] = ['pistes', 'ops', 'b2b']

type Faq = { q: string; a: string }
type Section = { h: string; p: string[]; li?: string[] }
type Shot = { title: string; caption: string }

/** Every word of one post, in one language. */
export type SkiArticleText = {
  title: string
  seoTitle: string
  seoDescription: string
  excerpt: string
  keywords: string[]
  faqs: Faq[]
  intro: string
  takeaways: string[]
  /** At least as many sections as the post has shots. */
  sections: Section[]
  /** One per shot of the post, same order. */
  shots: Shot[]
}

/** Every word of the six posts, in one language. */
export type SkiText = {
  lang?: string
  category: string
  previewTitle: string
  /** Before the link · link text (the live scene) · after. */
  preview: [string, string, string]
  /** Under every video still being recorded. */
  pending: string
  tiersH: string
  tiersHeaders: [string, string, string]
  /** Feature · free in the browser · paid on our servers. */
  tiersRows: string[][]
  tiersCaption: string
  creditsTitle: string
  credits: string
  cta: [string, string, string]
  articles: Record<SkiKey, SkiArticleText>
}

export function buildSkiPosts(T: SkiText): BlogPost[] {
  const pricing = `${SITE}/pricing/?role=team`
  return SKI_KEYS.map((key): BlogPost => {
    const a = T.articles[key]
    const shots = SHOTS[key]
    if (a.shots.length !== shots.length) throw new Error(`ski ${T.lang ?? 'en'}/${key}: ${a.shots.length} shot texts for ${shots.length} shots`)
    if (a.sections.length < shots.length) throw new Error(`ski ${T.lang ?? 'en'}/${key}: fewer sections than shots`)
    const content: ContentBlock[] = [
      { type: 'callout', variant: 'info', title: T.previewTitle, text: [T.preview[0], { text: T.preview[1], href: `${SITE}/?scene=grandvalira` }, T.preview[2]] },
      { type: 'p', text: a.intro },
      { type: 'takeaways', items: a.takeaways },
    ]
    a.sections.forEach((s, i) => {
      content.push({ type: 'h2', text: s.h })
      for (const p of s.p) content.push({ type: 'p', text: p })
      if (s.li) content.push({ type: 'ul', items: s.li })
      const id = shots[i]
      if (id) {
        const file = SKI_VIDEO_SHOTS[id]
        content.push({
          type: 'video',
          src: file.src,
          poster: file.poster,
          shotId: id,
          title: a.shots[i].title,
          description: a.shots[i].caption,
          caption: file.src ? a.shots[i].caption : `${a.shots[i].caption} ${T.pending}`,
          width: 1280,
          height: 720,
        })
      }
    })
    content.push(
      { type: 'h2', text: T.tiersH },
      { type: 'table', headers: T.tiersHeaders, rows: T.tiersRows, caption: T.tiersCaption },
      { type: 'callout', variant: 'tip', title: T.creditsTitle, text: T.credits },
      { type: 'p', text: [T.cta[0], { text: T.cta[1], href: pricing }, T.cta[2]] },
      ...RELATED[key].map((to): ContentBlock => ({ type: 'related', to: SLUGS[to] })),
      ...(NEXT_TO_READ.includes(key) ? [{ type: 'related' as const, to: '3d-ski-map-measured-snow-gondola' }] : []),
    )
    return {
      slug: SLUGS[key],
      ...(T.lang ? { lang: T.lang, translationKey: SLUGS[key] } : {}),
      unlisted: true,
      title: a.title,
      seoTitle: a.seoTitle,
      seoDescription: a.seoDescription,
      excerpt: a.excerpt,
      date: DATE,
      dateModified: DATE,
      author: 'IFC Viewer Online',
      category: T.category,
      categorySlug: 'digital-twins',
      readTimeMin: Math.max(4, Math.round(JSON.stringify(content).length / 6500)),
      keywords: a.keywords,
      faqs: a.faqs,
      content,
    }
  })
}

const EN: SkiText = {
  category: 'Digital twins',
  previewTitle: 'Available now',
  preview: ['The free ski layers — pistes and lifts on the terrain, the fly-through, the 3D capture viewer, 360 pins and the peak finder — are open in the viewer: ', 'open Grandvalira in 3D', '. The server features (lift-status feed, sector weather, footage to 3D) are paid and available on request. The videos are recorded in Grandvalira after the capture trip; until then each one shows a placeholder frame.'],
  pending: 'Video in production.',
  tiersH: 'What is free and what is paid',
  tiersHeaders: ['Feature', 'Free, in your browser', 'Paid, processed on our servers'],
  tiersRows: [
    ['Pistes and lifts in 3D', 'Yes: OpenSkiMap data draped on the terrain', '—'],
    ['Slope-angle shading', 'Yes: computed from the elevation model', '—'],
    ['Peak identification from a photo', 'Yes: the horizon is computed on your device', '—'],
    ['Viewing published 3D captures and 360 photos', 'Yes', '—'],
    ['Footage to 3D (gaussian splats, point clouds)', '—', 'GPU processing of your video and photos'],
    ['Georeferencing captures to GPS and terrain', 'Manual three-point placement to view', 'Automatic alignment and terrain fit'],
    ['Lift and piste status', '—', 'Connector to the resort\'s own feed'],
    ['Weather and snow per sector', 'Link to public forecasts', 'Licensed forecast or the resort\'s stations'],
    ['Satellite snow cover', '—', 'Sentinel-2 processing per date'],
  ],
  tiersCaption: 'Free features run in the reader\'s browser and upload nothing. Paid features need processing on our infrastructure and are available on request.',
  creditsTitle: 'Data and credits',
  credits: 'Pistes, lifts, pylons and peaks: © OpenStreetMap contributors, available under the Open Database Licence (ODbL), via OpenSkiMap. Terrain: Copernicus DEM GLO-30, © DLR e.V. and © Airbus Defence and Space GmbH, provided under COPERNICUS by the European Union and ESA. Snow cover: contains modified Copernicus Sentinel-2 data. Weather: Open-Meteo, CC BY 4.0. Grandvalira names the place only; this work is not affiliated with or endorsed by the resort.',
  cta: ['Run a ski area, a mountain operation or a lift engineering firm? ', 'Join the waitlist', ' and we will open the paid layers to you first, on your own domain.'],
  articles: {
    day: {
      title: 'From a Ski Day to a 3D Twin: Grandvalira with a 360 Camera',
      seoTitle: 'From a Ski Day to a 3D Twin with a 360 Camera',
      seoDescription: 'How one day of 360 footage at Grandvalira becomes a georeferenced 3D capture on real terrain: frames, structure from motion, gaussian splats.',
      excerpt: 'One day on the slopes with an Insta360 X4, an iPhone and an Osmo Pocket 3, turned into gaussian splats placed on the real terrain of Grandvalira, next to the pistes and lifts.',
      keywords: ['ski resort 3D model', '360 camera gaussian splatting', 'Insta360 X4 3D reconstruction', 'ski resort digital twin', 'gaussian splat terrain'],
      faqs: [
        { q: 'Which cameras did you use?', a: 'An Insta360 X4 for 360 video with GPS, an iPhone for photos with GPS in the file, and a DJI Osmo Pocket 3 for stabilised video without GPS.' },
        { q: 'Can I view the result on a phone?', a: 'Yes. Published captures are kept to about one million splats so they open on a recent iPhone. Larger captures are meant for desktop.' },
        { q: 'Is turning footage into 3D free?', a: 'No. Viewing a published capture is free. Turning video into 3D needs GPU processing on our servers and is part of the paid plans, available on request.' },
      ],
      intro: 'A ski resort is a few hundred hectares of terrain, a network of runs and dozens of lifts. Most 3D views of one are drawn by hand for a piste map. We wanted to see how far a single day of footage gets you: what a skier with three consumer cameras can capture, and what it looks like once it sits on the real terrain.',
      takeaways: [
        'Three cameras, one day: 360 video with GPS, phone photos with GPS, gimbal video without GPS.',
        'Frames are picked by distance travelled and sharpness, then reconstructed with structure from motion.',
        'The result is a gaussian splat placed on the terrain model, next to the OpenStreetMap pistes and lifts.',
        'Viewing is free in the browser; turning footage into 3D is a paid server job.',
      ],
      sections: [
        { h: 'What we captured', p: ['The 360 camera rode on a pole along runs at Grau Roig and Pas de la Casa, recording 8K equirectangular video with GPS. The iPhone took still photos from viewpoints and lift stations. The Osmo Pocket 3 filmed smooth passes along lift lines. A phone also logged a GPX track of the whole day.'] },
        { h: 'From video to sharp frames', p: ['A reconstruction needs overlapping, sharp images, not 30 frames per second. We pick frames by distance travelled, using the GPS speed, and drop blurred ones with a sharpness test. Each 360 frame is split into eight ordinary views, and the skier and the pole are masked out.'] },
        { h: 'Structure from motion', p: ['COLMAP finds matching features between frames and GLOMAP solves the camera positions and a sparse point cloud of the slope. Snow is hard for this: large white areas have few features. Rocks, trees, fences, pylons and piste markers carry the reconstruction.'] },
        { h: 'Gaussian splats on real terrain', p: ['The sparse cloud and camera positions train a gaussian splat: millions of small coloured ellipsoids that render the scene as it looked. After cleaning, it is compressed and placed on the terrain model with the transform computed from GPS, so it lines up with the pistes and lifts from OpenStreetMap.'] },
        { h: 'How close it gets to the real thing', p: ['Along the path the camera took, a splat looks close to the footage. Away from it, detail drops quickly, and featureless snow fields stay soft. For marketing views and as-built context of lifts and stations it works; for measurement, a survey remains the reference.'] },
      ],
      shots: [
        { title: 'Raw 360 footage', caption: 'Eight seconds of the Insta360 X4 equirectangular video, as recorded.' },
        { title: 'Picking the frames', caption: 'Frames kept by distance and sharpness; blurred ones are greyed out.' },
        { title: 'The sparse reconstruction', caption: 'Camera positions and points appear as frames are registered.' },
        { title: 'Flythrough at Grau Roig', caption: 'The splat on the terrain model, with pistes and lifts from OpenStreetMap.' },
        { title: 'Footage and splat side by side', caption: 'The original video and the same path through the reconstruction.' },
      ],
    },
    peaks: {
      title: 'Which Peak Is That? Identifying Pyrenees Summits from a Phone Photo with Open Elevation Data',
      seoTitle: 'Identify Mountain Peaks from a Photo with Open Data',
      seoDescription: 'Name the Pyrenees summits in a phone photo: GPS from the photo, a horizon computed from an open elevation model, skyline matching and peak labels.',
      excerpt: 'Take a photo from Pic Blanc, and the viewer names the summits on the horizon. GPS from the photo, a horizon computed from open elevation data, and a skyline match. Free, in the browser.',
      keywords: ['identify mountain peaks from photo', 'peak finder Pyrenees', 'skyline matching DEM', 'mountain horizon from elevation data', 'name the mountains in a photo'],
      faqs: [
        { q: 'Does my photo leave my device?', a: 'No. The horizon is computed in your browser from elevation tiles, and the match runs there too. The photo is never uploaded.' },
        { q: 'What if my photo has no GPS?', a: 'You place the viewpoint on the map yourself. Everything else works the same.' },
        { q: 'How accurate are the labels?', a: 'Within a fraction of a degree when the skyline is clear. Low cloud, foreground trees or a photo taken through a window can make the match fail; the viewer says when it is unsure instead of guessing.' },
      ],
      intro: 'From the top of a lift in Andorra you see dozens of summits, and nobody in the group agrees on their names. The answer is in the terrain: from a known position, an elevation model tells you exactly what the horizon must look like. Match it to the photo and every peak can be named.',
      takeaways: [
        'The photo gives the position (GPS in the file); the direction and field of view are solved by matching the skyline.',
        'The expected horizon is computed from an open elevation model, in a background thread of the browser.',
        'Peak names and heights come from OpenStreetMap, checked against Wikidata.',
        'Free: nothing is uploaded.',
      ],
      sections: [
        { h: 'Position from the photo, horizon from the terrain', p: ['An iPhone writes its GPS position into every photo. From that point, the viewer casts rays across the elevation model in every direction and records the highest angle each ray reaches. The result is the 360-degree horizon you would see from there, mountain by mountain.'] },
        { h: 'Matching the skyline', p: ['In the photo, the skyline is the line between sky and land. Version one finds it with brightness and edge thresholds, no trained model. The viewer then slides and scales the computed horizon until it fits that line, which gives the compass direction, the tilt and the field of view of the photo. Once it fits, summits from OpenStreetMap are labelled where they fall.'] },
        { h: 'Where it fails', p: ['A ridge 200 metres away can hide the peak behind it, and the model knows it, so a hidden summit is not labelled. Cloud on the skyline, trees in the foreground and very wide lenses make the match harder. The elevation model also matters: at 30 metres, small rock towers disappear.'] },
      ],
      shots: [
        { title: 'The horizon falls into place', caption: 'A photo from Pic Blanc with the computed horizon line sliding onto the skyline.' },
        { title: 'Peaks labelled', caption: 'Names and heights from OpenStreetMap appear on the matched photo.' },
        { title: 'The full 360-degree horizon', caption: 'Everything visible from the photo position, computed from the elevation model.' },
      ],
    },
    pistes: {
      title: 'Every Piste and Lift of Grandvalira in 3D from Open Data',
      seoTitle: 'Ski Pistes and Lifts in 3D from Open Data',
      seoDescription: 'All the runs and lifts of Grandvalira on real terrain from OpenSkiMap data: runs by difficulty, lift lines with pylons, slope-angle shading.',
      excerpt: 'Runs coloured by difficulty, lift lines with their pylons and cables, slope angles in classes: the whole Grandvalira domain in 3D from OpenSkiMap and an open elevation model.',
      keywords: ['ski pistes 3D map', 'OpenSkiMap 3D', 'ski lift 3D model', 'slope angle map ski', 'ski resort 3D open data'],
      faqs: [
        { q: 'Where do the pistes come from?', a: 'From OpenSkiMap, which publishes the ski runs and lifts mapped in OpenStreetMap. We keep a snapshot of the domain and credit it under the ODbL.' },
        { q: 'Is the slope shading an avalanche map?', a: 'No. It shows terrain steepness from the elevation model. It does not replace the avalanche bulletin or a professional assessment.' },
        { q: 'Can a resort correct the data?', a: 'Yes, by editing OpenStreetMap, which benefits everyone; or, on a paid plan, by overlaying its own lift and piste data.' },
      ],
      intro: 'Every piste map is a painting: beautiful, readable and not to scale. The underlying data is open. Volunteers have mapped the runs and lifts of most ski areas in OpenStreetMap, and OpenSkiMap packages them by resort. Put on an elevation model, they become a 3D map you can measure.',
      takeaways: [
        'Runs are draped on the terrain and coloured by difficulty.',
        'Lifts are drawn as cables between their pylons, with sag between towers.',
        'Slope angles are shaded in classes of 30, 35, 40 and 45 degrees.',
        'Free, from open data, in the browser.',
      ],
      sections: [
        { h: 'The domain from open data', p: ['The Grandvalira snapshot holds the runs, lifts and ski area outline from OpenSkiMap, taken once and filtered to the domain. Runs become ribbons that follow the terrain, coloured green, blue, red or black. Lifts become lines between stations with their type: chairlift, gondola, drag lift.'] },
        { h: 'Slope angles', p: ['The elevation model gives the steepness of every cell. Shading it in classes of 30, 35, 40 and 45 degrees shows at a glance where terrain is steep enough to matter for grooming, snowmaking and avalanche planning. It is a reading of the terrain, not a hazard map.'] },
        { h: 'Pylons and cables', p: ['Lift pylons are often mapped as separate points. Where they are, the viewer draws the line through them and sags the cable between towers, so a lift reads as a lift. Comparing that line with footage of the real one is the quickest check of the data.'] },
      ],
      shots: [
        { title: 'The whole domain', caption: 'Runs by difficulty and lift lines over the terrain.' },
        { title: 'Slope-angle classes', caption: '30, 35, 40 and 45 degree classes computed from the elevation model.' },
        { title: 'A chairlift line, mapped and filmed', caption: 'The pylon line from OpenStreetMap, then the same lift on video.' },
      ],
    },
    ops: {
      title: 'Snow, Wind and Freezing Level per Sector: a Ski-Resort Operations View',
      seoTitle: 'Snow, Wind and Freezing Level per Ski Resort Sector',
      seoDescription: 'An operations view for ski resorts: snow depth, wind and freezing level per sector, lift status from the resort feed and satellite snow cover in 3D.',
      excerpt: 'Snow depth, wind at lift height and the freezing level for each sector, lift status from the resort\'s own feed, and satellite snow cover, all on the 3D terrain.',
      keywords: ['ski resort operations dashboard', 'ski lift status map', 'freezing level ski resort', 'snow cover satellite ski', 'ski resort digital twin operations'],
      faqs: [
        { q: 'Is the lift status in the video live?', a: 'No. It is a snapshot recorded once for the demo and labelled as such. In a customer deployment the status comes from the resort\'s own feed.' },
        { q: 'Which weather source do you use?', a: 'The videos show forecast values recorded once from Open-Meteo, credited under CC BY 4.0. A live deployment uses a licensed forecast or the resort\'s own stations.' },
        { q: 'How often is the snow cover updated?', a: 'Whenever Sentinel-2 passes over a cloud-free sky, every few days at best. It is a planning view, not a live one.' },
      ],
      intro: 'A resort runs on a few numbers per sector: how much snow, how much wind at the top of each lift, where the freezing level sits and which lifts are open. They usually live in separate tools. Here they sit on the terrain, sector by sector.',
      takeaways: [
        'Snow depth, snowfall, wind at 80 metres and the freezing level per sector altitude.',
        'Lift and piste status from the resort\'s own feed, through a documented connector.',
        'Snow cover from Sentinel-2, with clouds masked, draped on the terrain.',
        'All three are paid features: they need processing or licensed data on our side.',
      ],
      sections: [
        { h: 'Weather per sector', p: ['Each sector, from Encamp to Grau Roig, gets a card at its own altitude: snow depth, new snow, wind at lift height and the freezing level. In the videos the values were recorded once from Open-Meteo. A deployment swaps in a licensed forecast or the resort\'s stations through the same interface.'] },
        { h: 'The freezing level as a plane', p: ['A number such as 2,150 m means more when you see it: a translucent plane cutting through the terrain shows which runs sit above it and which are getting rain. Moving it through the day shows when the low runs will soften.'] },
        { h: 'Lift status from the resort\'s feed', p: ['The connector reads a simple feed the resort controls: one entry per lift and run with its status (open, closed, on hold, scheduled) and the time of the update. Lifts and runs are coloured by it. The video uses a snapshot recorded once for the demo; we do not scrape resorts in production.'], li: ['Formats: JSON or CSV, by URL or webhook.', 'Matching by lift name or OpenStreetMap reference.', 'Alerts when a feed stops updating.'] },
        { h: 'Snow cover from satellite', p: ['Sentinel-2 sees snow clearly in two bands, green and short-wave infrared. Their normalised difference, the NDSI, marks snow where it is above 0.4. Processed on our servers with clouds masked, it becomes an overlay per date: useful to compare seasons and to see where snowmaking carries the domain.'] },
      ],
      shots: [
        { title: 'Sector cards', caption: 'Snow, wind and freezing level per sector, recorded values.' },
        { title: 'The freezing level through a day', caption: 'A plane at the freezing-level height moving through recorded hours.' },
        { title: 'Lifts by status', caption: 'Colours from a demo snapshot recorded once, not a live feed.' },
        { title: 'Snow cover on two dates', caption: 'Sentinel-2 NDSI snow cover, clouds masked, draped on the terrain.' },
      ],
    },
    georef: {
      title: 'Georeferencing 360 Video and Gimbal Footage Without Survey Gear',
      seoTitle: 'Georeference 360 Video Without Survey Equipment',
      seoDescription: 'Place 3D reconstructions from 360 and gimbal video on the map without GNSS survey gear: camera GPS, model alignment, terrain fitting, control points.',
      excerpt: 'No total station, no RTK, no ground control points: how GPS from the camera, an alignment step and a fit to the elevation model put a reconstruction from ski footage in the right place.',
      keywords: ['georeference 360 video', 'georeference gaussian splat', 'COLMAP model_aligner GPS', 'align point cloud to DEM', 'ICP terrain alignment'],
      faqs: [
        { q: 'How accurate is it?', a: 'Phone and camera GPS is good to a few metres horizontally and worse vertically. The terrain fit fixes most of the vertical error. Expect metre-level placement, not survey grade.' },
        { q: 'Which coordinate system do you use?', a: 'ETRS89 / UTM zone 31N (EPSG:25831) for Andorra, stored with the capture as an origin and a 4×4 transform.' },
        { q: 'Can I place a capture myself?', a: 'Yes. The three-point placement is free to view and adjust in the browser. The automatic alignment runs on our servers and is paid.' },
      ],
      intro: 'A reconstruction comes out of structure from motion in its own frame: right shape, unknown scale, position and orientation. To put it on the map next to pistes and lifts it needs a transform. On a ski slope there is no survey team, so the transform has to come from what the cameras recorded.',
      takeaways: [
        'The Insta360 X4 and the iPhone record GPS; the Osmo Pocket 3 does not.',
        'A seven-parameter alignment to the camera GPS gives scale, rotation and position.',
        'Fitting the ground points to the elevation model corrects the height.',
        'For footage without GPS, three control points clicked on the terrain are enough.',
      ],
      sections: [
        { h: 'GPS from the cameras', p: ['The 360 camera stores GPS inside its video files; the iPhone writes it into each photo; a phone logs a GPX track of the day. Each frame gets a position interpolated from the nearest fixes, converted to UTM zone 31N.'] },
        { h: 'Aligning the reconstruction', p: ['COLMAP\'s model aligner takes the reconstructed camera positions and their GPS positions and solves the similarity transform between them: scale, rotation and translation. A robust threshold of a few metres throws out the bad fixes that every phone produces under a lift station roof.'] },
        { h: 'Fitting to the terrain', p: ['GPS height is the weakest number. The ground points of the reconstruction are fitted to the elevation model with ICP, and the vertical shift is reported. A capture that floats two metres above the snow is caught here.'] },
        { h: 'Footage without GPS', p: ['The Osmo Pocket 3 records no position. Its reconstruction is placed by three or more points clicked on recognisable features, a pylon foot, a station corner, a rock, matched on the terrain. It can also be co-registered to a GPS reconstruction of the same area.'] },
      ],
      shots: [
        { title: 'The track of the day', caption: 'The GPX track on the map, with camera positions as dots.' },
        { title: 'Before and after alignment', caption: 'The reconstruction in its own frame, then on the map.' },
        { title: 'Fitting to the terrain', caption: 'Ground points snapping to the elevation model; the vertical shift in metres.' },
        { title: 'Three points for a gimbal clip', caption: 'Placing an Osmo Pocket 3 reconstruction with three control points.' },
      ],
    },
    b2b: {
      title: 'Digital Twins for Ski Resorts and Lift Engineering',
      seoTitle: 'Digital Twins for Ski Resorts and Lift Engineering',
      seoDescription: 'A browser digital twin for ski resorts and lift engineers: pistes and lifts in 3D, captures of lifts as built, weather and lift status per sector.',
      excerpt: 'Terrain, pistes and lifts from open data, captures of lifts and stations as built, weather and status per sector: a twin of a ski area that opens in a browser.',
      keywords: ['ski resort digital twin', 'ski lift as-built', 'lift engineering 3D', 'mountain operations software', 'ski area GIS 3D'],
      faqs: [
        { q: 'Who is this for?', a: 'Ski-area operations and marketing teams, mountain operators that run several resorts, and engineering firms that design, install or inspect lifts.' },
        { q: 'Do we need to install anything?', a: 'No. It opens in a browser, on desktop or phone. Captures are processed on our servers; free layers run on the visitor\'s device.' },
        { q: 'Can we use our own data?', a: 'Yes: your lift and piste status feed, your weather stations, your survey or CAD of lifts and stations. Paid plans connect them; nothing of yours is shared.' },
      ],
      intro: 'A ski area is infrastructure spread over a mountain: lifts with dozens of pylons, stations, snowmaking lines, runs that change every winter. The people who run and build it work from piste maps, CAD drawings and spreadsheets. A shared 3D view of the real terrain helps all of them.',
      takeaways: [
        'Operations: weather, snow, lift and piste status per sector, on the terrain.',
        'Lift engineering: captures of pylons and stations as built, placed on the map.',
        'Marketing: 3D flythroughs and 360 photos pinned where they were taken.',
        'Free layers in the browser; capture processing and live feeds on paid plans.',
      ],
      sections: [
        { h: 'One view for the whole mountain', p: ['Terrain from an open elevation model, runs and lifts from OpenStreetMap via OpenSkiMap, peaks named, slope classes shaded. Captures from a day of filming sit on top, georeferenced. Sector weather, snow cover and lift status from the resort\'s feed complete it. All of it opens in a browser, with nothing to install.'] },
        { h: 'Lifts as built', p: ['For a lift engineering firm, the interesting part is the line itself: pylon positions, heights, clearances to terrain, station footprints. A capture from video does not replace a survey, but it gives every stakeholder the same picture of what is there, placed on the terrain, before anyone drives up the mountain.'], li: ['Pylon line compared with the mapped line and the terrain profile.', 'Stations and pylons captured in 3D from consumer cameras.', 'Design models (IFC) can sit next to the capture in the same viewer.'] },
      ],
      shots: [
        { title: 'Five layers, one mountain', caption: 'Captures, pistes, peaks, weather and snow cover in one view.' },
        { title: 'A lift as built', caption: 'Pylons and the top station captured from video, placed on the terrain.' },
      ],
    },
  },
}

export const SKI_TWIN_POSTS_EN: BlogPost[] = buildSkiPosts(EN)
