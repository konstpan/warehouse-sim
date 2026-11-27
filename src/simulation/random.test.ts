import { describe, expect, it } from 'vitest'
import { SeededRandom } from './random'

describe('SeededRandom', () => {
  it('produces identical sequences for identical seeds', () => {
    const a = new SeededRandom(42)
    const b = new SeededRandom(42)
    expect(Array.from({ length: 20 }, () => a.next())).toEqual(Array.from({ length: 20 }, () => b.next()))
  })

  it('produces different sequences for different seeds', () => {
    expect(new SeededRandom(1).next()).not.toEqual(new SeededRandom(2).next())
  })

  it('keeps integers within inclusive bounds', () => {
    const rng = new SeededRandom(7)
    const values = Array.from({ length: 2000 }, () => rng.int(3, 6))
    expect(Math.min(...values)).toBe(3)
    expect(Math.max(...values)).toBe(6)
  })
})
