import { create } from 'zustand'
import { defaultLayout } from '@/config/defaultLayout'
import { buildWarehouseModel, type WarehouseModel } from '@/layout/warehouseModel'
import { computeKpis, summariseDocks, type DockSummary, type WarehouseKpis } from '@/analytics/kpis'
import { createSimulationSession, SimulationRunner } from '@/simulation/runner'

export type OverlayMode = 'none' | 'zones' | 'traffic'
export type ViewPreset = 'overview' | 'storage' | 'shipping' | 'receiving' | 'yard'
export type Selection = { kind: 'entity'; id: string } | { kind: 'slot'; index: number } | { kind: 'door'; id: string }

export const SPEED_OPTIONS = [1, 6, 60, 240] as const

/** Low-frequency view of simulation state for React UI. The 3D scene reads the engine directly every frame. */
export interface SimulationSnapshot {
  time: number
  kpis: WarehouseKpis
  docks: DockSummary[]
  truckIds: string[]
  entitiesVersion: number
}

interface SimulationStore {
  model: WarehouseModel
  runner: SimulationRunner
  playing: boolean
  speed: number
  snapshot: SimulationSnapshot
  selection: Selection | null
  overlay: OverlayMode
  view: ViewPreset
  /** Increments whenever the camera should fly to the current view preset. */
  viewRequest: number
  togglePlaying: () => void
  setSpeed: (speed: number) => void
  seek: (time: number) => void
  restart: () => void
  select: (selection: Selection | null) => void
  setOverlay: (overlay: OverlayMode) => void
  setView: (view: ViewPreset) => void
  refreshSnapshot: () => void
}

function takeSnapshot(runner: SimulationRunner): SimulationSnapshot {
  const engine = runner.engine
  return {
    time: engine.time,
    kpis: computeKpis(engine),
    docks: summariseDocks(engine),
    truckIds: engine.trucks.map((t) => t.id),
    entitiesVersion: engine.entitiesVersion,
  }
}

const model = buildWarehouseModel(defaultLayout)
const runner = new SimulationRunner(() => createSimulationSession(model))
runner.seek(runner.shiftStart + 3.5 * 3600)
runner.speed = 6

export const useSimulationStore = create<SimulationStore>((set, get) => ({
  model,
  runner,
  playing: false,
  speed: runner.speed,
  snapshot: takeSnapshot(runner),
  selection: null,
  overlay: 'none',
  view: 'overview',
  viewRequest: 0,
  togglePlaying: () => {
    const { runner } = get()
    if (!runner.playing && runner.engine.time >= runner.shiftEnd) runner.reset()
    runner.playing = !runner.playing
    set({ playing: runner.playing, snapshot: takeSnapshot(runner) })
  },
  setSpeed: (speed) => {
    get().runner.speed = speed
    set({ speed })
  },
  seek: (time) => {
    const { runner } = get()
    runner.seek(time)
    set({ snapshot: takeSnapshot(runner) })
  },
  restart: () => {
    const { runner } = get()
    runner.reset()
    set({ snapshot: takeSnapshot(runner), selection: null })
  },
  select: (selection) => set({ selection }),
  setOverlay: (overlay) => set({ overlay }),
  setView: (view) => set((s) => ({ view, viewRequest: s.viewRequest + 1 })),
  refreshSnapshot: () => {
    const { runner, selection } = get()
    const snapshot = takeSnapshot(runner)
    // Drop selections of entities that left the simulation (e.g. departed trucks).
    const stale = selection?.kind === 'entity' && !runner.engine.findEntity(selection.id)
    set({ snapshot, playing: runner.playing, ...(stale ? { selection: null } : {}) })
  },
}))

if (import.meta.env.DEV) {
  // Debug handle for inspecting simulation state from the browser console.
  ;(globalThis as { __warehouse?: typeof useSimulationStore }).__warehouse = useSimulationStore
}
