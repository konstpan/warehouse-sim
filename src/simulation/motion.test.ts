import { describe, expect, it } from 'vitest'
import { arcPoints, createRoute, distanceAfter, poseAlongRoute, roundCorners, sampleActivity, travelDuration } from './motion'

describe('routes', () => {
  it('computes cumulative length', () => {
    const route = createRoute([{ x: 0, z: 0 }, { x: 3, z: 0 }, { x: 3, z: 4 }])
    expect(route.length).toBeCloseTo(7)
    expect(route.cumulative).toEqual([0, 3, 7])
  })

  it('interpolates position and heading along segments', () => {
    const route = createRoute([{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 10 }])
    const mid = poseAlongRoute(route, 5)
    expect(mid.x).toBeCloseTo(5)
    expect(mid.heading).toBeCloseTo(0)
    const second = poseAlongRoute(route, 15)
    expect(second.z).toBeCloseTo(5)
    expect(second.heading).toBeCloseTo(Math.PI / 2)
  })

  it('flips heading when reversing', () => {
    const route = createRoute([{ x: 0, z: 0 }, { x: 10, z: 0 }])
    expect(poseAlongRoute(route, 2, true).heading).toBeCloseTo(Math.PI)
  })

  it('rounds corners while keeping end points', () => {
    const points = roundCorners([{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 10 }], 2)
    expect(points[0]).toEqual({ x: 0, z: 0 })
    expect(points[points.length - 1]).toEqual({ x: 10, z: 10 })
    expect(createRoute(points).length).toBeLessThan(20)
  })

  it('generates arcs on the requested circle', () => {
    for (const p of arcPoints({ x: 1, z: 1 }, 5, 0, Math.PI / 2)) expect(Math.hypot(p.x - 1, p.z - 1)).toBeCloseTo(5)
  })
})

describe('trapezoidal motion', () => {
  it('reaches the full length exactly at the computed duration', () => {
    for (const length of [0.5, 4, 40, 200]) {
      const duration = travelDuration(length, 3, 1)
      expect(distanceAfter(duration, length, 3, 1)).toBeCloseTo(length)
      expect(distanceAfter(duration / 2, length, 3, 1)).toBeCloseTo(length / 2)
    }
  })

  it('is monotonic', () => {
    let previous = 0
    const duration = travelDuration(50, 3, 1)
    for (let t = 0; t <= duration; t += 0.1) {
      const d = distanceAfter(t, 50, 3, 1)
      expect(d).toBeGreaterThanOrEqual(previous - 1e-9)
      previous = d
    }
  })
})

describe('sampleActivity', () => {
  it('interpolates lift height and clamps outside the interval', () => {
    const lift = { kind: 'lift' as const, start: 10, end: 20, pose: { x: 0, z: 0, heading: 0 }, fromHeight: 0, toHeight: 4 }
    expect(sampleActivity(lift, 15).liftHeight).toBeCloseTo(2)
    expect(sampleActivity(lift, 0).liftHeight).toBe(0)
    expect(sampleActivity(lift, 99).liftHeight).toBe(4)
  })
})
