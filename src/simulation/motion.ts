import { angleDelta, headingOf, type Pose, type Vec2 } from '@/domain/geometry'
import type { Activity, Route } from '@/domain/entities'

export function createRoute(points: Vec2[]): Route {
  const cumulative = [0]
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!
    const b = points[i]!
    cumulative.push(cumulative[i - 1]! + Math.hypot(b.x - a.x, b.z - a.z))
  }
  return { points, cumulative, length: cumulative[cumulative.length - 1] ?? 0 }
}

/** Removes consecutive duplicate points. */
function dedupe(points: Vec2[]): Vec2[] {
  const result: Vec2[] = []
  for (const p of points) {
    const last = result[result.length - 1]
    if (!last || Math.hypot(p.x - last.x, p.z - last.z) > 1e-3) result.push(p)
  }
  return result
}

/** Replaces each interior corner of a polyline with a smooth quadratic curve. */
export function roundCorners(input: Vec2[], radius: number, samplesPerCorner = 8): Vec2[] {
  const points = dedupe(input)
  if (points.length < 3 || radius <= 0) return points
  const result: Vec2[] = [points[0]!]
  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1]!
    const corner = points[i]!
    const next = points[i + 1]!
    const lenIn = Math.hypot(corner.x - prev.x, corner.z - prev.z)
    const lenOut = Math.hypot(next.x - corner.x, next.z - corner.z)
    const d = Math.min(radius, lenIn / 2, lenOut / 2)
    const start = { x: corner.x - ((corner.x - prev.x) / lenIn) * d, z: corner.z - ((corner.z - prev.z) / lenIn) * d }
    const end = { x: corner.x + ((next.x - corner.x) / lenOut) * d, z: corner.z + ((next.z - corner.z) / lenOut) * d }
    for (let s = 0; s <= samplesPerCorner; s++) {
      const t = s / samplesPerCorner
      const u = 1 - t
      result.push({
        x: u * u * start.x + 2 * u * t * corner.x + t * t * end.x,
        z: u * u * start.z + 2 * u * t * corner.z + t * t * end.z,
      })
    }
  }
  result.push(points[points.length - 1]!)
  return dedupe(result)
}

/** Points along a circular arc, inclusive of both ends. Angles in radians on the X/Z plane. */
export function arcPoints(center: Vec2, radius: number, fromAngle: number, toAngle: number, segments = 16): Vec2[] {
  return Array.from({ length: segments + 1 }, (_, i) => {
    const a = fromAngle + ((toAngle - fromAngle) * i) / segments
    return { x: center.x + Math.cos(a) * radius, z: center.z + Math.sin(a) * radius }
  })
}

/** Duration of a trapezoidal velocity profile over the given distance. */
export function travelDuration(length: number, maxSpeed: number, acceleration: number): number {
  if (length <= 0) return 0
  const accelDistance = (maxSpeed * maxSpeed) / (2 * acceleration)
  if (length >= 2 * accelDistance) return 2 * (maxSpeed / acceleration) + (length - 2 * accelDistance) / maxSpeed
  return 2 * Math.sqrt(length / acceleration)
}

/** Distance covered after `elapsed` seconds under a trapezoidal velocity profile. */
export function distanceAfter(elapsed: number, length: number, maxSpeed: number, acceleration: number): number {
  const total = travelDuration(length, maxSpeed, acceleration)
  if (elapsed <= 0) return 0
  if (elapsed >= total) return length
  const accelDistance = (maxSpeed * maxSpeed) / (2 * acceleration)
  if (length >= 2 * accelDistance) {
    const accelTime = maxSpeed / acceleration
    if (elapsed < accelTime) return 0.5 * acceleration * elapsed * elapsed
    if (elapsed < total - accelTime) return accelDistance + (elapsed - accelTime) * maxSpeed
    const remaining = total - elapsed
    return length - 0.5 * acceleration * remaining * remaining
  }
  const half = total / 2
  if (elapsed < half) return 0.5 * acceleration * elapsed * elapsed
  const remaining = total - elapsed
  return length - 0.5 * acceleration * remaining * remaining
}

/** Position and heading at a distance along a route. */
export function poseAlongRoute(route: Route, distanceAlong: number, reverse = false): Pose {
  const { points, cumulative } = route
  if (points.length === 1) return { ...points[0]!, heading: 0 }
  const s = Math.min(Math.max(distanceAlong, 0), route.length)
  let i = 1
  while (i < cumulative.length - 1 && cumulative[i]! < s) i++
  const a = points[i - 1]!
  const b = points[i]!
  const segLength = cumulative[i]! - cumulative[i - 1]!
  const t = segLength > 0 ? (s - cumulative[i - 1]!) / segLength : 0
  const heading = headingOf(a, b) + (reverse ? Math.PI : 0)
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, heading }
}

export function routeStartHeading(route: Route, reverse = false): number {
  return poseAlongRoute(route, 0, reverse).heading
}

export function routeEndPose(route: Route, reverse = false): Pose {
  return poseAlongRoute(route, route.length, reverse)
}

export interface ActivitySample {
  pose: Pose
  /** Fork carriage height, metres (forklifts only). */
  liftHeight: number
}

/** Evaluates an activity at time `t`; times outside the activity clamp to its ends. */
export function sampleActivity(activity: Activity, t: number): ActivitySample {
  const duration = activity.end - activity.start
  const progress = duration > 0 && Number.isFinite(duration) ? Math.min(Math.max((t - activity.start) / duration, 0), 1) : 1
  switch (activity.kind) {
    case 'wait':
      return { pose: activity.pose, liftHeight: 0 }
    case 'turn': {
      const eased = progress * progress * (3 - 2 * progress)
      const heading = activity.pose.heading + angleDelta(activity.pose.heading, activity.toHeading) * eased
      return { pose: { ...activity.pose, heading }, liftHeight: 0 }
    }
    case 'travel': {
      const along = distanceAfter(t - activity.start, activity.route.length, activity.maxSpeed, activity.acceleration)
      return { pose: poseAlongRoute(activity.route, along, activity.reverse), liftHeight: 0 }
    }
    case 'lift': {
      const eased = progress * progress * (3 - 2 * progress)
      return { pose: activity.pose, liftHeight: activity.fromHeight + (activity.toHeight - activity.fromHeight) * eased }
    }
  }
}

export function activityEndPose(activity: Activity): Pose {
  return sampleActivity(activity, activity.end).pose
}
