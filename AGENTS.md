# Agent instructions

## Dev server

- If the dev server does not run, start it with `bun run dev`. Astro then runs it in the background and returns.
- To control that server, run `bunx astro dev status`, `logs` or `stop` in `apps/web`.
- Do not create `.claude/launch.json`.
- If the server returns 504 "Outdated Optimize Dep", delete `apps/web/node_modules/.vite` and start the server again.
- Check changes on the dev server. Do not publish the site as an Artifact.

## Content rules

- Write each fact in one place:
  - The About page tells visitors about the sources, the method and the guesses.
  - `sources/README.md` lists the source files, their licences and how the scripts use them.
  - `README.md` tells developers about the code.
  - A code comment gives the sheet or source of each value.
- Change the English and the Portuguese pages in the same change. `apps/web/src/i18n/ui.ts` holds the shared strings.
- Do not explain a control that the page shows clearly, such as the theme toggle.
- Give a small feature one sentence at most.

## Sources

- Before you write a fact about the station, examine the drawings, the images in `sources/images/` and OpenStreetMap. Do not guess where a source shows the part.
- Do not cite a source for a fact that most readers know.
- Before you render a sheet, search the text extracts that `sources/README.md` lists.
- This machine has no poppler and no Ghostscript. To render a PDF page or extract its text, use PDFKit through `swift`.

## Checks

- After a change to the tracks, the terrain, the walls or the buildings, examine both station approaches in the viewer. Look for tracks that stop short or run into buildings.
