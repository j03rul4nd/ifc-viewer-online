/**
 * Headless browsers, crawlers and audit tools. Plain Linux desktop Chrome is
 * not matched. Shared by the app (analytics.ts) and the static pages' inline
 * snippets (scripts/seo/static-analytics.ts), so both skip the same traffic.
 */
export const BOT_UA_RE = /headless|bot|bot\/|crawler|spider|crawling|lighthouse|phantomjs|slimerjs|puppeteer|playwright|selenium|webdriver|electron\/.*headless|chrome-lighthouse|pagespeed|gtmetrix|pingdom|prerender|python-requests|curl\/|wget\//i
