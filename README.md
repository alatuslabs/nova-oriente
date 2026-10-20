# The new Gare do Oriente

An unofficial 3D model of the planned expansion of the Gare do Oriente in Lisbon for high-speed rail. Astro renders the static pages, and a three.js viewer builds the model in the browser.

## Development

Install the dependencies:

```bash
bun install
```

Start the dev server on `http://localhost:4322`:

```bash
bun run dev
```

`bun run build` writes the static site to `apps/web/dist/`. Astro downloads the Figtree and Fraunces fonts from Google Fonts at build time, and the site serves them itself. The checks are `bun run typecheck`, `bun run lint` and `bun test`.

## Deployment

Cloudflare Pages builds each push to `main` and serves the site at `https://oriente.alatus.dev`. The Pages project `nova-oriente` uses these settings:

- Build command: `bun install --frozen-lockfile && bun run build`
- Build output directory: `apps/web/dist`
- `NODE_VERSION`: `24.16.0`, because Astro 7 needs Node 22.22 or later
- `BUN_VERSION`: `1.4.3`
- `SKIP_DEPENDENCY_INSTALL`: `1`, because npm cannot install the `workspace:*` dependencies

## Structure

The repository is a Bun workspace. Each package depends only on the packages above it in this list.

- `packages/model`: the dimensions, the plan layout, the tracks, the walls and the earthworks, with their tests. It does not use three.js.
- `packages/context`: the script that makes `context.json` from the OpenStreetMap extracts and the LiDAR tiles, and the file itself. `bun run context` makes the file again from `sources/`.
- `packages/scene`: the three.js builders and the camera rig.
- `apps/web`: the Astro site in English, and in European Portuguese under `/pt`. The site loads nothing from other hosts.

## Sources

The site is one page in each language. Below the model, the story in [English](apps/web/src/story/en.mdx) and [Portuguese](apps/web/src/story/pt.mdx) describes the sources, the method and the guesses of the model.

Each value in `packages/model` that comes from a source cites it in a comment, by its short name in [`sources/README.md`](sources/README.md). That file lists each source file, its licence and where to get it.

## Licence

The code and the text are under the [MIT License](LICENSE). The OpenStreetMap extracts in `sources/osm/` and `packages/context/context.json`, which derives from them, are under the ODbL 1.0 that [`sources/README.md`](sources/README.md) gives for them.
