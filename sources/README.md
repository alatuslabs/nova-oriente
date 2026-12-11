# Sources

This folder holds each file that the model uses as a source, and each file that we read to make the model. Git keeps a file only when its licence lets us republish it and it is small enough. For each other file, git ignores its folder, and this list tells you where to get the file again.

Each code comment that cites a source uses the short name in the heading of its entry.

## OSM: OpenStreetMap extracts

- Folder: `osm/`, in git, gzipped.
- Licence: [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), © OpenStreetMap contributors. Credit them wherever the model shows map data.
- Retrieved: 2026-10-15.
- Content: `buildings.json.gz` is an Overpass answer for the buildings. `map.json.gz`, `shore.json.gz` and `strips/s1–s4.json.gz` are OSM API map calls. The header of `packages/context/src/build-context.ts` gives each query.
- Use: `bun run context` turns them into `packages/context/context.json`. It reads the map calls in the order shore, s1, s2, s3, s4, map, because another order changes the output.

## 2025 set: environmental impact study PF0103

- Folder: `eia/`, not in git.
- Licence: none. The drawing sheets carry "© 2025 Santiago Calatrava LLC. All rights reserved."
- Retrieved: 2026-10-19.
- Origin: the public consultation [Quadruplicação da Linha de Cintura e Modernização da Linha do Norte](https://participa.pt/pt/consulta/modernizacao-linha-de-cinturalinha-do-norte), held from 2026-10-15 to 2026-11-25. Infraestruturas de Portugal is the proponent. The consultation page links each file on `siliamb.apambiente.pt`.
- Content:
  - `anexo-9.1-c/` holds all 112 sheets of the 2025 drawing set (Anexo 9.1 C, folder `C_EO_VFT/EO`), and `anexo-9.1-c/text/` holds a text extract of each sheet. The zip of the annex takes 428 MB, so the folder keeps only the sheets.
  - The 97 architecture sheets (ARQ) are the A, C and D series. A050–A130 are plans per level, A200–A210 are sections and A300 holds the elevations, all at 1:1000. C000–C002 are perspectives. C060–C080 and C100–C130 are long sections with plans of each level, at 1:500. C220–C223 are sections at 1:250. C221 and C222 add the long section on axis M, and C223 is the long section on axis J. C222 and C223 show the alternative structure of the extension.
  - C240–C245 are sections of the north and south abutments at 1:100 and 1:200. C280–C286 are plans and sections of the transition viaduct (VFT). C290 is the plan and a cross-section of the track bed.
  - The D series shows the work as demolition and new construction ("vermelhos e amarelos"). D050–D122 are plans per level and zone at 1:500. D130–D133 are the roof plans of zones A to D at +43.50. D280–D295 are long sections at 1:500, and D290 holds sections on axis 03. D301–D348 are plans and sections of zone A at 1:250.
  - The 15 structure sheets (EST) E005–E075 show the foundations, the abutments and the limits of the Metro tunnel at 1:250.
  - `anexo-9.1-a/` holds Anexo 9.1 A, the drawings of the quadruplication of the Linha de Cintura and the modernisation of the Linha do Norte (`ANEXO_9_1_A.zip`, 189 MB). The consultation publishes its folder `01_VIA_TERRAPLENAGEM` as a separate zip (`01_VIA_TERRAPLENAGEM.zip`, 22 MB). Its 15 sheets 008–022 are plans and long profiles of the fast up track (VAR) at 1:1000, from km 7+200 on the Linha de Cintura to km 14+500 on the Linha do Norte. Sheets 019 and 020 cover the station. `anexo-9.1-a/text/` holds the text extracts, but most sheets have their text as outlines.
  - `anexo-2/` holds Anexo 2, the geotechnical survey (`PF0103_PE_10_01_06_AT_00_Anexo_02.pdf`, 412 MB).
  - `anexo-9.3.pdf` describes the construction phases A to G of the new bridge.
  - `relatorio-sintese/` holds Part A of the main report (Relatório Síntese, `PF0103_PE_10_01_02_00_RS_A_02.pdf`) and text extracts of Parts A and B.
  - `indice-anexos.pdf` and `indice-desenhos.pdf` list all annexes and drawings.
- Use of sheets 019 and 020 of Anexo 9.1 A:
  - The grid crosses of each sheet mark PT-TM06 every 100 m. An affine fit to them has a largest residual of 1.2 cm.
  - The sheets draw each project track as a red ribbon, and VAR with a yellow core. The trace takes the middle of each ribbon every metre along s, in the plan frame.
  - VDR (L VII) has no red line through the station, so it follows the existing rails, drawn in blue.
  - Where two ribbons overlap at a turnout, the trace cannot part them. There a curve tangent to both lines joins them.
  - The traced tracks lie within 0.25 m of the station grid at s = ±150. `packages/model/src/approach-tracks.json` holds them.
  - The hectometre posts H1, H5 and H6 tie the chainage of the long profile to s within 1 m. `RAIL_PROFILE` in `packages/model/src/dimensions.ts` holds the profile.

## RECAPE 2011: conformity report of the earlier design

- Folder: `recape-2011/`, not in git.
- Licence: none stated.
- Retrieved: 2026-10-19 from [siaia.apambiente.pt](https://siaia.apambiente.pt/AIADOC/AIA1939/RNT1939.pdf).
- Content: `RNT1939.pdf`, Tomo 1 (executive summary) of the environmental conformity report for "Ampliação da Estação do Oriente e sua adaptação à Alta Velocidade", February 2011. RAVE commissioned that design from Calatrava in 2008. The model does not use it.

## Images: copies from the 2025 set

- Folder: `images/`, not in git.
- Licence: as for the 2025 set.
- Origin: the 2025 set. The table gives the document and the sheet or figure of each image.

| File | Document | Sheet or figure |
| --- | --- | --- |
| `HUrMnWcXQAAQQNS.jpeg` | Anexo 9.1 C | sheet C220, sections on axes 08, 00 and 01, 1:250 |
| `HUsuawuXwAA-8Qy.png` | Anexo 9.1 C | sheet C220, section 00, enlarged |
| `HUrMnAdWoAAHk86.jpeg` | Anexo 9.1 C | sheet C060, long section on axis M and plan of level −4, 1:500 |
| `HUrMmpsWAAA8jHQ.jpeg` | Anexo 9.1 C | sheet A300, east elevation and west elevation 1, 1:1000 |
| `HUszD_sXAAAPmeZ.jpeg` | Anexo 9.3 | Figura 11, p. 14 |
| `HUrQNaAXgAAPKYG.jpeg` | Relatório Síntese, Part A | Figura 3.86, top, p. 137 |
| `HUrDe6NWYAAmKhx.jpeg` | Relatório Síntese, Part A | Figura 3.87, top, p. 138 |
| `HUrDfObWMAExZYH.jpeg` | Relatório Síntese, Part A | Figura 3.87, bottom, p. 138 |

## TML guide: station wayfinding guide

- Folder: `guide/`, not in git.
- Licence: none stated, © TML and APD.
- Retrieved: 2026-10-16 from [apd.org.pt](https://www.apd.org.pt/wp-content/uploads/2026/03/Brochura-Braille-Estacao-do-Oriente_v8.pdf).
- Content: the guide for blind and low-vision passengers, November 2025, and a text extract of it. It describes the seven floors of the station.

## LiDAR: DGT survey of 2024

- Folder: `lidar/`, not in git. The eight GeoTIFF tiles take 91 MB.
- Licence: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), © Direção-Geral do Território. The dados.gov.pt API and the STAC metadata of the collections MDS-50cm and MDT-50cm both state it.
- Retrieved: 2026-10-19.
- Origin: the dataset [Dados LiDAR de Portugal Continental](https://dados.gov.pt/pt/datasets/dados-lidar-de-portugal-continental/). Downloads from `cdd.dgterritorio.gov.pt` need a free account, and each link works only once. To find tiles without an account, query the public STAC index: `https://dgt-be.a.incd.pt:8081/collections/MDS-50cm/items?bbox=…` (or `MDT-50cm`).
- Content: the surface model (MDS) and the terrain model (MDT) at 50 cm, tiles 115200, 115201, 116200 and 116201, as `MDS-50cm-<tile>-07-2024_v01.tif` and `MDT-50cm-<tile>-07-2024_v01.tif`. The rasters use PT-TM06/ETRS89 (EPSG:3763), from their GeoKeys. A secondary source (the GMT.jl DGT LiDAR tutorial) gives the Cascais vertical datum.
- Use: `bun run context` samples the terrain model every 4 m over the square for the ground. It puts each building on the lowest terrain inside its outline, and its top at the 70th percentile of the surface model inside it. Where an OSM `height` tag exists, the top is that height above the ground. The [3D BAG](https://docs.3dbag.nl/en/schema/layers/) uses the same percentile for its LoD1.2 blocks. Both models read 0 over the Tagus and its docks, so the ground there is water and buildings there get no measured height. The surface model also gives the curved profiles of the bus terminal canopies and the east entrance vault.

## Web pages

The model cites these pages. We keep no copies of them.

- [ECO, 2024-02-16](https://eco.sapo.pt/2024/02/16/projeto-de-renovacao-da-gare-do-oriente-para-a-alta-velocidade-vai-custar-85-milhoes/): Infraestruturas de Portugal awards the design to Santiago Calatrava's office.
- [Betar](https://www.betar.pt/en/project/pedestrian-overpasses-at-gare-do-oriente/): the repair of the footbridges to the Vasco da Gama centre, 87 m long.
- [Público, 2017-10-12](https://www.publico.pt/2017/10/12/local/noticia/passadico-pedonal-entre-a-gare-do-oriente-e-o-vasco-da-gama-esta-ha-19-anos-encerrado-1788452) and [Lisboa para Pessoas, 2022-06-30](https://lisboaparapessoas.pt/2022/06/30/passadicos-gare-do-oriente-reparacao-ip/): the history of the footbridges.
- [calatrava.com](https://calatrava.com/projects/oriente-station-lisboa.html): the 1998 station.
- [Imaginoso](https://imaginoso.com/portugal/lisbon/lisbon-oriente-station-bus-terminal): photographs of the steel supports and glazing over the bus bays.
- [Wikipedia: Gare do Oriente](https://en.wikipedia.org/wiki/Gare_do_Oriente): the 309 m length of the 1998 platforms.

We read these pages too, but the model cites none of them:

- [Renascença, 2026-10-16](https://rr.pt/noticia/amp/economia/2026/10/16/gare-do-oriente-ganha-arco-de-50-metros-de-altura-veja-as-imagens-das-novas-estacoes-de-lisboa/489374/): renders of the new stations of Lisbon, with the arch of the Gare do Oriente.
- [Railway Gazette, 2026-10-14](https://www.railwaygazette.com/portugal/2026/10/14/portugal-begins-construction-of-its-first-high-speed-line/): the start of construction of the Lisbon–Porto high-speed line.
- [Wikipedia: Estação Oriente](https://pt.wikipedia.org/wiki/Esta%C3%A7%C3%A3o_Oriente): the station in Portuguese.
- [Telpark](https://www.telpark.com/pt/cidades/lisboa/parque-estacao-ferroviaria-gare-oriente/), [Placegar](https://placegar.com/en/park/gare-do-oriente/) and [Mapcarta](https://mapcarta.com/W823305743): the car park on floor −1, OSM way 823305743.
