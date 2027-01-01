import { attributeArtOf, bloom, bough, cloud, crown, fern, medal, medalSize, moon, nightStar, nodeRankOf, pine, ridge, skyRing, spray, trunk, type AttributeArt, type NodeLook } from '#art';
import { chance, ease, Spring } from '#kit';
import type { ContentId, TreeView } from '#port';
import { assemble, cut, Hinge, SCALE, sketch, Tome, type Cutout, type Layer, type PaperMaterial, type Stage, type Stand, type Vfx } from '#stage';
import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import type { TreeNode } from './plan.ts';

/** World units for one unit of the view. The tree is a little wider than tall, as the page is. */
const X = 0.0252, Y = 0.0192;
/** Where the first node is: above the gutter, towards the back of the page. */
const ROOT = new Vector3(0, 5.55, -2.4), FOOT = -0.3;
/** Size of a medal against its drawing. */
const MEDAL = 1.5;

/** Night behind the tree: torn sheets, one behind another, with the light in the middle. */
export class Glade extends Tome {
  constructor(stage: Stage) {
    super(stage.clock);
    const c = sketch(256, 256), g = c.createRadialGradient(128, 112, 6, 128, 120, 128);
    g.addColorStop(0, '#8fc3c4'); g.addColorStop(0.35, '#5f97ab'); g.addColorStop(0.75, '#3c5f92'); g.addColorStop(1, '#2a3567');
    c.fillStyle = g; c.fillRect(0, 0, 256, 256);
    const light = new Mesh(new PlaneGeometry(44, 30), new MeshBasicMaterial({ map: new CanvasTexture(c.canvas), color: '#a9b4c4' }));
    light.position.set(0.5, 8, -16);
    this.root.add(light);
  }
  load(): Promise<void> {
    const d = chance(17), stands: Stand[] = [
      { picture: skyRing('#3a5687', '#6a8ab4', 205, d), x: 0.6, y: -6.5, z: -14.4, size: 9.4 },
      { picture: skyRing('#2c3f70', '#54709f', 232, d), x: 0.4, y: -5.6, z: -12.6, size: 8.6 },
      { picture: skyRing('#212b56', '#435a8b', 262, d), x: 0.8, y: -4.6, z: -10.9, size: 7.9 },
      { picture: moon(), x: 7.9, z: -12, y: 11.4, size: 1.5, hang: true, glow: 0.75 },
      { picture: cloud(d), x: -8.6, z: -11.4, y: 9.4, size: 1.7, hang: true },
      { picture: cloud(d), x: 9.6, z: -10.2, y: 8.4, size: 1.3, hang: true },
      { picture: ridge(d, '#3d5f86', '#6d93ac', 200, 0), x: -5.4, z: -10.2, size: 2.9 }, { picture: ridge(d, '#3d5f86', '#6d93ac', 210, 0), x: 6.6, z: -10.1, size: 2.9 },
      { picture: ridge(d, '#25566b', '#5b94a0', 150, 0), x: -7.4, z: -9.3, size: 2.5 }, { picture: ridge(d, '#25566b', '#5b94a0', 160, 0), x: 7.2, z: -9.2, size: 2.5 },
    ];
    for (const [x, y, z, size] of [[-3.6, 11.9, -9.6, 0.5], [3.1, 12.4, -9.8, 0.42], [-10.6, 7.3, -9, 0.45], [5.9, 9.2, -10.2, 0.4], [-6.4, 11.2, -10, 0.36], [11, 6.6, -9.4, 0.4]] as const) stands.push({ picture: nightStar('#ffd980'), x, y, z, size, hang: true, glow: 0.9 });
    for (const [x, z, size, turn] of [[-11.3, -7.6, 1.5, 0.2], [-9.8, -8.2, 1.2, 0.1], [-8.4, -7.8, 0.95, 0], [9.6, -8, 1.25, -0.1], [11, -7.5, 1.55, -0.2], [8.2, -7.9, 0.9, 0]] as const) stands.push({ picture: pine(d, '#1b4953', '#4f8c8c'), x, z, size, turn });
    for (const [x, z, size, turn] of [[-11.5, 3.6, 1.35, 0.3], [-9.6, 5, 0.95, 0.2], [11.6, 3.4, 1.3, -0.3], [-4.6, -4.6, 0.8, 0], [4.9, -4.4, 0.85, 0], [-2.4, -1.2, 0.5, 0], [2.7, -1.3, 0.55, 0]] as const) stands.push({ picture: fern(d, '#173f48', '#3f8379'), x, z, size, turn });
    return this.furnish(stands);
  }
}

const ribbonShader = /* glsl */`
varying vec2 vUv; uniform float uHead, uTail, uLong, uTime, uStitch, uFlip; uniform vec3 uInk, uCore;
void main(){
  float u = uFlip > .5 ? 1.-vUv.x : vUv.x, v = abs(vUv.y-.5)*2.;
  if (u > uHead || u < uTail) discard;
  if (uStitch > .5) {
    float x = fract(u*uLong*2.1 - uTime*.55); vec2 p = vec2((abs(x-.34)-.2)*4., v*.95);
    float d = length(vec2(max(p.x, 0.), p.y)); if (d > .84 || x > .74) discard;
    gl_FragColor = vec4(mix(uCore*1.25, uInk, smoothstep(.46, .56, d)), 1.); return;
  }
  float bead = smoothstep(.55, 1., sin(u*uLong*3.1 - uTime*2.3)*.5+.5), lead = uHead < 1. ? smoothstep(.22, 0., uHead-u) : 0.;
  float wide = .3 + .22*bead + .5*lead;
  float a = smoothstep(wide, wide*.35, v);
  gl_FragColor = vec4(mix(uInk, uCore, bead*.7+lead)*(1. + bead*1.1 + lead*4.5), a*(.55+.4*bead+lead));
}`;

interface Ribbon { mesh: Mesh<BufferGeometry, ShaderMaterial>; set: (values: { head?: number; tail?: number; flip?: boolean }) => void }
interface Link { a: ContentId; b: ContentId; stage: number; holder: Group; turn: 1 | -1; wood: PaperMaterial[]; sap: Ribbon; thread: Ribbon; alive: boolean; colour: number }
interface Leafage { root: Group; materials: PaperMaterial[]; angle: number; phase: number; size: number }
interface Fruit {
  node: TreeNode; art: AttributeArt; holder: Group; flip: Group; faces: Partial<Record<NodeLook, Group>>; look: NodeLook; petals: readonly [Group, Group]; halo: Mesh<PlaneGeometry, MeshBasicMaterial>;
  leaves: Leafage[]; lift: Spring; size: Spring; stir: number; reach: number; stage: number;
}

const lookOf = (n: TreeNode): NodeLook => (n.state === 'owned' ? 'owned' : n.state === 'open' ? 'open' : 'closed');
const BARE = { wood: new Color('#e2d3b4'), leaf: new Color('#b9c6c4') };

/** The tree itself: wood, leaves and medals standing in the gutter of the book. Owned parts have colour; the rest is bare paper. */
export class Grove implements Layer {
  readonly root = new Group();
  readonly #stage: Stage;
  readonly #vfx: Vfx;
  readonly #hinge: Hinge;
  readonly #tree = new Group();
  readonly #fruits = new Map<ContentId, Fruit>();
  readonly #links: Link[] = [];
  readonly #far: Leafage[] = [];
  #pointed: ContentId | null = null;
  #gust = 0;

  constructor(stage: Stage, vfx: Vfx) {
    this.#stage = stage; this.#vfx = vfx;
    this.#hinge = new Hinge(this.#tree, -0.09);
    this.#hinge.root.position.set(ROOT.x, FOOT, ROOT.z);
    this.root.add(this.#hinge.root);
  }

  async load(view: TreeView): Promise<void> {
    const d = chance(23), halo = this.#glow(), nodes = new Map(view.nodes.map(n => [n.id, n]));
    const steps = new Map<ContentId, number>(view.nodes.filter(n => n.x === 0 && n.y === 0).map(n => [n.id, 0]));
    for (let more = true; more;) { more = false; for (const [a, b] of view.links) for (const [p, q] of [[a, b], [b, a]] as const) if (steps.has(p) && (steps.get(q) ?? 99) > steps.get(p)! + 1) { steps.set(q, steps.get(p)! + 1); more = true; } }

    const old = await cut(trunk(d), { thick: 22, margin: 6, detail: 1 }), body = assemble(old).group;
    body.scale.set(1, (ROOT.y - FOOT + 0.25) / old.height, 1);
    body.position.z = -0.12;
    this.#tree.add(body);

    // Far leaves give the whole tree one shape.
    await Promise.all([[0, 232, 1.95, '#2d5d6e', '#4f8a96'], [-128, 150, 1.7, '#2d5d6e', '#4f8a96'], [130, 155, 1.7, '#2d5d6e', '#4f8a96'], [-226, 45, 1.6, '#285269', '#477a8c'], [228, 50, 1.6, '#285269', '#477a8c'], [-70, 60, 1.7, '#22455c', '#3d677e'], [80, 55, 1.7, '#22455c', '#3d677e'], [-205, -75, 1.35, '#22455c', '#3d677e'], [208, -70, 1.35, '#22455c', '#3d677e'], [-140, -195, 1.2, '#285269', '#477a8c'], [142, -195, 1.2, '#285269', '#477a8c'], [0, 300, 1.3, '#285269', '#477a8c']].map(async ([x, y, size, fill, light], i) => {
      const { group, materials } = assemble(await cut(crown(fill as string, light as string, d), { thick: 7, margin: 4, paper: '#8fb0b6', detail: 1 }));
      group.children[0]!.position.y = -210 * SCALE;
      const root = new Group();
      root.add(group); root.position.copy(this.#spot(x as number, -(y as number))).setZ(-1.1 - (i % 3) * 0.22);
      this.#tree.add(root);
      this.#far.push({ root, materials, angle: 0, phase: i * 1.3, size: size as number });
    }));

    await Promise.all(view.links.map(async ([a, b]) => {
      const from = (steps.get(a) ?? 0) <= (steps.get(b) ?? 0) ? a : b, to = from === a ? b : a, p = nodes.get(from)!, q = nodes.get(to)!, deep = steps.get(to) ?? 1;
      const arm = q.arm ?? null, art = attributeArtOf(arm), start = this.#spot(p.x, p.y), end = this.#spot(q.x, q.y), long = start.distanceTo(end);
      const thick = arm === null ? [42, 32] as const : ([[128, 90], [88, 62], [62, 38]] as const)[Math.min(2, deep - 1)]!;
      const slim = art.grows === 'willow' ? 0.72 : art.grows === 'oak' ? 1.12 : 0.95;
      const wood = bough(art, long / SCALE, thick[0] * slim, thick[1] * slim, d), { group, materials } = assemble(await cut(wood.picture, { thick: 12, margin: 6, detail: 0.9 }));
      group.position.set((wood.width / 2 - wood.root[0]) * SCALE, -(wood.height - wood.root[1]) * SCALE, 0);
      const holder = new Group(), turn = end.x < start.x - 0.01 ? -1 : 1;
      holder.position.copy(start).setZ(arm === null ? 0.1 : 0.04 - deep * 0.03);
      holder.rotation.z = Math.atan2(end.y - start.y, end.x - start.x);
      holder.add(group);
      const spine = wood.spine.map(([x, y]) => [x * SCALE, -y * SCALE] as const);
      const sap = this.#ribbon(spine, long, 0.3, art.ink, '#ffe9a0', false), thread = this.#ribbon(spine, long, 0.24, '#3a1420', '#ffd257', true);
      holder.add(sap.mesh, thread.mesh);
      this.#tree.add(holder);
      for (const m of materials) m.paper.tint.value.copy(BARE.wood);
      this.#links.push({ a: from, b: to, stage: deep, holder, turn, wood: materials, sap, thread, alive: false, colour: 0 });
      holder.scale.set(0.001, turn, 1);
    }));

    // Three cuts of leaves for each arm; a turn and a size make every fan its own.
    const fans = new Map<AttributeArt, string[]>(), fan = (art: AttributeArt, i: number) => { if (!fans.has(art)) fans.set(art, [9, 11, 12].map(n => spray(art, n, d))); return fans.get(art)![i % 3]!; };
    await Promise.all(view.nodes.map(async node => {
      const rank = nodeRankOf(node.id), own = node.arm ?? this.#neighbour(view, node), art = attributeArtOf(node.arm), holder = new Group(), flip = new Group(), look = lookOf(node), stage = steps.get(node.id) ?? 1;
      holder.position.copy(this.#spot(node.x, node.y)).setZ(0.34);
      const shade = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: halo, color: '#ffffff', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }));
      const reach = (medalSize[rank] + 10) * SCALE * MEDAL;
      shade.scale.setScalar(reach * 3.7); shade.position.z = -0.1;
      const petals = await Promise.all(bloom(art, rank).map(async (picture, i) => { const g = this.#centred(await cut(picture, { thick: 5, margin: 5 }), 150); g.scale.setScalar(0.001); g.position.z = -0.14 + i * 0.07; return g; }));
      const leaves = node.x === 0 && node.y === 0 ? [] : await Promise.all(this.#fans(node, rank === 'gift' ? 2 : rank === 'crown' ? 4 : 3).map(async (angle, i) => {
        const { group, materials } = assemble(await cut(fan(attributeArtOf(node.arm ?? (i % 2 ? own : null)), i + stage), { thick: 5, margin: 5, detail: 1 }));
        group.position.y = -40 * SCALE;
        const root = new Group(), size = rank === 'gift' ? 0.95 : rank === 'crown' ? 1.35 : 1.2;
        root.add(group); root.position.copy(holder.position).setZ(-0.3 - i * 0.09 - stage * 0.02); root.rotation.z = angle; root.scale.setScalar(0.001);
        for (const m of materials) m.paper.tint.value.copy(BARE.leaf);
        this.#tree.add(root);
        return { root, materials, angle, phase: d() * 6, size };
      }));
      holder.add(shade, ...petals, flip);
      const fruit: Fruit = { node, art, holder, flip, faces: {}, look, petals: [petals[0]!, petals[1]!], halo: shade, leaves, lift: new Spring(0, 160, 15), size: new Spring(0, 150, 13), stir: 0, reach, stage };
      fruit.size.target = 0;
      await this.#face(fruit, look);
      this.#tree.add(holder);
      this.#fruits.set(node.id, fruit);
    }));
    for (const l of this.#links) this.#paint(l, this.#owned(l) ? 1 : 0);
    for (const f of this.#fruits.values()) for (const leaf of f.leaves) this.#tone(leaf.materials, f.look === 'owned' ? 1 : 0, 0.6);
  }

  /** The tree stands up out of the gutter, then grows from the middle outwards. */
  async enter(): Promise<void> {
    const clock = this.#stage.clock;
    for (const f of this.#far) f.root.scale.setScalar(0.001);
    void this.#hinge.rise(clock, 1000);
    await clock.wait(260);
    this.#far.forEach((f, i) => void clock.wait(i * 40).then(() => clock.tween(800, k => f.root.scale.setScalar(Math.max(0.001, k * f.size)), ease.spring)));
    await Promise.all(this.#links.map(l => clock.wait(150 + (l.stage - 1) * 210).then(() => clock.tween(520, k => l.holder.scale.setX(Math.max(0.001, k)), ease.out))).concat([...this.#fruits.values()].map(async f => {
      await clock.wait(170 + f.stage * 210);
      f.size.target = 1;
      f.leaves.forEach((leaf, i) => void clock.wait(i * 70).then(() => clock.tween(700, k => leaf.root.scale.setScalar(Math.max(0.001, k * leaf.size * (f.look === 'owned' ? 1 : 0.78))), ease.spring)));
      if (f.look === 'owned') this.#flower(f, 1);
    })));
  }

  /** The port's answer after a node opened: sap runs to it, it turns over and flowers, its neighbours wake. */
  async grow(id: ContentId, view: TreeView, heard: (moment: 'sap' | 'bloom' | 'wake') => void): Promise<void> {
    const clock = this.#stage.clock, f = this.#fruits.get(id)!, link = this.#links.find(l => (l.b === id && this.#is(l.a, 'owned')) || (l.a === id && this.#is(l.b, 'owned')));
    f.node = view.nodes.find(n => n.id === id)!;
    const at = this.at(id);
    this.#stage.look({ near: 0.9, x: 1.1 + at.x * 0.14, y: 5.9 + (at.y - 5.9) * 0.16 });
    heard('sap');
    if (link) {
      link.alive = true;
      const flip = link.a === id;
      link.sap.mesh.visible = true;
      await clock.tween(460, k => { link.sap.set({ head: k * 0.999, flip }); this.#paint(link, Math.max(link.colour, k)); }, ease.inOut);
      link.sap.set({ head: 2, flip });
    }
    heard('bloom');
    this.#gust = 1;
    const inks = [f.art.ink, f.art.light, f.art.deep, '#fdf5e3'];
    this.#vfx.light(at, f.art.light, 24, 900);
    const many = (nodeRankOf(id) === 'crown' ? 2 : 1) * (clock.calm ? 0.25 : 1);
    this.#vfx.scraps(at, inks, 36 * many, 0.8);
    this.#vfx.sparks(at, '#ffe08a', 30 * many, 1.3);
    f.size.speed += 9;
    void this.#turn(f, 'owned');
    this.#flower(f, 1);
    f.leaves.forEach((leaf, i) => void clock.wait(i * 60).then(() => clock.tween(760, k => { this.#tone(leaf.materials, Math.min(1, k), 0.6); leaf.root.scale.setScalar(leaf.size * (0.78 + 0.22 * k) * (1 + 0.16 * Math.sin(Math.PI * Math.min(1, k)))); }, ease.spring)));
    for (const l of this.#links) if (l !== link && (l.a === id || l.b === id) && this.#owned(l, view)) this.#rouse(l);
    await clock.wait(340);
    await this.#settle(view, () => heard('wake'));
    await clock.wait(260);
    this.#stage.look();
  }

  /** Every leaf folds back, the ends first. */
  async fold(view: TreeView): Promise<void> {
    const clock = this.#stage.clock, last = Math.max(...[...this.#fruits.values()].map(f => f.stage));
    const mine = [...this.#fruits.values()].filter(f => f.look === 'owned' && f.leaves.length);
    await Promise.all(mine.map(async f => {
      await clock.wait((last - f.stage) * 170);
      this.#vfx.scraps(this.at(f.node.id), [f.art.ink, f.art.light, f.art.deep], 16, 0.45);
      this.#flower(f, 0);
      for (const leaf of f.leaves) void clock.tween(480, k => { this.#tone(leaf.materials, 1 - k, 0.6); leaf.root.scale.setScalar(leaf.size * (1 - 0.22 * k - 0.4 * Math.sin(Math.PI * k))); }, ease.inOut);
      for (const l of this.#links) if (l.alive && (l.a === f.node.id || l.b === f.node.id)) { l.alive = false; void clock.tween(420, k => { l.sap.set({ head: 1 - k }); this.#paint(l, 1 - k); }, ease.inOut).then(() => { if (!l.alive) l.sap.mesh.visible = false; }); }
      await clock.wait(200);
    }));
    await this.#settle(view);
  }

  point(id: ContentId | null): void {
    if (id === this.#pointed) return;
    const last = this.#pointed && this.#fruits.get(this.#pointed), next = id && this.#fruits.get(id);
    if (last) { last.lift.target = 0; last.size.target = 1; }
    if (next) { next.lift.target = 0.34; next.size.target = 1.13; next.stir = 1; }
    this.#pointed = id;
  }

  /** Lays a golden thread along the way: pairs of nodes, in walking order. */
  thread(steps: readonly (readonly [ContentId, ContentId])[]): void {
    for (const l of this.#links) {
      const step = steps.find(([p, q]) => (p === l.a && q === l.b) || (p === l.b && q === l.a)), was = l.thread.mesh.visible;
      l.thread.mesh.visible = !!step;
      if (!step) continue;
      l.thread.set({ flip: step[0] === l.b });
      if (!was) { const order = steps.indexOf(step); l.thread.set({ head: 0 }); void this.#stage.clock.wait(order * 110).then(() => this.#stage.clock.tween(190, k => l.thread.set({ head: k * 1.01 }), ease.linear)).then(() => l.thread.set({ head: 2 })); }
    }
  }

  /** The middle of a node in the scene. */
  at(id: ContentId): Vector3 { return this.#fruits.get(id)!.holder.getWorldPosition(new Vector3()); }
  reach(id: ContentId): number { return this.#fruits.get(id)!.reach; }

  update(dt: number, now: number): void {
    const calm = this.#stage.clock.calm ? 0.2 : 1;
    this.#gust = Math.max(0, this.#gust - dt * 0.7);
    for (const l of this.#links) for (const r of [l.sap, l.thread]) r.mesh.material.uniforms.uTime!.value = calm < 1 ? 0 : now;
    for (const f of this.#far) f.root.rotation.z = Math.sin(now * 0.6 + f.phase) * 0.012 * calm;
    for (const f of this.#fruits.values()) {
      f.lift.step(dt); f.size.step(dt);
      f.stir = Math.max(0, f.stir - dt * 1.3);
      f.holder.position.z = 0.34 + f.lift.value;
      f.holder.scale.setScalar(Math.max(0.001, f.size.value));
      f.holder.rotation.y = Math.sin(now * 0.9 + f.node.x) * 0.06 * calm;
      const open = f.look === 'open', beat = 0.5 + 0.5 * Math.sin(now * 2.4 + f.node.x * 0.02);
      const shine = open ? 0.5 + 0.35 * beat * calm : f.look === 'owned' ? 0.12 : 0;
      f.halo.material.opacity += (shine + (f.node.id === this.#pointed ? 0.22 : 0) - f.halo.material.opacity) * Math.min(1, dt * 6);
      f.halo.material.color.set(f.look === 'owned' ? f.art.light : '#ffdf96');
      f.petals[0].rotation.z = Math.sin(now * 0.5 + f.node.y) * 0.05 * calm; f.petals[1].rotation.z = -Math.sin(now * 0.6 + f.node.x) * 0.06 * calm;
      for (const leaf of f.leaves) {
        leaf.root.rotation.z = leaf.angle + (Math.sin(now * 1.1 + leaf.phase) * 0.025 + Math.sin(now * 11 + leaf.phase) * (f.stir * 0.06 + this.#gust * 0.05)) * calm;
        for (const m of leaf.materials) m.paper.bow.value = Math.sin(now * 1.4 + leaf.phase) * 0.06 * calm;
      }
    }
  }

  dispose(): void { this.root.removeFromParent(); }

  // ---------------------------------------------------------------- parts

  #spot(x: number, y: number): Vector3 { return new Vector3(x * X, ROOT.y - FOOT - y * Y, 0); }
  #is(id: ContentId, look: NodeLook): boolean { return this.#fruits.get(id)?.look === look; }
  #owned(l: Link, view?: TreeView): boolean { return [l.a, l.b].every(id => (view ? view.nodes.find(n => n.id === id)?.state === 'owned' : this.#is(id, 'owned'))); }
  #neighbour(view: TreeView, node: TreeNode): string | null { const link = view.links.find(l => l.includes(node.id)); return view.nodes.find(n => n.id === link?.find(id => id !== node.id))?.arm ?? null; }

  /** Directions of the fans of leaves around a node: away from the middle of the tree. */
  #fans(node: TreeNode, count: number): number[] {
    const out = Math.atan2(-node.y * Y, node.x * X) - Math.PI / 2, wide = count > 4 ? 1.25 : 0.95;
    return Array.from({ length: count }, (_, i) => out + (count === 1 ? 0 : (i / (count - 1) - 0.5) * 2 * wide));
  }

  #centred(cutout: Cutout, middle: number): Group {
    const { group } = assemble(cutout), holder = new Group();
    group.position.y = -middle * SCALE;
    holder.add(group); holder.scale.setScalar(MEDAL);
    return holder;
  }

  async #face(f: Fruit, look: NodeLook): Promise<Group> {
    let face = f.faces[look];
    if (!face) {
      face = f.faces[look] = this.#centred(await cut(medal(f.node.id, nodeRankOf(f.node.id), f.art, look), { thick: 9, margin: 6, detail: 1.3 }), 150);
      face.visible = look === f.look;
      f.flip.add(face);
    }
    return face;
  }

  /** Turns the medal over to another side. */
  async #turn(f: Fruit, look: NodeLook): Promise<void> {
    if (f.look === look) return;
    const face = await this.#face(f, look), clock = this.#stage.clock;
    f.look = look;
    await clock.tween(130, k => { f.flip.rotation.y = (k * Math.PI) / 2; }, ease.in);
    for (const other of Object.values(f.faces)) other.visible = other === face;
    await clock.tween(420, k => { f.flip.rotation.y = -(1 - k) * Math.PI / 2; }, ease.back);
  }

  /** Brings every other node to the state of the view. */
  async #settle(view: TreeView, woke?: () => void): Promise<void> {
    const changed = view.nodes.filter(n => { const f = this.#fruits.get(n.id)!; f.node = n; return f.look !== lookOf(n); });
    if (changed.some(n => n.state === 'open')) woke?.();
    await Promise.all(changed.map(async (n, i) => { const f = this.#fruits.get(n.id)!; await this.#stage.clock.wait(i * 70); f.size.speed += 4; await this.#turn(f, lookOf(n)); }));
  }

  #flower(f: Fruit, open: 0 | 1): void {
    f.petals.forEach((p, i) => { const from = p.scale.x; void this.#stage.clock.wait(i * 90).then(() => this.#stage.clock.tween(open ? 760 : 300, k => { p.scale.setScalar(Math.max(0.001, from + (open * MEDAL - from) * k)); p.rotation.y = (1 - k) * 0.9 * open; }, open ? ease.spring : ease.in)); });
  }

  #rouse(l: Link): void {
    l.alive = true; l.sap.mesh.visible = true;
    void this.#stage.clock.tween(600, k => { l.sap.set({ head: k * 0.999 }); this.#paint(l, k); }, ease.inOut).then(() => l.sap.set({ head: 2 }));
  }

  /** From bare paper, 0, to full colour, 1. */
  #tone(materials: readonly PaperMaterial[], k: number, bare: number): void { for (const m of materials) m.paper.flash.value = (1 - k) * bare; }
  #paint(l: Link, k: number): void {
    l.colour = k;
    this.#tone(l.wood, k, 0.46);
    if (k === 1) { l.alive = true; l.sap.mesh.visible = true; }
  }

  #ribbon(spine: readonly (readonly [number, number])[], long: number, wide: number, ink: string, core: string, stitch: boolean): Ribbon {
    const n = spine.length, at = new Float32Array(n * 6), uv = new Float32Array(n * 4), index: number[] = [];
    spine.forEach(([x, y], i) => { const k = i / (n - 1); at.set([x, y - wide / 2, 0, x, y + wide / 2, 0], i * 6); uv.set([k, 0, k, 1], i * 4); if (i < n - 1) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); });
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(at, 3)); geometry.setAttribute('uv', new BufferAttribute(uv, 2)); geometry.setIndex(index);
    const material = new ShaderMaterial({
      transparent: true, depthWrite: false, side: DoubleSide, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: ribbonShader,
      uniforms: { uHead: { value: 2 }, uTail: { value: -1 }, uLong: { value: long }, uTime: { value: 0 }, uStitch: { value: stitch ? 1 : 0 }, uFlip: { value: 0 }, uInk: { value: new Color(ink) }, uCore: { value: new Color(core) } },
    });
    const mesh = new Mesh(geometry, material);
    mesh.position.z = stitch ? 0.15 : 0.12; mesh.visible = false; mesh.renderOrder = stitch ? 2 : 1;
    const u = material.uniforms;
    return { mesh, set: v => { if (v.head !== undefined) u.uHead!.value = v.head; if (v.tail !== undefined) u.uTail!.value = v.tail; if (v.flip !== undefined) u.uFlip!.value = v.flip ? 1 : 0; } };
  }

  #glow(): CanvasTexture {
    const c = sketch(128, 128), g = c.createRadialGradient(64, 64, 18, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.32, 'rgba(255,255,255,.8)'); g.addColorStop(0.6, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    return new CanvasTexture(c.canvas);
  }
}
