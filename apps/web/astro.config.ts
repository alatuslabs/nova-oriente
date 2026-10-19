import { defineConfig } from 'astro/config'

export default defineConfig({
  // The toolbar sits over the view bar at the bottom of the page.
  devToolbar: { enabled: false },
  server: { port: 4322 }
})
