import { rename, writeFile } from 'node:fs/promises'
import mdx from '@astrojs/mdx'
import { DEFAULT_LOCALE, LOCALES } from '@nova-oriente/model/locale'
import { defineConfig, fontProviders } from 'astro/config'

export default defineConfig({
  // The toolbar covers the view bar of the model.
  devToolbar: { enabled: false },
  integrations: [
    mdx(),
    {
      name: 'cloudflare-pages-slashless-base',
      hooks: {
        'astro:build:done': async ({ dir }) => {
          // Move dist/oriente/index.html to dist/oriente.html so Cloudflare Pages serves /oriente without a trailing slash,
          // and place _headers at dist/ so nova-oriente.pages.dev is not indexed directly.
          await rename(
            new URL('index.html', dir),
            new URL('../oriente.html', dir)
          )
          await writeFile(
            new URL('../_headers', dir),
            'https://nova-oriente.pages.dev/*\n  X-Robots-Tag: noindex\n'
          )
        }
      }
    }
  ],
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
  // The alatus.dev Worker forwards /oriente and /oriente/* unchanged, so Pages must serve the files under /oriente.
  outDir: './dist/oriente',
  // Cloudflare Pages serves file.html at /file without a trailing slash and still resolves pt/404.html for /oriente/pt/*.
  build: { format: 'file' },
  trailingSlash: 'never',
  server: { port: 4322 }
})
