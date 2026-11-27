export interface MotionProfile {
  maxSpeed: number
  acceleration: number
}

export interface SimulationConfig {
  seed: number
  /** Seconds since midnight. */
  shiftStart: number
  shiftEnd: number
  forkliftCount: number
  workerCount: number
  /** Fraction of rack slots holding a pallet at shift start. */
  initialOccupancy: number
  inboundMeanInterval: number
  outboundMeanInterval: number
  palletsPerTruck: [number, number]
  crewSecondsPerPallet: number
  forkliftEmpty: MotionProfile
  forkliftLoaded: MotionProfile
  forkliftTurnRate: number
  forkHandlingSeconds: number
  liftSpeed: number
  idlePollSeconds: number
  workerWalk: MotionProfile
  workerTurnRate: number
  truckForward: MotionProfile
  truckReverse: MotionProfile
  dockingRadius: number
  departureRadius: number
}

const HOUR = 3600

export const defaultSimulationConfig: SimulationConfig = {
  seed: 20261127,
  shiftStart: 6 * HOUR,
  shiftEnd: 18 * HOUR,
  forkliftCount: 18,
  workerCount: 16,
  initialOccupancy: 0.78,
  inboundMeanInterval: 4.5 * 60,
  outboundMeanInterval: 3.2 * 60,
  palletsPerTruck: [12, 16],
  crewSecondsPerPallet: 65,
  forkliftEmpty: { maxSpeed: 3.6, acceleration: 1.1 },
  forkliftLoaded: { maxSpeed: 2.8, acceleration: 0.8 },
  forkliftTurnRate: 1.6,
  forkHandlingSeconds: 6,
  liftSpeed: 0.5,
  idlePollSeconds: 12,
  workerWalk: { maxSpeed: 1.3, acceleration: 1.5 },
  workerTurnRate: 3.5,
  truckForward: { maxSpeed: 7, acceleration: 0.9 },
  truckReverse: { maxSpeed: 1.8, acceleration: 0.4 },
  dockingRadius: 16,
  departureRadius: 26,
}
