import { level, metres } from './format'
import {
  ARCH_CROWN_TOP,
  ARCH_HALF_SPAN,
  ARCH_RIB_DEPTH,
  ARCH_RIB_WIDTH_CROWN,
  ARCH_RIB_WIDTH_SPRING,
  CONCOURSE,
  EXISTING_TREE_RANGE,
  FOOTBRIDGE_ARCH_RISE,
  FOOTBRIDGE_LENGTH,
  MODULE,
  NEW_TREE_RANGE,
  PLATFORM,
  PLATFORM_WIDTH,
  ROOF_LOW,
  ROOF_TOP,
  ROWS,
  TRACK_OFFSET
} from './model/dimensions'
import { isNewRow, roofEnd } from './model/layout'
import { tracks } from './scene/deck'

const existingTrees = 2 * EXISTING_TREE_RANGE + 1
const newTrees = 2 * NEW_TREE_RANGE + 1
const existingRows = ROWS.filter((r) => !isNewRow(r)).length
const newTracks = tracks().filter((t) => t.isNew).length

const DIMENSION_ROWS: [element: string, value: string, source: string][] = [
  ['Tree grid', `${metres(MODULE)} m square`, 'Axis spacings on all drawings'],
  ['Platform level', level(PLATFORM), 'Level marks'],
  ['Roof corners', level(ROOF_TOP), 'Level marks'],
  [
    'Roof low point at each trunk',
    level(ROOF_LOW),
    'Section 00 and long section'
  ],
  ['Arch span', `${metres(2 * ARCH_HALF_SPAN)} m`, 'Axes 01 to 08'],
  [
    'Arch crown',
    level(ARCH_CROWN_TOP),
    '2025 drawings, long sections C120 and C221'
  ],
  [
    'Arch ribs',
    `${metres(ARCH_RIB_DEPTH, 1)} m deep, ${metres(ARCH_RIB_WIDTH_SPRING, 1)} to ${metres(ARCH_RIB_WIDTH_CROWN, 1)} m wide`,
    '2025 drawings, sheets C120 and C220'
  ],
  [
    '1998 roof',
    `${existingRows} rows of ${existingTrees} trees, ${metres(2 * roofEnd('Q'))} m long`,
    '2025 drawings, roof plan A130'
  ],
  [
    'New rows O and P',
    `${newTrees} trees each, ${metres(2 * roofEnd('O'))} m long`,
    '2025 drawings, roof plan A130'
  ],
  [
    'Island platforms',
    `${metres(PLATFORM_WIDTH, 1)} m wide, tracks ${metres(TRACK_OFFSET)} m off centre`,
    'OpenStreetMap'
  ],
  [
    'Tracks',
    `${tracks().length - newTracks} existing, ${newTracks} new`,
    'Section 00 and the 2024 IP brief'
  ],
  [
    'Footbridges to the Vasco da Gama centre',
    `2 × ${metres(FOOTBRIDGE_LENGTH, 0)} m at ${level(CONCOURSE)}, arch ${metres(FOOTBRIDGE_ARCH_RISE, 1)} m above the walkway`,
    '2025 drawings, sheets A110 and A210'
  ]
]

export const fillDimensionTable = (body: HTMLTableSectionElement): void => {
  for (const [element, value, source] of DIMENSION_ROWS) {
    const row = body.insertRow()
    const th = document.createElement('th')
    th.scope = 'row'
    th.textContent = element
    row.append(th)
    row.insertCell().textContent = value
    row.insertCell().textContent = source
  }
}
