import type { Pose, Vec2 } from './geometry'
import type { DockDirection } from './layout'

export type EntityKind = 'forklift' | 'truck' | 'worker' | 'trailer'

export type ServiceLevel = 'express' | 'standard' | 'economy'

/** A path through the warehouse with precomputed cumulative lengths. */
export interface Route {
  points: Vec2[]
  cumulative: number[]
  length: number
}

/** Something an entity is doing over a closed time interval. Poses are derived analytically from it. */
export type Activity =
  | { kind: 'wait'; start: number; end: number; pose: Pose }
  | { kind: 'turn'; start: number; end: number; pose: Pose; toHeading: number }
  | {
      kind: 'travel'
      start: number
      end: number
      route: Route
      maxSpeed: number
      acceleration: number
      reverse: boolean
    }
  | { kind: 'lift'; start: number; end: number; pose: Pose; fromHeight: number; toHeight: number }

export type ForkliftStatus = 'idle' | 'parking' | 'putaway' | 'picking'

export interface ForkliftState {
  id: string
  kind: 'forklift'
  label: string
  status: ForkliftStatus
  carrying: ServiceLevel | 'inbound' | null
  activity: Activity
  tasksCompleted: number
  travelSeconds: number
  handlingSeconds: number
  idleSeconds: number
  distanceMetres: number
}

export type TruckStatus = 'arriving' | 'docking' | 'docked' | 'departing'

export interface TruckState {
  id: string
  kind: 'truck'
  label: string
  direction: DockDirection
  doorId: string
  status: TruckStatus
  serviceLevel: ServiceLevel
  /** Pallets carried in (inbound) or ordered (outbound). */
  palletTarget: number
  /** Pallets unloaded (inbound) or loaded (outbound). */
  palletsDone: number
  arrivedAt: number
  dockedAt: number | null
  activity: Activity
}

export type WorkerStatus = 'packing' | 'walking'

export interface WorkerState {
  id: string
  kind: 'worker'
  label: string
  status: WorkerStatus
  stationIndex: number
  activity: Activity
}

export interface TrailerState {
  id: string
  kind: 'trailer'
  label: string
  pose: Pose
}

export type MovingEntity = ForkliftState | TruckState | WorkerState

export interface RackSlotState {
  occupied: boolean
  reserved: boolean
}

export interface DoorState {
  id: string
  direction: DockDirection
  truckId: string | null
  /** Pallets currently on the floor staging lane. */
  lanePallets: number
  /** Service level of the pallets on the lane (outbound). */
  laneServiceLevel: ServiceLevel
  /** Forklift pickups (inbound) or drops (outbound) already committed. */
  pendingForklift: number
  /** Next time the dock crew moves a pallet between trailer and lane. */
  nextCrewTime: number
}

export interface SimulationCounters {
  palletsReceived: number
  palletsShipped: number
  putaways: number
  picks: number
  trucksCompleted: number
  trucksArrived: number
}
