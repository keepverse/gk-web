import { boulder, cloud, dot, dressed, figureOf, flat, gateway, groundOf, heldBy, inksOf, logs, marchRoad, packedPicture, packPlace, packSizeOf, pennon, picture, pine, ridge, tent, walls } from '#art';
import { chance, ease } from '#kit';
import type { BackView, HeroBrief, PlaceKnown, RoadKnown, RoamersView } from '#port';
import { assemble, cut, extent, fit, layFlat, Puppet, SCALE, STEP, Tome, type Stage } from '#stage';
import { Color, Group, Vector3 } from 'three';

const FLOOR = -0.1, WALK = 0.75;
/** The road runs from the camp on the left to the place aimed at on the right. */
const LEFT = -5.4, RIGHT = 5.4;
/** So many walk in sight, and so far apart; so tall the tallest of them. */
const MOST = 9, STEPS = 0.66, TALL = 1.65;
/** The head of the band stands so far past the point it has reached, clear of the tents. */
const AHEAD = 0.9;

/** What the scene shows: one road, which way it is walked, where the band is on it and who stands on it. Days are counted from the left end. */
export interface Plan { road: RoadKnown; from: PlaceKnown; to: PlaceKnown; gone: number; them: { who: RoamersView['who']; at: number } | null }

const along = (days: number, road: RoadKnown): number => LEFT + ((RIGHT - LEFT) * Math.max(0, Math.min(road.days, days))) / road.days;

/** A strip of the book seen from the side: its two ends, the ground between, the days as stones, and the band walking it. */
export class Road extends Tome {
  readonly #stage: Stage;
  readonly #walkers: { puppet: Puppet; back: number; lane: number }[] = [];
  readonly #wheel = new Group();
  /** Each drawing is cut once. */
  readonly #cuts = new Map<string, ReturnType<typeof cut>>();
  #set: { key: string; group: Group } | null = null;
  #them: { key: string; group: Group; puppets: Puppet[] } | null = null;
  #plan: Plan | null = null;
  #asked = 0;
  /** How many days from the left end the band is shown. */
  #x = 0;

  constructor(stage: Stage) { super(stage.clock); this.#stage = stage; this.#light(0); }

  /** The eye steps back until both ends are in sight, above what lies on the page. */
  frame(wide: number, high: number, bottom: number): void {
    const points = [new Vector3(LEFT - 3.2, FLOOR, WALK), new Vector3(RIGHT + 3.2, FLOOR, WALK), new Vector3(LEFT - 2, 2.9, -1.6), new Vector3(RIGHT + 2, 2.9, -1.6)];
    this.#stage.rest(fit(points, { left: 0, right: 1, top: 0.14, bottom }, wide / high, this.#stage.camera.fov, 0.25));
  }

  async load(hero: HeroBrief, line: readonly BackView[]): Promise<void> {
    const d = chance(17);
    await this.furnish([
      { picture: cloud(d), x: -6.5, z: -9.6, y: 4.6, size: 1.2, hang: true }, { picture: cloud(d), x: 3, z: -9.8, y: 5.2, size: 1, hang: true }, { picture: cloud(d), x: 8.4, z: -9.5, y: 4, size: 1.1, hang: true },
      { picture: ridge(d, '#8fb4c4', '#c6dbd8', 240, 1), x: -5, z: -9.4, size: 2.9 }, { picture: ridge(d, '#8fb4c4', '#c6dbd8', 220, 1), x: 6, z: -9.35, size: 2.8 },
      { picture: ridge(d, '#5b9a72', '#9cc48c', 150, 0), x: -4, z: -8.2, size: 2.8 }, { picture: ridge(d, '#5b9a72', '#9cc48c', 140, 0), x: 7, z: -8.15, size: 2.7 },
    ]);
    // The painted sky behind it all. It darkens with the light.
    const heaven = picture(1000, 400, '<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fb8d8"/><stop offset="0.8" stop-color="#f4ecd0"/></linearGradient></defs>', flat('M0 400L0 40Q500 -20 1000 40L1000 400Z', 'url(#s)'));
    const { group: behind } = assemble(await cut(heaven, { thick: 2, margin: 0, detail: 0.9 }), { glow: 0.1, shadow: false });
    behind.position.set(0, -0.4, -10.4); behind.scale.setScalar(6);
    this.root.add(behind);
    const sun = picture(220, 220, dot(110, 110, 96, '#ffd25a'), dot(110, 110, 66, '#ffedac')), moon = picture(220, 220, dot(110, 110, 80, '#e9eeff'), dot(140, 90, 20, '#bcc6ee'), dot(84, 134, 14, '#bcc6ee'));
    for (const [drawing, x, y] of [[sun, 3.4, 3.4], [moon, -3.4, -3.4]] as const) { const { group } = assemble(await this.#cut(drawing), { glow: 0.75, shadow: false }); group.position.set(x, y - 0.5, 0); this.#wheel.add(group); }
    this.#wheel.position.set(0, 0, -9);
    this.root.add(this.#wheel);
    // The one the player is walks at the head.
    // Everyone who has a place in the line, and then more of the stacks that are more.
    const ranked = [...line].sort((a, b) => Number(b.id === 'hero') - Number(a.id === 'hero')), walking: BackView[] = [];
    for (let round = 1; walking.length < MOST && ranked.some(b => b.bodies >= round); round++) for (const b of ranked) if (b.bodies >= round && walking.length < MOST) walking.push(b);
    // Those of one stack walk together.
    walking.sort((a, b) => ranked.indexOf(a) - ranked.indexOf(b));
    for (const [i, b] of walking.entries()) {
      const mine = b.id === 'hero' ? hero : null, art = figureOf(mine ? heldBy({ kind: mine.species, weapon: null, worn: mine.worn }) : b.kind);
      const puppet = this.#puppet(await this.#cut(mine ? dressed(mine.species, mine.worn) : art.draw(inksOf('warband'))), art, 1, i * 2.7 + 1);
      if (b.pack.length) await this.#load(puppet, b);
      puppet.stand(0); this.root.add(puppet.puppet.root);
      this.#walkers.push({ puppet: puppet.puppet, back: i * STEPS, lane: i % 2 ? -0.35 : 0.2 });
    }
  }

  #cut(drawing: string): ReturnType<typeof cut> {
    let had = this.#cuts.get(drawing);
    if (!had) this.#cuts.set(drawing, (had = cut(drawing, { thick: 9, margin: 5, detail: 1.2 })));
    return had;
  }

  #puppet(cutout: Awaited<ReturnType<typeof cut>>, art: ReturnType<typeof figureOf>, facing: 1 | -1, seed: number): { puppet: Puppet; cutout: typeof cutout; stand(k: number): void } {
    const e = art.stands ?? extent(cutout), size = Math.min(art.size * 0.74, (TALL * art.grand - art.hover * 0.6) / e.top, 1.8 / (e.right - e.left));
    const puppet = new Puppet(cutout, { size, middle: (e.left + e.right) / 2, hover: art.hover * 0.6, sway: art.sway, seed, facing, lean: 0.12 }, this.#stage.clock);
    return { puppet, cutout, stand: k => puppet.stand(k) };
  }

  /** The pack with what is in it, hung by its strap on the figure's own drawing. */
  async #load({ puppet, cutout }: { puppet: Puppet; cutout: Awaited<ReturnType<typeof cut>> }, b: BackView): Promise<void> {
    const pack = await this.#cut(packedPicture(packSizeOf(b.level.id), b.pack.map(p => p.id))), [x, y, k, z] = packPlace(b.kind);
    const hung = new Group(), { group } = assemble(pack);
    // Its strap is at (240, 350) of a picture of 300 x 560, which stands on its middle.
    group.position.set((150 - 240) * SCALE, (350 - 280) * SCALE - pack.height / 2, 0);
    hung.add(group); hung.position.set(x * SCALE - cutout.width / 2, cutout.height - y * SCALE, z * STEP); hung.scale.setScalar(k);
    puppet.hook.add(hung);
  }

  /** Lays the road there is to see. */
  async lay(plan: Plan): Promise<void> {
    const mine = ++this.#asked, key = `${plan.road.id} ${plan.from.id}`;
    if (this.#set?.key !== key) {
      const group = await this.#strip(plan);
      if (mine !== this.#asked) return;
      if (this.#set) this.root.remove(this.#set.group);
      this.root.add(group); this.#set = { key, group };
    }
    const them = plan.them && `${key} ${plan.them.at} ${plan.them.who.map(w => `${w.bodies} ${w.kind}`).join()}`;
    if ((this.#them?.key ?? null) !== them) {
      const made = plan.them ? await this.#standing(plan) : null;
      if (mine !== this.#asked) { made?.puppets.forEach(p => p.dispose()); return; }
      if (this.#them) { this.root.remove(this.#them.group); this.#them.puppets.forEach(p => p.dispose()); }
      this.#them = made && { key: them!, ...made };
      if (made) this.root.add(made.group);
    }
    this.#plan = plan;
    this.#x = plan.gone;
  }

  async #strip({ road, from, to }: Plan): Promise<Group> {
    const group = new Group(), d = chance([...road.id].reduce((n, c) => n * 31 + c.charCodeAt(0), 7) % 99991);
    const put = async (drawing: string, x: number, z: number, size: number, y = FLOOR) => { const { group: card } = assemble(await this.#cut(drawing)); card.position.set(x, y, z); card.scale.setScalar(size); card.rotation.x = -0.08; group.add(card); };
    const strip = layFlat((await cut(marchRoad(d), { thick: 7, margin: 3, detail: 1.1 })), FLOOR - 0.03, 1.75);
    strip.position.z += -2.9;
    group.add(strip);
    const ground = groundOf(road.ground).props, water = road.water ? groundOf('ground.water').props : [], wild: Promise<void>[] = [];
    // The road's own ground grows behind it, and low along its near side.
    for (let i = 0; i < 20 && ground.length; i++) { const p = ground[i % ground.length]!; wild.push(put(p.draw(d), LEFT + 1 + (i / 19) * (RIGHT - LEFT - 2) + (d() - 0.5), -2 - d() * 2.4, 0.5 + p.size * 0.6)); }
    for (let i = 0; i < 5; i++) { const p = (water[0] ?? ground[i % ground.length]); if (p) wild.push(put(p.draw(d), LEFT + 0.6 + i * 2.6 + d(), 2.1 + d() * 0.4, 0.34 + d() * 0.12)); }
    for (let i = 1; i < road.days; i++) wild.push(put(boulder(d), along(i, road), 1.6, 0.4));
    // A land is reached through its gate or left from its tents; a stronghold has walls.
    if (from.land) wild.push(put(tent(), LEFT - 2.6, -1.9, 1.05), put(logs(), LEFT - 1, -1, 0.7), put(pine(d, '#234f5c', '#4f8688'), LEFT - 4.3, -2.9, 1.5));
    else wild.push(put(walls(), LEFT - 2.1, -1.9, 1.15));
    if (to.land) wild.push(put(gateway(), RIGHT + 1.5, -1.4, 0.85), put(pine(d, '#234f5c', '#4f8688'), RIGHT + 3.5, -2.6, 1.5), put(pine(d, '#1b3f4e', '#3f7a7c'), RIGHT + 0.1, -3.2, 1.2));
    else wild.push(put(walls(), RIGHT + 1.8, -1.6, 1.2), put(pennon(2), RIGHT + 0.4, -0.7, 1.1));
    await Promise.all(wild);
    return group;
  }

  /** Whoever stands in the way, facing those who come: one of every kind, and then more of those who are more. */
  async #standing({ road, them }: Plan): Promise<{ group: Group; puppets: Puppet[] }> {
    const group = new Group(), who = them!.who, seen: string[] = [];
    for (let round = 1; seen.length < 5 && who.some(w => w.bodies >= round); round++) for (const w of who) if (w.bodies >= round && seen.length < 5) seen.push(w.kind);
    const puppets: Puppet[] = [];
    for (const [i, kind] of seen.entries()) {
      const art = figureOf(kind), { puppet } = this.#puppet(await this.#cut(art.draw(inksOf('enemy'))), art, -1, i * 1.9 + 3);
      puppet.root.position.set(along(them!.at, road) + i * 0.55, FLOOR, WALK - 0.25 + (i % 2 ? -0.4 : 0.15));
      group.add(puppet.root); puppets.push(puppet);
    }
    return { group, puppets };
  }

  /** Where a day of the road is in the picture: its stone. */
  stone(days: number): Vector3 { return new Vector3(this.#plan ? along(days, this.#plan.road) : 0, FLOOR, 2); }
  /** Where the names of the two ends stand, and of those in the way. */
  get ends(): { from: Vector3; to: Vector3; them: Vector3 | null } {
    const plan = this.#plan;
    return { from: new Vector3(LEFT - 1.8, 2.3, -1.6), to: new Vector3(RIGHT + 1.7, 2.6, -1.4), them: plan?.them ? new Vector3(along(plan.them.at, plan.road) + 0.9, 1.75, WALK) : null };
  }

  override async open(): Promise<void> {
    void super.open();
    const { clock } = this.#stage;
    await clock.wait(200);
    this.#walkers.forEach((w, i) => void clock.wait(i * 60).then(() => clock.tween(600, k => w.puppet.stand(k), ease.spring)));
    await clock.wait(360 + this.#walkers.length * 60);
  }

  /** So many days go by: light and sky go round once for each, and the band walks to where it is then. */
  async walk(gone: number, days: number): Promise<void> {
    const from = this.#x, turns = Math.min(days, 3), ms = turns ? turns * 1200 : 500;
    await this.#stage.clock.tween(ms, k => { this.#x = from + (gone - from) * k; this.#light(k * turns); }, ease.inOut);
    this.#x = gone;
    this.#light(0);
  }

  /** The light after so many days and a part of one: noon, dusk, night, dawn and noon again. */
  #light(days: number): void {
    const night = (1 - Math.cos(days * Math.PI * 2)) / 2, dusk = Math.abs(Math.sin(days * Math.PI * 2)), mix = (a: string, b: string, k: number) => new Color(a).lerp(new Color(b), k);
    const { sun, sky, scene } = this.#stage;
    sun.color.copy(mix('#fff0d0', '#8f9cff', night).lerp(new Color('#ff9a5c'), dusk * 0.6)); sun.intensity = 3.4 - 2.2 * night;
    sky.color.copy(mix('#c3d8ff', '#3d4890', night)); sky.groundColor.set('#8d7148'); sky.intensity = 1.25 - 0.4 * night;
    (scene.background as Color).copy(mix('#a9d3e2', '#141a45', night).lerp(new Color('#e59a78'), dusk * 0.4));
    this.#wheel.rotation.z = -days * Math.PI * 2;
    this.candle = 0.3 + night * 1.6;
  }

  override update(dt: number, now: number): void {
    super.update(dt, now);
    const plan = this.#plan;
    if (plan) {
      const head = along(this.#x, plan.road), moving = Math.abs(head - along(plan.gone, plan.road)) > 0.001 && !this.#stage.clock.calm;
      for (const [i, w] of this.#walkers.entries()) {
        w.puppet.root.position.set(head + AHEAD - w.back, FLOOR + (moving ? Math.abs(Math.sin(now * 9 + i * 1.7)) * 0.07 : 0), WALK + w.lane);
        w.puppet.update(now);
      }
    }
    for (const p of this.#them?.puppets ?? []) p.update(now);
  }

  dispose(): void { for (const w of this.#walkers) w.puppet.dispose(); this.#them?.puppets.forEach(p => p.dispose()); }
}
