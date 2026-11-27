/** Deterministic hash in [0, 1) used for per-instance visual variation. */
export function hash01(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

export const PALLET_HEIGHT = 0.144
export const PALLET_SIZE = { depth: 1.0, length: 1.2 }

/** Load height for a rack slot, varied deterministically per slot and bounded by beam clearance. */
export function cargoHeight(seed: number, maxHeight: number): number {
  return Math.min(0.8 + hash01(seed) * 0.55, maxHeight)
}
