# Sources

This folder holds every file that the model uses as a source. Git keeps a file only when its licence lets us republish it and it is small enough. For each other file, git ignores its folder, and this list tells you where to get the file again.

Each code comment that cites a source uses the short name in the heading of its entry.

## OSM: OpenStreetMap extracts

- Folder: `osm/`, in git, gzipped.
- Licence: [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), © OpenStreetMap contributors. Credit them wherever the model shows map data.
- Retrieved: 2026-10-15.
- Content: `buildings.json.gz` is an Overpass answer for the buildings. `map.json.gz`, `shore.json.gz` and `strips/s1–s4.json.gz` are OSM API map calls. The header of `scripts/build-context.ts` gives each query.
- Use: `bun run context` turns them into `src/data/context.json`. It reads the map calls in the order shore, s1, s2, s3, s4, map, because another order changes the output.

## Published images

- Folder: `images/`, ignored by git.
- Licence: none stated. The images belong to their authors.
- Retrieved: 2026-10-15. The user supplied them.
- History: commits up to 7c57ba3 hold them in `assets/`. `git show c7967d3:assets/<file>` gets a copy.
- Content: the first images of the project. They are three cross-sections at 1:250, a long section at 1:500 with the level −4 plan, both elevations at 1:1000, an axonometric and an aerial render.

## 2025 set: environmental impact study PF0103

- Folder: `eia/`, ignored by git.
- Licence: none. The drawing sheets carry "© 2025 Santiago Calatrava LLC. All rights reserved."
- Retrieved: 2026-10-19.
- Origin: the public consultation [Quadruplicação da Linha de Cintura e Modernização da Linha do Norte](https://participa.pt/pt/consulta/modernizacao-linha-de-cinturalinha-do-norte), open from 2026-10-15 to 2026-11-25. The consultation page links each file on `siliamb.apambiente.pt`.
- Content:
  - `anexo-9.1-c/` holds sheets of the 2025 drawing set (Anexo 9.1 C, folder `C_EO_VFT/EO`). A050–A130 are plans per level and A200–A210 are sections, all at 1:1000. C060–C080 are the long section on axis M with the plans of levels −4, −3 and −2, at 1:500.
  - `anexo-9.3.pdf` describes the construction phases A to G of the new bridge.
  - `relatorio-sintese/` holds text that we extracted from the main report (Relatório Síntese).
  - `indice-anexos.pdf` and `indice-desenhos.pdf` list all annexes and drawings.

## TML guide: station wayfinding guide

- Folder: `guide/`, ignored by git.
- Licence: none stated, © TML and APD.
- Retrieved: 2026-10-16 from [apd.org.pt](https://www.apd.org.pt/wp-content/uploads/2026/03/Brochura-Braille-Estacao-do-Oriente_v8.pdf).
- Content: the guide for blind and low-vision passengers, November 2025, and a text extract of it. It describes the seven floors of the station.

## LiDAR: DGT survey of 2024

- Folder: `lidar/`, ignored by git. The eight GeoTIFF tiles take 91 MB.
- Licence: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), © Direção-Geral do Território. The dados.gov.pt API and the STAC metadata of the collections MDS-50cm and MDT-50cm both state it.
- Retrieved: 2026-10-19.
- Origin: the dataset [Dados LiDAR de Portugal Continental](https://dados.gov.pt/pt/datasets/dados-lidar-de-portugal-continental/). Downloads from `cdd.dgterritorio.gov.pt` need a free account, and each link works only once. To find tiles without an account, query the public STAC index: `https://dgt-be.a.incd.pt:8081/collections/MDS-50cm/items?bbox=…` (or `MDT-50cm`).
- Content: the surface model (MDS) and the terrain model (MDT) at 50 cm, tiles 115200, 115201, 116200 and 116201, as `MDS-50cm-<tile>-07-2024_v01.tif` and `MDT-50cm-<tile>-07-2024_v01.tif`. The rasters use PT-TM06/ETRS89 (EPSG:3763), from their GeoKeys. A secondary source (the GMT.jl DGT LiDAR tutorial) gives the Cascais vertical datum.
- Use: `bun run context` gives each building without a `height` or `building:levels` tag in OSM the 70th percentile of surface minus terrain inside its outline. The [3D BAG](https://docs.3dbag.nl/en/schema/layers/) uses the same rule for its LoD1.2 blocks. Both models read 0 over the Tagus and its docks, so buildings there get no measured height.

## Web pages

The model cites these pages. We keep no copies of them.

- [ECO, 2024-02-16](https://eco.sapo.pt/2024/02/16/projeto-de-renovacao-da-gare-do-oriente-para-a-alta-velocidade-vai-custar-85-milhoes/): Infraestruturas de Portugal awards the design to Santiago Calatrava's office.
- [Betar](https://www.betar.pt/en/project/pedestrian-overpasses-at-gare-do-oriente/): the repair of the footbridges to the Vasco da Gama centre, 87 m long.
- [Público, 2017-10-12](https://www.publico.pt/2017/10/12/local/noticia/passadico-pedonal-entre-a-gare-do-oriente-e-o-vasco-da-gama-esta-ha-19-anos-encerrado-1788452) and [Lisboa para Pessoas, 2022-06-30](https://lisboaparapessoas.pt/2022/06/30/passadicos-gare-do-oriente-reparacao-ip/): the history of the footbridges.
- [calatrava.com](https://calatrava.com/projects/oriente-station-lisboa.html): the 1998 station.
