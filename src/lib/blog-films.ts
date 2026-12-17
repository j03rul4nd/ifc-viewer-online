// A product film as a blog block. The page plays the cut in its own language;
// nothing is fetched until the reader presses play.

import type { ContentBlock } from './blog-posts'
import { PRODUCT_FILMS, type FilmId, type FilmLang } from './videos/product-films'

export const productFilm = (id: FilmId, lang: FilmLang): ContentBlock => ({
  type: 'video',
  src: `media/launch/en/${id}.mp4`,
  poster: `media/launch/en/${id}.jpg`,
  title: PRODUCT_FILMS[id][lang].title,
  description: PRODUCT_FILMS[id][lang].line,
  caption: PRODUCT_FILMS[id][lang].line,
  width: 1920,
  height: 1080,
  localized: ['es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th'],
  preload: 'none',
})
