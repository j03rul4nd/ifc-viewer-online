import { describe, expect, it } from 'vitest'
import { isAllowedWebhookUrl, webhookChannel } from './webhook-channel'

describe('webhookChannel', () => {
  it('detects Slack and Teams like the server', () => {
    expect(webhookChannel('https://hooks.slack.com/services/T/B/x')).toBe('slack')
    expect(webhookChannel('https://acme.webhook.office.com/webhookb2/x')).toBe('teams')
    expect(webhookChannel('https://prod-1.westeurope.logic.azure.com/x')).toBe('teams')
    expect(webhookChannel('https://n8n.example.com/webhook/ifc')).toBe('json')
    expect(webhookChannel('not a url')).toBe('json')
  })
})

describe('isAllowedWebhookUrl', () => {
  it('public https only', () => {
    expect(isAllowedWebhookUrl('https://hooks.zapier.com/x')).toBe(true)
    expect(isAllowedWebhookUrl('http://hooks.zapier.com/x')).toBe(false)
    expect(isAllowedWebhookUrl('https://localhost/x')).toBe(false)
    expect(isAllowedWebhookUrl('https://192.168.1.4/x')).toBe(false)
    expect(isAllowedWebhookUrl('https://172.20.0.1/x')).toBe(false)
    expect(isAllowedWebhookUrl('nope')).toBe(false)
  })
})
