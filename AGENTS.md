# Warehouse Surveillance & Simulation Platform

## 1. Project Vision

Develop a browser-based warehouse surveillance and simulation platform that provides a high-quality, interactive 3D representation of warehouse operations.

The long-term vision is to evolve the platform into an operational digital twin supporting both simulated and real-world data sources.

Target capabilities include:

- Warehouse operational monitoring.
- Simulation of workers, forklifts, vehicles and inventory movements.
- Operational KPIs and performance analytics.
- Traffic and congestion analysis.
- Safety monitoring and incident detection.
- Scenario configuration and what-if analysis.
- Integration with external telemetry and computer vision systems.

## 2. Technology Stack

- TypeScript
- React
- Vite
- Three.js
- React Three Fiber
- React Three Drei
- Zustand
- Tailwind CSS
- shadcn/ui
- Vitest
- glTF/GLB for external 3D assets

Avoid introducing additional dependencies unless justified.

## 3. Architecture Principles

- Maintain a clear separation between the domain model, simulation engine, visualization and analytics.
- The simulation engine must operate independently of the 3D rendering engine.
- The visualization layer must consume simulation state rather than implement simulation business logic.
- Use a configurable warehouse layout rather than hardcoded geometry.
- Design domain entities so that simulated data sources can eventually be replaced or complemented by real-world data sources.
- Separate simulation time from rendering frame rate.
- Support deterministic and reproducible simulations through configurable random seeds.
- Prefer simple, modular architecture. Avoid premature abstraction and overengineering.

## 4. Visualization Principles

Visual quality is a primary product requirement.

- Use a professional industrial digital twin aesthetic rather than a cartoon or gaming aesthetic.
- Use an orthographic camera with rotation, zoom and pan capabilities.
- Use realistic proportions, consistent materials, soft shadows and appropriate lighting.
- Generate repetitive warehouse structures procedurally.
- Use reusable 3D assets for vehicles, workers and equipment.
- Use instanced meshes for repetitive objects where appropriate.
- Support interactive entity selection and contextual information.
- Support visualization overlays independently of the underlying 3D models.

## 5. Engineering Guidelines

- Use strict TypeScript.
- Prefer clear, descriptive naming.
- Avoid duplicated business logic.
- Keep components and modules focused on a single responsibility.
- Avoid unnecessary dependencies.
- Test simulation rules and calculations independently of the UI.
- Run linting, type checking and relevant tests after implementing changes.
- Document significant architectural decisions.
- Do not silently change established architectural decisions.
- Raise significant technical trade-offs before implementing them.

## 6. Development Approach

Develop incrementally through small, independently verifiable milestones.

Prioritize working functionality over speculative capabilities.

Do not implement future capabilities until explicitly requested, but avoid design decisions that unnecessarily prevent their introduction.

For the initial milestone, prioritize:

- High-quality 3D warehouse visualization.
- Configurable warehouse layout.
- Storage racks and pallets.
- Loading docks and operational zones.
- Camera controls.
- Basic moving entities.
- Simulation clock and playback controls.

Advanced simulation rules, analytics, external integrations and safety monitoring will be introduced in subsequent milestones.

## 7. Backend Technology Strategy

- Use TypeScript as the primary language for core application
  logic, simulation and backend development.
- Use Node.js and Fastify when a backend is required.
- Share domain models and data contracts between frontend
  and backend where appropriate.
- Keep the simulation engine runtime-independent, allowing
  execution in both the browser and Node.js.
- Use Python for specialized capabilities such as computer
  vision, machine learning, optimization and advanced
  simulation.
- Introduce external system integrations through dedicated
  integration adapters.
- Do not introduce a backend, additional services or
  infrastructure until justified by concrete requirements.

## 8. Version Control

- Use Git for version control.
- Keep changes focused and incremental.
- Do not commit changes unless explicitly requested.
- Do not revert or overwrite existing user changes.
- Do not commit secrets, credentials or generated artifacts.
- Update .gitignore when introducing new tooling.
- Summarize implemented changes and verification results
  upon completing each task.