# Nova Gare do Oriente

Nova Gare do Oriente is an unofficial interactive 3D model of the planned expansion of the Gare do Oriente in Lisbon for high-speed rail. The model uses three.js. Its dimensions come from the drawings of the [environmental impact study](https://participa.pt/pt/consulta/modernizacao-linha-de-cinturalinha-do-norte) and from OpenStreetMap. In February 2024, Infraestruturas de Portugal gave the design to the office of Santiago Calatrava ([ECO](https://eco.sapo.pt/2024/02/16/projeto-de-renovacao-da-gare-do-oriente-para-a-alta-velocidade-vai-custar-85-milhoes/)).

## Development

Install the dependencies:

```bash
bun install
```

Start the dev server:

```bash
bun run dev
```

`bun run build` writes the static site to `apps/web/dist/`. The site loads nothing from other hosts. The checks are `bun run typecheck`, `bun run lint` and `bun test`. `bun run context` makes `packages/context/context.json` again from the files in `sources/`.

## Structure

The repository is a Bun workspace. Each package depends only on the packages above it in this list.

- `packages/model`: the dimensions, the plan layout and the track ladders, with their tests. It does not use three.js.
- `packages/context`: the script that makes `context.json` from OpenStreetMap and the LiDAR tiles, and the file itself.
- `packages/scene`: the three.js builders and the camera rig.
- `apps/web`: the Astro site. The build renders the pages and the dimension table. In the browser, a script starts the viewer.

## Sources

The dimensions come from the 2025 drawing set in the environmental impact study (consultation PF0103) and from OpenStreetMap. The measurements on the drawings use the axis grids and the level marks. OpenStreetMap agrees with the drawings to within half a metre.

The first measurements used low-resolution copies of some sheets. Measurements on the full sheets replaced them for the arch, the roof level and edges, the platform lengths, the row names and the Metro tunnel. Each value from a full sheet cites its sheet.

The underground follows the TML wayfinding guide, the plans of levels −5 and −4, section 08 and OSM. The footbridges to the Vasco da Gama centre follow the 2025 set and Betar, the engineers who designed their repair.

Building heights come from OSM tags where mappers gave them. The other buildings take their height from the LiDAR survey that the Direção-Geral do Território flew in 2024. The script takes the 70th percentile of surface minus terrain inside each outline, as the 3D BAG does.

`packages/model/src/dimensions.ts` and `packages/model/src/underground.ts` hold each value with its source. [`sources/README.md`](sources/README.md) lists each source file, its licence and where to get it.

## Guesses

No drawing shows the items in this list. The model uses its own values for them.

- The three new tracks join the westernmost existing track through ladders of 1:9 turnouts past each platform end.
- More than 150 m from the middle of the station, the tracks follow OSM on an embankment at track level.
- No source shows the earth layers or the escalator runs.
- When OSM gives only the number of storeys of a building, the model uses 3.2 m for each storey.
- The LiDAR has no data for one building on the Oceanário pier. The model draws it 12 m tall and see-through.
- In section 00 the entrance vault hides the masts at the west end of the footbridges. The model puts their heads 3 m above the walkway.
- In section 00 the roof hides the arch ribs between the roof and the deck. The model decreases their width linearly from the crown to the base.

## Credits

Map data © OpenStreetMap contributors, under the ODbL. LiDAR data © Direção-Geral do Território, under CC BY 4.0. The drawings and renders belong to their authors. [`sources/README.md`](sources/README.md) tells where to get them.
