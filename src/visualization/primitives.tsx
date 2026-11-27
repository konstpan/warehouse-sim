import { useLayoutEffect, useRef, type ComponentProps } from 'react'
import * as THREE from 'three'
import { geometries } from './materials'

type Vec3 = [number, number, number]

interface BoxProps extends Omit<ComponentProps<'mesh'>, 'scale' | 'geometry'> {
  size: Vec3
  material: THREE.Material
  shadows?: boolean
}

/** Axis-aligned box positioned by its centre and sized in metres. */
export function Box({ size, material, shadows = true, ...props }: BoxProps) {
  return <mesh geometry={geometries.box} material={material} scale={size} castShadow={shadows} receiveShadow={shadows} {...props} />
}

/** Box positioned by its minimum corner, which is easier for layout-driven geometry. */
export function BoxFrom({ min, size, ...props }: Omit<BoxProps, 'position'> & { min: Vec3 }) {
  return <Box size={size} position={[min[0] + size[0] / 2, min[1] + size[1] / 2, min[2] + size[2] / 2]} {...props} />
}

export interface InstanceSpec {
  position: Vec3
  scale: Vec3
  rotation?: Vec3
  color?: string
}

const tempObject = new THREE.Object3D()
const tempColor = new THREE.Color()

interface InstancedBoxesProps {
  instances: InstanceSpec[]
  material: THREE.Material
  geometry?: THREE.BufferGeometry
  castShadow?: boolean
  receiveShadow?: boolean
}

/** Static instanced boxes for repetitive structure (racking, markings, stacks). */
export function InstancedBoxes({ instances, material, geometry = geometries.box, castShadow = true, receiveShadow = true }: InstancedBoxesProps) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    instances.forEach((instance, i) => {
      tempObject.position.set(...instance.position)
      tempObject.scale.set(...instance.scale)
      tempObject.rotation.set(...(instance.rotation ?? [0, 0, 0]))
      tempObject.updateMatrix()
      mesh.setMatrixAt(i, tempObject.matrix)
      if (instance.color) mesh.setColorAt(i, tempColor.set(instance.color))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [instances])
  return (
    <instancedMesh
      key={instances.length}
      ref={ref}
      args={[geometry, material, Math.max(instances.length, 1)]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    />
  )
}

