import mdx from '@astrojs/mdx'
import { DEFAULT_LOCALE, LOCALES } from '@nova-oriente/model/locale'
import { defineConfig } from 'astro/config'

export default defineConfig({
  // The toolbar sits over the view bar at the bottom of the page.
  devToolbar: { enabled: false },
  integrations: [mdx()],
  i18n: {
    locales: [...LOCALES],
    defaultLocale: DEFAULT_LOCALE,
    routing: { prefixDefaultLocale: false }
  },
  server: { port: 4322 }
})
