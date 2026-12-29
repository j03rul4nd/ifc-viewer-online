import { describe, expect, it } from 'vitest'
import { BLOG_POSTS, BLOG_POSTS_ES } from './blog-posts'
import {
  blogPostMatchesQuery,
  filterBlogPosts,
  getBlogHubCopy,
  normaliseBlogSearch,
  sortBlogPosts,
} from './blog-hub'

describe('blog hub discovery', () => {
  it('normalises accents and case for Spanish searches', () => {
    expect(normaliseBlogSearch('  VÍDEO + Validación  ')).toBe('video + validacion')
  })

  it('matches meaningful query tokens across post metadata', () => {
    const post = BLOG_POSTS.find((candidate) => candidate.slug === 'ifc-guids-changing-every-export')!
    expect(blogPostMatchesQuery(post, 'Why do IFC GUIDs change?')).toBe(true)
    expect(blogPostMatchesQuery(post, 'LiDAR terrain')).toBe(false)
  })

  it('matches Spanish queries without requiring accents', () => {
    const post = BLOG_POSTS_ES.find((candidate) => candidate.slug === 'ifc-video-terreno-3d-seguimiento-obra')!
    expect(blogPostMatchesQuery(post, 'video terreno')).toBe(true)
  })

  // Two branches grew this journey at once and each pinned its own total — one
  // said exactly six, the other at least seven. Both were right about the
  // guides they added and both were wrong about the count once the catalogue
  // held all of them, which is what made this the only merge conflict between
  // the LiDAR release and the map guides. Listed together, and the total is
  // measured rather than asserted from either side's expectation.
  it('returns every English spatial guide for the spatial journey', () => {
    const spatial = getBlogHubCopy('en').journeys.find((journey) => journey.id === 'spatial')!
    const results = filterBlogPosts(BLOG_POSTS.filter((p) => !p.unlisted), { journey: spatial })
    expect(results.map((post) => post.slug)).toEqual(expect.arrayContaining([
      'ifc-point-cloud-browser-scan-to-bim',
      'ifc-point-cloud-plans-live-data-one-scene',
      'check-point-cloud-against-ifc-floor-plan',
      'real-time-lidar-web-digital-twin-mcap',
      'ifc-video-3d-terrain-construction-progress',
      'warehouse-ifc-moving-lidar-digital-twin',
      '4d-construction-progress-ifc-temporal-point-cloud',
      'utility-tunnel-ifc-mobile-lidar-inspection',
      'view-ifc-on-3d-map-online',
      'ifc-sun-shadow-study-online',
      'las-point-cloud-classification-codes',
      'point-cloud-floor-plan-slab-flatness',
      'shanghai-city-bim-gis',
      'shanghai-pedestrian-bridges',
      'shanghai-railway-stations',
      'shanghai-parks-courtyards',
      'barcelona-digital-twin-open-data',
      'bus-terminal-digital-twin-mqtt',
      'tokyo-transit-digital-twin-odpt',
      'urban-digital-twin-live-examples',
      'bim-vs-digital-twin',
      'lod-bim-vs-citygml-level-of-detail',
      'flood-simulation-ifc-model-online',
      'buried-rivers-flood-risk-openstreetmap',
      'digital-twin-maturity-levels',
      'citygml-vs-ifc-vs-3d-tiles',
      'city-open-data-browser-test',
      'real-time-city-data-freshness-test',
      'as-built-vs-bim-point-cloud-conformance',
      'city-digital-twin-on-phone-safari',
      'drone-video-to-3d-next-to-ifc',
      'open-national-lidar-around-your-building',
      'ifc-road-tunnel-model-3d-map',
      'ifc-shop-units-shopping-centre',
      'ifc-housing-stairs-common-areas',
      'tunnel-bim-model-ventilation-systems',
      'ifc-station-live-trains-tokyo',
      '3d-ski-map-measured-snow-gondola',
    ]))
    expect(results).toHaveLength(43)
  })

  it('filters by category and sorts short reads first', () => {
    const results = filterBlogPosts(BLOG_POSTS, { category: 'validation', sort: 'shortest' })
    expect(results.length).toBeGreaterThan(1)
    expect(results.every((post) => post.categorySlug === 'validation')).toBe(true)
    expect(results.map((post) => post.readTimeMin)).toEqual(
      [...results.map((post) => post.readTimeMin)].sort((a, b) => a - b),
    )
  })

  it('defaults to newest-first without mutating the source list', () => {
    const firstBefore = BLOG_POSTS[0]
    const sorted = sortBlogPosts(BLOG_POSTS, 'newest')
    expect(sorted[0].date >= sorted[sorted.length - 1].date).toBe(true)
    expect(BLOG_POSTS[0]).toBe(firstBefore)
    expect(sorted).not.toBe(BLOG_POSTS)
  })
})
