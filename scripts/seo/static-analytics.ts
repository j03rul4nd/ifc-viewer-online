// Shared pieces of the static pages' inline PostHog snippets.
import { BOT_UA_RE } from '../../src/lib/bot-ua'

/** `bot()` for an inline script: the same rule as isBotTraffic in src/lib/analytics.ts. */
export const BOT_JS = `function bot(){return navigator.webdriver===true||!navigator.userAgent||${BOT_UA_RE}.test(navigator.userAgent)}`

/** Where the event happened. Without $host, filtering by site in PostHog hides the event. */
export const PAGE_PROPS_JS = '$current_url:location.origin+location.pathname,$host:location.hostname,$pathname:location.pathname'
