# Nova Gare do Oriente

An unofficial interactive 3D model of the planned high-speed rail expansion of Lisbon's Gare do Oriente, built with three.js from the published drawings and renders and from OpenStreetMap. Infraestruturas de Portugal awarded the design to Santiago Calatrava's office in February 2024 ([ECO](https://eco.sapo.pt/2024/02/16/projeto-de-renovacao-da-gare-do-oriente-para-a-alta-velocidade-vai-custar-85-milhoes/)).

## Running it

```bash
bun install
```

```bash
bun run dev
```

`bun run build` writes a single self-contained page to `dist/index.html`; it loads nothing from other hosts. Checks: `bun run typecheck`, `bun run lint` and `bun test`.

## Sources

Dimensions come from the published drawings, measured against their axis grids and level marks, and from OpenStreetMap, which agrees with the drawings to within half a metre. The underground follows the TML wayfinding guide, the level −4 plan and OSM. The footbridges to the Vasco da Gama centre follow the full 2025 drawing set in the environmental impact study and Betar, who designed their repair. Every value lives in `src/model/dimensions.ts` or `src/model/underground.ts` with its source. [`sources/README.md`](sources/README.md) lists every source file, its licence and where to get it.

## Guesses

No drawing shows these, so the model fills them in:

- The three new tracks join the westernmost existing track through ladders of 1:9 turnouts past each platform end.
- Beyond 150 m from the station the tracks follow OSM on an embankment at track level.
- The earth layers, the escalator runs and buildings without a height in OSM (drawn 12 m tall and see-through).
- The height of the masts at the west end of the footbridges, which the entrance vault hides in section 00.

## Credits

Map data © OpenStreetMap contributors, under the ODbL. The drawings and renders belong to their authors; [`sources/README.md`](sources/README.md) says where to get them.
