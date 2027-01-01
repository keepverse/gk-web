import { BatchedMesh, Box3, BufferAttribute, BufferGeometry, Object3D, Sphere, Vector3, type Texture } from 'three';
import { paint, sketch, type Card } from './cutout.ts';
import { paper, type PaperMaterial } from './paper.ts';

/** Many drawings on one sheet. Returns where each one lies, in texture coordinates. */
export function atlas(pictures: readonly HTMLCanvasElement[], paperColour = '#f3e7cb'): { map: Texture; places: { x: number; y: number; w: number; h: number }[] } {
  const gap = 6, area = pictures.reduce((sum, p) => sum + (p.width + gap) * (p.height + gap), 0);
  const width = Math.max(Math.max(...pictures.map(p => p.width)) + gap * 2, area > 3.2e6 ? 4096 : area > 9e5 ? 2048 : 1024);
  const order = pictures.map((_, i) => i).sort((a, b) => pictures[b]!.height - pictures[a]!.height), at: { x: number; y: number }[] = [];
  let x = gap, y = gap, row = 0;
  for (const i of order) {
    const p = pictures[i]!;
    if (x + p.width + gap > width) { x = gap; y += row + gap; row = 0; }
    at[i] = { x, y };
    x += p.width + gap; row = Math.max(row, p.height);
  }
  const height = y + row + gap, c = sketch(width, height);
  c.fillStyle = paperColour;
  c.fillRect(0, 0, width, height);
  pictures.forEach((p, i) => c.drawImage(p, at[i]!.x, at[i]!.y));
  return { map: paint(c.canvas), places: pictures.map((p, i) => ({ x: at[i]!.x / width, y: 1 - (at[i]!.y + p.height) / height, w: p.width / width, h: p.height / height })) };
}

/** A copy of a card's shape that reads its drawing from the shared sheet. */
export function onAtlas(card: Card, place: { x: number; y: number; w: number; h: number }): BufferGeometry {
  const g = new BufferGeometry(), uv = card.geometry.getAttribute('uv'), moved = new Float32Array(uv.count * 2);
  for (let i = 0; i < uv.count; i++) { moved[i * 2] = place.x + Math.min(1, Math.max(0, uv.getX(i))) * place.w; moved[i * 2 + 1] = place.y + Math.min(1, Math.max(0, uv.getY(i))) * place.h; }
  g.setAttribute('position', card.geometry.getAttribute('position'));
  g.setAttribute('normal', card.geometry.getAttribute('normal'));
  g.setAttribute('uv', new BufferAttribute(moved, 2));
  return g;
}

/** How a kind of piece lives by itself: how far it bends, its own light, how far it drifts. */
export interface Life { sway?: number; glow?: number; drift?: number }
export interface Kind extends Life { card: Card }

/** One placed piece. Move `object` like anything in the scene while `awake`. */
export interface Piece { readonly object: Object3D; awake: boolean; remove(): void }

/** Any number of standing and lying cards in one draw call. All kinds are given at the start; pieces come and go. */
export class Batch {
  readonly mesh: BatchedMesh;
  readonly material: PaperMaterial;
  readonly #kinds: number[];
  readonly #pieces = new Map<number, Piece>();

  constructor(kinds: readonly Kind[], shadow = true) {
    const sheet = atlas(kinds.map(k => k.card.map.image as HTMLCanvasElement));
    this.material = paper({ map: sheet.map, binding: 'batched' });
    const shapes = kinds.map((k, i) => {
      const g = onAtlas(k.card, sheet.places[i]!), n = g.getAttribute('position').count, live = new Float32Array(n * 3);
      for (let v = 0; v < n; v++) live.set([k.sway ?? 0, k.glow ?? 0, k.drift ?? 0], v * 3);
      g.setAttribute('aLive', new BufferAttribute(live, 3));
      g.boundingBox = new Box3().setFromBufferAttribute(g.getAttribute('position') as BufferAttribute).expandByScalar(0.2);
      g.boundingSphere = g.boundingBox.getBoundingSphere(new Sphere(new Vector3()));
      return g;
    });
    this.mesh = new BatchedMesh(64, shapes.reduce((sum, g) => sum + g.getAttribute('position').count, 0), 0, this.material);
    this.mesh.castShadow = shadow;
    this.mesh.receiveShadow = true;
    this.mesh.sortObjects = false;
    this.mesh.frustumCulled = false;
    this.#kinds = shapes.map(g => this.mesh.addGeometry(g));
  }

  /** Adds a piece of one kind under a parent of your own. */
  put(kind: number, parent: Object3D): Piece {
    if (this.#pieces.size >= this.mesh.maxInstanceCount) this.mesh.setInstanceCount(this.mesh.maxInstanceCount * 2);
    const id = this.mesh.addInstance(this.#kinds[kind]!), object = new Object3D();
    parent.add(object);
    const piece: Piece = { object, awake: true, remove: () => { if (this.#pieces.delete(id)) { this.mesh.deleteInstance(id); object.removeFromParent(); } } };
    this.#pieces.set(id, piece);
    return piece;
  }

  /** Call once a frame, after everything moved. Pieces at rest cost nothing. */
  update(): void {
    for (const [id, p] of this.#pieces) if (p.awake) { p.object.updateWorldMatrix(true, false); this.mesh.setMatrixAt(id, p.object.matrixWorld); }
  }
  /** Lets every piece rest once it has been drawn in its place. */
  settle(): void { this.update(); for (const p of this.#pieces.values()) p.awake = false; }

  dispose(): void { this.material.map?.dispose(); this.material.dispose(); this.mesh.dispose(); }
}
