import { fileURLToPath } from 'node:url'

// Named by path: Tailwind looks for its config in the folder the command was
// started from, and a server started elsewhere styled this app from another
// checkout (the light theme lost its colours).
export default {
  plugins: {
    tailwindcss: { config: fileURLToPath(new URL('./tailwind.config.js', import.meta.url)) },
    autoprefixer: {},
  },
}
