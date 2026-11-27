import type { DockDoorConfig, WarehouseLayoutConfig } from '@/domain/layout'

const OUTBOUND_DOORS = 10
const INBOUND_DOORS = 7
const DOOR_PITCH = 6.2

const doors: DockDoorConfig[] = [
  ...Array.from({ length: OUTBOUND_DOORS }, (_, i) => ({
    id: `D${String(i + 1).padStart(2, '0')}`,
    x: -36 + i * DOOR_PITCH,
    direction: 'outbound' as const,
  })),
  ...Array.from({ length: INBOUND_DOORS }, (_, i) => ({
    id: `D${String(OUTBOUND_DOORS + i + 1).padStart(2, '0')}`,
    x: 30 + i * DOOR_PITCH,
    direction: 'inbound' as const,
  })),
]

/**
 * Reference distribution-centre layout: ~13,000 m² building with selective
 * racking, bulk floor storage, a pack area and a 17-door dock face.
 */
export const defaultLayout: WarehouseLayoutConfig = {
  name: 'DC-01 Distribution Centre',
  building: { length: 144, width: 92, wallHeight: 9, columnSpacing: 12 },
  zones: [
    { id: 'storage', name: 'Storage', kind: 'storage', area: { minX: -67, minZ: -43, maxX: 33, maxZ: 19 } },
    { id: 'bulk', name: 'Bulk Storage', kind: 'bulk', area: { minX: -70, minZ: 27, maxX: -42, maxZ: 44.5 } },
    { id: 'shipping', name: 'Sortation & Ship', kind: 'shipping', area: { minX: -40, minZ: 27, maxX: 23, maxZ: 45.5 } },
    { id: 'receiving', name: 'Receiving', kind: 'receiving', area: { minX: 26, minZ: 27, maxX: 71, maxZ: 45.5 } },
    { id: 'pack', name: 'Pack', kind: 'pack', area: { minX: 38, minZ: -43, maxX: 71, maxZ: 16 } },
    { id: 'yard', name: 'Yard', kind: 'yard', area: { minX: -72, minZ: 46, maxX: 110, maxZ: 128 } },
  ],
  rackSpec: {
    bayWidth: 2.7,
    rackDepth: 1.1,
    flueGap: 0.3,
    aisleWidth: 3.4,
    levels: 5,
    levelHeight: 1.65,
    uprightHeight: 8.2,
    palletsPerBay: 2,
  },
  rackBlocks: [
    { id: 'A', minX: -66, minZ: -42, bayCount: 11, rowPairs: 16 },
    { id: 'B', minX: -66, minZ: -8.3, bayCount: 10, rowPairs: 16 },
  ],
  bulkStorage: [
    { id: 'BLK-1', origin: { x: -68, z: 29 }, lanes: 8, depth: 9, stackHeight: 2 },
    { id: 'BLK-2', origin: { x: -55, z: 29 }, lanes: 8, depth: 9, stackHeight: 2 },
  ],
  mainAisleZ: 22.5,
  docks: {
    doors,
    doorWidth: 3,
    doorHeight: 3.4,
    laneColumns: 2,
    laneDepth: 8,
    laneCellLength: 1.4,
  },
  forkliftParking: { origin: { x: 37.5, z: 19.5 }, count: 18, spacing: 1.85, heading: -Math.PI / 2 },
  packStations: { origin: { x: 44, z: -34 }, rows: 4, perRow: 5, spacingX: 5.5, spacingZ: 12 },
  yard: {
    depth: 82,
    arrivalLaneZ: 80,
    departureLaneZ: 94,
    gateX: 150,
    stalls: { origin: { x: -20, z: 108 }, count: 14, spacing: 7, heading: Math.PI * 0.62 },
    parkedTrailers: 6,
  },
}
