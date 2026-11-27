import { Pause, Play, SkipBack } from 'lucide-react'
import { useRef, type PointerEvent } from 'react'
import { Button } from '@/components/ui/button'
import { formatClock, formatHour } from '@/lib/format'
import { SPEED_OPTIONS, useSimulationStore } from '@/state/simulationStore'

/** Play/pause, speed selection and a scrubbable shift timeline. */
export function PlaybackBar() {
  const time = useSimulationStore((s) => s.snapshot.time)
  const playing = useSimulationStore((s) => s.playing)
  const speed = useSimulationStore((s) => s.speed)
  const runner = useSimulationStore((s) => s.runner)
  const { togglePlaying, setSpeed, seek, restart } = useSimulationStore.getState()
  const track = useRef<HTMLDivElement>(null)

  const start = runner.shiftStart
  const end = runner.shiftEnd
  const progress = (time - start) / (end - start)
  const hours = Array.from({ length: Math.round((end - start) / 3600) + 1 }, (_, i) => start + i * 3600)

  const seekFromPointer = (event: PointerEvent<HTMLDivElement>) => {
    const rect = track.current?.getBoundingClientRect()
    if (!rect) return
    const k = Math.min(Math.max((event.clientX - rect.left) / rect.width, 0), 1)
    seek(start + k * (end - start))
  }

  return (
    <div className="pointer-events-auto w-[min(1020px,calc(100vw-700px))] min-w-[520px] rounded-xl border border-neutral-200/80 bg-white/95 px-3 pt-3 pb-2 shadow-[0_1px_3px_rgba(15,23,42,0.06),0_8px_24px_rgba(15,23,42,0.08)] backdrop-blur">
      <div className="flex items-center gap-2">
        <Button size="icon" className="size-10 ring-2 ring-neutral-900 ring-offset-2" onClick={togglePlaying} aria-label={playing ? 'Pause' : 'Play'}>
          {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
        </Button>
        <Button size="icon" variant="outline" className="size-10" onClick={restart} aria-label="Restart shift">
          <SkipBack className="size-4" />
        </Button>
        <span className="ml-2 font-mono text-[17px] text-neutral-900 tabular-nums">{formatClock(time)}</span>
        <div className="ml-auto flex gap-1.5">
          {SPEED_OPTIONS.map((s) => (
            <Button key={s} size="sm" variant={speed === s ? 'default' : 'outline'} className="h-9 w-12 font-mono" onClick={() => setSpeed(s)}>
              {s}×
            </Button>
          ))}
        </div>
      </div>
      <div
        ref={track}
        className="relative mt-3 h-4 cursor-pointer"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          seekFromPointer(e)
        }}
        onPointerMove={(e) => {
          if (e.buttons === 1) seekFromPointer(e)
        }}
      >
        <div className="absolute inset-x-0 top-1.5 h-1.5 rounded-full bg-neutral-100" />
        <div className="absolute top-1.5 left-0 h-1.5 rounded-full bg-neutral-900" style={{ width: `${progress * 100}%` }} />
        {hours.map((h) => (
          <div key={h} className="absolute top-0.5 h-3.5 w-px bg-neutral-300" style={{ left: `${((h - start) / (end - start)) * 100}%` }} />
        ))}
        <div className="absolute top-0 h-4 w-1 -translate-x-1/2 rounded-sm bg-neutral-900" style={{ left: `${progress * 100}%` }} />
      </div>
      <div className="mt-0.5 flex justify-between font-mono text-[10px] text-neutral-400">
        <span>{formatHour(start)}</span>
        <span>{formatHour((start + end) / 2)}</span>
        <span>{formatHour(end)}</span>
      </div>
    </div>
  )
}
