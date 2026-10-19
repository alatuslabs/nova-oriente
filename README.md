# Nova Gare do Oriente

An unofficial interactive 3D model of the planned high-speed rail expansion of Lisbon's Gare do Oriente, built with three.js from the drawings of its [environmental impact study](https://participa.pt/pt/consulta/modernizacao-linha-de-cinturalinha-do-norte) and from OpenStreetMap. Infraestruturas de Portugal awarded the design to Santiago Calatrava's office in February 2024 ([ECO](https://eco.sapo.pt/2024/02/16/projeto-de-renovacao-da-gare-do-oriente-para-a-alta-velocidade-vai-custar-85-milhoes/)).

## Running it

```bash
bun install
```

```bash
bun run dev
```

`bun run build` writes the static site to `apps/web/dist/`. It loads nothing from other hosts. Checks: `bun run typecheck`, `bun run lint` and `bun test`. `bun run context` makes `packages/context/context.json` again from the files in `sources/`.

## Structure

The repository is a Bun workspace. Each package depends only on the packages above it in this list.

- `packages/model`: the dimensions, the plan layout and the track ladders, with their tests. It does not use three.js.
- `packages/context`: the script that makes `context.json` from OpenStreetMap and the LiDAR tiles, and the file itself.
- `packages/scene`: the three.js builders and the camera rig.
- `apps/web`: the Astro site. It renders the page and the dimension table at build time and starts the viewer in the browser.

## Sources

Dimensions come from the 2025 drawing set in the environmental impact study (consultation PF0103), measured against the axis grids and level marks, and from OpenStreetMap, which agrees with the drawings to within half a metre. Measurements on the full sheets correct the first measurements on low-resolution copies of the same sheets: the arch, the roof level and edges, the platform lengths, the row names and the Metro tunnel. Each corrected value cites its sheet. The underground follows the TML wayfinding guide, the plans of levels −5 and −4, section 08 and OSM. The footbridges to the Vasco da Gama centre follow the 2025 set and Betar, who designed their repair. Building heights come from OSM tags where mappers gave them. The other buildings take their height from the LiDAR survey that the Direção-Geral do Território flew in 2024. The script takes the 70th percentile of surface minus terrain inside each outline, as the 3D BAG does. Every value lives in `packages/model/src/dimensions.ts` or `packages/model/src/underground.ts` with its source. [`sources/README.md`](sources/README.md) lists every source file, its licence and where to get it.

## Guesses

No drawing shows these, so the model fills them in:

- The three new tracks join the westernmost existing track through ladders of 1:9 turnouts past each platform end.
- Beyond 150 m from the station the tracks follow OSM on an embankment at track level.
- The earth layers and the escalator runs.
- Building heights that OSM gives only as a number of storeys, at 3.2 m a storey.
- One building on the Oceanário pier, where the LiDAR has no data (drawn 12 m tall and see-through).
- The height of the masts at the west end of the footbridges, which the entrance vault hides in section 00.
- The width of the arch ribs between the roof and the deck, which the roof hides in section 00. The model decreases their width linearly from the crown to the base.

## Credits

Map data © OpenStreetMap contributors, under the ODbL. LiDAR data © Direção-Geral do Território, under CC BY 4.0. The drawings and renders belong to their authors; [`sources/README.md`](sources/README.md) says where to get them.
