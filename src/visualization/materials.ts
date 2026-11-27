import * as THREE from 'three'
import type { ServiceLevel } from '@/domain/entities'
import { serviceLevelColors } from '@/config/theme'

/** Shared palette for the industrial digital-twin look. */
export const palette = {
  background: '#eceef1',
  ground: '#e6e8eb',
  floor: '#f3f4f5',
  yard: '#dfe2e6',
  apron: '#d6d9dd',
  rackUpright: '#2f5f9e',
  rackBeam: '#e5772d',
  palletWood: '#c9a576',
  carton: '#c89b62',
  steel: '#4b525a',
  steelLight: '#8a929b',
  safetyYellow: '#f2b51d',
  safetyOrange: '#e8892f',
  dockDoor: '#2b3540',
  truckCab: '#3f55d6',
  trailer: '#f4f5f7',
  tyre: '#1d1f22',
  glass: '#cfdbe6',
  marking: '#ffffff',
  accent: '#2563eb',
} as const

export { serviceLevelColors }

export const cartonShades = ['#d9b689', '#e2c398', '#cfa874', '#e8cfa8', '#d4ae7c', '#c99f6b', '#ead6b4', '#dcb98c']

function standard(color: string, roughness = 0.75, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra })
}

/** Canvas texture that reads as stacked, taped cartons when applied to a pallet load. */
function createCartonTexture(): THREE.Texture | null {
  if (typeof document === 'undefined') return null
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#f2f2f2'
  ctx.fillRect(0, 0, size, size)
  ctx.strokeStyle = 'rgba(70,45,20,0.55)'
  ctx.lineWidth = 2
  // Two tiers of two cartons.
  ctx.beginPath()
  ctx.moveTo(0, size / 2)
  ctx.lineTo(size, size / 2)
  ctx.moveTo(size / 2, 0)
  ctx.lineTo(size / 2, size)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(70,45,20,0.25)'
  ctx.lineWidth = 1
  ctx.strokeRect(1, 1, size - 2, size - 2)
  // Tape strips.
  ctx.fillStyle = 'rgba(255,255,255,0.35)'
  ctx.fillRect(size / 4 - 3, 0, 6, size)
  ctx.fillRect((size * 3) / 4 - 3, 0, 6, size)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function createConcreteTexture(): THREE.Texture | null {
  if (typeof document === 'undefined') return null
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, size, size)
  // Subtle slab joints every 1/4 of the tile.
  ctx.strokeStyle = 'rgba(0,0,0,0.05)'
  ctx.lineWidth = 2
  for (let i = 0; i <= 4; i++) {
    const p = (i * size) / 4
    ctx.beginPath()
    ctx.moveTo(p, 0)
    ctx.lineTo(p, size)
    ctx.moveTo(0, p)
    ctx.lineTo(size, p)
    ctx.stroke()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 8
  return texture
}

const cartonTexture = createCartonTexture()
const concreteTexture = createConcreteTexture()

export const materials = {
  rackUpright: standard(palette.rackUpright, 0.5, 0.35),
  rackBeam: standard(palette.rackBeam, 0.5, 0.25),
  rackBrace: standard('#5a7fb5', 0.55, 0.3),
  palletWood: standard(palette.palletWood, 0.9),
  carton: standard('#ffffff', 0.85, 0, { map: cartonTexture }),
  floor: standard(palette.floor, 0.92, 0, { map: concreteTexture }),
  ground: standard(palette.ground, 1),
  yard: standard(palette.yard, 0.95),
  apron: standard(palette.apron, 0.95),
  marking: standard(palette.marking, 0.6),
  markingYellow: standard(palette.safetyYellow, 0.6),
  markingGrey: standard('#c3c8ce', 0.7),
  markingOrange: standard(palette.safetyOrange, 0.6),
  steel: standard(palette.steel, 0.45, 0.6),
  steelLight: standard(palette.steelLight, 0.4, 0.6),
  safetyYellow: standard(palette.safetyYellow, 0.5, 0.1),
  safetyOrange: standard(palette.safetyOrange, 0.5, 0.1),
  wallBase: standard('#d4d8dc', 0.85),
  glass: new THREE.MeshStandardMaterial({
    color: palette.glass,
    roughness: 0.1,
    metalness: 0.1,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    side: THREE.DoubleSide,
  }),
  dockDoor: standard(palette.dockDoor, 0.55, 0.3),
  dockShelter: standard('#1e2124', 0.9),
  rubber: standard('#151618', 0.9),
  truckCab: standard(palette.truckCab, 0.35, 0.3),
  trailer: standard(palette.trailer, 0.55, 0.1),
  trailerTrim: standard('#c9ced4', 0.5, 0.4),
  chassis: standard('#2a2d31', 0.6, 0.4),
  tyre: standard(palette.tyre, 0.85),
  rim: standard('#b8bec5', 0.35, 0.8),
  darkGlass: standard('#1c2733', 0.15, 0.5),
  chrome: standard('#d9dde1', 0.2, 0.9),
  forkliftBody: standard(palette.safetyYellow, 0.45, 0.15),
  counterweight: standard('#33383e', 0.6, 0.3),
  mast: standard('#3d4349', 0.45, 0.6),
  fork: standard('#25282c', 0.5, 0.6),
  seat: standard('#202224', 0.8),
  hiVis: standard('#ff7a1a', 0.7),
  hiVisLime: standard('#c5e04a', 0.7),
  workwear: standard('#2f3a4a', 0.85),
  skin: standard('#d9a882', 0.8),
  helmet: standard('#f5f5f5', 0.4),
  table: standard('#e3e6ea', 0.6, 0.1),
  tableLegs: standard('#6b737c', 0.5, 0.5),
  conveyor: standard('#9aa3ad', 0.4, 0.6),
  conveyorBelt: standard('#3a3f45', 0.8),
  lightGreen: new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#22c55e', emissiveIntensity: 1.6 }),
  lightRed: new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 1.6 }),
  beacon: new THREE.MeshStandardMaterial({ color: '#ff9d1c', emissive: '#ff8800', emissiveIntensity: 1.2 }),
  headlight: new THREE.MeshStandardMaterial({ color: '#fffbe6', emissive: '#fff4c2', emissiveIntensity: 0.8 }),
  selection: new THREE.MeshBasicMaterial({ color: palette.accent, transparent: true, opacity: 0.85, depthWrite: false }),
  selectionFill: new THREE.MeshBasicMaterial({ color: palette.accent, transparent: true, opacity: 0.12, depthWrite: false }),
}

/** Carton-textured load materials keyed by what a forklift is carrying. */
export const loadMaterials: Record<ServiceLevel | 'inbound', THREE.Material> = {
  inbound: standard(cartonShades[0]!, 0.85, 0, { map: cartonTexture }),
  express: standard(serviceLevelColors.express, 0.85, 0, { map: cartonTexture }),
  standard: standard(serviceLevelColors.standard, 0.85, 0, { map: cartonTexture }),
  economy: standard(serviceLevelColors.economy, 0.85, 0, { map: cartonTexture }),
}

/** Shared unit geometries; meshes scale them rather than allocating new ones. */
export const geometries = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cylinder: new THREE.CylinderGeometry(1, 1, 1, 20),
  wheel: new THREE.CylinderGeometry(1, 1, 1, 24).rotateX(Math.PI / 2),
  sphere: new THREE.SphereGeometry(1, 20, 14),
  plane: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
}
