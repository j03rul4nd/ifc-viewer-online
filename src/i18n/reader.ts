// ─── i18n/reader.ts ───────────────────────────────────────────────────────────
// Translations of the blog's own entry (reader-main.tsx): the namespaces an article
// shows, instead of all the texts of the viewer. Any other one is fetched when asked for.

import i18n from 'i18next'
import { loadLocaleNamespace } from './lazyLoader'
import { initI18n } from './init'
import common from '../locales/en/common.json'
import errors from '../locales/en/errors.json'
import toolbar from '../locales/en/toolbar.json'
import blog from '../locales/en/blog.json'
import pro from '../locales/en/pro.json'

initI18n({ common, errors, toolbar, blog, pro }, loadLocaleNamespace)

export default i18n
