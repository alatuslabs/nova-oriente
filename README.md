# The new Gare do Oriente

An unofficial 3D model of the planned expansion of the Gare do Oriente in Lisbon for high-speed rail.

## Development

```bash
bun install
bun run dev
```

The site runs at `http://localhost:4322/oriente/`. Checks: `bun run typecheck`, `bun run lint`, `bun test`.

## Deployment

Cloudflare Pages deploys `main`. The `alatus` repository's proxy serves it at https://alatus.dev/oriente/.

## Structure

- `packages/model`: dimensions, layout, tracks, walls and earthworks.
- `packages/context`: builds `context.json` from OpenStreetMap and LiDAR (`bun run context`).
- `packages/scene`: three.js builders and camera rig.
- `apps/web`: the Astro site, with Portuguese under `/pt/`.

Sources are listed in [`sources/README.md`](sources/README.md).

## Licence

Code and text: [MIT](LICENSE). OpenStreetMap data in `sources/osm/` and `context.json`: ODbL 1.0.
