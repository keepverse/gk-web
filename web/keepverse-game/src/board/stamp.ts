import { Color, DynamicDrawUsage, InstancedMesh, type BufferGeometry, type Material, type Matrix4, type Texture } from 'three';

/** Many copies of one flat mark in one draw call, set each time the choice changes. Nothing is drawn while it has none,
 *  and it makes room by itself when there are more than ever before: a mark is never silently left out. */
export class Stamp<M extends Material = Material> {
  #mesh: InstancedMesh<BufferGeometry, M>;
  readonly #order: number;

  constructor(geometry: BufferGeometry, material: M, order = 2, room = 32) { this.#order = order; this.#mesh = this.#make(geometry, material, room); }

  /** What stands in the scene. Put it there once; it is replaced in its place when it grows. */
  get mesh(): InstancedMesh<BufferGeometry, M> { return this.#mesh; }
  get material(): M { return this.#mesh.material; }

  #make(geometry: BufferGeometry, material: M, room: number): InstancedMesh<BufferGeometry, M> {
    const mesh = new InstancedMesh(geometry, material, room);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = this.#order;
    return mesh;
  }

  /** It goes with its shape, its ink and the picture on it. */
  dispose(): void { const { geometry, material } = this.#mesh; (material as M & { map?: Texture | null }).map?.dispose(); geometry.dispose(); material.dispose(); this.#mesh.dispose(); }

  set(places: readonly Matrix4[], inks?: readonly (string | Color)[]): void {
    const n = places.length, old = this.#mesh, c = new Color();
    if (n > old.instanceMatrix.count) {
      this.#mesh = this.#make(old.geometry, old.material, Math.max(n, old.instanceMatrix.count * 2));
      old.parent?.add(this.#mesh);
      old.removeFromParent();
      // Only its own buffers: shape and material live on in the larger one.
      old.dispose();
    }
    const mesh = this.#mesh;
    mesh.count = n; mesh.visible = n > 0;
    for (let i = 0; i < n; i++) { mesh.setMatrixAt(i, places[i]!); if (inks) mesh.setColorAt(i, c.set(inks[i]!)); }
    mesh.instanceMatrix.needsUpdate = true;
    if (inks && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
}
