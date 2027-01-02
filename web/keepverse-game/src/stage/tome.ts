import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, ExtrudeGeometry, Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, PointLight, Points, PointsMaterial, RepeatWrapping, Shape, SRGBColorSpace, Vector2 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { chance, type Clock } from '#kit';
import { Batch, type Kind } from './batch.ts';
import { cut, paint, sketch } from './cutout.ts';
import { assemble, Hinge } from './hinge.ts';
import { paper } from './paper.ts';
import type { Layer } from './stage.ts';

/** A piece of scenery standing in the book. Positions are in world units; `size` multiplies the drawing. */
export interface Stand { picture: string; x: number; z: number; size: number; turn?: number; y?: number; /** Hangs on a thread and sways instead of standing. */ hang?: boolean; glow?: number }

/** Draws what is written on one page of the book: -1 is the left page. The box is the space inside the frame. */
export type PagePrint = (c: CanvasRenderingContext2D, side: 1 | -1, box: { x: number; y: number; w: number; h: number }) => void;

/** A compass rose, for a corner of a page. */
export function compass(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.save(); c.translate(x, y); c.lineWidth = 3;
  for (const [k, ink] of [[1, '#9c2b45'], [0.93, '#b98a33'], [0.62, '#b98a33'], [0.3, '#9c2b45']] as const) { c.strokeStyle = ink; c.beginPath(); c.arc(0, 0, r * k, 0, 7); c.stroke(); }
  for (let i = 0; i < 48; i++) { c.rotate(Math.PI / 24); c.beginPath(); c.moveTo(r * 0.93, 0); c.lineTo(r * (i % 2 ? 0.97 : 1), 0); c.stroke(); }
  for (const [size, turn] of [[0.6, Math.PI / 4], [0.9, 0]] as const) for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2 + (i ? 0 : turn));
    for (const [side, fill] of [[1, '#3f5f66'], [-1, '#e7c883']] as const) { c.fillStyle = fill; c.beginPath(); c.moveTo(0, 0); c.lineTo(r * 0.15, r * 0.15 * side); c.lineTo(r * size, 0); c.fill(); c.strokeStyle = '#56425a'; c.lineWidth = 2; c.stroke(); }
  }
  c.restore();
    }

/** Lines of a hand nobody can read, in two chapters. */
const scribble: PagePrint = (c, side, box) => {
  const next = chance(side + 21), left = box.x + 14, right = box.x + box.w - 14, h = box.h + 152;
  // Two chapters, each opened by a big painted letter.
  for (const [from, to] of [[96, h * 0.47], [h * 0.53, h - 96]] as const) {
    c.fillStyle = '#9c2b45'; c.fillRect(left, from, 150, 150); c.strokeStyle = '#d9a23a'; c.lineWidth = 6; c.strokeRect(left + 9, from + 9, 132, 132);
    c.strokeStyle = '#f6e6bf'; c.lineWidth = 9; c.beginPath(); c.moveTo(left + 75, from + 122);
    for (let t = 0; t < 15; t += 0.2) c.lineTo(left + 75 + Math.cos(t) * t * 3.3, from + 76 + Math.sin(t) * t * 3.1); c.stroke();
    for (let y = from + 20, row = 0; y < to; y += 25, row++) {
      let x = row < 6 ? left + 172 : left;
      while (x < right - 20) {
        if (Math.hypot(x - (left + right) / 2, y - h * 0.5) < 250) { x += 20; continue; }
        const word = Math.min(right - x, 16 + next() * 62);
        c.strokeStyle = next() < 0.03 ? '#9c2b45' : '#56425a'; c.globalAlpha = 0.5; c.lineWidth = 2.2; c.beginPath(); c.moveTo(x, y);
        for (let k = 0; k < word; k += 6) { const tall = next() < 0.18 ? 15 : 6.5; c.lineTo(x + k + 2, y - tall * (0.6 + next() * 0.4)); c.lineTo(x + k + 4, y + (next() < 0.08 ? 7 : 0)); }
        c.stroke(); c.globalAlpha = 1;
        x += word + 12;
      }
    }
  }
  compass(c, (left + right) / 2, h * 0.5, 215);
};

const WIDE = 12.6, NEAR = 8.9, FAR = -10.4, TOP = -0.22;

/** The open book on its desk, with the scenery that pops out of it. */
export class Tome implements Layer {
  readonly root = new Group();
  readonly #clock: Clock;
  readonly #stands: Hinge[] = [];
  readonly #hung: { group: Group; phase: number; y: number }[] = [];
  readonly #candle = new PointLight('#ffad5c', 60, 30, 1.7);
  #motes: InstancedMesh | null = null;
  #moteInk: string[] = [];
  #dust: Points | null = null;

  /** How bright the candle on the desk burns; 1 is the evening. */
  candle = 1;
  readonly #sheets: { side: 1 | -1; c: CanvasRenderingContext2D; map: CanvasTexture }[] = [];
  #batch: Batch[] = [];
  #awake = 0;

  /** With `book` false only the desk, its light and its air are there, for a scene that brings its own book. */
  constructor(clock: Clock, book = true) {
    this.#clock = clock;
    if (book) this.root.add(...this.#pages(), this.#cover());
    this.root.add(this.#desk());
    this.#candle.position.set(-13.5, 4.6, 5.5);
    this.root.add(this.#candle);
    this.#lights();
    this.#air(book);
  }

  async furnish(stands: readonly Stand[]): Promise<void> {
    // The same drawing is cut once, however often it stands here. What hangs moves freely; the rest is one draw call.
    const pictures = [...new Set(stands.map(s => s.picture))], sizes = pictures.map(p => Math.max(...stands.filter(s => s.picture === p).map(s => s.size)));
    const cutouts = await Promise.all(pictures.map((p, i) => cut(p, { thick: 11, margin: 5, detail: Math.min(1.3, sizes[i]! * 0.8) })));
    const standing = stands.filter(s => !s.hang), kinds = new Map<string, number>(), list: Kind[] = [];
    for (const s of standing) { const key = `${s.glow ?? 0} ${s.picture}`; if (!kinds.has(key)) { kinds.set(key, list.length); list.push({ card: cutouts[pictures.indexOf(s.picture)]!.cards[0]!, glow: s.glow ?? 0 }); } }
    const batch = list.length ? new Batch(list) : null;
    if (batch) { this.#batch.push(batch); this.root.add(batch.mesh); }
    stands.forEach((s, i) => {
      if (s.hang) {
        const c = cutouts[pictures.indexOf(s.picture)]!, { group } = assemble(c, { glow: s.glow ?? 0, shadow: false });
        group.scale.setScalar(s.size);
        const thread = new Mesh(new BoxGeometry(0.025, 14, 0.025), new MeshBasicMaterial({ color: '#3b2f4a' }));
        thread.position.y = 7 + c.height * s.size * 0.5;
        const swing = new Group();
        swing.position.set(s.x, s.y ?? 4, s.z);
        swing.add(group, thread);
        this.#hung.push({ group: swing, phase: i * 1.7, y: s.y ?? 4 });
        this.root.add(swing);
        return;
      }
      const holder = new Group(), hinge = new Hinge(holder);
      batch!.put(kinds.get(`${s.glow ?? 0} ${s.picture}`)!, holder);
      holder.scale.setScalar(s.size);
      hinge.root.position.set(s.x, TOP + (s.y ?? 0), s.z);
      hinge.root.rotation.y = s.turn ?? 0;
      this.#stands.push(hinge);
      this.root.add(hinge.root);
    });
    this.#awake++;
  }

  /** The book opens: scenery stands up from the back to the front. */
  open(): Promise<unknown> {
    this.#awake++;
    return Promise.all(this.#stands.map((s, i) => s.rise(this.#clock, 1000, i * 30))).then(() => { for (const b of this.#batch) b.settle(); this.#awake = 0; });
  }

  update(_dt: number, now: number): void {
    if (this.#awake) for (const b of this.#batch) b.update();
    for (const h of this.#hung) { h.group.rotation.z = Math.sin(now * 0.5 + h.phase) * 0.02; h.group.rotation.y = Math.sin(now * 0.34 + h.phase) * 0.16; h.group.position.y = h.y + Math.sin(now * 0.4 + h.phase) * 0.05; }
    if (this.#dust) { this.#dust.rotation.y = Math.sin(now * 0.05) * 0.12; this.#dust.position.set(Math.sin(now * 0.13) * 0.5, Math.sin(now * 0.21) * 0.3, 0); }
    this.#candle.intensity = (60 + Math.sin(now * 9.1) * 3 + Math.sin(now * 23.7) * 2.2) * this.candle;
    if (this.#motes) { const c = new Color(); this.#moteInk.forEach((ink, i) => this.#motes!.setColorAt(i, c.set(ink).multiplyScalar(0.34 + 0.12 * Math.sin(now * (0.6 + i * 0.13) + i)))); this.#motes.instanceColor!.needsUpdate = true; }
  }

  #pages(): Mesh[] {
    return [-1, 1].map(side => {
      // The cross-section of half a book: it dives into the gutter and droops at the far edge.
      const top: Vector2[] = [];
      for (let i = 0; i <= 40; i++) {
        const k = i / 40, x = k * WIDE;
        top.push(new Vector2(x * side, TOP - 0.95 * Math.exp(-x * 2.1) - 0.5 * Math.max(0, k - 0.62) ** 2 * 4));
      }
      const shape = new Shape([...top, new Vector2(WIDE * side * 1.006, -1.75), new Vector2(0, -1.9)]);
      const geometry = new ExtrudeGeometry(shape, { depth: NEAR - FAR, bevelEnabled: false });
      geometry.translate(0, 0, FAR);
      const at = geometry.getAttribute('position'), uv = geometry.getAttribute('uv'), normal = geometry.getAttribute('normal');
      for (let i = 0; i < at.count; i++) {
        if (normal.getY(i) > 0.3) uv.setXY(i, side < 0 ? 1 + at.getX(i) / WIDE : at.getX(i) / WIDE, (NEAR - at.getZ(i)) / (NEAR - FAR));
        else uv.setXY(i, -1 + at.getX(i) * 0.02, at.getY(i) * 2.2);
      }
      // Group 0 is the two ends of the block, group 1 everything along it: page, outer edge and bottom.
      const mesh = new Mesh(geometry, [this.#edges(), this.#printed(side)]);
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      return mesh;
    });
  }

  #edges(): MeshStandardMaterial {
    const c = sketch(16, 256), next = chance(5);
    c.fillStyle = '#d9c49a'; c.fillRect(0, 0, 16, 256);
    for (let y = 0; y < 256; y += 3) { c.fillStyle = `rgba(90,62,34,${0.15 + next() * 0.4})`; c.fillRect(0, y, 16, 1 + next()); }
    const map = paint(c.canvas);
    map.wrapS = map.wrapT = RepeatWrapping;
    return new MeshStandardMaterial({ map, roughness: 1 });
  }

  #printed(side: number): MeshStandardMaterial {
    const c = sketch(1024, 1536), map = paint(c.canvas);
    this.#sheets.push({ side: side as 1 | -1, c, map });
    this.#write(side as 1 | -1, c, scribble);
    return new MeshStandardMaterial({ map, roughness: 0.96 });
  }

  /** Writes both pages anew. Without it they carry a hand nobody can read. */
  write(print: PagePrint): void { for (const s of this.#sheets) { this.#write(s.side, s.c, print); s.map.needsUpdate = true; } }

  #write(side: 1 | -1, c: CanvasRenderingContext2D, print: PagePrint): void {
    const w = c.canvas.width, h = c.canvas.height, next = chance(side + 9);
    const warm = c.createLinearGradient(side < 0 ? w : 0, 0, side < 0 ? 0 : w, 0);
    warm.addColorStop(0, '#a98a5c'); warm.addColorStop(0.09, '#dcc595'); warm.addColorStop(0.3, '#efdfb9'); warm.addColorStop(0.9, '#ecd9ae'); warm.addColorStop(1, '#cdb07a');
    c.fillStyle = warm; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 50; i++) { c.fillStyle = `rgba(150,104,48,${next() * 0.05})`; c.beginPath(); c.ellipse(next() * w, next() * h, 20 + next() * 90, 14 + next() * 60, next() * 3, 0, 7); c.fill(); }
    const outer = side < 0 ? 46 : w - 46, inner = side < 0 ? w - 120 : 120, left = Math.min(outer, inner), wide = Math.abs(outer - inner);
    c.strokeStyle = '#7b2b3c'; c.lineWidth = 7; c.strokeRect(left, 46, wide, h - 92);
    c.strokeStyle = '#b98a33'; c.lineWidth = 3; c.strokeRect(left + 16, 62, wide - 32, h - 124);
    c.save(); c.lineCap = 'round'; print(c, side, { x: left + 30, y: 76, w: wide - 60, h: h - 152 }); c.restore();
  }

  #cover(): Group {
    const group = new Group(), leather = new MeshStandardMaterial({ color: '#5b1a2c', roughness: 0.62 }), brass = new MeshStandardMaterial({ color: '#d79a32', roughness: 0.34, metalness: 0.55, emissive: '#5a3006', emissiveIntensity: 0.5 });
    const board = new Mesh(new BoxGeometry(WIDE * 2 + 1.5, 0.34, NEAR - FAR + 1.3), leather);
    board.position.set(0, -2, (NEAR + FAR) / 2);
    board.receiveShadow = board.castShadow = true;
    const corners = [-1, 1].flatMap(x => [0, 1].map(z => new BoxGeometry(1.7, 0.4, 1.7).translate(x * (WIDE + 0.1), -2, z ? NEAR - 0.05 : FAR + 0.05)));
    group.add(board, new Mesh(mergeGeometries(corners)!, brass));
    return group;
  }

  #desk(): Mesh {
    const c = sketch(512, 512), next = chance(12);
    c.fillStyle = '#3a2124'; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 900; i++) { c.strokeStyle = `rgba(${next() < 0.5 ? '18,8,14' : '120,70,48'},${next() * 0.22})`; c.lineWidth = 1 + next() * 2; const y = next() * 512, x = next() * 512; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + 60, y + next() * 5, x + 130, y - next() * 5, x + 200, y); c.stroke(); }
    for (let y = 0; y < 512; y += 128) { c.fillStyle = 'rgba(8,4,10,.7)'; c.fillRect(0, y, 512, 4); }
    const map = new CanvasTexture(c.canvas);
    map.colorSpace = SRGBColorSpace; map.wrapS = map.wrapT = RepeatWrapping; map.repeat.set(5, 5);
    // In many pieces: a single triangle from behind the eye to the far end of the desk may come out before everything else.
    const desk = new Mesh(new PlaneGeometry(90, 90, 18, 18), new MeshStandardMaterial({ map, roughness: 0.55, metalness: 0.05 }));
    desk.rotation.x = -Math.PI / 2; desk.position.y = -2.2; desk.receiveShadow = true;
    return desk;
  }

  /** Dust in the light, and the light itself falling from the window. */
  #air(shafts: boolean): void {
    const c = sketch(32, 32), g = c.createRadialGradient(16, 16, 0, 16, 16, 15), next = chance(33), spots = new Float32Array(90 * 3);
    g.addColorStop(0, 'rgba(255,240,210,1)'); g.addColorStop(1, 'rgba(255,240,210,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32);
    for (let i = 0; i < spots.length; i += 3) spots.set([(next() - 0.5) * 24, 0.5 + next() * 8, (next() - 0.6) * 18], i);
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(spots, 3));
    this.#dust = new Points(geometry, new PointsMaterial({ map: new CanvasTexture(c.canvas), color: '#ffdfae', size: 0.13, transparent: true, opacity: 0.75, blending: AdditiveBlending, depthWrite: false }));
    this.root.add(this.#dust);
    if (!shafts) return;
    const r = sketch(128, 8), fade = r.createLinearGradient(0, 0, 128, 0);
    fade.addColorStop(0, 'rgba(255,220,160,0)'); fade.addColorStop(0.5, 'rgba(255,220,160,1)'); fade.addColorStop(1, 'rgba(255,220,160,0)'); r.fillStyle = fade; r.fillRect(0, 0, 128, 8);
    const map = new CanvasTexture(r.canvas);
    const beams = ([[-7.5, -3, 3.4], [-3.4, -4.5, 2.2], [0.6, -5.5, 4]] as const).map(([x, z, wide]) => new PlaneGeometry(wide, 26).rotateZ(-0.62).rotateX(-0.2).translate(x, 7, z));
    this.root.add(new Mesh(mergeGeometries(beams)!, new MeshBasicMaterial({ map, transparent: true, opacity: 0.09, blending: AdditiveBlending, depthWrite: false, color: '#ffcf8a' })));
  }

  /** Candles far across the room, already out of focus. */
  #lights(): void {
    const c = sketch(128, 128), g = c.createRadialGradient(64, 64, 0, 64, 64, 62);
    g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(0.82, 'rgba(255,255,255,.6)'); g.addColorStop(0.93, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.clearRect(0, 0, 128, 128); c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    const map = new CanvasTexture(c.canvas), next = chance(21);
    const lights = (this.#motes = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map, transparent: true, blending: AdditiveBlending, depthWrite: false }), 16)), at = new Object3D();
    lights.frustumCulled = false;
    for (let i = 0; i < 16; i++) {
      at.position.set((i % 2 ? 1 : -1) * (9 + next() * 15), -1 + next() * 5, -17 - next() * 9);
      at.scale.setScalar(0.7 + next() * 1.9);
      at.rotation.x = -0.6;
      at.updateMatrix();
      lights.setMatrixAt(i, at.matrix);
      this.#moteInk.push(['#ffb35e', '#ff8a4a', '#ffd79a', '#8a7bff'][i % 4]!);
    }
    this.root.add(lights);
  }
}

/** A flat-lying sheet, for ground that is built up in layers. */
export function layFlat(cutout: Awaited<ReturnType<typeof cut>>, y: number, size: number): Mesh {
  const material = paper({ map: cutout.cards[0]!.map, tile: 0.8 });
  const mesh = new Mesh(cutout.cards[0]!.geometry, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.scale.setScalar(size);
  mesh.position.set(0, y, (cutout.height * size) / 2);
  mesh.receiveShadow = true;
  return mesh;
}
