import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, PointLight, Quaternion, ShaderMaterial, Vector3,
  type Object3D,
} from 'three';
import { chance, ease, type Clock } from '#kit';
import { cut, sketch, type Cutout } from './cutout.ts';
import { assemble, Hinge } from './hinge.ts';
import type { Layer } from './stage.ts';

interface Bit { at: Vector3; go: Vector3; turn: Quaternion; spin: Vector3; size: number; age: number; life: number; fall: number; drag: number; floor: number; wander: number }

/** Many small things in one draw call. */
class Swarm {
  readonly mesh: InstancedMesh;
  readonly #bits: (Bit | null)[];
  #next = 0;
  readonly #fade: boolean;
  constructor(mesh: InstancedMesh, fade: boolean) {
    this.mesh = mesh; this.#fade = fade;
    this.#bits = Array.from({ length: mesh.count }, () => null);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    for (let i = 0; i < mesh.count; i++) { mesh.setMatrixAt(i, new Matrix4().makeScale(0, 0, 0)); mesh.setColorAt(i, new Color()); }
  }
  add(bit: Bit, colour: Color): void { this.#bits[this.#next] = bit; this.mesh.setColorAt(this.#next, colour); this.mesh.instanceColor!.needsUpdate = true; this.#next = (this.#next + 1) % this.#bits.length; }
  update(dt: number, now: number): void {
    const m = new Matrix4(), q = new Quaternion(), s = new Vector3();
    let moved = false;
    this.#bits.forEach((b, i) => {
      if (!b) return;
      moved = true;
      b.age += dt;
      if (b.age >= b.life) { this.#bits[i] = null; this.mesh.setMatrixAt(i, m.makeScale(0, 0, 0)); return; }
      const slow = Math.exp(-b.drag * dt);
      b.go.multiplyScalar(slow); b.go.y -= b.fall * dt;
      if (b.wander) { b.go.x += Math.sin(now * 3 + i) * b.wander * dt; b.go.z += Math.cos(now * 2.3 + i * 2) * b.wander * dt; }
      b.at.addScaledVector(b.go, dt);
      if (b.at.y < b.floor) { b.at.y = b.floor; b.go.set(b.go.x * 0.3, 0, b.go.z * 0.3); b.spin.multiplyScalar(0.2); }
      const angle = b.spin.length() * dt;
      if (angle > 1e-4) b.turn.premultiply(q.setFromAxisAngle(s.copy(b.spin).normalize(), angle));
      const left = 1 - b.age / b.life, size = b.size * (this.#fade ? left : Math.min(1, left * 4));
      this.mesh.setMatrixAt(i, m.compose(b.at, b.turn, s.setScalar(size)));
    });
    if (moved) this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export interface VfxArt {
  blot: (dice: () => number) => string;
  star: (dice: () => number, fill: string, core: string) => string;
  puff: (dice: () => number) => string;
}

/** Paper effects for any scene: scraps, ink, sparks, brush strokes, rising cards. It knows nothing of battles. */
export class Vfx implements Layer {
  readonly root = new Group();
  readonly #clock: Clock;
  readonly #dice = chance(99);
  readonly #scraps: Swarm;
  readonly #sparks: Swarm;
  readonly #flash = new PointLight('#ffffff', 0, 14, 1.6);
  readonly #sources = new Map<string, { at: { x: number; y: number; z: number }; colour: Color }>();
  readonly #art: VfxArt;
  #blots: CanvasTexture[] = [];
  #puffs: Cutout[] = [];
  #owed = 0;

  constructor(clock: Clock, art: VfxArt) {
    this.#clock = clock; this.#art = art;
    const bit = new BufferGeometry();
    bit.setAttribute('position', new BufferAttribute(new Float32Array([-0.5, -0.3, 0, 0.45, -0.42, 0.06, 0.5, 0.34, 0, -0.5, -0.3, 0, 0.5, 0.34, 0, -0.3, 0.46, 0.08]), 3));
    bit.computeVertexNormals();
    const scraps = new InstancedMesh(bit, new MeshStandardMaterial({ side: DoubleSide, roughness: 0.95 }), 420);
    scraps.castShadow = true;
    this.#scraps = new Swarm(scraps, false);
    this.#sparks = new Swarm(new InstancedMesh(new PlaneGeometry(0.075, 0.075), new MeshBasicMaterial({ side: DoubleSide, blending: AdditiveBlending, depthWrite: false, transparent: true }), 360), true);
    this.root.add(scraps, this.#sparks.mesh, this.#flash);
  }

  async load(): Promise<void> {
    this.#puffs = await Promise.all([0, 1, 2].map(() => cut(this.#art.puff(this.#dice), { thick: 4, margin: 4 })));
    this.#blots = await Promise.all([0, 1, 2, 3].map(async () => {
      const image = new Image(), c = sketch(256, 256);
      image.src = `data:image/svg+xml,${encodeURIComponent(this.#art.blot(this.#dice))}`;
      await image.decode();
      c.drawImage(image, 0, 0, 256, 256);
      return new CanvasTexture(c.canvas);
    }));
  }

  update(dt: number, now: number): void {
    this.#scraps.update(dt, now);
    this.#sparks.update(dt, now);
    this.#owed += dt * this.#sources.size * 3.2;
    const list = [...this.#sources.values()];
    while (this.#owed > 1 && list.length) { this.#owed--; const s = list[Math.floor(this.#dice() * list.length)]!; this.#spark(new Vector3(s.at.x, s.at.y + 0.2, s.at.z), s.colour, 0.6, 0.7); }
  }

  /** Scraps of paper knocked loose. `away` is the direction of the blow. */
  scraps(at: Vector3, colours: readonly string[], count: number, power: number, away = new Vector3()): void {
    const d = this.#dice;
    for (let i = 0; i < count; i++) {
      const a = d() * 6.283, up = 1.4 + d() * 4.2;
      this.#scraps.add({
        at: at.clone().add(new Vector3((d() - 0.5) * 0.5, (d() - 0.5) * 0.7, (d() - 0.5) * 0.3)), go: new Vector3(Math.cos(a) * (1 + d() * 2.6), up, Math.sin(a) * (1 + d() * 2)).multiplyScalar(power).addScaledVector(away, power * (2 + d() * 4)),
        turn: new Quaternion().setFromAxisAngle(new Vector3(d(), d(), d()).normalize(), d() * 6), spin: new Vector3(d() - 0.5, d() - 0.5, d() - 0.5).multiplyScalar(26), size: 0.12 + d() * d() * 0.42, age: 0, life: 1.3 + d() * 1.5, fall: 8.5, drag: 1.9, floor: 0.14, wander: 2,
      }, new Color(colours[Math.floor(d() * colours.length)]!));
    }
  }

  #spark(at: Vector3, colour: Color, spread: number, power: number): void {
    const d = this.#dice;
    this.#sparks.add({ at: at.clone().add(new Vector3((d() - 0.5) * 2 * spread, d() * 0.5, (d() - 0.5) * 2 * spread)), go: new Vector3((d() - 0.5) * power * 2, 0.5 + d() * 1.6 * power, (d() - 0.5) * power * 2), turn: new Quaternion().setFromAxisAngle(new Vector3(1, d(), 0).normalize(), -0.5), spin: new Vector3(0, 0, d() * 8), size: 0.5 + d() * 1.1, age: 0, life: 0.8 + d() * 1.7, fall: -0.5, drag: 0.8, floor: 0, wander: 3 }, colour.clone().multiplyScalar(2 + d() * 2.5));
  }
  sparks(at: Vector3, colour: string, count: number, power = 1): void { const c = new Color(colour); for (let i = 0; i < count; i++) this.#spark(at, c, 0.45, power); }

  /** A place that keeps giving off sparks until it is taken away. It may move. */
  smoulder(key: string, at: { x: number; y: number; z: number } | null, colour = '#ff9a3c'): void { if (at) this.#sources.set(key, { at, colour: new Color(colour) }); else this.#sources.delete(key); }

  /** Ink thrown on the page. It soaks in and fades. */
  ink(at: Vector3, colour: string, size: number): void {
    const material = new MeshStandardMaterial({ map: this.#blots[Math.floor(this.#dice() * this.#blots.length)] ?? null, color: colour, transparent: true, roughness: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
    const blot = new Mesh(new PlaneGeometry(1, 1), material);
    blot.rotation.set(-Math.PI / 2, 0, this.#dice() * 6.3);
    blot.position.set(at.x, 0.125 + this.#dice() * 0.01, at.z);
    blot.receiveShadow = true;
    this.root.add(blot);
    void this.#clock.tween(150, k => blot.scale.setScalar(size * (0.3 + 0.7 * k)), ease.out)
      .then(() => this.#clock.wait(2600)).then(() => this.#clock.tween(1800, k => { material.opacity = 1 - k; }, ease.in)).then(() => this.#drop(blot));
  }

  /** The jagged star of a hit, behind the one who takes it. */
  async star(at: Vector3, fill: string, core: string, size: number): Promise<void> {
    const { group, materials } = assemble(await cut(this.#art.star(chance(1 + Math.floor(this.#dice() * 3)), fill, core), { thick: 5, margin: 5 }), { glow: 0.85, shadow: false });
    group.children[0]!.position.y = -200 / 215;
    const holder = new Group();
    holder.add(group); holder.position.copy(at); holder.rotation.set(-0.55, 0, this.#dice() * 0.9 - 0.45);
    this.root.add(holder);
    await this.#clock.tween(70, k => holder.scale.setScalar(size * (0.3 + 0.8 * k)), ease.out);
    await this.#clock.wait(60);
    await this.#clock.tween(230, k => { holder.scale.setScalar(size * (1.1 - 0.5 * k)); holder.rotation.z += 0.004; for (const m of materials) m.paper.burn.value = k * 1.1; }, ease.in);
    this.#drop(holder);
  }

  /** One sweep of a wide brush through an arc around `at`. Angles in radians on the page, 0 to the right. */
  async stroke(at: Vector3, from: number, to: number, radius: number, width: number, colour: string, edge: string, tilt: number, ms = 260): Promise<void> {
    const steps = 40, position = new Float32Array((steps + 1) * 6), uv = new Float32Array((steps + 1) * 4), index: number[] = [];
    for (let i = 0; i <= steps; i++) {
      const k = i / steps, a = from + (to - from) * k, thick = width * Math.sin(Math.PI * Math.min(1, 0.08 + k * 0.9)) ** 0.6;
      for (let j = 0; j < 2; j++) { const r = radius + (j - 0.5) * thick; position.set([Math.cos(a) * r, Math.sin(a) * r, 0], (i * 2 + j) * 3); uv.set([k, j], (i * 2 + j) * 2); }
      if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(position, 3)); geometry.setAttribute('uv', new BufferAttribute(uv, 2)); geometry.setIndex(index);
    const material = new ShaderMaterial({
      transparent: true, side: DoubleSide, depthWrite: false, uniforms: { uHead: { value: 0 }, uTail: { value: 0 }, uInk: { value: new Color(colour) }, uEdge: { value: new Color(edge) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: /* glsl */`varying vec2 vUv; uniform float uHead, uTail; uniform vec3 uInk, uEdge;
        float n(float x){ return fract(sin(x*127.1)*43758.5); }
        void main(){ float lane = floor(vUv.y*26.); float h = n(lane), dry = smoothstep(.35, 1., (uHead - vUv.x)*1.3 + h*.55 - .1);
          if (vUv.x > uHead - h*.07 || vUv.x < uTail + h*.22*step(.01,uTail) || (dry > .62 && n(lane+3.) > .35)) discard;
          float rim = smoothstep(.6,.96, vUv.y); vec3 c = mix(uInk, uEdge, max(rim, smoothstep(.16,0., uHead-vUv.x)*.9)); gl_FragColor = vec4(c*(1.+rim*1.3), 1.); }`,
    });
    const arc = new Mesh(geometry, material);
    arc.position.copy(at); arc.rotation.x = tilt;
    this.root.add(arc);
    await this.#clock.tween(ms * 0.5, k => { material.uniforms.uHead!.value = k * 1.1; }, ease.out);
    await this.#clock.tween(ms * 0.8, k => { material.uniforms.uTail!.value = k * 1.3; }, ease.in);
    geometry.dispose();
    this.#drop(arc);
  }

  /** A line drawn through the air: it runs from the first point to the last, stays for `hold`, and goes after itself. */
  async thread(points: readonly Vector3[], colour: string, edge: string, width: number, ms: number, options: { jag?: number; hold?: number; shine?: number } = {}): Promise<void> {
    const way: Vector3[] = [], d = this.#dice, jag = options.jag ?? 0;
    points.forEach((p, i) => { if (!i) { way.push(p); return; } const a = points[i - 1]!, n = jag ? 7 : 12; for (let k = 1; k <= n; k++) way.push(a.clone().lerp(p, k / n).add(new Vector3(0, jag && k < n ? (d() - 0.5) * jag * 2 : 0, jag && k < n ? (d() - 0.5) * jag : 0))); });
    const position = new Float32Array(way.length * 6), uv = new Float32Array(way.length * 4), index: number[] = [], eye = new Vector3(0, 0.6, 0.8);
    way.forEach((p, i) => {
      const side = way[Math.min(way.length - 1, i + 1)]!.clone().sub(way[Math.max(0, i - 1)]!).cross(eye).normalize().multiplyScalar(width * (jag ? 0.6 + d() * 0.8 : 1)), k = i / (way.length - 1);
      position.set([p.x + side.x, p.y + side.y, p.z + side.z, p.x - side.x, p.y - side.y, p.z - side.z], i * 6); uv.set([k, 0, k, 1], i * 4);
      if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
    });
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(position, 3)); geometry.setAttribute('uv', new BufferAttribute(uv, 2)); geometry.setIndex(index);
    const material = new ShaderMaterial({
      side: DoubleSide, uniforms: { uHead: { value: 0 }, uTail: { value: 0 }, uInk: { value: new Color(colour) }, uEdge: { value: new Color(edge).multiplyScalar(options.shine ?? 1) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 vUv; uniform float uHead, uTail; uniform vec3 uInk, uEdge; void main(){ if (vUv.x > uHead || vUv.x < uTail) discard; gl_FragColor = vec4(mix(uEdge, uInk, smoothstep(.22,.34, abs(vUv.y-.5))), 1.); }',
    });
    const line = new Mesh(geometry, material);
    line.frustumCulled = false;
    this.root.add(line);
    await this.#clock.tween(ms, k => { material.uniforms.uHead!.value = k * 1.01; }, ease.out);
    void this.#clock.wait(options.hold ?? 120).then(() => this.#clock.tween(ms * 1.2, k => { material.uniforms.uTail!.value = k * 1.02; }, ease.in)).then(() => { geometry.dispose(); this.#drop(line); });
  }

  /** A card springs up from the page, stands for `ms`, then folds or burns away. */
  async rise(picture: string, at: Vector3, size: number, options: { glow?: number; ms?: number; end?: 'fold' | 'burn' } = {}): Promise<void> {
    const { group, materials } = assemble(await cut(picture, { thick: 5, margin: 4 }), { glow: options.glow ?? 0 });
    group.scale.setScalar(size);
    const hinge = new Hinge(group, -0.22);
    hinge.root.position.copy(at);
    this.root.add(hinge.root);
    const sway = this.#clock.every((_, now) => { for (const m of materials) { m.paper.bow.value = Math.sin(now * 9 + at.x * 3) * 0.16; m.paper.bend.value = Math.sin(now * 7 + at.z * 2) * 0.25; } });
    await hinge.rise(this.#clock, 360);
    await this.#clock.wait(options.ms ?? 260);
    if (options.end === 'burn') await this.#clock.tween(380, k => { for (const m of materials) m.paper.burn.value = k * 1.3; group.scale.setScalar(size * (1 + k * 0.25)); }, ease.in);
    else await hinge.fall(this.#clock);
    sway();
    this.#drop(hinge.root);
  }

  /** A card that lifts off and fades upward: a blessing. */
  async lift(picture: string, at: Vector3, size: number, glow = 0.5): Promise<void> {
    const { group, materials } = assemble(await cut(picture, { thick: 6, margin: 5 }), { glow });
    const holder = new Group(); holder.add(group); holder.position.copy(at); holder.rotation.x = -0.35;
    this.root.add(holder);
    await this.#clock.tween(420, k => { holder.scale.setScalar(size * k); holder.rotation.y = (1 - k) * 2.6; holder.position.y = at.y + k * 0.5; }, ease.spring);
    await this.#clock.wait(260);
    await this.#clock.tween(360, k => { holder.position.y = at.y + 0.5 + k * 0.7; for (const m of materials) m.paper.burn.value = k * 1.3; }, ease.in);
    this.#drop(holder);
  }

  /** Something thrown from one point to another, turning to follow its path. */
  async fly(picture: string, from: Vector3, to: Vector3, height: number, ms: number, options: { size?: number; glow?: number; trail?: string } = {}): Promise<void> {
    const shaft = await cut(picture, { thick: 4, margin: 3 });
    const { group } = assemble(shaft, { glow: options.glow ?? 0.1 });
    group.children[0]!.position.y = -shaft.height / 2;
    const holder = new Group(); holder.add(group); holder.scale.setScalar(options.size ?? 0.62);
    this.root.add(holder);
    const at = (k: number) => from.clone().lerp(to, k).add(new Vector3(0, Math.sin(Math.PI * k) * height, 0));
    let last = 0;
    await this.#clock.tween(ms, k => {
      const p = at(k), ahead = at(k + 0.02).sub(p);
      holder.position.copy(p);
      holder.rotation.set(-0.3, 0, Math.atan2(ahead.y - ahead.z * 0.6, ahead.x));
      if (options.trail && k - last > 0.07) { last = k; this.sparks(p, options.trail, 2, 0.3); }
    }, ease.linear);
    this.#drop(holder);
  }

  /** Paper dust around the feet. */
  dust(at: Vector3, count: number, size = 1): void {
    for (let i = 0; i < count; i++) {
      const puff = this.#puffs[i % this.#puffs.length];
      if (!puff) return;
      const { group } = assemble(puff), a = (i / count) * 6.283 + this.#dice(), far = 0.35 + this.#dice() * 0.5;
      group.rotation.x = -0.3;
      this.root.add(group);
      void this.#clock.tween(430 + this.#dice() * 240, k => {
        group.position.set(at.x + Math.cos(a) * (0.25 + far * k), at.y + 0.05 + k * 0.24, at.z + Math.sin(a) * (0.16 + far * 0.7 * k));
        group.scale.setScalar(size * 0.55 * Math.sin(Math.PI * Math.min(1, 0.16 + k * 0.84)));
      }, ease.out).then(() => this.#drop(group));
    }
  }

  light(at: Vector3, colour: string, power: number, ms: number): void {
    this.#flash.color.set(colour);
    this.#flash.position.copy(at).add(new Vector3(0, 1, 1.1));
    void this.#clock.tween(ms, k => { this.#flash.intensity = power * (1 - k); }, ease.out);
  }

  #drop(thing: Object3D): void {
    thing.removeFromParent();
    thing.traverse(o => { if (o instanceof Mesh) (o.material as MeshBasicMaterial).dispose(); });
  }
}
