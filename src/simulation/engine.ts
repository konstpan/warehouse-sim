import { angleDelta, type Pose, type Vec2 } from '@/domain/geometry'
import type {
  Activity,
  DoorState,
  ForkliftState,
  MovingEntity,
  RackSlotState,
  Route,
  ServiceLevel,
  SimulationCounters,
  TrailerState,
  TruckState,
  WorkerState,
} from '@/domain/entities'
import type { DockDirection } from '@/domain/layout'
import { laneAccessPose, type DoorGeometry, type WarehouseModel } from '@/layout/warehouseModel'
import { activityEndPose, arcPoints, createRoute, roundCorners, routeStartHeading, sampleActivity, travelDuration, type ActivitySample } from './motion'
import { SeededRandom } from './random'
import { defaultSimulationConfig, type MotionProfile, type SimulationConfig } from './config'

/** Callbacks for observers such as analytics. They must not mutate engine state. */
export interface SimulationListener {
  onTravel?(entity: MovingEntity, route: Route, time: number): void
}

type Intent =
  | { kind: 'goto'; target: () => Vec2; profile: MotionProfile }
  | { kind: 'path'; points: Vec2[]; profile: MotionProfile; reverse: boolean; cornerRadius: number }
  | { kind: 'face'; heading: number }
  | { kind: 'lift'; height: number; seconds: number }
  | { kind: 'wait'; seconds: number }
  | { kind: 'action'; run: (time: number) => void }

const SERVICE_LEVELS: ServiceLevel[] = ['express', 'standard', 'economy']
const MAX_EVENTS_PER_ADVANCE = 2_000_000

/**
 * Discrete-event warehouse simulation. Entities follow analytically defined
 * activities, so state can be sampled at any time independently of frame rate,
 * and identical seeds always produce identical runs.
 */
export class SimulationEngine {
  readonly model: WarehouseModel
  readonly config: SimulationConfig
  time: number

  readonly forklifts: ForkliftState[] = []
  readonly workers: WorkerState[] = []
  trucks: TruckState[] = []
  readonly trailers: TrailerState[] = []
  readonly slots: RackSlotState[]
  /** Stack height per floor position, per bulk storage area (index = lane * depth + position). */
  readonly bulkStacks: number[][]
  readonly doors: DoorState[]
  readonly counters: SimulationCounters = {
    palletsReceived: 0,
    palletsShipped: 0,
    putaways: 0,
    picks: 0,
    trucksCompleted: 0,
    trucksArrived: 0,
  }
  /** Trucks waiting at the gate for a free door. */
  readonly gateQueue: DockDirection[] = []
  /** Incremented whenever rack slots or staging lanes change. */
  inventoryVersion = 0
  /** Incremented whenever entities are created or removed. */
  entitiesVersion = 0

  private readonly rng: SeededRandom
  private readonly queues = new Map<string, Intent[]>()
  private readonly removed = new Set<string>()
  private readonly listeners: SimulationListener[]
  private readonly nextArrival: Record<DockDirection, number>
  private readonly storageMaxZ: number
  private readonly storageMinZ: number
  private readonly crossAislesZ: number[]
  private truckSequence = 0

  constructor(model: WarehouseModel, config: Partial<SimulationConfig> = {}, listeners: SimulationListener[] = []) {
    this.model = model
    this.config = { ...defaultSimulationConfig, ...config }
    this.listeners = listeners
    this.rng = new SeededRandom(this.config.seed)
    this.time = this.config.shiftStart

    const blocks = model.layout.rackBlocks
    const spec = model.layout.rackSpec
    const blockExtents = blocks.map((b) => ({ minZ: b.minZ, maxZ: b.minZ + b.bayCount * spec.bayWidth }))
    this.storageMinZ = Math.min(...blockExtents.map((b) => b.minZ))
    this.storageMaxZ = Math.max(...blockExtents.map((b) => b.maxZ))
    const sorted = [...blockExtents].sort((a, b) => a.minZ - b.minZ)
    this.crossAislesZ = [model.layout.mainAisleZ, this.storageMinZ - 1.6]
    for (let i = 1; i < sorted.length; i++) this.crossAislesZ.push((sorted[i - 1]!.maxZ + sorted[i]!.minZ) / 2)

    this.slots = model.slots.map(() => ({ occupied: this.rng.chance(this.config.initialOccupancy), reserved: false }))
    this.bulkStacks = model.layout.bulkStorage.map((area) => {
      const stacks: number[] = []
      for (let lane = 0; lane < area.lanes; lane++) {
        const filled = this.rng.int(Math.floor(area.depth * 0.4), area.depth)
        for (let i = 0; i < area.depth; i++) stacks.push(i < filled ? this.rng.int(1, area.stackHeight) : 0)
      }
      return stacks
    })
    this.doors = model.doors.map((door) => ({
      id: door.id,
      direction: door.direction,
      truckId: null,
      lanePallets: 0,
      laneServiceLevel: 'standard',
      pendingForklift: 0,
      nextCrewTime: Infinity,
    }))

    this.initialiseForklifts()
    this.initialiseWorkers()
    this.initialiseTrailers()
    this.initialiseDockedTrucks()

    this.nextArrival = {
      inbound: this.time + this.rng.exponential(this.config.inboundMeanInterval),
      outbound: this.time + this.rng.exponential(this.config.outboundMeanInterval),
    }
  }

  get laneCapacity(): number {
    return this.model.layout.docks.laneColumns * this.model.layout.docks.laneDepth
  }

  /** Processes every event up to and including `target`, then sets the clock to `target`. */
  advanceTo(target: number): void {
    let processed = 0
    for (;;) {
      if (++processed > MAX_EVENTS_PER_ADVANCE) throw new Error('Simulation event limit exceeded')
      let nextTime = Infinity
      let nextEntity: MovingEntity | null = null
      for (const entity of this.movingEntities()) {
        if (entity.activity.end < nextTime) {
          nextTime = entity.activity.end
          nextEntity = entity
        }
      }
      let nextDoor: DoorState | null = null
      for (const door of this.doors) {
        if (door.nextCrewTime < nextTime) {
          nextTime = door.nextCrewTime
          nextDoor = door
          nextEntity = null
        }
      }
      let arrival: DockDirection | null = null
      for (const direction of ['inbound', 'outbound'] as const) {
        if (this.nextArrival[direction] < nextTime) {
          nextTime = this.nextArrival[direction]
          arrival = direction
          nextDoor = null
          nextEntity = null
        }
      }
      if (nextTime > target) break

      this.time = nextTime
      if (arrival) this.handleArrival(arrival, nextTime)
      else if (nextDoor) this.handleCrew(nextDoor, nextTime)
      else if (nextEntity) this.completeActivity(nextEntity, nextTime)
    }
    this.time = Math.max(this.time, target)
  }

  *movingEntities(): Generator<MovingEntity> {
    yield* this.forklifts
    yield* this.workers
    yield* this.trucks
  }

  findEntity(id: string): MovingEntity | TrailerState | undefined {
    for (const entity of this.movingEntities()) if (entity.id === id) return entity
    return this.trailers.find((t) => t.id === id)
  }

  /** Pose (and fork height) of a moving entity at the current simulation time. */
  sample(entity: MovingEntity): ActivitySample {
    return sampleActivity(entity.activity, this.time)
  }

  // ---------------------------------------------------------------- set-up

  private initialiseForklifts() {
    const spots = this.model.parkingSpots
    for (let i = 0; i < this.config.forkliftCount; i++) {
      const spot = spots[i % spots.length]!
      const forklift: ForkliftState = {
        id: `FL-${String(i + 1).padStart(2, '0')}`,
        kind: 'forklift',
        label: `Forklift ${String(i + 1).padStart(2, '0')}`,
        status: 'idle',
        carrying: null,
        activity: { kind: 'wait', start: this.time, end: this.time + i * 3, pose: spot },
        tasksCompleted: 0,
        travelSeconds: 0,
        handlingSeconds: 0,
        idleSeconds: 0,
        distanceMetres: 0,
      }
      this.forklifts.push(forklift)
      this.queues.set(forklift.id, [])
    }
  }

  private initialiseWorkers() {
    const stations = this.model.packStations
    for (let i = 0; i < this.config.workerCount; i++) {
      const stationIndex = i % stations.length
      const station = stations[stationIndex]!
      const worker: WorkerState = {
        id: `WK-${String(i + 1).padStart(2, '0')}`,
        kind: 'worker',
        label: `Packer ${String(i + 1).padStart(2, '0')}`,
        status: 'packing',
        stationIndex,
        activity: {
          kind: 'wait',
          start: this.time,
          end: this.time + this.rng.range(5, 60),
          pose: { x: station.x, z: station.z - 0.9, heading: station.heading },
        },
      }
      this.workers.push(worker)
      this.queues.set(worker.id, [])
    }
  }

  private initialiseTrailers() {
    const stalls = this.model.trailerStalls
    const chosen = new Set<number>()
    const count = Math.min(this.model.layout.yard.parkedTrailers, stalls.length)
    while (chosen.size < count) chosen.add(this.rng.int(0, stalls.length - 1))
    ;[...chosen]
      .sort((a, b) => a - b)
      .forEach((stallIndex, i) => {
        this.trailers.push({
          id: `TR-${String(i + 1).padStart(2, '0')}`,
          kind: 'trailer',
          label: `Trailer ${String(i + 1).padStart(2, '0')} · Stall ${stallIndex + 1}`,
          pose: stalls[stallIndex]!,
        })
      })
  }

  private initialiseDockedTrucks() {
    this.model.doors.forEach((geometry, index) => {
      const door = this.doors[index]!
      const probability = door.direction === 'outbound' ? 0.6 : 0.55
      if (!this.rng.chance(probability)) return
      const truck = this.createTruck(door.direction, geometry, 'docked')
      truck.dockedAt = this.time - this.rng.range(60, 900)
      truck.activity = { kind: 'wait', start: this.time, end: Infinity, pose: geometry.dockedPose }
      if (door.direction === 'inbound') {
        truck.palletsDone = this.rng.int(2, truck.palletTarget - 2)
        door.lanePallets = Math.min(this.laneCapacity, this.rng.int(1, truck.palletsDone))
      } else {
        truck.palletsDone = this.rng.int(0, Math.floor(truck.palletTarget / 2))
        door.lanePallets = this.rng.int(0, Math.min(4, truck.palletTarget - truck.palletsDone))
      }
      door.nextCrewTime = this.time + this.rng.range(5, this.config.crewSecondsPerPallet)
    })
  }

  private createTruck(direction: DockDirection, geometry: DoorGeometry, status: TruckState['status']): TruckState {
    const door = this.doors[geometry.index]!
    const sequence = ++this.truckSequence
    const [minPallets, maxPallets] = this.config.palletsPerTruck
    const truck: TruckState = {
      id: `TK-${String(sequence).padStart(3, '0')}`,
      kind: 'truck',
      label: `${direction === 'inbound' ? 'Inbound' : 'Outbound'} ${String(sequence).padStart(3, '0')}`,
      direction,
      doorId: geometry.id,
      status,
      serviceLevel: direction === 'outbound' ? this.rng.pick(SERVICE_LEVELS) : 'standard',
      palletTarget: Math.min(this.rng.int(minPallets, maxPallets), this.laneCapacity),
      palletsDone: 0,
      arrivedAt: this.time,
      dockedAt: null,
      activity: { kind: 'wait', start: this.time, end: Infinity, pose: geometry.dockedPose },
    }
    door.truckId = truck.id
    door.laneServiceLevel = truck.serviceLevel
    this.trucks.push(truck)
    this.queues.set(truck.id, [])
    this.counters.trucksArrived++
    this.entitiesVersion++
    return truck
  }

  // ---------------------------------------------------------------- events

  private handleArrival(direction: DockDirection, time: number) {
    const mean = direction === 'inbound' ? this.config.inboundMeanInterval : this.config.outboundMeanInterval
    this.nextArrival[direction] = time + Math.max(60, this.rng.exponential(mean))
    if (time >= this.config.shiftEnd) {
      this.nextArrival[direction] = Infinity
      return
    }
    if (!this.dispatchTruck(direction, time)) this.gateQueue.push(direction)
  }

  private dispatchTruck(direction: DockDirection, time: number): boolean {
    const free = this.model.doors.filter((d) => d.direction === direction && this.doors[d.index]!.truckId === null)
    if (free.length === 0) return false
    const geometry = this.rng.pick(free)
    const truck = this.createTruck(direction, geometry, 'arriving')
    const { yard } = this.model.layout
    const radius = this.config.dockingRadius
    const gate = { x: yard.gateX, z: yard.arrivalLaneZ }
    const turnStart = { x: geometry.x - radius, z: yard.arrivalLaneZ }
    const reversePath = [
      ...arcPoints({ x: geometry.x - radius, z: yard.arrivalLaneZ - radius }, radius, Math.PI / 2, 0),
      { x: geometry.dockedPose.x, z: geometry.dockedPose.z },
    ]
    truck.activity = { kind: 'wait', start: time, end: time, pose: { ...gate, heading: Math.PI } }
    this.queues.set(truck.id, [
      { kind: 'path', points: [gate, turnStart], profile: this.config.truckForward, reverse: false, cornerRadius: 0 },
      { kind: 'action', run: () => (truck.status = 'docking') },
      { kind: 'path', points: reversePath, profile: this.config.truckReverse, reverse: true, cornerRadius: 0 },
      { kind: 'action', run: (t) => this.onTruckDocked(truck, t) },
      { kind: 'wait', seconds: Infinity },
    ])
    return true
  }

  private onTruckDocked(truck: TruckState, time: number) {
    truck.status = 'docked'
    truck.dockedAt = time
    const door = this.doorOf(truck)
    door.nextCrewTime = time + this.config.crewSecondsPerPallet
  }

  private handleCrew(door: DoorState, time: number) {
    const truck = this.trucks.find((t) => t.id === door.truckId)
    if (!truck || truck.status !== 'docked') {
      door.nextCrewTime = Infinity
      return
    }
    const interval = this.config.crewSecondsPerPallet * this.rng.range(0.75, 1.3)
    if (truck.direction === 'inbound') {
      if (door.lanePallets < this.laneCapacity) {
        door.lanePallets++
        truck.palletsDone++
        this.counters.palletsReceived++
        this.inventoryVersion++
        door.nextCrewTime = time + interval
      } else {
        door.nextCrewTime = time + 20
      }
    } else if (door.lanePallets > 0 && door.lanePallets + truck.palletsDone >= truck.palletTarget) {
      // Outbound orders are fully staged on the lane before the crew starts loading.
      door.lanePallets--
      truck.palletsDone++
      this.counters.palletsShipped++
      this.inventoryVersion++
      door.nextCrewTime = time + interval
    } else {
      door.nextCrewTime = time + 15
    }
    if (truck.palletsDone >= truck.palletTarget) {
      door.nextCrewTime = Infinity
      this.departTruck(truck, time)
    }
  }

  private departTruck(truck: TruckState, time: number) {
    const geometry = this.model.doors.find((d) => d.id === truck.doorId)!
    const { yard } = this.model.layout
    const radius = this.config.departureRadius
    const path = [
      { x: geometry.dockedPose.x, z: geometry.dockedPose.z },
      ...arcPoints({ x: geometry.x + radius, z: yard.departureLaneZ - radius }, radius, Math.PI, Math.PI / 2),
      { x: yard.gateX + 20, z: yard.departureLaneZ },
    ]
    this.replan(truck, time, [
      {
        kind: 'action',
        run: (t) => {
          truck.status = 'departing'
          this.releaseDoor(truck, t)
        },
      },
      { kind: 'path', points: path, profile: this.config.truckForward, reverse: false, cornerRadius: 0 },
      { kind: 'action', run: () => this.removeTruck(truck) },
    ])
  }

  private releaseDoor(truck: TruckState, time: number) {
    const door = this.doorOf(truck)
    door.truckId = null
    const queuedIndex = this.gateQueue.indexOf(door.direction)
    if (queuedIndex >= 0 && this.dispatchTruck(door.direction, time)) this.gateQueue.splice(queuedIndex, 1)
  }

  private removeTruck(truck: TruckState) {
    this.trucks = this.trucks.filter((t) => t !== truck)
    this.queues.delete(truck.id)
    this.removed.add(truck.id)
    this.counters.trucksCompleted++
    this.entitiesVersion++
  }

  private doorOf(truck: TruckState): DoorState {
    return this.doors.find((d) => d.id === truck.doorId)!
  }

  // ---------------------------------------------------------------- activity processing

  private replan(entity: MovingEntity, time: number, intents: Intent[]) {
    const pose = sampleActivity(entity.activity, time).pose
    entity.activity = { kind: 'wait', start: time, end: time, pose }
    this.queues.set(entity.id, intents)
  }

  private completeActivity(entity: MovingEntity, time: number) {
    if (entity.kind === 'forklift') this.recordForkliftTime(entity, entity.activity)
    const queue = this.queues.get(entity.id)!
    const pose = activityEndPose(entity.activity)
    const liftHeight = entity.activity.kind === 'lift' ? entity.activity.toHeight : 0

    for (let guard = 0; guard < 1000; guard++) {
      let intent = queue.shift()
      if (!intent) {
        this.planNext(entity, pose)
        intent = queue.shift()
        if (!intent) throw new Error(`No plan for ${entity.id}`)
      }
      if (intent.kind === 'action') {
        intent.run(time)
        if (this.removed.has(entity.id)) return
        continue
      }
      const activity = this.resolveIntent(entity, intent, pose, liftHeight, time, queue)
      if (!activity) continue
      entity.activity = activity
      return
    }
    throw new Error(`Plan for ${entity.id} made no progress`)
  }

  private resolveIntent(
    entity: MovingEntity,
    intent: Exclude<Intent, { kind: 'action' }>,
    pose: Pose,
    liftHeight: number,
    time: number,
    queue: Intent[],
  ): Activity | null {
    switch (intent.kind) {
      case 'wait':
        return { kind: 'wait', start: time, end: time + intent.seconds, pose }
      case 'face':
        return this.turnActivity(entity, pose, intent.heading, time)
      case 'lift': {
        if (Math.abs(intent.height - liftHeight) < 1e-3) return null
        return { kind: 'lift', start: time, end: time + intent.seconds, pose, fromHeight: liftHeight, toHeight: intent.height }
      }
      case 'goto': {
        const target = intent.target()
        const points = entity.kind === 'forklift' ? this.forkliftPath(pose, target) : [pose, target]
        queue.unshift({ kind: 'path', points, profile: intent.profile, reverse: false, cornerRadius: entity.kind === 'forklift' ? 1.4 : 0 })
        return null
      }
      case 'path': {
        const route = createRoute(roundCorners(intent.points, intent.cornerRadius))
        if (route.length < 0.05) return null
        if (entity.kind !== 'truck') {
          const startHeading = routeStartHeading(route, intent.reverse)
          if (Math.abs(angleDelta(pose.heading, startHeading)) > 0.05) {
            queue.unshift(intent)
            return this.turnActivity(entity, pose, startHeading, time)
          }
        }
        const { maxSpeed, acceleration } = intent.profile
        for (const listener of this.listeners) listener.onTravel?.(entity, route, time)
        return {
          kind: 'travel',
          start: time,
          end: time + travelDuration(route.length, maxSpeed, acceleration),
          route,
          maxSpeed,
          acceleration,
          reverse: intent.reverse,
        }
      }
    }
  }

  private turnActivity(entity: MovingEntity, pose: Pose, heading: number, time: number): Activity | null {
    const delta = Math.abs(angleDelta(pose.heading, heading))
    if (delta < 0.02) return null
    const rate = entity.kind === 'worker' ? this.config.workerTurnRate : this.config.forkliftTurnRate
    return { kind: 'turn', start: time, end: time + delta / rate, pose, toHeading: heading }
  }

  private recordForkliftTime(forklift: ForkliftState, activity: Activity) {
    const duration = activity.end - activity.start
    if (!Number.isFinite(duration)) return
    if (activity.kind === 'travel') {
      forklift.travelSeconds += duration
      forklift.distanceMetres += activity.route.length
    } else if (activity.kind === 'wait') {
      forklift.idleSeconds += duration
    } else {
      forklift.handlingSeconds += duration
    }
  }

  /** Aisle-network routing: travel along rack aisles and cross aisles only. */
  private forkliftPath(from: Vec2, to: Vec2): Vec2[] {
    if (Math.abs(from.x - to.x) < 0.3) return [from, to]
    const inStorage = (p: Vec2) => p.z < this.storageMaxZ && p.z > this.storageMinZ - 3
    let crossZ = this.model.layout.mainAisleZ
    if (inStorage(from) && inStorage(to)) {
      crossZ = this.crossAislesZ.reduce((best, z) =>
        Math.abs(from.z - z) + Math.abs(to.z - z) < Math.abs(from.z - best) + Math.abs(to.z - best) ? z : best,
      )
    }
    return [from, { x: from.x, z: crossZ }, { x: to.x, z: crossZ }, to]
  }

  // ---------------------------------------------------------------- dispatching

  private planNext(entity: MovingEntity, pose: Pose) {
    if (entity.kind === 'forklift') this.planForklift(entity, pose)
    else if (entity.kind === 'worker') this.planWorker(entity)
    else this.queues.get(entity.id)!.push({ kind: 'wait', seconds: Infinity })
  }

  private planForklift(forklift: ForkliftState, pose: Pose) {
    const queue = this.queues.get(forklift.id)!
    const candidates: Array<{ door: DoorState; geometry: DoorGeometry }> = []
    this.model.doors.forEach((geometry, index) => {
      const door = this.doors[index]!
      if (door.direction === 'inbound') {
        if (door.lanePallets - door.pendingForklift > 0) candidates.push({ door, geometry })
        return
      }
      const truck = this.trucks.find((t) => t.id === door.truckId)
      if (!truck || truck.status !== 'docked') return
      const outstanding = truck.palletTarget - truck.palletsDone - door.lanePallets - door.pendingForklift
      if (outstanding > 0 && door.lanePallets + door.pendingForklift < this.laneCapacity) candidates.push({ door, geometry })
    })

    const choice = candidates.length > 0 ? this.rng.pick(candidates) : null
    if (choice && choice.door.direction === 'inbound' && this.queuePutaway(forklift, choice.door, choice.geometry)) return
    if (choice && choice.door.direction === 'outbound' && this.queuePick(forklift, choice.door, choice.geometry)) return

    const home = this.model.parkingSpots[this.forklifts.indexOf(forklift) % this.model.parkingSpots.length]!
    if (Math.hypot(home.x - pose.x, home.z - pose.z) > 0.5) {
      forklift.status = 'parking'
      queue.push(
        { kind: 'goto', target: () => home, profile: this.config.forkliftEmpty },
        { kind: 'face', heading: home.heading },
        { kind: 'action', run: () => (forklift.status = 'idle') },
      )
    } else {
      forklift.status = 'idle'
      queue.push({ kind: 'wait', seconds: this.config.idlePollSeconds })
    }
  }

  private liftSeconds(height: number): number {
    return this.config.forkHandlingSeconds + height / this.config.liftSpeed
  }

  private queuePutaway(forklift: ForkliftState, door: DoorState, geometry: DoorGeometry): boolean {
    const slotIndex = this.randomSlot(false)
    if (slotIndex === null) return false
    const slot = this.model.slots[slotIndex]!
    this.slots[slotIndex]!.reserved = true
    door.pendingForklift++
    const cellIndex = Math.max(0, door.lanePallets - door.pendingForklift)
    const cell = geometry.laneCells[cellIndex]!
    const access = laneAccessPose(cell)
    const storeHeight = slot.y + 0.12
    forklift.status = 'putaway'
    this.queues.get(forklift.id)!.push(
      { kind: 'goto', target: () => access, profile: this.config.forkliftEmpty },
      { kind: 'face', heading: access.heading },
      { kind: 'lift', height: 0.15, seconds: this.config.forkHandlingSeconds },
      {
        kind: 'action',
        run: () => {
          door.lanePallets--
          door.pendingForklift--
          forklift.carrying = 'inbound'
          this.inventoryVersion++
        },
      },
      { kind: 'lift', height: 0, seconds: 1.5 },
      { kind: 'goto', target: () => slot.access, profile: this.config.forkliftLoaded },
      { kind: 'face', heading: slot.access.heading },
      { kind: 'lift', height: storeHeight, seconds: this.liftSeconds(storeHeight) },
      {
        kind: 'action',
        run: () => {
          this.slots[slotIndex]!.occupied = true
          this.slots[slotIndex]!.reserved = false
          forklift.carrying = null
          forklift.tasksCompleted++
          this.counters.putaways++
          this.inventoryVersion++
        },
      },
      { kind: 'lift', height: 0, seconds: this.liftSeconds(storeHeight) * 0.7 },
    )
    return true
  }

  private queuePick(forklift: ForkliftState, door: DoorState, geometry: DoorGeometry): boolean {
    const slotIndex = this.randomSlot(true)
    if (slotIndex === null) return false
    const slot = this.model.slots[slotIndex]!
    this.slots[slotIndex]!.reserved = true
    door.pendingForklift++
    const pickHeight = slot.y + 0.12
    const dropAccess = () => laneAccessPose(geometry.laneCells[Math.min(door.lanePallets, this.laneCapacity - 1)]!)
    forklift.status = 'picking'
    this.queues.get(forklift.id)!.push(
      { kind: 'goto', target: () => slot.access, profile: this.config.forkliftEmpty },
      { kind: 'face', heading: slot.access.heading },
      { kind: 'lift', height: pickHeight, seconds: this.liftSeconds(pickHeight) },
      {
        kind: 'action',
        run: () => {
          this.slots[slotIndex]!.occupied = false
          this.slots[slotIndex]!.reserved = false
          forklift.carrying = door.laneServiceLevel
          this.inventoryVersion++
        },
      },
      { kind: 'lift', height: 0, seconds: this.liftSeconds(pickHeight) * 0.7 },
      { kind: 'goto', target: dropAccess, profile: this.config.forkliftLoaded },
      { kind: 'face', heading: Math.PI / 2 },
      { kind: 'lift', height: 0.1, seconds: this.config.forkHandlingSeconds },
      {
        kind: 'action',
        run: () => {
          door.lanePallets++
          door.pendingForklift--
          forklift.carrying = null
          forklift.tasksCompleted++
          this.counters.picks++
          this.inventoryVersion++
        },
      },
      { kind: 'lift', height: 0, seconds: 1.5 },
    )
    return true
  }

  /** Random unreserved slot that is occupied (for picks) or empty (for putaway). */
  private randomSlot(occupied: boolean): number | null {
    for (let attempt = 0; attempt < 200; attempt++) {
      const index = this.rng.int(0, this.slots.length - 1)
      const slot = this.slots[index]!
      if (slot.occupied === occupied && !slot.reserved) return index
    }
    const index = this.slots.findIndex((s) => s.occupied === occupied && !s.reserved)
    return index >= 0 ? index : null
  }

  private planWorker(worker: WorkerState) {
    const station = this.model.packStations[worker.stationIndex]!
    const queue = this.queues.get(worker.id)!
    const atStation = { x: station.x, z: station.z - 0.9 }
    const cart = { x: station.x + this.rng.range(-2.2, 2.2), z: station.z + this.rng.range(-4.5, -3) }
    queue.push(
      { kind: 'action', run: () => (worker.status = 'walking') },
      { kind: 'goto', target: () => cart, profile: this.config.workerWalk },
      { kind: 'wait', seconds: this.rng.range(6, 18) },
      { kind: 'goto', target: () => atStation, profile: this.config.workerWalk },
      { kind: 'face', heading: station.heading },
      { kind: 'action', run: () => (worker.status = 'packing') },
      { kind: 'wait', seconds: this.rng.range(40, 140) },
    )
  }
}
