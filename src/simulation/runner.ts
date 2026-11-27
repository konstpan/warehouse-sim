import { TrafficHeatmap } from '@/analytics/traffic'
import type { WarehouseModel } from '@/layout/warehouseModel'
import type { SimulationConfig } from './config'
import { SimulationEngine } from './engine'

export interface SimulationSession {
  engine: SimulationEngine
  traffic: TrafficHeatmap
}

export function createSimulationSession(model: WarehouseModel, config: Partial<SimulationConfig> = {}): SimulationSession {
  const traffic = new TrafficHeatmap(model)
  const engine = new SimulationEngine(model, config, [traffic])
  return { engine, traffic }
}

/**
 * Drives a simulation session from wall-clock time. Simulation time advances by
 * `realSeconds * speed` and is independent of how often `tick` is called.
 * Runtime-agnostic: can be driven by requestAnimationFrame, timers or a server loop.
 */
export class SimulationRunner {
  session: SimulationSession
  playing = false
  speed = 6
  private readonly create: () => SimulationSession

  constructor(create: () => SimulationSession) {
    this.create = create
    this.session = create()
  }

  get engine(): SimulationEngine {
    return this.session.engine
  }

  get shiftStart(): number {
    return this.engine.config.shiftStart
  }

  get shiftEnd(): number {
    return this.engine.config.shiftEnd
  }

  tick(realSeconds: number): void {
    if (!this.playing) return
    // Clamp long frame gaps (e.g. a background tab) so we never jump hours at once.
    const step = Math.min(realSeconds, 0.25) * this.speed
    const target = Math.min(this.engine.time + step, this.shiftEnd)
    this.engine.advanceTo(target)
    if (target >= this.shiftEnd) this.playing = false
  }

  /** Jumps to any time in the shift. Seeking backwards replays deterministically from the start. */
  seek(time: number): void {
    const target = Math.min(Math.max(time, this.shiftStart), this.shiftEnd)
    if (target < this.engine.time) this.session = this.create()
    this.engine.advanceTo(target)
  }

  reset(): void {
    this.session = this.create()
  }
}
