import { figureOf, greyPaper, inksOf } from '#art';
import { chance, ease } from '#kit';
import { cut, extent, paint, Puppet, sketch, type Stage } from '#stage';
import { AdditiveBlending, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3, type CanvasTexture } from 'three';

/** How many are drawn before the chain goes on behind the page. */
export const LINKS = 10;
const FOLD = '#f6e9c8', INK = '#1b1830';

/** One of the chain: where their feet are, how tall they are, and whether they wear their colours. */
export interface Link { at: Vector3; tall: number; puppet: Puppet; grey: Puppet | null; coloured: boolean; seed: number }

const drawn = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): CanvasTexture => { const c = sketch(w, h); draw(c); return paint(c.canvas); };
/** The strip by which one holds the next, with the crease of the fold in it. */
const strip = () => drawn(256, 64, c => {
  c.fillStyle = FOLD; c.fillRect(0, 6, 256, 52); c.fillStyle = 'rgba(150,104,60,.22)'; c.fillRect(128, 6, 128, 52);
  c.strokeStyle = INK; c.lineWidth = 7; for (const y of [7, 57]) { c.beginPath(); c.moveTo(0, y); c.lineTo(256, y); c.stroke(); }
  c.strokeStyle = '#9c6a52'; c.lineWidth = 5; c.setLineDash([7, 8]); c.beginPath(); c.moveTo(128, 12); c.lineTo(128, 52); c.stroke();
});
/** Where it was torn off: a ragged end, pointing away. */
const tatter = () => drawn(128, 64, c => {
  c.beginPath(); c.moveTo(128, 6); for (const [x, y] of [[44, 6], [12, 2], [40, 22], [8, 32], [46, 40], [16, 62], [50, 58], [128, 58]] as const) c.lineTo(x, y); c.closePath();
  c.fillStyle = FOLD; c.fill(); c.strokeStyle = INK; c.lineWidth = 7; c.lineJoin = 'round'; c.stroke();
});
const shine = () => drawn(128, 128, c => { const g = c.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(255,208,130,.95)'); g.addColorStop(0.45, 'rgba(255,176,96,.35)'); g.addColorStop(1, 'rgba(255,160,80,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
const night = () => drawn(512, 288, c => {
  const g = c.createRadialGradient(256, 176, 10, 256, 160, 330);
  g.addColorStop(0, '#5a416e'); g.addColorStop(0.45, '#372752'); g.addColorStop(1, '#150f28'); c.fillStyle = g; c.fillRect(0, 0, 512, 288);
  const d = chance(9); for (let i = 0; i < 1400; i++) { c.fillStyle = `rgba(255,240,220,${d() * 0.035})`; c.fillRect(d() * 512, d() * 288, 1 + d() * 2, 1); }
});

/** A chain of paper figures cut from one fold: everybody holds the next by a strip. They stand on the dark, up and down in turn. */
export class Chain {
  readonly root = new Group();
  readonly #stage: Stage;
  links: Link[] = [];
  readonly #strips: { mesh: Mesh<PlaneGeometry, MeshBasicMaterial>; from: Link; to: Link }[] = [];
  /** The ends that hold nobody: the chain goes on behind the page, or was torn. */
  readonly #ends: Mesh<PlaneGeometry, MeshBasicMaterial>[] = [];
  /** How far one stands from the next. */
  step = 1.2;
  tall = 2;
  #loose = -1;
  #more = false;
  #torn = false;
  #turn = 0;

  constructor(stage: Stage) {
    this.#stage = stage;
    stage.mood({ sun: '#fff0da', power: 2.2, from: [-5, 7, 10], sky: '#d8d4fa', ground: '#6c5874', fill: 1.35, rim: '#ffd0a8', shade: '#2a1f48' });
    const back = new Mesh(new PlaneGeometry(64, 36), new MeshBasicMaterial({ map: night() }));
    back.position.set(0, 1.2, -7); this.root.add(back);
  }

  /** Takes the chain away again, for another one. */
  clear(): void {
    this.#turn++;
    for (const l of this.links) { l.puppet.dispose(); l.grey?.dispose(); }
    for (const m of [...this.#strips.map(s => s.mesh), ...this.#ends]) { m.removeFromParent(); m.geometry.dispose(); m.material.map?.dispose(); m.material.dispose(); }
    this.links = []; this.#strips.length = this.#ends.length = 0; this.#loose = -1;
  }

  /** `more`: it goes on behind the page at the right. `torn`: it was torn off at the left. */
  async load(kind: string, shown: number, { grey = false, more = false, torn = false } = {}): Promise<void> {
    this.clear();
    const art = figureOf(kind), picture = art.draw(inksOf('warband')), [cutout, pale] = await Promise.all([cut(picture, { thick: 10, detail: 1.45 }), grey ? cut(greyPaper(picture), { thick: 10, detail: 1.45, paper: '#d9d6d2' }) : null]);
    const e = art.stands ?? extent(cutout), size = Math.min(art.size * 1.15, 2.4 / (e.right - e.left), 2.6 / e.top);
    this.tall = e.top * size + art.hover;
    this.step = Math.max(1.05, Math.min(1.9, (e.right - e.left) * size * 0.93));
    const body = (card: typeof cutout, seed: number) => { const p = new Puppet(card, { size, hover: art.hover, sway: art.sway, seed, facing: 1, middle: (e.left + e.right) / 2 }, this.#stage.clock); p.stand(0); this.root.add(p.root); return p; };
    this.links = Array.from({ length: shown }, (_, i) => {
      const at = new Vector3((i - (shown - 1) / 2) * this.step, i % 2 ? -0.16 : 0.12, 0), link: Link = { at, tall: this.tall, puppet: body(cutout, i * 2.3 + 1), grey: pale ? body(pale, i * 2.3 + 1) : null, coloured: true, seed: i };
      link.puppet.root.position.copy(at); link.grey?.root.position.copy(at);
      if (link.grey) link.grey.root.visible = false;
      return link;
    });
    const map = strip(), band = (wide: number) => { const m = new Mesh(new PlaneGeometry(1, wide), new MeshBasicMaterial({ map, transparent: true, depthWrite: false })); m.position.z = -0.35; this.root.add(m); return m; };
    for (let i = 1; i < shown; i++) this.#strips.push({ mesh: band(0.2), from: this.links[i - 1]!, to: this.links[i]! });
    const first = this.links[0], last = this.links.at(-1);
    if (more && last) {
      // One strip goes on and folds back behind the page.
      const on = band(0.2), fold = band(0.2), x = last.at.x + this.step * 0.62, y = last.at.y + this.tall * 0.42;
      on.position.set((last.at.x + x) / 2, y, -0.35); on.scale.x = x - last.at.x;
      fold.position.set(x + 0.2, y - 0.04, -0.75); fold.scale.x = 0.9; fold.rotation.y = 1.1; fold.material.color.set('#9b8a94');
      this.#ends.push(on, fold);
    }
    if (torn && first) {
      const end = new Mesh(new PlaneGeometry(this.step * 0.55, 0.22), new MeshBasicMaterial({ map: tatter(), transparent: true, depthWrite: false }));
      end.position.set(first.at.x - this.step * 0.55, first.at.y + this.tall * 0.42, -0.35); this.root.add(end); this.#ends.push(end);
    }
    this.#more = more; this.#torn = torn;
    this.#tie();
  }
  /** Where the chain folds back behind the page. */
  get fold(): Vector3 { const l = this.links.at(-1)!; return new Vector3(l.at.x + this.step * 1.02, l.at.y + this.tall * 0.42, -0.35); }

  #tie(): void {
    for (const s of this.#strips) {
      const y = (l: Link) => l.puppet.root.position.y + this.tall * 0.42, a = s.from.puppet.root.position, b = s.to.puppet.root.position, dx = b.x - a.x, dy = y(s.to) - y(s.from);
      s.mesh.position.set((a.x + b.x) / 2, (y(s.from) + y(s.to)) / 2, -0.35); s.mesh.scale.x = Math.hypot(dx, dy); s.mesh.rotation.z = Math.atan2(dy, dx);
    }
  }

  /** They unfold out of one another, from left to right. */
  open(): Promise<unknown> {
    const { clock } = this.#stage;
    this.links.forEach((l, i) => void clock.wait(250 + i * 70).then(() => clock.tween(620, k => { (l.coloured || !l.grey ? l.puppet : l.grey).stand(k); }, ease.spring)).then(() => { l.puppet.stand(1); l.grey?.stand(1); this.#show(l); }));
    return clock.wait(700 + this.links.length * 70);
  }
  #show(l: Link): void { if (!l.grey) return; l.puppet.root.visible = l.coloured; l.grey.root.visible = !l.coloured; }

  /** The first `n` wear their colours, the others are bare paper. With `run` the change goes along the chain from left to right, within a second; `each` is told of every one who changes. */
  paint(n: number, run: boolean, each?: (i: number) => void): void {
    const turn = ++this.#turn, { clock } = this.#stage, changes = this.links.filter((l, i) => l.grey && l.coloured !== i < n), wait = Math.min(95, 850 / Math.max(1, changes.length));
    changes.forEach((l, i) => {
      const to = !l.coloured, change = () => { if (turn !== this.#turn && run) return; l.coloured = to; this.#show(l); };
      l.puppet.stand(1); l.grey!.stand(1);
      if (!run || clock.calm) { change(); return; }
      void clock.wait(i * wait).then(() => { if (turn !== this.#turn) return; change(); each?.(i); const p = to ? l.puppet : l.grey!; void p.pose({ lean: 7, head: -7, arm: 12 }, 120).then(() => p.pose({}, 320, ease.back)); });
    });
    // A run that was broken off is finished at once.
    this.links.forEach((l, i) => { if (!changes.includes(l)) this.#show(l); else if (!run) { l.coloured = i < n; this.#show(l); } });
  }

  /** One comes loose from the chain: the strips to them fall, they step towards the eye and grow. */
  async loose(i: number, kind: string): Promise<void> {
    const l = this.links[i], { clock } = this.#stage;
    if (!l) return;
    this.#loose = i;
    for (const s of this.#strips.filter(s => s.from === l || s.to === l)) {
      const y = s.mesh.position.y;
      void clock.tween(520, k => { s.mesh.position.y = y - k * k * 2.2; s.mesh.material.opacity = 1 - k; });
    }
    const art = figureOf(kind), cutout = await cut(art.draw(inksOf('warband')), { thick: 10, detail: 1.6 }), e = art.stands ?? extent(cutout), size = Math.min(art.size * 1.15, 2.4 / (e.right - e.left), 2.6 / e.top), from = l.at.clone(), to = this.stepped(i);
    const own = new Puppet(cutout, { size, hover: art.hover, sway: art.sway, seed: 7, facing: 1, middle: (e.left + e.right) / 2 }, clock), old = l.puppet;
    // A soft light goes with them.
    const halo = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: shine(), transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending }));
    halo.scale.setScalar(this.tall * 2); this.root.add(halo); this.#ends.push(halo);
    await clock.tween(460, k => { old.root.position.lerpVectors(from, to, k * 0.35); old.root.scale.setScalar(1 + 0.05 * k); }, ease.inOut);
    await old.pose({ head: -9, lean: -3 }, 420);
    // Only now they have a face of their own: the card turns, and it is them.
    own.stand(1); own.root.position.copy(old.root.position); own.root.scale.setScalar(1.05); own.root.visible = false; this.root.add(own.root);
    await clock.tween(150, k => { old.root.rotation.y = k * Math.PI / 2; }, ease.in);
    old.root.visible = false; own.root.visible = true;
    await clock.tween(220, k => { own.root.rotation.y = -(1 - k) * Math.PI / 2; }, ease.back);
    old.dispose(); l.puppet = own; l.tall = e.top * size + art.hover; l.at = to;
    const begun = own.root.position.clone();
    await clock.tween(800, k => { own.root.position.lerpVectors(begun, to, k); own.root.scale.setScalar(1.05 + 0.13 * k); own.sheet('glow', 0.14 * k); halo.position.set(own.root.position.x, own.root.position.y + this.tall * 0.55, own.root.position.z - 0.5); halo.material.opacity = 0.5 * k; }, ease.inOut);
    void own.pose({ head: -6, arm: 10 }, 260).then(() => own.pose({ head: -3 }, 520, ease.back));
  }
  /** Which of them has come loose; -1 while they all hold. */
  get loosed(): number { return this.#loose; }
  /** Where somebody stands who came loose and took their step. */
  stepped(i: number): Vector3 { const at = this.links[i]!.at; return new Vector3(at.x + (this.links.length > 1 ? this.step * 0.35 : 0), -0.46, 1.5); }

  /** What must be in sight, with room for at least a few. */
  get seen(): Vector3[] {
    const half = Math.max(3.6, ((this.links.length - 1) / 2) * this.step + this.step * (this.#torn ? 0.95 : 0.6)), right = half + (this.#more ? this.step * 0.9 : 0), low = -0.3, high = this.tall + 0.2;
    return [new Vector3(-half, low, 0), new Vector3(right, low, 0), new Vector3(-half, high, 0), new Vector3(right, high, 0)];
  }

  update(_dt: number, now: number): void {
    for (const l of this.links) { l.puppet.update(now); l.grey?.update(now); }
    if (this.#loose < 0) this.#tie();
  }
  dispose(): void { this.clear(); }
}
