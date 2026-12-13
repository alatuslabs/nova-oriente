import { rename, writeFile } from 'node:fs/promises'
import mdx from '@astrojs/mdx'
import { DEFAULT_LOCALE, LOCALES } from '@nova-oriente/model/locale'
import { defineConfig, fontProviders } from 'astro/config'

export default defineConfig({
  devToolbar: { enabled: false },
  integrations: [
    mdx(),
    {
      name: 'cloudflare-pages-slashless-base',
      hooks: {
        'astro:build:done': async ({ dir }) => {
          // Serve /oriente without trailing slash on Cloudflare Pages and noindex pages.dev.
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
  // The alatus.dev proxy forwards /oriente/* unchanged.
  outDir: './dist/oriente',
  build: { format: 'file' },
  trailingSlash: 'never',
  server: { port: 4322 }
})
