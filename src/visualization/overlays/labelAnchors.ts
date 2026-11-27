import * as THREE from 'three'

/**
 * World-space anchors for DOM labels. The 3D scene projects each anchor every
 * frame and positions the matching element, keeping labels crisp HTML without
 * creating a React root per label.
 */
export interface LabelAnchor {
  position: THREE.Vector3
  element: HTMLElement | null
  visible: boolean
}

export const labelAnchors = new Map<string, LabelAnchor>()

export function setAnchor(id: string, x: number, y: number, z: number, visible = true): LabelAnchor {
  let anchor = labelAnchors.get(id)
  if (!anchor) {
    anchor = { position: new THREE.Vector3(), element: null, visible }
    labelAnchors.set(id, anchor)
  }
  anchor.position.set(x, y, z)
  anchor.visible = visible
  return anchor
}

export function bindAnchorElement(id: string, element: HTMLElement | null) {
  const anchor = labelAnchors.get(id) ?? setAnchor(id, 0, 0, 0, false)
  anchor.element = element
}
