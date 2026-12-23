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
