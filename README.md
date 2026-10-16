# Nova Gare do Oriente

An unofficial interactive 3D model of the planned high-speed rail expansion of Lisbon's Gare do Oriente, built with three.js from the drawings and renders in `assets/`. Infraestruturas de Portugal awarded the design to Santiago Calatrava's office in February 2024 ([ECO](https://eco.sapo.pt/2024/02/16/projeto-de-renovacao-da-gare-do-oriente-para-a-alta-velocidade-vai-custar-85-milhoes/)). The images carry no author credit, so the model does not attribute them.

## Running it

```bash
bun install
```

```bash
bun run dev
```

`bun run build` writes a single page to `dist/index.html`, which loads three.js from jsDelivr. Keep the version in the import map in `index.html` equal to the one in `package.json`. Checks: `bun run typecheck`, `bun run lint` and `bun test`.

## Sources

Dimensions come from the drawings in `assets/`, measured against their axis grids and level marks, and from OpenStreetMap, which agrees with the drawings to within half a metre. The underground follows the [TML wayfinding guide](https://www.apd.org.pt/wp-content/uploads/2026/03/Brochura-Braille-Estacao-do-Oriente_v8.pdf), the level −4 plan and OSM. Every value lives in `src/model/dimensions.ts` or `src/model/underground.ts` with its source. `bun run context` rebuilds `src/data/context.json` from OSM; the script's header lists the queries.

## Guesses

No drawing shows these, so the model fills them in:

- The three new tracks join the westernmost existing track through ladders of 1:9 turnouts past each platform end.
- Beyond 150 m from the station the tracks follow OSM on an embankment at track level.
- The earth layers, the escalator runs and buildings without a height in OSM (drawn 12 m tall and see-through).

## Credits

Map data © OpenStreetMap contributors, under the ODbL. The drawings and renders in `assets/` belong to their authors.
