import { describe, expect, it } from 'vitest'
import { defaultLayout } from '@/config/defaultLayout'
import { buildWarehouseModel } from '@/layout/warehouseModel'
import { computeKpis } from '@/analytics/kpis'
import { SimulationEngine } from './engine'
import { createSimulationSession, SimulationRunner } from './runner'

const model = buildWarehouseModel(defaultLayout)
const HOUR = 3600

function fingerprint(engine: SimulationEngine) {
  return JSON.stringify({
    time: engine.time,
    counters: engine.counters,
    slots: engine.slots.map((s) => (s.occupied ? 1 : 0)).join(''),
    forklifts: engine.forklifts.map((f) => [f.status, engine.sample(f).pose]),
    trucks: engine.trucks.map((t) => [t.id, t.status, t.palletsDone]),
  })
}

describe('SimulationEngine', () => {
  it('is deterministic for a given seed', () => {
    const a = new SimulationEngine(model, { seed: 11 })
    const b = new SimulationEngine(model, { seed: 11 })
    a.advanceTo(a.time + 2 * HOUR)
    b.advanceTo(b.time + 2 * HOUR)
    expect(fingerprint(a)).toEqual(fingerprint(b))
  })

  it('does not depend on how time is stepped', () => {
    const coarse = new SimulationEngine(model, { seed: 5 })
    const fine = new SimulationEngine(model, { seed: 5 })
    const end = coarse.time + HOUR
    coarse.advanceTo(end)
    for (let t = fine.time; t < end; t += 0.37) fine.advanceTo(t)
    fine.advanceTo(end)
    expect(fingerprint(fine)).toEqual(fingerprint(coarse))
  })

  it('differs between seeds', () => {
    const a = new SimulationEngine(model, { seed: 1 })
    const b = new SimulationEngine(model, { seed: 2 })
    a.advanceTo(a.time + HOUR)
    b.advanceTo(b.time + HOUR)
    expect(fingerprint(a)).not.toEqual(fingerprint(b))
  })

  it('moves pallets through receiving, storage and shipping', () => {
    const engine = new SimulationEngine(model, { seed: 3 })
    engine.advanceTo(engine.time + 3 * HOUR)
    expect(engine.counters.palletsReceived).toBeGreaterThan(20)
    expect(engine.counters.putaways).toBeGreaterThan(20)
    expect(engine.counters.picks).toBeGreaterThan(20)
    expect(engine.counters.palletsShipped).toBeGreaterThan(20)
    expect(engine.counters.trucksCompleted).toBeGreaterThan(5)
  })

  it('keeps lane, truck and reservation invariants', () => {
    const engine = new SimulationEngine(model, { seed: 9 })
    const end = engine.time + 4 * HOUR
    for (let t = engine.time; t < end; t += 600) {
      engine.advanceTo(t)
      for (const door of engine.doors) {
        expect(door.lanePallets).toBeGreaterThanOrEqual(0)
        expect(door.lanePallets).toBeLessThanOrEqual(engine.laneCapacity)
        expect(door.pendingForklift).toBeGreaterThanOrEqual(0)
      }
      for (const truck of engine.trucks) expect(truck.palletsDone).toBeLessThanOrEqual(truck.palletTarget)
      const reserved = engine.slots.filter((s) => s.reserved).length
      const working = engine.forklifts.filter((f) => f.status === 'putaway' || f.status === 'picking').length
      expect(reserved).toBeLessThanOrEqual(working)
    }
  })

  it('never assigns two trucks to the same door', () => {
    const engine = new SimulationEngine(model, { seed: 4 })
    const end = engine.time + 6 * HOUR
    for (let t = engine.time; t < end; t += 300) {
      engine.advanceTo(t)
      const assigned = engine.trucks.filter((tr) => tr.status !== 'departing').map((tr) => tr.doorId)
      expect(new Set(assigned).size).toBe(assigned.length)
    }
  })

  it('runs a full shift and produces consistent KPIs', () => {
    const engine = new SimulationEngine(model)
    engine.advanceTo(engine.config.shiftEnd)
    const kpis = computeKpis(engine)
    expect(kpis.movesPerHour).toBeGreaterThan(50)
    expect(kpis.travelShare + kpis.handleShare).toBeCloseTo(1)
    expect(kpis.occupancy).toBeGreaterThan(0)
    expect(kpis.occupancy).toBeLessThan(1)
  })
})

describe('SimulationRunner', () => {
  it('advances by real time multiplied by speed only while playing', () => {
    const runner = new SimulationRunner(() => createSimulationSession(model))
    const start = runner.engine.time
    runner.tick(0.1)
    expect(runner.engine.time).toBe(start)
    runner.playing = true
    runner.speed = 60
    runner.tick(0.1)
    expect(runner.engine.time).toBeCloseTo(start + 6)
  })

  it('seeks backwards by deterministic replay', () => {
    const runner = new SimulationRunner(() => createSimulationSession(model))
    runner.seek(runner.shiftStart + HOUR)
    const atOneHour = fingerprint(runner.engine)
    runner.seek(runner.shiftStart + 2 * HOUR)
    runner.seek(runner.shiftStart + HOUR)
    expect(fingerprint(runner.engine)).toEqual(atOneHour)
  })
})
