import { describe, expect, it } from 'vitest'
import { defaultLayout } from '@/config/defaultLayout'
import { buildWarehouseModel } from '@/layout/warehouseModel'
import { createRoute } from '@/simulation/motion'
import type { ForkliftState } from '@/domain/entities'
import { TrafficHeatmap } from './traffic'

describe('TrafficHeatmap', () => {
  const model = buildWarehouseModel(defaultLayout)
  const forklift = { kind: 'forklift' } as ForkliftState

  it('accumulates density along forklift routes', () => {
    const heatmap = new TrafficHeatmap(model, 2)
    const route = createRoute([{ x: 0, z: 0 }, { x: 10, z: 0 }])
    heatmap.onTravel(forklift, route)
    heatmap.onTravel(forklift, route)
    expect(heatmap.intensity(heatmap.cellIndex(5, 0)!)).toBe(1)
    expect(heatmap.intensity(heatmap.cellIndex(5, 10)!)).toBe(0)
  })

  it('ignores positions outside the building', () => {
    expect(new TrafficHeatmap(model).cellIndex(500, 0)).toBeNull()
  })
})
