# The new Gare do Oriente

> An unofficial 3D model of the planned expansion of the Gare do Oriente in Lisbon for high-speed rail.
>
> https://alatus.dev/oriente

## Development

```bash
bun install
bun run dev
```

The site runs at `http://localhost:4322/oriente`. Checks: `bun run typecheck`, `bun run lint`, `bun test`.

## Deployment

Cloudflare Pages deploys `main`. The `alatus` repository's proxy serves it at https://alatus.dev/oriente.

## Structure

- `packages/model`: dimensions, layout, tracks, walls and earthworks.
- `packages/context`: builds `context.json` from OpenStreetMap and LiDAR (`bun run context`).
- `packages/scene`: three.js builders and camera rig.
- `apps/web`: Astro site (`src/story/{en,pt}.mdx` for the page copy, `src/i18n/ui.ts` for UI strings, Portuguese under `/pt`).

## Conventions

- Keep English and Portuguese in sync across `apps/web/src/story/`, `apps/web/src/i18n/ui.ts`, `packages/model/src/main-dimensions.ts` and `packages/scene/src/annotations.ts`.
- Cite the drawing sheet or data source in a short comment next to measured values in code; see [`sources/README.md`](sources/README.md) for the source list and licences.

## Licence

Code and text: [MIT](LICENSE). OpenStreetMap data in `sources/osm/` and `context.json`: ODbL 1.0.
