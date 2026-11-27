export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  const hh = String(Math.floor(s / 3600) % 24).padStart(2, '0')
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return `${hh}:${mm}:${ss}`
}

export function formatHour(seconds: number): string {
  return formatClock(seconds).slice(0, 5)
}

export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60)
  return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`
}

const integer = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
export function formatNumber(value: number): string {
  return integer.format(value)
}

export function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`
}
