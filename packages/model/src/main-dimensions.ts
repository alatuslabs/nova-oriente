import {
  ARCH_CROWN_TOP,
  ARCH_HALF_SPAN,
  ARCH_RIB_DEPTH,
  ARCH_RIB_WIDTH_CROWN,
  ARCH_RIB_WIDTH_SPRING,
  EXISTING_COLUMN_RANGE,
  MODULE,
  NEW_COLUMN_RANGE,
  PLATFORM,
  PLATFORM_WIDTH,
  ROOF_LOW,
  ROOF_TOP,
  ROWS,
  TRACK_OFFSET
} from './dimensions'
import { level, metres } from './format'
import { isNewRow, roofEnd, tracks } from './layout'
import type { Locale } from './locale'

const existingColumns = 2 * EXISTING_COLUMN_RANGE + 1
const newColumns = 2 * NEW_COLUMN_RANGE + 1
const existingRows = ROWS.filter((r) => !isNewRow(r)).length
const newTracks = tracks().filter((t) => t.isNew).length
const existingTracks = tracks().length - newTracks

type DimensionRow = [element: string, value: string, source: string]
type Metres = (n: number, digits?: number) => string
type Level = (z: number) => string

const TABLES: Record<Locale, (m: Metres, l: Level) => DimensionRow[]> = {
  en: (m, l) => [
    ['Column grid', `${m(MODULE)} m square`, 'Axis spacings on every sheet'],
    ['Platform level', l(PLATFORM), 'Level marks'],
    ['Roof corners', l(ROOF_TOP), 'Level marks'],
    [
      'Roof low point at each column',
      l(ROOF_LOW),
      'Section 00 and the long section on axis M'
    ],
    ['Arch span', `${m(2 * ARCH_HALF_SPAN)} m`, 'Axes 01 and 08, sheet A200'],
    ['Arch crown', l(ARCH_CROWN_TOP), 'Long sections C120 and C221'],
    [
      'Arch ribs',
      `${m(ARCH_RIB_DEPTH, 1)} m deep, ${m(ARCH_RIB_WIDTH_SPRING, 1)} to ${m(ARCH_RIB_WIDTH_CROWN, 1)} m wide`,
      'Sheets C120 and C220'
    ],
    [
      '1998 roof',
      `${existingRows} rows of ${existingColumns} columns, ${m(2 * roofEnd('Q'))} m long`,
      'Roof plan A130'
    ],
    [
      'New rows O and P',
      `${newColumns} columns each, ${m(2 * roofEnd('O'))} m long`,
      'Roof plan A130'
    ],
    [
      'Island platforms',
      `${m(PLATFORM_WIDTH, 1)} m wide, tracks ${m(TRACK_OFFSET)} m off centre`,
      'OpenStreetMap'
    ],
    [
      'Tracks',
      `${existingTracks} existing, ${newTracks} new`,
      'Section 00 and the 2024 brief of Infraestruturas de Portugal'
    ]
  ],
  pt: (m, l) => [
    [
      'Malha dos pilares',
      `quadrados de ${m(MODULE)} m de lado`,
      'Distâncias entre eixos em todas as folhas'
    ],
    ['Cota dos cais', l(PLATFORM), 'Cotas altimétricas'],
    ['Cantos da cobertura', l(ROOF_TOP), 'Cotas altimétricas'],
    [
      'Ponto mais baixo da cobertura junto a cada pilar',
      l(ROOF_LOW),
      'Corte 00 e corte longitudinal pelo eixo M'
    ],
    ['Vão do arco', `${m(2 * ARCH_HALF_SPAN)} m`, 'Eixos 01 e 08, folha A200'],
    ['Fecho do arco', l(ARCH_CROWN_TOP), 'Cortes longitudinais C120 e C221'],
    [
      'Nervuras do arco',
      `${m(ARCH_RIB_DEPTH, 1)} m de altura, ${m(ARCH_RIB_WIDTH_SPRING, 1)} a ${m(ARCH_RIB_WIDTH_CROWN, 1)} m de largura`,
      'Folhas C120 e C220'
    ],
    [
      'Cobertura de 1998',
      `${existingRows} filas de ${existingColumns} pilares, ${m(2 * roofEnd('Q'))} m de comprimento`,
      'Planta de cobertura A130'
    ],
    [
      'Novas filas O e P',
      `${newColumns} pilares cada uma, ${m(2 * roofEnd('O'))} m de comprimento`,
      'Planta de cobertura A130'
    ],
    [
      'Cais centrais',
      `${m(PLATFORM_WIDTH, 1)} m de largura, vias a ${m(TRACK_OFFSET)} m do eixo do cais`,
      'OpenStreetMap'
    ],
    [
      'Vias',
      `${existingTracks} existentes, ${newTracks} novas`,
      'Corte 00 e caderno de encargos de 2024 da Infraestruturas de Portugal'
    ]
  ]
}

export const mainDimensions = (locale: Locale): DimensionRow[] =>
  TABLES[locale](
    (n, digits) => metres(n, locale, digits),
    (z) => level(z, locale)
  )
