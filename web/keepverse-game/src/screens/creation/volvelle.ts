import { armed, figureOf, groundOf, homeOf, inksOf, ridge, cloud, keep, moon, pine, wheel, type PoseName } from '#art';
import { chance, ease, Spring } from '#kit';
import type { ContentId } from '#port';
import { assemble, cut, Hinge, layFlat, Puppet, Tome, type Stage, type Stand } from '#stage';
import { Color, Group, PointLight, Vector3 } from 'three';

export interface People { id: ContentId; troop: ContentId }

const TAU = Math.PI * 2, FLOOR = 0.16, MIDDLE = -1.2, FAR = 4.3;
/** Where the troop stands around its hero. */
const ranks = [[-1.05, -0.62], [1.12, -0.72], [-0.28, -1.2]] as const;

interface Party { id: ContentId; troopKind: ContentId; group: Group; spin: Group; hero: Puppet | null; held: string; troop: Puppet[]; props: Hinge[] }

/** A wheel in the page: each people on its own slice of land, with its troop. The chosen one turns to the front. */
export class Volvelle extends Tome {
  readonly #stage: Stage;
  readonly #parties: Party[] = [];
  readonly #disc = new Group();
  readonly #turn = new Spring(0, 46, 10.5);
  readonly #light = new PointLight('#ffffff', 0, 9, 1.5);
  readonly #dusk = new Color('#57457a');
  /** How far apart the peoples may stand, 1 is the whole wheel. */
  spread = 0.93;
  #front = 0;
  #busy = 0;
  /** The finished hero, larger than before. */
  #grown = 0;
  #alone = 0;

  constructor(stage: Stage) { super(stage.clock); this.#stage = stage; }

  async load(peoples: readonly People[], weapon: ContentId): Promise<void> {
    const d = chance(61), lands = peoples.map(p => homeOf(p.id));
    const disc = layFlat(await cut(wheel(d, lands), { thick: 16, margin: 5, detail: 1.1 }), 0, 2.9);
    this.#disc.add(disc); this.#disc.position.set(0, FLOOR - 0.1, MIDDLE);
    this.root.add(this.#disc);
    this.#light.position.set(0, 2.2, MIDDLE + FAR + 1.5); this.root.add(this.#light);
    await Promise.all([this.#land(), ...peoples.map(async (p, i) => {
      const group = new Group(), spin = new Group(), party: Party = { id: p.id, troopKind: p.troop, group, spin, hero: null, held: '', troop: [], props: [] };
      group.add(spin); this.#parties[i] = party;
      const art = figureOf(p.troop), cutout = await cut(art.draw(inksOf('warband')), { thick: 10 });
      ranks.forEach(([x, z], n) => {
        const puppet = new Puppet(cutout, { size: art.size * 0.66, hover: art.hover, sway: art.sway, seed: n * 2.9 + i, facing: 1 }, this.#stage.clock);
        puppet.root.position.set(x, 0, z); puppet.root.userData.ground = 0; puppet.stand(0); group.add(puppet.root); party.troop.push(puppet);
      });
      await Promise.all(lands[i]!.grounds.flatMap((id, g) => groundOf(id).props.slice(0, 2).map(async (prop, n) => {
        for (const [x, z] of ([[[-1.75, -0.7], [1.8, -0.95]], [[-1.35, 0.45], [1.5, 0.4]]] as const)[n]!) {
          if (g && x > 0) continue;
          const { group: piece } = assemble(await cut(prop.draw(d), { margin: prop.margin ?? 6, thick: 8, paper: groundOf(id).paper ?? '#fdf6e4' }), { glow: prop.glow ?? 0 });
          const hinge = new Hinge(piece, -0.14);
          piece.scale.setScalar(prop.size * 0.54); hinge.root.position.set(x + (g ? 0.5 : 0), 0, z + (g ? 0.3 : 0)); group.add(hinge.root); party.props.push(hinge);
        }
      })));
      await this.#arm(party, weapon);
      this.root.add(group);
    })]);
  }

  /** The far land, standing at the back of the book. */
  async #land(): Promise<void> {
    const d = chance(17), stands: Stand[] = [
      { picture: moon(), x: -6.8, z: -10.5, y: 5.6, size: 1.7, hang: true, glow: 0.7 }, { picture: cloud(d), x: 3.4, z: -10.2, y: 6.2, size: 1.5, hang: true }, { picture: cloud(d), x: -2.6, z: -10, y: 7, size: 1.1, hang: true },
      { picture: ridge(d, '#b98aa6', '#e3b7b8', 270, 1), x: -4.6, z: -10.2, size: 3.3 }, { picture: ridge(d, '#b98aa6', '#e3b7b8', 250, 1), x: 7.2, z: -10.15, size: 3.1 }, { picture: ridge(d, '#6f6a9f', '#a59bc6', 220, 1), x: 2, z: -9.7, size: 3.2 },
      { picture: keep('#433d70', '#8079ad', '#ffd27a'), x: 5.4, z: -9.3, size: 1.9, turn: -0.06 }, { picture: ridge(d, '#2f7472', '#72ac98', 150, 0), x: -5.6, z: -8.9, size: 2.7 }, { picture: ridge(d, '#2f7472', '#72ac98', 150, 0), x: 6, z: -8.95, size: 2.8 },
    ];
    for (const [x, z, size] of [[-9.4, -8.2, 1.7], [-7.6, -8.5, 1.4], [-5.9, -8.3, 1.2], [8.2, -8.4, 1.4], [9.8, -8.1, 1.7], [11.3, -7.4, 1.8]] as const) stands.push({ picture: pine(d, '#1f5552', '#5d9a86'), x, z, size });
    await this.furnish(stands);
  }

  #place(i: number): number { return i * (TAU / this.#parties.length); }
  get #chosen(): Party { return this.#parties[this.#front]!; }

  async #arm(party: Party, weapon: ContentId): Promise<void> {
    const kind = armed(party.id, weapon), art = figureOf(kind), cutout = await cut(art.draw(inksOf('warband')), { thick: 10 });
    if (party.held === weapon) return;
    const old = party.hero, next = new Puppet(cutout, { size: art.size, hover: art.hover, sway: art.sway, seed: 4, facing: 1 }, this.#stage.clock);
    party.held = weapon;
    next.root.userData.ground = 0;
    const swap = () => { old?.dispose(); party.spin.add(next.root); party.hero = next; };
    if (!old) { next.stand(0); swap(); return; }
    // The figure turns like a card on its stand, and comes round with the other weapon.
    await this.#stage.clock.tween(130, k => { party.spin.rotation.y = (k * Math.PI) / 2; }, ease.in);
    swap();
    await this.#stage.clock.tween(300, k => { party.spin.rotation.y = (-(1 - k) * Math.PI) / 2; }, ease.back);
  }

  /** Brings one people to the front, the short way round. */
  choose(id: ContentId): void {
    const i = this.#parties.findIndex(p => p.id === id);
    if (i < 0) return;
    this.#front = i;
    const to = -this.#place(i), turns = Math.round((this.#turn.target - to) / TAU);
    this.#turn.target = to + turns * TAU;
    if (this.#stage.clock.calm) this.#turn.value = this.#turn.target;
  }

  async arm(weapon: ContentId): Promise<void> {
    const turn = ++this.#busy;
    await this.#arm(this.#chosen, weapon);
    for (const p of this.#parties) { if (turn !== this.#busy) return; if (p.held !== weapon) await this.#arm(p, weapon); }
  }

  /** The hero, or the troop, shows what a point means. */
  async perform(who: 'hero' | 'troop', pose: PoseName): Promise<void> {
    const p = this.#chosen, { clock } = this.#stage, kind = who === 'hero' ? armed(p.id, p.held) : p.troopKind, art = figureOf(kind), to = art.poses[pose] ?? art.poses.strike ?? {};
    await Promise.all((who === 'hero' ? [p.hero!] : p.troop).map(async (b, i) => {
      await clock.wait(i * 55);
      await b.pose(art.poses.ready ?? {}, 110);
      await b.pose(to, 120, ease.in);
      await clock.wait(150);
      await b.pose({}, 380, ease.back);
    }));
  }

  /** Where the chosen hero, its troop and the others are. */
  chest(who: 'hero' | 'troop' = 'hero'): Vector3 { const g = this.#chosen.group; return g.position.clone().add(who === 'hero' ? new Vector3(0, 1.5 * g.scale.y, 0.4) : new Vector3(-1.05 * g.scale.x, 0.9 * g.scale.y, -0.4)); }
  /** Just above the head of the hero, or of its troop. */
  crown(who: 'hero' | 'troop'): Vector3 { const g = this.#chosen.group; return g.position.clone().add(who === 'hero' ? new Vector3(0, 2.75 * g.scale.y, 0) : new Vector3(-1.05 * g.scale.x, 1.7 * g.scale.y, -0.6)); }
  feet(id: ContentId): Vector3 | null { const g = this.#parties.find(p => p.id === id)?.group; return g ? g.position.clone() : null; }

  async rise(): Promise<void> {
    const { clock } = this.#stage;
    void this.open();
    await clock.wait(180);
    const from = [...this.#parties].sort((a, b) => Number(a === this.#chosen) - Number(b === this.#chosen));
    await Promise.all(from.flatMap((p, i) => [
      ...p.props.map((h, n) => h.rise(clock, 700, i * 90 + n * 30)), ...p.troop.map((t, n) => clock.wait(i * 110 + 120 + n * 60).then(() => clock.tween(700, k => t.stand(k), ease.spring))),
      clock.wait(i * 130 + 200).then(() => clock.tween(820, k => p.hero!.stand(k), ease.spring)),
    ]));
  }

  /** The ending: everyone else lies down, the page glows, and the hero stands up out of it. */
  async finish(onRise: () => void): Promise<void> {
    const { clock } = this.#stage, p = this.#chosen, hero = p.hero!;
    for (const other of this.#parties) if (other !== p) { other.props.forEach(h => void h.fall(clock)); other.troop.forEach(t => void clock.tween(260, k => t.stand(1 - k), ease.in)); void clock.tween(260, k => other.hero!.stand(1 - k), ease.in); }
    p.troop.forEach(t => void clock.tween(240, k => t.stand(1 - k), ease.in));
    await clock.tween(300, k => hero.stand(1 - k), ease.in);
    void clock.tween(900, k => { this.#alone = k; }, ease.out);
    await clock.wait(190);
    onRise();
    void hero.pose(figureOf(armed(p.id, p.held)).poses.ready ?? {}, 10);
    void clock.tween(900, k => { this.#grown = k; }, ease.out);
    void clock.wait(330).then(() => hero.pose({}, 520, ease.back));
    p.troop.forEach((t, i) => void clock.wait(330 + i * 90).then(() => clock.tween(620, k => t.stand(k), ease.spring)));
    await clock.tween(900, k => hero.stand(k), ease.spring);
  }

  override update(dt: number, now: number): void {
    super.update(dt, now);
    const turn = this.#turn.step(dt), speed = Math.abs(this.#turn.speed);
    this.#disc.rotation.y = turn;
    this.#parties.forEach((p, i) => {
      const a = this.#place(i) + turn, near = (Math.cos(a) + 1) / 2, chosen = i === this.#front, size = 1.14 + near ** 2 * 0.62 + (chosen ? this.#grown * 0.34 : 0);
      p.group.position.set(Math.sin(a) * FAR * this.spread, FLOOR, MIDDLE + Math.cos(a) * FAR * (1 - (chosen ? this.#grown * 0.12 : 0)));
      p.group.scale.setScalar(size);
      p.group.rotation.z = Math.sin(now * 20 + i) * Math.min(0.02, speed * 0.006);
      for (const b of [p.hero, ...p.troop]) { if (!b) continue; b.tint(this.#dusk); b.sheet('flash', Math.max(0, (1 - near) * 0.34)); b.update(now); }
    });
    const colour = homeOf(this.#chosen?.id ?? '').pale;
    this.#light.color.lerp(new Color(colour), Math.min(1, dt * 4));
    this.#light.intensity = 6 + this.#alone * 7 + Math.sin(now * 7) * 0.5;
  }

  dispose(): void { for (const p of this.#parties) { p.hero?.dispose(); p.troop.forEach(t => t.dispose()); } }
}
