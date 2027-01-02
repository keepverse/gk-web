import { candle, candleFlame, books, inkwell } from '#art';
import { chance, ease, type Clock } from '#kit';
import { cut, assemble, Hinge, paint, sketch, type Layer } from '#stage';
import { AdditiveBlending, BoxGeometry, CanvasTexture, CylinderGeometry, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, PointLight, Shape, type Material } from 'three';

const WIDE = 11.4, DEEP = 13.4, THICK = 1.7, DESK = -2.2, BOARD = 0.3, W = 1140, H = 1400;

/** The shut book on the desk. Its cover is never quite still: light leaks out, and it opens when a tale is chosen. */
export class Shut implements Layer {
  readonly root = new Group();
  /** Stands on the cover and moves with it. Its origin is the middle of the star. */
  readonly stand = new Group();
  readonly #cover = new Group();
  readonly #inside = new PointLight('#ffb45a', 0, 16, 1.4);
  readonly #candle = new PointLight('#ffa552', 40, 24, 1.5);
  readonly #seam: MeshBasicMaterial;
  /** Light that falls out of the gap onto the desk. */
  readonly #spill: MeshBasicMaterial;
  readonly #outside = new PointLight('#ffa445', 0, 13, 1.3);
  readonly #flames: Group[] = [];
  readonly #clock: Clock;
  /** 0 is shut, 1 lies open. */
  open = 0;
  /** A little more when somebody is about to choose. */
  eager = 0;
  /** How much light waits inside. */
  lit = 1;
  #lean = 0;

  constructor(clock: Clock, words: { name: string; line: string }) {
    this.#clock = clock;
    const leather = new MeshStandardMaterial({ color: '#571829', roughness: 0.6 }), brass = new MeshStandardMaterial({ color: '#dc9f35', roughness: 0.32, metalness: 0.5, emissive: '#5a3006', emissiveIntensity: 0.55 });
    const solid = (w: number, h: number, d: number, material: Material | Material[], x: number, y: number, z = 0) => { const m = new Mesh(new BoxGeometry(w, h, d), material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
    const edges = this.#edges(), page = new MeshStandardMaterial({ map: this.#page(), roughness: 0.95 });
    this.root.add(
      solid(WIDE + 0.5, BOARD, DEEP + 0.7, leather, WIDE / 2, BOARD / 2),
      solid(WIDE - 0.15, THICK, DEEP, [edges, edges, page, page, edges, edges], WIDE / 2, BOARD + THICK / 2));
    const spine = new Mesh(new CylinderGeometry(1.12, 1.12, DEEP + 0.7, 28, 1, false, Math.PI, Math.PI), leather);
    spine.rotation.x = Math.PI / 2; spine.position.set(0.16, BOARD + THICK / 2, 0); spine.scale.set(0.62, 1, 1); spine.castShadow = true;
    this.root.add(spine);
    for (const z of [-4.6, -1.6, 1.6, 4.6]) { const band = new Mesh(new CylinderGeometry(1.2, 1.2, 0.34, 28, 1, false, Math.PI, Math.PI), brass); band.rotation.x = Math.PI / 2; band.position.set(0.14, BOARD + THICK / 2, z); band.scale.set(0.64, 1, 1); this.root.add(band); }

    const face = this.#face(words), inner = new MeshStandardMaterial({ map: this.#lining(), roughness: 0.9 });
    this.#cover.position.set(0, BOARD + THICK + 0.02, 0);
    this.#cover.add(solid(WIDE + 0.5, BOARD, DEEP + 0.7, [leather, leather, face, inner, leather, leather], WIDE / 2 + 0.1, BOARD / 2));
    const metal = this.#corner();
    for (const x of [0, 1]) for (const z of [0, 1]) {
      const m = new Mesh(metal, brass);
      m.rotation.x = -Math.PI / 2; m.castShadow = m.receiveShadow = true;
      m.scale.set(x ? -1 : 1, z ? 1 : -1, 1);
      m.position.set(x ? WIDE + 0.45 : -0.1, BOARD - 0.12, z ? DEEP / 2 + 0.43 : -DEEP / 2 - 0.43);
      this.#cover.add(m);
      const nail = new Mesh(new CylinderGeometry(0.17, 0.22, 0.16, 12), brass); nail.position.set(x ? WIDE - 0.28 : 0.62, BOARD + 0.12, (z ? 1 : -1) * (DEEP / 2 - 0.3)); nail.castShadow = true; this.#cover.add(nail);
    }
    for (const z of [-3.2, 3.2]) this.#cover.add(solid(1.5, 0.16, 1, leather, WIDE + 0.1, BOARD + 0.05, z), solid(0.44, 0.3, 1.24, brass, WIDE + 0.5, BOARD + 0.02, z));
    this.stand.position.set(WIDE / 2 + 0.1, BOARD + 0.02, -1.5);
    this.#cover.add(this.stand);
    this.root.add(this.#cover);

    // The light that waits inside.
    const g = sketch(64, 64), glow = g.createRadialGradient(40, 32, 2, 32, 32, 34);
    glow.addColorStop(0, '#fff'); glow.addColorStop(0.55, '#8a8a8a'); glow.addColorStop(1, '#000'); g.fillStyle = glow; g.fillRect(0, 0, 64, 64);
    this.#seam = new MeshBasicMaterial({ map: new CanvasTexture(g.canvas), transparent: true, blending: AdditiveBlending, depthWrite: false });
    const sheet = new Mesh(new PlaneGeometry(WIDE + 0.3, DEEP + 0.4), this.#seam);
    sheet.rotation.x = -Math.PI / 2; sheet.position.set(WIDE / 2 + 0.1, BOARD + THICK + 0.015, 0);
    this.#inside.position.set(WIDE * 0.72, BOARD + THICK + 0.25, 1);
    const r = sketch(256, 512), next = chance(44);
    for (let i = 0; i < 46; i++) { const y = 256 + (next() - 0.5) * 350, to = y + (y - 256) * (0.25 + next() * 0.5), w = 5 + next() * 26, ray = r.createLinearGradient(0, 0, 130 + next() * 126, 0); ray.addColorStop(0, `rgba(255,255,255,${0.1 + next() * 0.16})`); ray.addColorStop(1, 'rgba(255,255,255,0)'); r.fillStyle = ray; r.beginPath(); r.moveTo(0, y - w * 0.4); r.lineTo(256, to - w * 1.4); r.lineTo(256, to + w * 1.4); r.lineTo(0, y + w * 0.4); r.fill(); }
    this.#spill = new MeshBasicMaterial({ map: new CanvasTexture(r.canvas), transparent: true, blending: AdditiveBlending, depthWrite: false });
    const fan = new Mesh(new PlaneGeometry(6.4, DEEP * 1.25), this.#spill);
    fan.rotation.x = -Math.PI / 2; fan.position.set(WIDE + 0.3 + 3.2, 0.03, 0);
    this.#outside.position.set(WIDE + 1.5, 1, 0);
    this.root.add(sheet, this.#inside, fan, this.#outside);
    this.root.position.set(-10.2, DESK, -0.6);
    this.root.rotation.y = 0.07;
  }

  /** The things beside the book, and the pictures that do not quite fit between its pages. */
  async furnish(peeking: readonly { picture: string; x: number; out: number; size: number; turn: number }[]): Promise<Group> {
    const desk = new Group(), things = [
      { picture: books(), x: -13.2, z: -8.6, size: 2.2, turn: 0.24 }, { picture: candle(), x: 2.7, z: -8.6, size: 2.2, turn: -0.1, flame: true }, { picture: candle(), x: 6.2, z: -11, size: 1.6, turn: -0.1, flame: true },
      { picture: inkwell(), x: 8.4, z: 5.2, size: 2, turn: -0.25 },
    ];
    await Promise.all(things.map(async t => {
      const { group } = assemble(await cut(t.picture, { thick: 14, margin: 5 }));
      group.scale.setScalar(t.size);
      const hinge = new Hinge(group); hinge.stand(1); hinge.root.position.set(t.x, DESK, t.z); hinge.root.rotation.y = t.turn;
      desk.add(hinge.root);
      if (!t.flame) return;
      const fire = assemble(await cut(candleFlame(), { margin: 0.5, paper: '#ff9a2e' }), { glow: 0.7, shadow: false }).group, holder = new Group();
      holder.add(fire); holder.position.set(0, 1.5, 0.02); holder.scale.setScalar(0.62);
      group.add(holder); this.#flames.push(holder);
    }));
    this.#candle.position.set(3.6, 3.4, -5.6);
    desk.add(this.#candle);
    await Promise.all(peeking.map(async (p, i) => {
      const { group } = assemble(await cut(p.picture, { thick: 6, margin: 5 }));
      group.scale.setScalar(p.size); group.rotation.set(-Math.PI / 2, 0, p.turn);
      group.position.set(p.x, BOARD + THICK * (0.5 + 0.12 * (i % 4)), -DEEP / 2 + 2.2 - p.out);
      this.root.add(group);
    }));
    return desk;
  }

  /** The cover swings over and the light comes out. */
  unlock(ms: number): Promise<void> { return this.#clock.tween(ms, k => { this.open = k; }, ease.inOut); }
  shut(): Promise<void> { const from = this.open; return this.#clock.tween(500, k => { this.open = from * (1 - k); }, ease.inOut); }

  update(dt: number, now: number): void {
    this.#lean += (this.eager - this.#lean) * Math.min(1, dt * 5);
    const breath = 0.05 + this.#lean * 0.045 + (this.#clock.calm ? 0 : Math.sin(now * 1.15) * 0.014), flicker = Math.sin(now * 11.3) * 0.05 + Math.sin(now * 27) * 0.03;
    this.#cover.rotation.z = breath + (Math.PI - 0.06 - breath) * this.open;
    const light = this.lit * ((0.55 + this.#lean * 0.35 + Math.sin(now * 1.15) * 0.1 + flicker) * (1 - this.open) + 3 * Math.sin(Math.PI * Math.min(1, this.open * 1.1)) + this.open * 0.5);
    this.#inside.intensity = 34 * light;
    this.#inside.position.y = BOARD + THICK + 0.25 + this.open * 2.4;
    this.#seam.color.setRGB(2.9, 1.5, 0.5).multiplyScalar(light * (1 - this.open * 0.72));
    this.#spill.color.setRGB(1.5, 0.78, 0.26).multiplyScalar(light * (1 - this.open * 0.5));
    this.#outside.intensity = 20 * light;
    this.#candle.intensity = 85 * (1 + flicker);
    this.#flames.forEach((f, i) => { f.rotation.z = Math.sin(now * 3.1 + i * 2) * 0.07; f.scale.set(0.62 + Math.sin(now * 9 + i) * 0.02, 0.62 + Math.sin(now * 7.3 + i) * 0.05, 1); });
  }

  #corner(): ExtrudeGeometry {
    const s = new Shape();
    s.moveTo(0, 0); s.lineTo(2.5, 0); s.quadraticCurveTo(2.5, 0.5, 2, 0.62); s.quadraticCurveTo(1.5, 0.72, 1.42, 1.1); s.quadraticCurveTo(1.36, 1.4, 1.06, 1.46); s.quadraticCurveTo(0.7, 1.52, 0.62, 2); s.quadraticCurveTo(0.5, 2.5, 0, 2.5); s.closePath();
    return new ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 });
  }

  #edges(): MeshStandardMaterial {
    const c = sketch(64, 256), next = chance(8);
    c.fillStyle = '#e0c894'; c.fillRect(0, 0, 64, 256);
    for (let y = 0; y < 256; y += 4) { c.fillStyle = `rgba(84,54,30,${0.18 + next() * 0.42})`; c.fillRect(0, y + next() * 2, 64, 1 + next() * 1.4); }
    return new MeshStandardMaterial({ map: paint(c.canvas), roughness: 1 });
  }

  #page(): CanvasTexture {
    const c = sketch(570, 700), next = chance(6), warm = c.createLinearGradient(0, 0, 570, 0);
    warm.addColorStop(0, '#a98a5c'); warm.addColorStop(0.12, '#ecd9ae'); warm.addColorStop(1, '#f2e4c1'); c.fillStyle = warm; c.fillRect(0, 0, 570, 700);
    c.strokeStyle = '#7b2b3c'; c.lineWidth = 5; c.strokeRect(50, 36, 484, 628); c.strokeStyle = '#b98a33'; c.lineWidth = 2; c.strokeRect(60, 46, 464, 608);
    for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(150,104,48,${next() * 0.05})`; c.beginPath(); c.ellipse(next() * 570, next() * 700, 20 + next() * 60, 14 + next() * 40, next() * 3, 0, 7); c.fill(); }
    return paint(c.canvas);
  }

  /** Marbled paper inside the cover. */
  #lining(): CanvasTexture {
    const c = sketch(570, 700), next = chance(15);
    c.fillStyle = '#1f5a5c'; c.fillRect(0, 0, 570, 700);
    for (let i = 0; i < 46; i++) {
      c.strokeStyle = ['#e0b45a', '#8a2f45', '#7cc4b4', '#f2e4c8'][i % 4]!; c.globalAlpha = 0.5 + next() * 0.4; c.lineWidth = 2 + next() * 7; c.beginPath();
      for (let x = -20; x <= 600; x += 15) c.lineTo(x, i * 16 + Math.sin(x * 0.03 + i * 0.35) * 24 + Math.sin(x * 0.011 - i) * 20);
      c.stroke();
    }
    return paint(c.canvas);
  }

  /** The cover: leather, blind tooling, gold foil. The same gold, in grey, raises it from the leather. */
  #face({ name, line }: { name: string; line: string }): MeshStandardMaterial {
    const next = chance(27), gold = sketch(W, H), foil = gold.createLinearGradient(0, 0, W, H);
    for (const [at, ink] of [[0, '#b87a1c'], [0.18, '#ffe7a0'], [0.34, '#d6952a'], [0.52, '#fff0b8'], [0.7, '#cf8d24'], [0.86, '#ffe08a'], [1, '#a96c14']] as const) foil.addColorStop(at, ink);
    gold.strokeStyle = gold.fillStyle = foil; gold.lineCap = gold.lineJoin = 'round';
    const frame = (inset: number, w: number) => { gold.lineWidth = w; gold.strokeRect(inset, inset, W - inset * 2, H - inset * 2); };
    frame(70, 9); frame(90, 3); frame(150, 4);
    for (let i = 0; i < 25; i++) for (const y of [120, H - 120]) { const x = 150 + (i + 0.5) * ((W - 300) / 25); this.#tool(gold, x, y, 13); }
    for (let i = 0; i < 32; i++) for (const x of [120, W - 120]) { const y = 150 + (i + 0.5) * ((H - 300) / 32); this.#tool(gold, x, y, 13); }
    // A star to stand on.
    const cx = W / 2, cy = H / 2 - 1.5 * (H / (DEEP + 0.7));
    gold.save(); gold.translate(cx, cy);
    for (const [r, w] of [[372, 9], [350, 3], [232, 3], [104, 6]] as const) { gold.lineWidth = w; gold.beginPath(); gold.arc(0, 0, r, 0, 7); gold.stroke(); }
    for (let i = 0; i < 72; i++) { gold.rotate(Math.PI / 36); gold.lineWidth = i % 6 ? 3 : 8; gold.beginPath(); gold.moveTo(350, 0); gold.lineTo(i % 6 ? 334 : 318, 0); gold.stroke(); }
    for (const [size, turn] of [[222, Math.PI / 4], [342, 0]] as const) for (let i = 0; i < 4; i++) { gold.save(); gold.rotate(turn + (i * Math.PI) / 2); for (const side of [1, -1]) { gold.beginPath(); gold.moveTo(0, 0); gold.lineTo(54, 54 * side); gold.lineTo(size, 0); gold.closePath(); gold.lineWidth = 5; if (side > 0) gold.fill(); gold.stroke(); } gold.restore(); }
    gold.restore();
    // The name, as wide as the leather allows.
    gold.textAlign = 'center'; gold.textBaseline = 'alphabetic';
    gold.font = '700 300px "Grenze Gotisch", serif';
    const fit = Math.min(330, (300 * (W - 330)) / gold.measureText(name).width);
    gold.font = `700 ${fit}px "Grenze Gotisch", serif`; gold.fillText(name, W / 2, H - 268);
    gold.font = '700 58px "Grenze Gotisch", serif'; gold.fillText(line, W / 2, H - 182);
    const wide = gold.measureText(line).width / 2 + 34;
    for (const s of [-1, 1]) { gold.lineWidth = 4; gold.beginPath(); gold.moveTo(W / 2 + s * wide, H - 200); gold.lineTo(W / 2 + s * (W / 2 - 180), H - 200); gold.stroke(); this.#tool(gold, W / 2 + s * wide, H - 200, 12); }

    const c = sketch(W, H), light = c.createRadialGradient(W * 0.42, H * 0.4, 80, W / 2, H / 2, H * 0.72);
    light.addColorStop(0, '#8c2b43'); light.addColorStop(0.6, '#6a1e33'); light.addColorStop(1, '#3d0f22'); c.fillStyle = light; c.fillRect(0, 0, W, H);
    const bump = sketch(W, H); bump.fillStyle = '#707070'; bump.fillRect(0, 0, W, H);
    for (let i = 0; i < 5200; i++) { const x = next() * W, y = next() * H, r = 2 + next() * 7; c.fillStyle = `rgba(${next() < 0.5 ? '30,5,16' : '190,80,90'},${next() * 0.1})`; c.beginPath(); c.ellipse(x, y, r, r * 0.6, next() * 3, 0, 7); c.fill(); bump.fillStyle = `rgba(${next() < 0.5 ? '40,40,40' : '150,150,150'},.16)`; bump.beginPath(); bump.ellipse(x, y, r, r * 0.6, next() * 3, 0, 7); bump.fill(); }
    c.filter = 'brightness(0) blur(3px)'; c.globalAlpha = 0.6; c.drawImage(gold.canvas, 4, 6); c.filter = 'none'; c.globalAlpha = 1; c.drawImage(gold.canvas, 0, 0);
    bump.filter = 'brightness(0) invert(1) blur(1.5px)'; bump.drawImage(gold.canvas, 0, 0);
    const shine = sketch(W, H); shine.fillStyle = '#000'; shine.fillRect(0, 0, W, H); shine.drawImage(gold.canvas, 0, 0);
    const relief = new CanvasTexture(bump.canvas); relief.anisotropy = 8;
    return new MeshStandardMaterial({ map: paint(c.canvas), bumpMap: relief, bumpScale: 2.2, roughness: 0.5, emissiveMap: paint(shine.canvas), emissive: '#ffffff', emissiveIntensity: 0.3 });
  }

  #tool(c: CanvasRenderingContext2D, x: number, y: number, r: number): void { c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill(); }
}
