/** Planar position on the warehouse floor, in metres. X runs along the building length, Z across its width. */
export interface Vec2 {
  x: number
  z: number
}

/** Position plus heading. Heading is in radians; 0 faces +X and positive values rotate towards +Z. */
export interface Pose extends Vec2 {
  heading: number
}

/** Axis-aligned rectangle on the floor plan. */
export interface Rect {
  minX: number
  minZ: number
  maxX: number
  maxZ: number
}

export function rectCenter(rect: Rect): Vec2 {
  return { x: (rect.minX + rect.maxX) / 2, z: (rect.minZ + rect.maxZ) / 2 }
}

export function rectSize(rect: Rect): { width: number; depth: number } {
  return { width: rect.maxX - rect.minX, depth: rect.maxZ - rect.minZ }
}

export function distance(a: Vec2, b: Vec2): number {
  return Math.hypot(b.x - a.x, b.z - a.z)
}

export function headingOf(from: Vec2, to: Vec2): number {
  return Math.atan2(to.z - from.z, to.x - from.x)
}

/** Smallest signed difference between two angles, in (-PI, PI]. */
export function angleDelta(from: number, to: number): number {
  let delta = (to - from) % (Math.PI * 2)
  if (delta > Math.PI) delta -= Math.PI * 2
  if (delta <= -Math.PI) delta += Math.PI * 2
  return delta
}
