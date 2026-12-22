// Colour tokens of the public pages (docs/COLOR_SYSTEM.md): the shared header and
// scripts/seo/landing-chrome.ts write them as --lc-* variables.
export const SITE_THEMES = {
  dark: {
    canvas: '#100f0c', panel: '#181714', line: '#34332e', text: '#ecebe7', 'text-2': '#b2b1ab', 'text-3': '#94928d',
    accent: '#0a8481', 'on-accent': '#ffffff', 'accent-text': '#55cac3', ok: '#6fc884', warn: '#f2af48', danger: '#f66e60',
    ink: '#ffffff', shadow: '#000000', tint: '1',
  },
  light: {
    canvas: '#f4f3f0', panel: '#fefdfc', line: '#d5d4d0', text: '#1c1b16', 'text-2': '#4e4d48', 'text-3': '#65635e',
    accent: '#00696a', 'on-accent': '#ffffff', 'accent-text': '#00696a', ok: '#206b38', warn: '#915c08', danger: '#af2b25',
    ink: '#1c1b16', shadow: '#1c1b16', tint: '.4',
  },
} as const
