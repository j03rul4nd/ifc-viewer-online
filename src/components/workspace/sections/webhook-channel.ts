// Mirrors ifc-cloud-api lib/webhook-format.ts channelOf(): the server formats
// Slack and Teams messages itself when the URL is theirs (W4), and sends the
// signed JSON everywhere else (I4). Pure, so the screen can say which it gets.

export type WebhookChannel = 'slack' | 'teams' | 'json'

export function webhookChannel(url: string): WebhookChannel {
  let h: string
  try { h = new URL(url).hostname.toLowerCase() } catch { return 'json' }
  if (h === 'hooks.slack.com') return 'slack'
  if (h.endsWith('.webhook.office.com') || h.endsWith('.logic.azure.com') || h.endsWith('.api.powerplatform.com')) return 'teams'
  return 'json'
}

/** Same rule as the server (isAllowedTarget, production): public https only. */
export function isAllowedWebhookUrl(url: string): boolean {
  let u: URL
  try { u = new URL(url) } catch { return false }
  if (u.protocol !== 'https:') return false
  const h = u.hostname.toLowerCase()
  return !(h === 'localhost' || h.endsWith('.localhost') || /^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h) || h === '[::1]')
}

/** Events the server accepts (WEBHOOK_EVENTS in ifc-cloud-api lib/webhooks-out.ts). */
export const SERVER_WEBHOOK_EVENTS = [
  'delivery.received', 'delivery.accepted', 'delivery.rejected',
  'validation.completed', 'score.dropped', 'issue.created', 'issue.closed', 'link.opened', 'automation.fired',
] as const
