# ADR 0001 — Milestone 1 architecture

Status: accepted · 2026-11-27

## Context

Milestone 1 delivers an interactive 3D warehouse visualization backed by a
basic simulation (AGENTS.md §6). The design must keep simulation, domain,
visualization and analytics separate, stay deterministic, and leave room for
real telemetry sources and a Node.js runtime later.

## Decisions

### Layered modules

| Layer | Path | Depends on |
| --- | --- | --- |
| Domain types | `src/domain` | nothing |
| Layout configuration | `src/config` | domain |
| Derived geometry | `src/layout` | domain, config |
| Simulation engine | `src/simulation` | domain, layout |
| Analytics | `src/analytics` | domain, layout, simulation (read-only) |
| App state | `src/state` | all of the above |
| 3D visualization | `src/visualization` | layout, state (reads engine state) |
| Dashboard UI | `src/ui`, `src/components/ui` | state, analytics |

`src/simulation`, `src/layout`, `src/analytics` and `src/domain` import no React,
Three.js or DOM APIs, so the engine runs unchanged in Node.js (the Vitest suite
runs it headless).

### Configurable layout

`WarehouseLayoutConfig` (`src/config/defaultLayout.ts`) declares the building,
zones, rack blocks, bulk storage, dock doors, pack stations and yard.
`buildWarehouseModel` derives rack rows, aisles, ~6,700 pallet slots, staging
lanes and parking spots from it. The simulation and the renderer both consume
this derived model; nothing is hardcoded in the scene.

### Discrete-event simulation with analytic motion

The engine (`src/simulation/engine.ts`) is discrete-event: every entity has one
current `Activity` (wait, turn, travel, lift) with a start and end time, and the
engine processes the earliest event until it reaches the requested time.
Positions are evaluated analytically from the activity (trapezoidal velocity
profile along a polyline route), so:

- simulation time is fully decoupled from frame rate: the renderer samples the
  pose at the current simulation time every frame;
- results are identical regardless of how time is stepped (covered by tests);
- a full 12-hour shift computes in ~150 ms, so seeking backwards simply replays
  from shift start with the same seed.

All randomness comes from a seeded `SeededRandom` (mulberry32).

`SimulationRunner` maps wall-clock time × speed onto simulation time and is the
only piece the browser loop (`useSimulationLoop`) touches.

### Simulated processes (milestone 1 scope)

- Inbound trucks arrive (exponential inter-arrival), reverse onto a free door,
  and a dock crew unloads pallets onto the floor staging lane.
- Forklifts put inbound pallets away into random empty rack slots and pick
  outbound orders from occupied slots onto outbound lanes; routing follows
  rack aisles and cross aisles.
- Outbound orders are fully staged before the crew loads the trailer; the
  truck then departs.
- Pack operatives cycle between bench and cart; dropped trailers sit in the yard.

Collision avoidance, congestion, labour rules and order/SKU modelling are out of
scope for this milestone.

### Rendering

- React Three Fiber with an orthographic camera, OrbitControls and animated
  view presets.
- Repetitive structure (racking, pallets, markings, columns) uses instanced
  meshes generated from the layout; pallet instances are shown or hidden from
  simulated slot/lane state.
- Vehicles and people are procedural models in `src/visualization/assets`,
  authored in metres with the simulation reference point as origin and +X
  forward so they can later be swapped for glTF assets one-to-one.
- Lighting: hemisphere + shadow-casting directional light, a procedural
  Lightformer environment (no external HDR download) and neutral tone mapping.
- Overlays (zones, traffic heatmap) and the selection marker are independent of
  the models. Zone and selection labels are DOM elements positioned by a single
  per-frame projector (`overlays/Labels.tsx`) rather than one React root per
  label.

### State and UI

Zustand holds the runner, playback state, selection, overlay and a
low-frequency snapshot (KPIs, dock summaries, truck ids) refreshed ~7 times per
second. The 3D scene reads the engine directly inside `useFrame`, so per-frame
motion never re-renders React. UI primitives follow shadcn/ui conventions
(`components.json`, `cva` + `tailwind-merge`).

## Consequences

- Swapping in real telemetry means producing the same entity/activity state
  (or poses) from an adapter instead of the engine; the renderer is unaffected.
- Current scene cost is ~1,900 draw calls, mostly from per-part vehicle meshes.
  Merging each vehicle model into a few geometries (or loading optimised glTF)
  is the obvious next performance step if fleet sizes grow.
- Bulk floor stacks are initialised by the engine but not yet operated on.
