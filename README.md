# Warehouse Surveillance & Simulation Platform

Browser-based 3D digital twin of a distribution centre: configurable layout,
selective racking with ~6,700 simulated pallet positions, a 17-door dock face,
yard traffic, forklifts, pack operatives and a deterministic simulation clock.

![Warehouse digital twin: overview of the application dashboard](docs/references/sample-warehouse-overview.png)

See [AGENTS.md](AGENTS.md) for project guidelines and
[docs/architecture](docs/architecture) for design decisions.

## Getting started

Requires Node.js 22+.

```bash
npm install
npm run dev
```

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Type-check and build for production |
| `npm run typecheck` | Type-check only |
| `npm run lint` | ESLint |
| `npm test` | Run the Vitest suite (simulation, layout, analytics) |

## Using the app

- **Camera:** left-drag to rotate, right-drag to pan, wheel to zoom. The header
  buttons fly to preset views.
- **Playback:** play/pause, restart, 1×/6×/60×/240× speed, and click or drag the
  timeline to seek anywhere in the 06:00–18:00 shift (seeking replays
  deterministically).
- **Selection:** click a forklift, truck, trailer, worker, rack pallet or dock
  door light for details; click a dock door row in the panel to select it.
- **Overlays:** zone tinting and forklift traffic heatmap.

## Configuration

- Layout: `src/config/defaultLayout.ts`
- Simulation parameters (seed, fleet size, arrival rates, speeds):
  `src/simulation/config.ts`
