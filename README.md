# Nova Gare do Oriente

An interactive 3D model of the planned high-speed rail expansion of Lisbon's Gare do Oriente, built with three.js from the drawings and renders in `assets/`. The expansion adds two rows of steel trees and two 420 m platforms on the west side of the 1998 station, extends those rows 85 m north and south, and spans them with a 220.61 m twin arch.

Infraestruturas de Portugal awarded the design of the expansion to Santiago Calatrava's office in February 2024 ([ECO, 16 February 2024](https://eco.sapo.pt/2024/02/16/projeto-de-renovacao-da-gare-do-oriente-para-a-alta-velocidade-vai-custar-85-milhoes/)). The images in `assets/` carry no author credit, so the model does not attribute them.

This is an unofficial model. Every dimension comes from the published drawings or from OpenStreetMap, and the table below names the source of each one.

## Running it

```bash
bun install
```

```bash
bun run dev
```

The dev server prints its address (port 3000 unless you pass `--port`). `bun run build` writes a single self-contained page to `dist/index.html`. It loads three.js 0.186.1 from jsDelivr through the import map in `index.html`, so it needs a network connection. Keep that version equal to the one in `package.json`.

Checks: `bun run typecheck`, `bun run lint` and `bun test`.

## What you can do in the viewer

- Drag, scroll and pinch to move around the 3D model. The bar at the bottom switches to the three orthographic drawings (east elevation, cross-section, long section), which no camera position can give: they use a parallel projection, so lengths on screen are to scale, as on the drawings. "3D model" returns to the free view.
- Move the cut with the slider in the section views. The cross-section opens at axis 00, matching "Corte eixo 00". The long section opens at axis M, 3.28 m east of row O, matching "Corte longitudinal eixo M". Both cut through the earth as well, so the Metro station and its tunnels show in section below the platforms.
- The model floats, and you can turn it all the way round. As soon as the camera drops below street level the earth turns clear and the street plan shows its plain underside, so the Metro station, its tunnels and the gallery out to the bus bays show from the sides and from beneath.
- Turn on the dimension lines, and show the new structure in yellow. The arrow beside the title folds the panel away.

## How the model was measured

The drawings in `assets/` carry axis grids with labelled spacings and level marks. Lengths and heights in the model come from pixel measurements of the drawings, scaled by those labels and marks. At the resolution of the images that gives roughly ±0.3 m at 1:250 and ±0.6 m at 1:500. OpenStreetMap maps the existing rails, island platforms and roof outline of the station, and it agrees with the drawings to within half a metre. All values live in `src/model/dimensions.ts`, each with its source.

| Element | Value | Source |
| --- | --- | --- |
| Tree grid | 16.97 m square, aligned with the tracks | Axis spacings (16.97, 25.46, 33.94, 42.43 m are all multiples of 8.485 m); OSM island spacing 17.0, 16.95, 16.95 m |
| Track bearing | 4.05° east of north | OSM, Linha do Norte |
| Platform level | +20.25 | Level marks on every drawing |
| Roof corners | +43.80 | Level marks |
| Roof low point at each trunk | +36.9 | Section 00; the long section's cut 3.28 m off the tree row lands at +38.2, as this predicts |
| Branches leave the trunk | about +28 | Section 00 |
| Branch apex at the module edge | +39.8, arriving at 42° | Section 00 |
| Roof overhang past the outer trunks | 9.5 m across, 8.5 m along | OSM roof outline (69.9 × 254.7 m); section 00 shows 9.6 to 9.8 m |
| 1998 roof | 4 rows (Q to T) of 15 trees, 254.55 m | OSM outline; press reports of "about 60 trees" |
| New rows O and P | 23 trees each, 390.31 m | Elevations: the canopy runs 84.8 m past axis 01 and 85.1 m past axis 08 |
| Arch span | 220.61 m, springing at platform level on axes 08 and 01 | Long section, elevations |
| Arch crown | +74.0 | Long section 74.0 to 74.3, east elevation 73.8, west elevation 74.0 |
| Arch shape | Parabola through both springings | Traced rib in the long section; a parabola fits within about 1 m, a circle misses by 2 m |
| Arch ribs | Over rows O and P, 2.3 m deep, 4.9 m wide at the crown narrowing to about 3.0 m | Section 00, long section |
| Hangers | 7 per rib, at trunks −3 to +3 | Long section |
| X bracing | Between the ribs from +51.2 to +43.8, near each end | Section 00 |
| Island platforms | 9.0 m wide, tracks 6.29 m either side of centre | OSM |
| Tracks | 8 existing, 3 new (two between rows O and P, one east of P) | Section 00, IP brief |
| Platform lengths | 309 m existing, 420 m new | OSM, IP brief |
| Ground | +9.2 | Level marks |
| Wind screens | 5.6 m tall, leaning out about 15° | Section 00 |
| Zone ends | Axes R0s and R0n, 155.11 m and 127.26 m beyond axes 01 and 08 | Elevations |
| Bus terminal leaves | +17.3 at the edges, +19.9 along the middle | OSM outline; section 00 |
| East entrance canopy | Vault springing at +12.8, crown +17.65 | OSM outline; east elevation, axes 04 to 05 |
| East façade lenses | 43 m long, bulging 2.4 m, from +11.7 to +16.9 | OSM outlines; east elevation |
| Tracks beyond the station | OSM alignment from 150 m out to the edges of the model | OSM; within 150 m the 8 existing tracks lie on the station grid to within 0.05 m |

### Roof module shape

Each roof module is a 16.97 m square centred on its trunk, made of four planar glass facets. The surface is lowest at the trunk (+36.9), rises along valleys running out along and across the tracks to the middle of each edge (+40.35), and is highest at the four corners (+43.8). This shape matches three things in the drawings. The cut and the outline beyond it in section 00 form two zigzags 3.45 m apart. The silhouette in the elevations is a zigzag with its low points over the trunks. The renders show nested diamond patterns, because the glazing fins follow the level lines of the surface.

## Under the station

The model shows what serves the trains, buses and Metro below ground. Its sources are the TML and APD wayfinding guide for blind and low-vision passengers ([November 2025](https://www.apd.org.pt/wp-content/uploads/2026/03/Brochura-Braille-Estacao-do-Oriente_v8.pdf)), the level −4 plan and the sections in `assets/`, and OpenStreetMap. The guide describes seven floors, and the level marks on section 00 give each one's level:

| Floor | Level | What is there | Source |
| --- | --- | --- | --- |
| +2 | +20.25 | Train platforms | Guide, level marks |
| +1 | +14.00 | Ticket hall, waiting rooms; the walkway west over the five bus bays | Guide, section 00 |
| 0 | +9.20 | Bus bays A to E and the taxi rank | Guide, level marks |
| −1 | +6.25 | Car park, left out of the model | Guide, level marks |
| −2 | +3.60 | Gallery under the bus terminal with stairs up to every bus bay; gallery along the west side of the Metro box | Guide, OSM steps and footways |
| −3 | −0.10 | Metro ticket gates and ticket hall | Guide, level marks |
| −4 | −3.70 | Red Line platforms | Guide; the plan is titled "nível −4, cota −3.70" |

The Metro station is a box 145 m long and 34 m wide (x −62.2 to −28.4, s −71.6 to +72.5), with a technical wing and the track box running on to axis 08 at its north end. Wide stair and escalator shafts rise from the middle of the box to the east and to the west. All of this comes from the level −4 plan and matches OSM's outline of the station (x −61 to −29, s −71 to +105). The two side platforms are OSM's outlines, 105 m long, with the tracks at x −46.6 and −43.6 between them. The structure goes down to −6.2, the lowest level mark.

The Red Line leaves in one double-track bore each way. The centre lines are the mean of the two OSM tracks, and the bore section comes from section 08: 10.9 m wide and 8.5 m high, from −9.0 to −0.5. Where a tunnel leaves the diorama, its section is open in the cut side.

Approximate: the escalator banks in the shafts and the stairs from the platforms to the ticket hall are placed where the plan and OSM show openings, but no source draws their exact runs. The tunnel keeps section 08's shape along its whole length. Floor −1 (the car park), the shops on −2 and the passage into the Vasco da Gama mall are left out, because the model shows public transport only.

## Assumptions and simplifications

- The drawings do not show how the ribs pass the trees near the springings. The two trees on each new row that the rib runs through stand on the rib, and branches, fins and valley beams that would cut through a rib are left out.
- The extensions north and south carry only the two new rows. The axonometric and the aerial render both show the narrower canopy there.
- The concrete structure under the 1998 deck is simplified to five rows of twin arches between pier nodes on axes 01, 02, 04, 05, 07 and 08, as the east elevation shows. The new deck strip and the approach viaducts sit on plain columns.
- The deck is drawn at full width for the whole length of zones B and C. The real approaches narrow and the tracks converge, but the drawings in hand do not show that.
- The new deck strip covers the eastern part of the bus terminal, so the model keeps the terminal only west of the new deck edge. The glass lenses on the west façade sit where the new deck goes and are left out; the two on the east façade stay.
- Beyond 150 m from axis 00 the tracks follow their OSM alignment on an embankment at platform track level. The drawings do not show the line's levels there. No drawing shows where the three new tracks join the line either. From 10 m past each end of the new platforms the model gathers them with a ladder of standard 60E1-300-1:9 turnouts (300 m curve, crossing angle 1:9) onto the westernmost existing track, which OSM shows running straight to both edges of the square. The ladders end about 448 m from axis 00.
- Trains and overhead wires are generic, for scale.
- The model is a diorama: a square 940 m across (from 380 m west to 560 m east of the OSM origin, and from 480 m south to 460 m north of axis 00), cut out on all four sides. The square and its depth are set in `src/model/diorama.ts`. The earth layers on its sides are decorative, not a survey of the ground.
- Streets, paths, lawns, plazas, street trees and buildings come from OpenStreetMap, clipped to the square. Buildings that cross its edge are left out rather than drawn cut open. 67 of the 200 buildings inside carry a height or level count. The rest are drawn 12 m tall and see-through, so nobody mistakes them for measured. Everything stands on the station's ground level, +9.2.

## Code

- `src/model/dimensions.ts` holds every measured value with its source.
- `src/model/layout.ts` derives the plan layout, the roof surface and the arch curve. `src/model/layout.test.ts` pins them to the drawing levels.
- `src/model/ladder.ts` lays out the turnout ladders that take the new tracks onto the line. `src/model/ladder.test.ts` checks that every track meets the ladder and the ladder meets the main track.
- `src/model/diorama.ts` sets the square of the city the model shows.
- `src/model/underground.ts` holds the floors, rooms and Metro dimensions below ground, each with its source.
- `src/scene/` builds the geometry: the slab with its street plan, the Metro station and tunnels below it, canopy, arch, deck, the line beyond the station, the existing canopies, trains, surroundings, sky and a fixed afternoon sun, dimension lines.
- `src/views.ts` defines the viewpoints and the camera flights between them.

The surroundings, the canopy outlines, the railway beyond the station and the suburban train's route in `src/data/context.json` were converted from OpenStreetMap with `bun run context <buildings.json> <osm-map.json>...`. The script's header lists the Overpass query and the OSM API calls that produce the inputs.

## Credits

Map data © OpenStreetMap contributors, under the ODbL. The drawings and renders in `assets/` belong to their authors. The viewer does not include them.
