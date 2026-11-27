import { useEffect } from 'react'
import { useSimulationStore } from './simulationStore'

const SNAPSHOT_INTERVAL_MS = 150

/**
 * Drives the simulation runner from the browser's animation clock, independently
 * of the 3D render loop, and publishes low-frequency snapshots for the UI.
 */
export function useSimulationLoop() {
  useEffect(() => {
    let frame = 0
    let last = performance.now()
    let lastSnapshot = 0
    const loop = (now: number) => {
      const { runner, refreshSnapshot, playing } = useSimulationStore.getState()
      runner.tick((now - last) / 1000)
      last = now
      if (now - lastSnapshot > SNAPSHOT_INTERVAL_MS && (runner.playing || playing)) {
        lastSnapshot = now
        refreshSnapshot()
      }
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [])
}
