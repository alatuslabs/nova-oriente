import mdx from '@astrojs/mdx'
import { DEFAULT_LOCALE, LOCALES } from '@nova-oriente/model/locale'
import { defineConfig, fontProviders } from 'astro/config'

export default defineConfig({
  // The toolbar covers the view bar of the model.
  devToolbar: { enabled: false },
  integrations: [mdx()],
  i18n: {
    locales: [...LOCALES],
    defaultLocale: DEFAULT_LOCALE,
    routing: { prefixDefaultLocale: false }
  },
  // Astro downloads the files at build time and serves them from the site.
  fonts: [
    {
      provider: fontProviders.google(),
      name: 'Figtree',
      cssVariable: '--font-text',
      weights: ['300 900'],
      styles: ['normal'],
      fallbacks: ['system-ui', 'sans-serif']
    },
    {
      provider: fontProviders.google(),
      name: 'Fraunces',
      cssVariable: '--font-display',
      weights: ['100 900'],
      styles: ['normal'],
      fallbacks: ['Georgia', 'serif'],
      options: {
        experimental: {
          variableAxis: { opsz: [['9', '144']], SOFT: [['0', '100']] }
        }
      }
    }
  ],
  site: 'https://alatus.dev',
  base: '/oriente',
  // The alatus.dev Worker forwards /oriente/* unchanged, so Pages must serve the files under /oriente/.
  outDir: './dist/oriente',
  // Cloudflare Pages serves the nearest 404.html, so pt/404.astro must build to pt/404.html.
  build: { format: 'preserve' },
  // Cloudflare Pages redirects /pt to /pt/, so the links name /pt/ directly.
  trailingSlash: 'always',
  server: { port: 4322 }
})
