import { expect, it } from 'vitest'

// The page is lazy: a slip in it (two things with one name) was only seen by opening it.
it('the page of the site loads', async () => { expect(typeof (await import('./SitePage')).default).toBe('function') }, 60_000)
