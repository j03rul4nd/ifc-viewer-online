import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

// What the blog's bundle (src/reader-main.tsx) may bring from node_modules. These
// packages go in the `vendor-core` file, which the app loads too; everything else stays
// out of an article. scripts/reader-entry.test.ts fails when the two stop matching.
export const READER_VENDOR: readonly string[] = [
  'react', 'react-dom', 'scheduler', 'use-sync-external-store', 'zustand',
  'framer-motion', 'motion-dom', 'motion-utils',
  'i18next', 'react-i18next', 'i18next-browser-languagedetector', 'i18next-resources-to-backend', 'html-parse-stringify', 'void-elements',
  'posthog-js', 'lucide-react',
  // The dialog of "embed this model".
  '@radix-ui/primitive', '@radix-ui/react-compose-refs', '@radix-ui/react-context', '@radix-ui/react-dialog', '@radix-ui/react-dismissable-layer',
  '@radix-ui/react-focus-guards', '@radix-ui/react-focus-scope', '@radix-ui/react-id', '@radix-ui/react-portal',
  '@radix-ui/react-presence', '@radix-ui/react-primitive', '@radix-ui/react-slot', '@radix-ui/react-use-callback-ref',
  '@radix-ui/react-use-controllable-state', '@radix-ui/react-use-effect-event', '@radix-ui/react-use-escape-keydown', '@radix-ui/react-use-layout-effect',
  'aria-hidden', 'react-remove-scroll', 'react-remove-scroll-bar', 'react-style-singleton', 'use-callback-ref', 'use-sidecar', 'get-nonce', 'tslib', 'detect-node-es',
  'clsx', 'tailwind-merge',
  // The tooltip of the glossary.
  '@radix-ui/react-tooltip', '@radix-ui/react-popper', '@radix-ui/react-arrow', '@radix-ui/react-visually-hidden', '@radix-ui/react-use-size', '@radix-ui/utils',
  '@floating-ui/core', '@floating-ui/dom', '@floating-ui/react-dom', '@floating-ui/utils',
  '@babel/runtime',
]

/** English texts in the blog's bundle (src/i18n/reader.ts). */
export const READER_LOCALES: readonly string[] = ['common', 'errors', 'toolbar', 'blog', 'pro']

/** `CalendarDays` is kept in `calendar-days.js`, and `Clock3` in `clock-3.js`. */
export const iconFile = (name: string): string => name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/([A-Z])([A-Z][a-z])/g, '$1-$2').replace(/([a-zA-Z])(\d)/g, '$1-$2').toLowerCase()

/**
 * The files of the icons that only the workspace draws. Each icon used anywhere
 * went into `vendor-core`, and every article of the blog carried the fifty of the
 * workspace. One that is not found by its name stays where it was: nothing breaks.
 */
export function workspaceIcons(srcDir: string): Set<string> {
  const mine = new Set<string>(), others = new Set<string>()
  const walk = (dir: string): void => {
    for (const f of readdirSync(dir, { withFileTypes: true })) {
      const at = path.join(dir, f.name)
      if (f.isDirectory()) { walk(at); continue }
      if (!/\.tsx?$/.test(f.name) || /\.test\.tsx?$/.test(f.name)) continue
      const set = at.split(path.sep).join('/').includes('/components/workspace/') ? mine : others
      for (const m of readFileSync(at, 'utf-8').matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]lucide-react['"]/g)) for (const x of m[1].split(',')) { const name = x.replace(/^\s*type\s+/, '').trim().split(/\s+as\s+/)[0]; if (name) set.add(iconFile(name)) }
    }
  }
  walk(srcDir)
  return new Set([...mine].filter((x) => !others.has(x)))
}
