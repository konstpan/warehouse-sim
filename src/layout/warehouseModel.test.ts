import { describe, expect, it } from 'vitest'
import { defaultLayout } from '@/config/defaultLayout'
import { buildRackBlock, buildWarehouseModel } from './warehouseModel'

describe('buildRackBlock', () => {
  const spec = defaultLayout.rackSpec
  const block = { id: 'T', minX: 0, minZ: 0, bayCount: 4, rowPairs: 3 }
  const { rows, aisles } = buildRackBlock(block, spec, 0)

  it('creates back-to-back row pairs with an aisle on each side', () => {
    expect(rows).toHaveLength(6)
    expect(aisles).toHaveLength(4)
  })

  it('serves every row from an adjacent aisle', () => {
    for (const row of rows) {
      const gap = Math.abs(row.aisleX - row.x)
      expect(gap).toBeCloseTo(spec.rackDepth / 2 + spec.aisleWidth / 2)
      expect(Math.sign(row.aisleX - row.x)).toBe(row.aisleSide)
      expect(aisles.some((a) => Math.abs(a.x - row.aisleX) < 1e-9)).toBe(true)
    }
  })
})

describe('buildWarehouseModel', () => {
  const model = buildWarehouseModel(defaultLayout)
  const spec = defaultLayout.rackSpec

  it('derives one slot per row, bay, level and pallet position', () => {
    const expected = defaultLayout.rackBlocks.reduce(
      (n, b) => n + b.rowPairs * 2 * b.bayCount * spec.levels * spec.palletsPerBay,
      0,
    )
    expect(model.slots).toHaveLength(expected)
    expect(new Set(model.slots.map((s) => s.code)).size).toBe(expected)
  })

  it('keeps racking inside the building and clear of the main aisle', () => {
    const halfL = defaultLayout.building.length / 2
    const halfW = defaultLayout.building.width / 2
    for (const row of model.rows) {
      expect(Math.abs(row.x)).toBeLessThan(halfL)
      expect(row.minZ).toBeGreaterThan(-halfW)
      expect(row.maxZ).toBeLessThan(defaultLayout.mainAisleZ)
    }
  })

  it('creates a staging lane in front of every dock door', () => {
    expect(model.doors).toHaveLength(defaultLayout.docks.doors.length)
    for (const door of model.doors) {
      expect(door.laneCells).toHaveLength(defaultLayout.docks.laneColumns * defaultLayout.docks.laneDepth)
      for (const cell of door.laneCells) expect(cell.z).toBeGreaterThan(defaultLayout.mainAisleZ)
    }
  })
})
