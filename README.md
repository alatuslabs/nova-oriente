# Gare do Oriente expansion

This repository holds an unofficial interactive 3D model of the planned expansion of the Gare do Oriente in Lisbon for high-speed rail. The [environmental impact study](https://participa.pt/pt/consulta/modernizacao-linha-de-cinturalinha-do-norte) calls the project "Ampliação e Reabilitação da Estação do Oriente". The model uses three.js. Its dimensions come from the drawings of the study and from OpenStreetMap. In February 2024, Infraestruturas de Portugal gave the design to the office of Santiago Calatrava ([ECO](https://eco.sapo.pt/2024/02/16/projeto-de-renovacao-da-gare-do-oriente-para-a-alta-velocidade-vai-custar-85-milhoes/)).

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

## Languages

The site has an English and a Portuguese version. English is the default and has no path prefix. The Portuguese version is under `/pt`. It uses European Portuguese for all Portuguese browser languages, also for `pt-BR`.

`packages/model/src/locale.ts` holds the list of languages. The model and the scene write their labels and numbers in the language of the page. `apps/web/src/i18n/ui.ts` holds the short texts of the site. Each page with long text has one file for each language.

The site is static, so the server cannot read the browser language. A script in the head of each English page reads it before the first paint. The script takes the first browser language that the site has. If that language is Portuguese, the script opens the same page under `/pt`. The language link in the header stores the choice of the visitor in `localStorage`. After that choice, the script follows the stored language and not the browser language. The script does not move a visitor from a page under `/pt`.

## Sources

The dimensions come from the 2025 drawing set in the environmental impact study (consultation PF0103) and from OpenStreetMap. The measurements on the drawings use the axis grids and the level marks. OpenStreetMap agrees with the drawings to within half a metre.

The first measurements used low-resolution copies of some sheets. Measurements on the full sheets replaced them for the arch, the roof level and edges, the platform lengths, the row names and the Metro tunnel. Each value from a full sheet cites its sheet.

The underground follows the TML wayfinding guide, the plans of levels −5 and −4, section 08 and OSM. The footbridges to the Vasco da Gama centre follow the 2025 set and Betar, the engineers who designed their repair.

The ground follows the terrain model of the LiDAR survey that the Direção-Geral do Território flew in 2024, on a grid of 4 m. The streets, greens and paving of OSM lie on it as one texture. The water lies at 0, because the terrain model reads 0 over the Tagus and its docks.

The sun stands where the NOAA solar position equations put it over Lisbon at 17:45 on 15 October. The dark theme of the page shows the station at night. The control in the footer sets the theme, or gives it back to the system setting.

Each building stands on the lowest terrain inside its outline. Its top is the 70th percentile of the surface model inside the outline, as in the 3D BAG. Where a mapper gave an OSM `height` tag, the top is that height above the ground.

The tracks outside the station come from the track drawings of the same study (Anexo 9.1 A, sheets 019 and 020). These sheets draw each project track, each turnout and the long profile of the rail. `packages/model/src/approach-tracks.json` holds the tracks traced from them.

Outside the deck the tracks stand on the existing embankment, which the terrain model records. South of the station the new tracks leave that embankment. There the wall M10 of the same study holds new fill on their west side (07_MUROS, sheets PF0103.PE.01.09.04.00.002 and 003). `packages/model/src/walls.ts` holds the wall.

The works cut the surveyed ground down where the project builds. Under the new deck strip south of axis 08 the ground lies at level 0, +9.2 (Anexo 9.1 C, C240 and C280). North of axis 08 the new tracks run at track level on the hill (C240). `packages/model/src/earthworks.ts` holds these rules. The buildings and trees that stand in the cut or on the tracks go.

The script leaves out each building that crosses the edge of the square, for example the MEO Arena.

`packages/model/src/dimensions.ts` and `packages/model/src/underground.ts` hold each value with its source. [`sources/README.md`](sources/README.md) lists each source file, its licence and where to get it.

## Guesses

The model uses its own values for the items in this list, because the drawings do not give them.

- The fill behind wall M10 lies level with the top of the ballast, because no drawing gives its formation level.
- Sheet 019 draws wall M10 227.6 m long, and the wall sheets give 250.02 m. The model follows sheet 019.
- Between the north end of M10 and the south abutment of the transition viaduct, the ballast reaches down to the terrain. Sheets C240–C245 of Anexo 9.1 C show the abutment.
- Under the new deck strip and the viaducts the model draws plain columns. The E series of Anexo 9.1 C and the transition viaduct sheets C280–C286 show the structure.
- North of the station a wall on sheet 020 holds the hill west of the new tracks. The sheet gives no levels, so the wall reaches from the cut up to the surveyed ground behind it. The same holds for the edge of the cut along the deck.
- The river bed lies 9 m below the water.
- Each tree is 6 m to 10 m tall. The surface model of the LiDAR survey records the real heights.
- The earth layers and the escalator runs follow no source yet. Anexo 2 shows the ground under the station, and the D series of Anexo 9.1 C shows the escalators.
- In section 00 the entrance vault hides the heads of the footbridge masts. The model puts them 3 m above the walkway. Figura 3.86 of the main report shows the masts in perspective, but the model does not use that figure yet.
- The light at night follows no source. The station takes light from lamps that the model does not draw, and windows in the city light up at random.
- No source gives the colours of the steel, the glass and the concrete, or their grain. The model chooses them by eye.
- In section 00 the roof hides the arch ribs between the roof and the deck. The model decreases their width linearly from the crown to the base.

## Credits

Map data © OpenStreetMap contributors, under the ODbL. LiDAR data © Direção-Geral do Território, under CC BY 4.0. The drawings and renders belong to their authors. [`sources/README.md`](sources/README.md) tells where to get them.
