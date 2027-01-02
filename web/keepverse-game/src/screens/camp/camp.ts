import { board, campStandard, chest, clearing, cloth, cloud, crow, dressed, dusk, farGate, fern, fieldBook, figureOf, gateway, goodPicture, graveLight, groundOf, headstone, heldBy, inksOf, itemPicture, keep, knoll, lantern, meadow, moon, notice, oldTree, peddlerCart, peddlerPicture, pennon, pine, rack, ridge, seat, signpost, spark, tent, tracks, walls } from '#art';
import { chance, ease, type Theme } from '#kit';
import type { AltarView, BurdenView, CampView, CompendiumView, ContractView, HeroView, ItemView, TreeView, PersonView } from '#port';
import { Hearth } from '#places';
import { assemble, cut, extent, Hinge, layFlat, Puppet, sketch, Tome, type PaperMaterial, type Stage, type Stand, type Vfx } from '#stage';
import { CanvasTexture, CatmullRomCurve3, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, PointLight, TubeGeometry, Vector3 } from 'three';

export interface CampPages { camp: CampView; contracts: readonly ContractView[]; hero: HeroView; tree: TreeView; /** Null where nobody keeps one. */ compendium: CompendiumView | null; altar: AltarView | null; /** Those with a name who march beside the hero. */ friends: readonly (Pick<PersonView, 'kind' | 'worn'> & { wound: number })[]; /** How badly the hero is hurt. */ wound: number; /** Whose stones stand at the edge, the last of them last. */ graves: readonly { kind: string }[]; burden: BurdenView | null; /** The legion's standard as it stands by the tents; null where nobody keeps one. */ standard: { how: 'flies' | 'bare' | 'rolled'; colour: string } | null; /** There are roads from here. */ roads: boolean }

/** A thing in the camp that can be touched: where it is, how big, and how it answers. */
export interface Thing { at: Vector3; wide: number; tall: number; warm(on: boolean): void; hop(): void }
export type ThingName = 'contracts' | 'hero' | 'tree' | 'title' | 'self' | 'compendium' | 'legion' | 'land' | 'altar' | 'graves' | 'rest' | 'market' | 'standard' | 'road';

const FLOOR = -0.14, FIRE = new Vector3(0.15, 0, 3.3);
type Slot = readonly [x: number, z: number, turn: number];
/** Where the band stands, by body. */
const spots: readonly Slot[] = [[2.35, 2.3, -0.12], [3.55, 1.7, -0.2], [4.25, 3, -0.24], [5.1, 1.9, -0.3], [3.1, 3.75, -0.2], [5.8, 3.2, -0.34], [4.5, 0.75, -0.24], [2.95, 0.95, -0.14]];
/** Where those with a name have their seats, around the fire. */
const seats: readonly Slot[] = [[-1.02, 1.45, 0.08], [0.98, 1.3, -0.08], [-3.92, 3.3, 0.2], [1.72, 2.3, -0.16]];
/** Who stands there: one of every stack, and then more of those who have more. */
const band = (troops: CampView['troops']): string[] => { const out: string[] = []; for (let round = 1; out.length < spots.length && troops.some(t => t.bodies >= round); round++) for (const t of troops) if (t.bodies >= round && out.length < (round > 1 ? 6 : spots.length)) out.push(t.kind); else if (round > 1 && out.length >= 6) return out; return out; };

/** The camp at dusk: a pop-up of one evening. Everything that grows with the hero is read from the pages, never counted here. */
export class Camp extends Tome {
  readonly things = new Map<ThingName, Thing>();
  /** Where words come from. */
  readonly voice = new Vector3();
  #band: Puppet[] = [];
  /** One of each stack that stands there: the kind, where their feet are, how tall they are and the figure. */
  readonly ranks: { kind: string; at: Vector3; tall: number; puppet: Puppet }[] = [];
  #friends: Puppet[] = [];
  readonly #stage: Stage;
  readonly #vfx: Vfx;
  readonly #theme: Theme;
  readonly #folk: Puppet[] = [];
  readonly #hinges: [Hinge, number][] = [];
  readonly #swing: { group: Group; seed: number; much: number }[] = [];
  readonly #shades: { mesh: Mesh; long: number }[] = [];
  readonly #turning: { group: Group; y: number; seed: number }[] = [];
  readonly #fire: Hearth;
  readonly #lamp = new PointLight('#ffb45e', 0, 7, 1.6);
  #bird: { group: Group; hop: number } | null = null;
  #shade: CanvasTexture;

  constructor(stage: Stage, vfx: Vfx, theme: Theme) {
    super(stage.clock);
    this.#stage = stage; this.#vfx = vfx; this.#theme = theme;
    // Evening: a cool sky above, the last of the sun behind, and the fire in front.
    stage.sun.color.set('#8d90ec'); stage.sun.intensity = 1.35;
    stage.sky.color.set('#6f7bd0'); stage.sky.groundColor.set('#4a2a3c'); stage.sky.intensity = 0.95;
    stage.rim.color.set('#ff9d6c'); stage.rim.intensity = 1.5;
    this.#fire = new Hearth(stage, vfx, FIRE, FLOOR);
    this.root.add(this.#fire.root, this.#lamp);
    const c = sketch(64, 128), g = c.createRadialGradient(32, 0, 2, 32, 0, 126);
    g.addColorStop(0, 'rgba(22,10,34,.72)'); g.addColorStop(0.45, 'rgba(22,10,34,.34)'); g.addColorStop(1, 'rgba(22,10,34,0)');
    c.beginPath(); c.moveTo(20, 0); c.lineTo(44, 0); c.lineTo(64, 128); c.lineTo(0, 128); c.closePath(); c.fillStyle = g; c.filter = 'blur(3px)'; c.fill();
    this.#shade = new CanvasTexture(c.canvas);
  }

  async load(pages: CampPages): Promise<void> {
    const d = chance(23), wood = (fill: string, light: string, x: number, z: number, size: number, turn = 0): Stand => ({ picture: pine(d, fill, light), x, z, size: size * (0.9 + d() * 0.25), turn });
    const far: Stand[] = [
      { picture: dusk(d), x: 0, z: -10.2, size: 6.6, glow: 0.42 },
      { picture: moon(), x: 4.1, z: -9.95, y: 5.3, size: 0.95, hang: true, glow: 0.75 },
      { picture: cloud(d), x: -2.6, z: -9.7, y: 5.1, size: 1.05, hang: true }, { picture: cloud(d), x: 8.6, z: -9.8, y: 4.3, size: 1.2, hang: true }, { picture: cloud(d), x: -8.6, z: -9.6, y: 4.5, size: 1.25, hang: true },
      { picture: ridge(d, '#7f5d94', '#b388ab', 250, 1), x: -5, z: -9.5, size: 2.9 }, { picture: ridge(d, '#7f5d94', '#b388ab', 230, 1), x: 6.6, z: -9.45, size: 2.8 },
      { picture: keep('#4b3d74', '#85709f', '#ffd27a'), x: 2.3, z: -9.1, size: 1.35, turn: -0.05 },
      { picture: ridge(d, '#3d4a72', '#6f7fa0', 150, 0), x: -5.8, z: -8.8, size: 2.7 }, { picture: ridge(d, '#3d4a72', '#6f7fa0', 140, 0), x: 5.9, z: -8.75, size: 2.8 },
    ];
    for (const [x, z, size, turn] of [[-10.6, -7.9, 1.9, 0.1], [-9.3, -8.3, 1.55, 0], [-3.2, -8.2, 1.25, 0], [-2.1, -7.8, 1.5, 0], [10.4, -7.8, 1.9, -0.1], [11.6, -7, 2.1, -0.2], [-11.8, -6.6, 2.2, 0.2], [3.9, -8, 1.3, 0]] as const) far.push(wood('#234f5c', '#4f8688', x, z, size, turn));
    for (const [x, z, size, turn] of [[-10.5, -4.6, 2, 0.3], [-9.4, -5.6, 1.7, 0.15], [10.9, -4.2, 1.9, -0.3]] as const) far.push(wood('#1b3f4e', '#3f7a7c', x, z, size, turn));
    for (const [x, z, size, turn] of [[-6.5, 5, 1, 0.2], [6.5, 5.1, 1, -0.2], [-9, 3.2, 1.05, 0.3], [9.2, 2.6, 1.1, -0.3]] as const) far.push({ picture: fern(d, '#132c3c', '#2f6468'), x, z, size, turn });
    const { hero, troops, at: place } = pages.camp, walled = !!place && !place.land;
    const grass = groundOf('ground.brush').props[1]!.draw;
    for (const [x, z, size] of [[-4.9, 3.9, 0.5], [-5.5, 3.3, 0.38], [5.9, 3.9, 0.5], [6.6, 3.2, 0.4], [-2.6, -1.4, 0.5], [-2, -1.9, 0.36], [3.3, -1.3, 0.5], [3.9, -2, 0.4], [-3.4, -3.6, 0.6], [2.9, -4.4, 0.6], [-1, -5, 0.55], [7.9, -0.4, 0.55], [-8.2, 1.8, 0.6], [1.6, 5.3, 0.42], [-1.9, 5.4, 0.46]] as const) far.push({ picture: grass(d), x, z, size, turn: (d() - 0.5) * 0.5 });
    await Promise.all([this.furnish(far), this.#ground(), this.#hearth(), walled ? this.#walls() : this.#notices(pages.contracts), this.#gear(pages.hero), this.#oldTree(pages.tree), this.#bunting(hero.level), this.#people(dressed(hero.species, { ...pages.hero.worn, wound: pages.wound }), heldBy({ kind: hero.species, weapon: null, worn: pages.hero.worn }), pages.friends, band(troops), hero.points), this.#way(pages.roads ? 'road' : 'title'), walled ? null : this.#gate(), this.#fieldBook(pages.compendium), this.#altar(pages.altar), this.#graves(pages.graves, pages.burden?.peddler.fights === 0), this.#cart(pages.burden), this.#standard(pages.standard)]);
    this.things.set('rest', { at: FIRE.clone(), wide: 1.5, tall: 1.5, warm: on => { this.#fire.eager = on; }, hop: () => this.#vfx.sparks(FIRE.clone().setY(0.6), this.#theme.goldLight, 9, 0.5) });
  }

  async #ground(): Promise<void> {
    const d = chance(8), [grass, earth] = await Promise.all([cut(meadow(d), { thick: 5 }), cut(clearing(d), { thick: 4 })]);
    const a = layFlat(grass!, -0.19, 5.3), b = layFlat(earth!, FLOOR - 0.005, 3.05);
    a.position.z += -1.5; b.position.z += 2.2; b.position.x = 0.1;
    this.root.add(a, b);
  }

  /** Stands a picture on the ground. It rises `wait` ms after the book opens. */
  async #stand(picture: string, x: number, z: number, size: number, wait: number, turn = 0, glow = 0): Promise<{ hinge: Hinge; group: Group; materials: PaperMaterial[]; tall: number }> {
    const cutout = await cut(picture, { thick: 10, margin: 5, detail: Math.min(1.5, size * 1.35) }), { group, materials } = assemble(cutout, { glow });
    group.scale.setScalar(size);
    const hinge = new Hinge(group, -0.07);
    hinge.root.position.set(x, FLOOR, z); hinge.root.rotation.y = turn;
    this.root.add(hinge.root);
    this.#hinges.push([hinge, wait]);
    return { hinge, group, materials, tall: cutout.height * size };
  }

  /** A dark that runs away from the fire and breathes with it. */
  #cast(x: number, z: number, wide: number, long: number): void {
    const mesh = new Mesh(new PlaneGeometry(1, 1).translate(0, -0.5, 0).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: this.#shade, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    mesh.position.set(x, FLOOR + 0.035, z - 0.05);
    mesh.rotation.y = Math.atan2(x - FIRE.x, z - FIRE.z);
    mesh.scale.set(wide, 1, long);
    this.#shades.push({ mesh, long });
    this.root.add(mesh);
  }

  #thing(name: ThingName, at: Vector3, wide: number, tall: number, parts: { hinge?: Hinge; materials: PaperMaterial[]; base?: number[] }): void {
    const rest = parts.base ?? parts.materials.map(m => m.paper.glow.value);
    let turn = 0;
    this.things.set(name, {
      at, wide, tall,
      warm: on => { const mine = ++turn, from = parts.materials.map(m => m.paper.glow.value); void this.#stage.clock.tween(180, k => { if (mine === turn) parts.materials.forEach((m, i) => { m.paper.glow.value = from[i]! + (rest[i]! + (on ? 0.3 : 0) - from[i]!) * k; }); }, ease.out); },
      hop: () => { if (parts.hinge) void this.#stage.clock.tween(420, k => parts.hinge!.stand(1 + 0.06 * Math.sin(k * 9) * (1 - k)), ease.linear); },
    });
  }

  async #hearth(): Promise<void> {
    await Promise.all([this.#fire.load(), this.#stand(seat(), -3.65, 3.5, 1, 160, 0.32), this.#stand(seat(), 1.9, 1.15, 0.9, 200, -0.14)]);
    this.#cast(1.9, 1.15, 1.5, 1.6);
  }

  async #notices(contracts: readonly ContractView[]): Promise<void> {
    const at = new Vector3(0.35, 0, -2.35), size = 1.42, { hinge, group, materials, tall } = await this.#stand(board(), at.x, at.z, size, 260);
    const seals = { Safe: this.#theme.warband, Even: this.#theme.gold, Bold: this.#theme.enemy };
    await Promise.all(contracts.slice(0, 3).map(async (c, i) => {
      const lead = c.foes.find(f => f.elite) ?? c.foes[0]!, paper = assemble(await cut(notice(lead.kind, seals[c.offer], i), { thick: 4, margin: 3, detail: 2.2 })), pin = new Group();
      // Pinned by its top edge, so the wind can lift the rest.
      paper.group.position.y = -218 / 215;
      pin.add(paper.group); pin.position.set((i - 1) * 0.79 + 0.01, 2.42 - (i === 1 ? 0.06 : 0), 0.16); pin.rotation.z = [0.045, -0.02, -0.06][i]!;
      group.add(pin);
      materials.push(...paper.materials);
      for (const m of paper.materials) m.paper.glow.value = 0.12;
      this.#swing.push({ group: pin, seed: i * 1.9, much: c.offer === 'Bold' ? 0.1 : 0.04 });
    }));
    this.#thing('contracts', at, 2.75 * size, tall * 0.96, { hinge, materials });
    this.#cast(at.x - 1.25, at.z, 0.6, 2.6); this.#cast(at.x + 1.3, at.z, 0.6, 2.6);
    // A crow keeps watch on the roof.
    const bird = assemble(await cut(crow(), { thick: 6, margin: 4 })), perch = new Group();
    bird.group.scale.setScalar(0.5); perch.add(bird.group); perch.position.set(0.83, 2.72, 0.2); group.add(perch);
    this.#bird = { group: perch, hop: 3 };
  }

  async #gear(view: HeroView): Promise<void> {
    const at = new Vector3(-4.85, 0, 1.3), { rarity } = this.#look(view), look = this.#looks(rarity);
    void this.#stand(tent(), -6.5, -2.9, 2.05, 200, 0.14, 0.1);
    this.#lamp.position.set(-6.3, 1.3, -1.4);
    const box = await this.#stand(chest(look.fill), at.x, at.z, 0.98, 330, 0.22), pole = await this.#stand(rack(), -6.6, 0.1, 1.24, 380, 0.24), materials = [...box.materials, ...pole.materials];
    if (rarity === 'fabled') this.#vfx.smoulder('chest', at.clone().add(new Vector3(0, 1.1, 0.1)), this.#theme.goldLight);
    await Promise.all((['Weapon', 'Armour', 'Charm'] as const).map(async (slot, i) => {
      const item = view.worn[slot], { fill, edge, glow } = this.#looks(item?.rarity ?? null), flag = assemble(await cut(cloth(item ? itemPicture(item) : null, fill, edge), { thick: 4, margin: 4, detail: 1.9 }), { glow }), pin = new Group();
      flag.group.position.y = -208 / 215; pin.add(flag.group); pin.position.set((i - 1) * 0.66, 2.02, 0.14); pin.scale.setScalar(0.98);
      pole.group.add(pin); materials.push(...flag.materials);
      this.#swing.push({ group: pin, seed: 4 + i * 1.3, much: 0.06 });
    }));
    this.#thing('hero', at.clone().add(new Vector3(-0.85, 0, 0)), 4.1, 2.5, { hinge: box.hinge, materials });
    this.#cast(at.x, at.z, 2.3, 2); this.#cast(-6.55, 0.15, 0.7, 2.2);
  }

  /** The finest thing worn: the camp shows it in the lining of the chest. */
  #look(view: HeroView): { rarity: ItemView['rarity'] | null } {
    const worn = Object.values(view.worn).map(i => i?.rarity);
    return { rarity: (['fabled', 'wrought', 'plain'] as const).find(r => worn.includes(r)) ?? null };
  }
  #looks(rarity: ItemView['rarity'] | null): { fill: string; edge: string; glow: number } {
    const t = this.#theme;
    return rarity === 'fabled' ? { fill: t.gold, edge: t.goldLight, glow: 0.45 } : rarity === 'wrought' ? { fill: t.warband, edge: t.goldLight, glow: 0.12 } : rarity === 'plain' ? { fill: t.paper, edge: t.paperDark, glow: 0.02 } : { fill: '#6b5a58', edge: '#8a7772', glow: 0 };
  }

  async #oldTree(view: TreeView): Promise<void> {
    const at = new Vector3(6.1, 0, -2), size = 1.32, { hinge, group, materials, tall } = await this.#stand(oldTree(chance(31)), at.x, at.z, size, 300, -0.16);
    // Every light hangs where its node is in the tree, squeezed into the crown.
    const wide = Math.max(...view.nodes.map(n => Math.abs(n.x)), 1), high = Math.max(...view.nodes.map(n => Math.abs(n.y)), 1), ready = view.points > 0;
    const [lit, bud] = await Promise.all([cut(lantern(true), { thick: 6, margin: 4, detail: 1.6 }), cut(lantern(false), { thick: 5, margin: 3, detail: 1.4 })]);
    view.nodes.forEach((n, i) => {
      const owned = n.state === 'owned', call = ready && n.state === 'open', light = assemble(owned ? lit! : bud!, { glow: owned ? 1.1 : call ? 0.9 : 0.02 }), pin = new Group();
      if (call) for (const m of light.materials) m.color.set('#ffe7a0');
      light.group.position.y = -126 / 215; pin.add(light.group);
      pin.position.set((n.x / wide) * 1.42, 3.02 - (n.y / high) * 0.78 + (owned ? 0.12 : 0), 0.34);
      pin.scale.setScalar(owned ? 0.6 : call ? 0.54 : 0.34);
      group.add(pin);
      this.#swing.push({ group: pin, seed: i * 0.8, much: 0.12 });
      if (call) { this.#turning.push({ group: light.group, y: light.group.position.y, seed: i }); this.#vfx.smoulder(`node${i}`, at.clone().add(new Vector3(pin.position.x * size, pin.position.y * size - 0.3, 0.7)), this.#theme.goldLight); }
      if (owned) materials.push(...light.materials);
    });
    const glow = new PointLight('#ffbf62', 5 + 3 * view.nodes.filter(n => n.state === 'owned').length, 8, 1.6);
    glow.position.set(at.x - 0.3, 4, at.z + 1.5); this.root.add(glow);
    this.#thing('tree', at, 4.7, tall, { hinge, materials });
    this.#cast(at.x, at.z, 1.6, 3);
  }

  /** One flag for each level, on a line from the tent to the tree. */
  async #bunting(level: number): Promise<void> {
    const line = new CatmullRomCurve3([new Vector3(-6.4, 5.05, -2.75), new Vector3(-3.2, 4.45, -2.9), new Vector3(0.3, 4.95, -2.75), new Vector3(3.2, 4.5, -2.5), new Vector3(5.4, 5, -2.1)]);
    this.root.add(new Mesh(new TubeGeometry(line, 60, 0.018, 5), new MeshStandardMaterial({ color: '#d8b36a', roughness: 0.9 })));
    const flags = await Promise.all([0, 1, 2, 3].map(i => cut(pennon(i), { thick: 4, margin: 3 })));
    for (let i = 0; i < Math.min(level, 24); i++) {
      const flag = assemble(flags[i % 4]!, { glow: 0.1 }), pin = new Group();
      flag.group.position.y = -118 / 215; pin.add(flag.group); pin.scale.setScalar(level > 12 ? 0.62 : 0.84);
      pin.position.copy(line.getPointAt(0.06 + ((i + 0.5) / Math.max(level, 7)) * 0.88)); this.root.add(pin);
      this.#swing.push({ group: pin, seed: i * 0.9, much: 0.14 });
    }
  }

  async #people(hero: string, species: string, friends: CampPages['friends'], kinds: readonly string[], points: number): Promise<void> {
    const body = async (kind: string, x: number, z: number, turn: number, facing: 1 | -1, scale: number, seed: number, picture = figureOf(kind).draw(inksOf('warband'))) => {
      const art = figureOf(kind), cutout = await cut(picture, { thick: 10 }), { left, right } = art.stands ?? extent(cutout), size = Math.min(art.size * scale, 2.8 / (right - left)), puppet = new Puppet(cutout, { size, hover: art.hover, sway: art.sway, seed, facing }, this.#stage.clock);
      puppet.root.position.set(x, FLOOR, z); puppet.root.rotation.y = turn; puppet.stand(0);
      this.root.add(puppet.root); this.#folk.push(puppet);
      this.#cast(x, z, size * 1.1, 2.3 * size);
      return puppet;
    };
    const { height: tall } = await body(species, -2.55, 2.55, 0.16, 1, 1.24, 1, hero);
    // Those with a name stand at the fire with the hero, in what they wear.
    this.#friends = await Promise.all(friends.slice(0, seats.length).map((f, i) => { const [x, z, turn] = seats[i]!; return body(heldBy({ kind: f.kind, weapon: null, worn: f.worn }), x, z, turn, x > FIRE.x ? -1 : 1, 0.92, i * 2.3 + 5, dressed(f.kind, { ...f.worn, wound: f.wound })); }));
    this.#band = await Promise.all(kinds.map((kind, i) => { const [x, z, turn] = spots[i]!; return body(kind, x, z, turn, -1, 1.06, i * 3.1 + 2); }));
    this.ranks.push(...this.#band.map((puppet, i) => ({ kind: kinds[i]!, at: new Vector3(spots[i]![0], FLOOR, spots[i]![1]), tall: puppet.height, puppet })).filter((r, i) => kinds.indexOf(r.kind) === i));
    // Pressing those who stand there leads to the legion. Somebody is always there to press, even if it is an empty place.
    this.things.set('legion', { at: new Vector3(kinds.length ? 4.05 : 3.1, 0, 3.05), wide: kinds.length ? 4.5 : 2.4, tall: 2.5, warm: on => this.#band.forEach(p => p.sheet('glow', on ? 0.2 : 0)), hop: () => this.#band.forEach((p, i) => void this.#stage.clock.wait(i * 50).then(() => p.pose({ lean: 7, head: -5 }, 170)).then(() => p.pose({}, 420, ease.back))) });
    // The band speaks from between the board and the tree; a hero alone speaks for himself.
    if (kinds.length) this.voice.set(3, 2.3, 2); else this.voice.set(-2.3, tall + (points ? 1 : 0), 2.55);
    const lead = this.#folk[0]!;
    this.things.set('self', { at: new Vector3(-2.45, 0, 2.55), wide: 1.9, tall: tall * 0.98, warm: on => { for (const p of [lead, ...this.#friends]) p.sheet('glow', on ? 0.22 : 0); }, hop: () => void lead.pose({ lean: 8, arm: 26, head: -4 }, 200).then(() => lead.pose({}, 420, ease.back)) });
    // Points not yet spent turn slowly over the hero.
    const star = await cut(spark(), { thick: 7, margin: 4, detail: 1.6 });
    for (let i = 0; i < Math.min(points, 6); i++) {
      const s = assemble(star, { glow: 0.9 }), pin = new Group(); s.group.position.y = -60 / 215; pin.add(s.group); pin.scale.setScalar(0.62);
      const a = (i - (Math.min(points, 6) - 1) / 2) * 0.62; pin.position.set(-2.45 + a, tall + 0.42 - Math.abs(a) * 0.22, 2.6); this.root.add(pin);
      this.#turning.push({ group: pin, y: pin.position.y, seed: i * 1.4 });
      if (!i) this.#vfx.smoulder('points', new Vector3(-2.45, tall + 0.1, 2.7), this.#theme.goldLight);
    }
  }

  /** By the tents: flying, rolled up while whoever carries it stays here, or the bare pole. */
  async #standard(standard: CampPages['standard']): Promise<void> {
    if (!standard) return;
    const at = new Vector3(-5.05, 0, -0.7), size = 1.08, { hinge, group, materials, tall } = await this.#stand(campStandard(standard.how, standard.colour), at.x, at.z, size, 340, 0.12);
    if (standard.how === 'flies') this.#swing.push({ group, seed: 2.4, much: 0.025 });
    this.#thing('standard', at, 1.9 * size, tall * 0.97, { hinge, materials });
    this.#cast(at.x, at.z, 0.5, 2.2);
  }

  /** A stronghold has its walls where the board would stand, for it has no board. */
  async #walls(): Promise<void> {
    await this.#stand(walls(), 0.35, -2.5, 1.3, 220);
    this.#cast(-0.9, -2.5, 0.9, 2.4); this.#cast(1.6, -2.5, 0.9, 2.4);
  }

  /** The signpost: where roads leave from here it leads to them, and else out of the game. */
  async #way(name: 'road' | 'title'): Promise<void> {
    const at = new Vector3(6.75, 0, 1.1), { hinge, materials, tall } = await this.#stand(signpost(), at.x, at.z, 0.98, 420, -0.22);
    this.#thing(name, at, 1.6, tall, { hinge, materials });
    this.#cast(at.x, at.z, 0.6, 1.6);
  }

  /** The way out onto the land. Daylight falls through it on the grass. */
  async #gate(): Promise<void> {
    const at = new Vector3(-3.3, 0, -2.75), size = 1.42, { hinge, materials, tall } = await this.#stand(gateway(), at.x, at.z, size, 280, 0.05), day = new PointLight('#ffe2a0', 5, 6.5, 1.5);
    materials[0]!.paper.glow.value = 0.2;
    day.position.set(at.x + 0.1, 1.7, at.z + 1.3); this.root.add(day);
    this.#thing('land', at, 2.7 * size, tall * 0.96, { hinge, materials });
    this.#cast(at.x - 1.3, at.z, 0.6, 2.4); this.#cast(at.x + 1.3, at.z, 0.6, 2.4);
  }

  /** The gate of the dead on its hill, and on the linen those who wait there. */
  async #altar(view: AltarView | null): Promise<void> {
    if (!view) return;
    const at = new Vector3(3.72, 0, -6.4), size = 0.42, d = chance(51), who = (view.last.length ? view.last : view.bodies).map(t => t.kind), { gate, sheet } = farGate(d, who), hill = await this.#stand(knoll(), at.x, at.z, 1.32, 150);
    const top = new Group(); top.position.set(0.02, (400 - 120) / 215, 0.1); top.scale.setScalar(size / 1.32);
    const [back, front] = [assemble(await cut(sheet, { thick: 3, margin: 0, detail: 0.9 }), { glow: 0.95, shadow: false }), assemble(await cut(gate, { thick: 8, margin: 5, detail: 0.9 }))];
    back.group.position.z = -0.12; top.add(back.group, front.group); hill.group.add(top);
    const light = new PointLight('#ffc274', 5, 5, 1.6); light.position.set(at.x, 2.5, at.z + 1.2); this.root.add(light);
    this.#thing('altar', at, 2.1, 1.32 * 1.3 + 620 / 215 * size, { hinge: hill.hinge, materials: [...hill.materials, ...back.materials, ...front.materials] });
  }

  /** At the edge of the firelight, a stone for each of those who died last, and a light before them. A cart takes their place, and they stand closer together on the other side. */
  async #graves(graves: readonly { kind: string }[], cart: boolean): Promise<void> {
    if (!graves.length) return;
    const last = graves.slice(cart ? -2 : -3), at = cart ? new Vector3(1.42, 0, 4.85) : new Vector3(-5.25, 0, 4.75), size = cart ? 0.4 : 0.5, step = size * 1.56, d = chance(19);
    const stones = await Promise.all(last.map((g, i) => this.#stand(headstone(d, g.kind), at.x + (i - (last.length - 1) / 2) * step, at.z - (i % 2) * 0.35, size, 380 + i * 70, 0.16)));
    await this.#stand(graveLight(), at.x + last.length * step / 2 + 0.1, at.z + 0.2, size * 1.24, 620, 0.1, 0.9);
    const light = new PointLight('#ffc46e', 3.2, 3.4, 1.5); light.position.set(at.x + last.length * 0.3, 0.7, at.z + 1); this.root.add(light);
    this.#thing('graves', at, step * last.length + 0.5, 400 / 215 * size, { hinge: stones[0]!.hinge, materials: stones.flatMap(s => s.materials) });
  }

  /** The way out to the wild creatures: their book on a stump, and prints that pass it. */
  async #fieldBook(view: CompendiumView | null): Promise<void> {
    const kind = view?.creatures[0]?.kind;
    if (!kind) return;
    const at = new Vector3(5.05, 0, 4.6), size = 0.9, { hinge, materials, tall } = await this.#stand(fieldBook(kind), at.x, at.z, size, 460, -0.2), prints = layFlat(await cut(tracks(), { thick: 3, margin: 1, paper: '#2c2130' }), FLOOR + 0.02, 0.9);
    prints.position.x = at.x - 1.95; prints.position.z += at.z + 0.3; this.root.add(prints);
    this.#thing('compendium', at, 1.75 * size, tall, { hinge, materials });
    this.#cast(at.x, at.z, 1.4, 1.2);
  }

  /** Somebody has come to barter: the cart at the near edge of the light, and its owner at the fire. */
  async #cart(view: BurdenView | null): Promise<void> {
    if (!view || view.peddler.fights > 0) return;
    const at = new Vector3(-5.75, 0, 4.5), size = 0.84, { name, craves, enough } = view.peddler, { hinge, materials, tall } = await this.#stand(peddlerCart(name, [...craves, ...enough].map(g => goodPicture(g.id))), at.x, at.z, size, 380, 0.2), cutout = await cut(peddlerPicture(name), { thick: 10 });
    const owner = new Puppet(cutout, { size: 0.76, hover: 0, sway: { head: 2.4, arm: 3, arm2: 1.6, lean: 1.2 }, seed: 11, facing: 1 }, this.#stage.clock), lamp = new PointLight('#ffb45e', 7, 6, 1.6);
    owner.root.position.set(at.x + 1.72, FLOOR, at.z + 0.6); owner.stand(0); lamp.position.set(at.x + 0.9, 1.9, at.z + 1.4); this.root.add(owner.root, lamp); this.#folk.push(owner);
    this.#thing('market', at, 2.9 * size, tall, { hinge, materials });
    this.#cast(at.x, at.z, 2.2, 1.6); this.#cast(at.x + 1.72, at.z + 0.6, 0.9, 1.5);
  }

  override open(): Promise<unknown> {
    const clock = this.#stage.clock;
    this.#fire.open();
    for (const [hinge, wait] of this.#hinges) void hinge.rise(clock, 900, wait);
    this.#folk.forEach((p, i) => void clock.wait(560 + i * 110).then(() => clock.tween(820, k => p.stand(k), ease.spring)));
    return Promise.all([super.open(), clock.wait(1500)]);
  }

  /** Who speaks nods: one after another. */
  speak(line: number): void { const p = this.#band[line % Math.min(2, Math.max(1, this.#band.length))] ?? this.#folk[0]; if (p) void p.pose({ lean: 4, head: -7 }, 180).then(() => p.pose({}, 380, ease.back)); }

  override update(dt: number, now: number): void {
    super.update(dt, now);
    const calm = this.#stage.clock.calm ? 0.2 : 1;
    this.#fire.update(dt, now);
    const { heat, flick } = this.#fire;
    this.#lamp.intensity = heat * (9 + flick);
    for (const s of this.#swing) { const gust = 0.55 + 0.45 * Math.sin(now * 0.6 + s.seed * 0.2); s.group.rotation.x = -s.much * 0.5 + Math.sin(now * 1.9 + s.seed) * s.much * gust * calm; s.group.rotation.y = Math.sin(now * 1.3 + s.seed * 1.7) * s.much * 0.8 * calm; }
    for (const s of this.#shades) { (s.mesh.material as MeshBasicMaterial).opacity = heat * (0.9 + flick * 0.1); s.mesh.scale.z = s.long * (1 + flick * 0.05); }
    for (const t of this.#turning) { t.group.rotation.y = calm === 1 ? Math.sin(now * 1.5 + t.seed) * 0.8 : 0; t.group.position.y = t.y + Math.sin(now * 2.2 + t.seed) * 0.05 * calm; }
    for (const p of this.#folk) p.update(now);
    if (this.#bird && calm === 1) { const b = this.#bird; if (now > b.hop) { b.hop = now + 2.5 + ((now * 7) % 4); const side = b.group.scale.x; void this.#stage.clock.tween(300, k => { b.group.position.y = 2.72 + Math.sin(Math.PI * k) * 0.14; if (k > 0.5) b.group.scale.x = -side; }, ease.linear); } }
  }

  dispose(): void { for (const p of this.#folk) p.dispose(); this.#shade.dispose(); }
}
