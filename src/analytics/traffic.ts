import type { MovingEntity, Route } from '@/domain/entities'
import type { WarehouseModel } from '@/layout/warehouseModel'
import { poseAlongRoute } from '@/simulation/motion'
import type { SimulationListener } from '@/simulation/engine'

/** Accumulates forklift travel density on a floor grid. */
export class TrafficHeatmap implements SimulationListener {
  readonly cellSize: number
  readonly columns: number
  readonly rows: number
  readonly minX: number
  readonly minZ: number
  readonly counts: Float32Array
  max = 0
  version = 0

  constructor(model: WarehouseModel, cellSize = 2) {
    const { length, width } = model.layout.building
    this.cellSize = cellSize
    this.minX = -length / 2
    this.minZ = -width / 2
    this.columns = Math.ceil(length / cellSize)
    this.rows = Math.ceil(width / cellSize)
    this.counts = new Float32Array(this.columns * this.rows)
  }

  onTravel(entity: MovingEntity, route: Route): void {
    if (entity.kind !== 'forklift') return
    const step = this.cellSize / 2
    for (let s = 0; s <= route.length; s += step) {
      const p = poseAlongRoute(route, s)
      const cell = this.cellIndex(p.x, p.z)
      if (cell === null) continue
      const value = (this.counts[cell] ?? 0) + 1
      this.counts[cell] = value
      if (value > this.max) this.max = value
    }
    this.version++
  }

  cellIndex(x: number, z: number): number | null {
    const c = Math.floor((x - this.minX) / this.cellSize)
    const r = Math.floor((z - this.minZ) / this.cellSize)
    if (c < 0 || r < 0 || c >= this.columns || r >= this.rows) return null
    return r * this.columns + c
  }

  /** Density in [0, 1] relative to the busiest cell. */
  intensity(cell: number): number {
    return this.max > 0 ? (this.counts[cell] ?? 0) / this.max : 0
  }
}
