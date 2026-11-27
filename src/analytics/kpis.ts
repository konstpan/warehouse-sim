import type { DockDirection } from '@/domain/layout'
import type { ServiceLevel, TruckStatus } from '@/domain/entities'
import type { SimulationEngine } from '@/simulation/engine'

export interface WarehouseKpis {
  time: number
  totalSlots: number
  occupiedSlots: number
  occupancy: number
  palletsReceived: number
  palletsShipped: number
  movesCompleted: number
  movesPerHour: number
  forkliftCount: number
  forkliftsBusy: number
  /** Share of busy forklift time spent travelling vs handling loads. */
  travelShare: number
  handleShare: number
  utilisation: number
  trucksDocked: number
  trucksInYard: number
  gateQueue: number
  trucksCompleted: number
  workersPacking: number
  workerCount: number
}

export function computeKpis(engine: SimulationEngine): WarehouseKpis {
  const occupiedSlots = engine.slots.reduce((n, s) => n + (s.occupied ? 1 : 0), 0)
  let travel = 0
  let handle = 0
  let idle = 0
  let busy = 0
  for (const forklift of engine.forklifts) {
    travel += forklift.travelSeconds
    handle += forklift.handlingSeconds
    idle += forklift.idleSeconds
    const a = forklift.activity
    const elapsed = Math.max(0, Math.min(engine.time, a.end) - a.start)
    if (a.kind === 'travel') travel += elapsed
    else if (a.kind === 'wait') idle += elapsed
    else handle += elapsed
    if (forklift.status === 'putaway' || forklift.status === 'picking') busy++
  }
  const working = travel + handle
  const elapsedHours = Math.max((engine.time - engine.config.shiftStart) / 3600, 1 / 60)
  const moves = engine.counters.putaways + engine.counters.picks

  return {
    time: engine.time,
    totalSlots: engine.slots.length,
    occupiedSlots,
    occupancy: engine.slots.length > 0 ? occupiedSlots / engine.slots.length : 0,
    palletsReceived: engine.counters.palletsReceived,
    palletsShipped: engine.counters.palletsShipped,
    movesCompleted: moves,
    movesPerHour: moves / elapsedHours,
    forkliftCount: engine.forklifts.length,
    forkliftsBusy: busy,
    travelShare: working > 0 ? travel / working : 0,
    handleShare: working > 0 ? handle / working : 0,
    utilisation: working + idle > 0 ? working / (working + idle) : 0,
    trucksDocked: engine.trucks.filter((t) => t.status === 'docked').length,
    trucksInYard: engine.trucks.filter((t) => t.status !== 'docked').length,
    gateQueue: engine.gateQueue.length,
    trucksCompleted: engine.counters.trucksCompleted,
    workersPacking: engine.workers.filter((w) => w.status === 'packing').length,
    workerCount: engine.workers.length,
  }
}

export interface DockSummary {
  doorId: string
  direction: DockDirection
  truckId: string | null
  truckLabel: string | null
  status: TruckStatus | 'free'
  serviceLevel: ServiceLevel
  palletsDone: number
  palletTarget: number
  lanePallets: number
  dwellSeconds: number
}

export function summariseDocks(engine: SimulationEngine): DockSummary[] {
  return engine.doors.map((door) => {
    const truck = engine.trucks.find((t) => t.id === door.truckId)
    return {
      doorId: door.id,
      direction: door.direction,
      truckId: truck?.id ?? null,
      truckLabel: truck?.label ?? null,
      status: truck?.status ?? 'free',
      serviceLevel: truck?.serviceLevel ?? door.laneServiceLevel,
      palletsDone: truck?.palletsDone ?? 0,
      palletTarget: truck?.palletTarget ?? 0,
      lanePallets: door.lanePallets,
      dwellSeconds: truck?.dockedAt != null ? engine.time - truck.dockedAt : 0,
    }
  })
}
