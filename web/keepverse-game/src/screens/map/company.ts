import { campArt, denArt, faded, goalArt, omenArt, pencilled, plainInks, tallOf, thingArt, type FigureArt } from '#art';
import { Cast, inTheFlesh, type Figured, type Guise, type Spot } from '#board';
import { ease, type Theme } from '#kit';
import { place, type Layer, type Stage, type Vfx } from '#stage';
import { sameHex, type Hex, type LandPiece, type LandLegion, type MapView } from '#port';
import { groundId, homeId, knownOf } from './chart.ts';

export const CAMP = 'camp';
const goalOf = (legion: string) => `goal ${legion}`;
/** Where somebody stands on their hex: two may share one, and both have to be seen. */
interface Seat { x: number; z: number; y: number; /** How high its foot is: a thing is not sunk into the page as a figure is. */ up: number; dx: number; dz: number }
interface Member { who: Figured; guise: Guise; at: Hex; seat: readonly [dx: number, dz: number]; size: number; look: string }

const someone = (id: string, kind: string, side: Figured['side'], rank: Figured['rank'], bodies = 1, worn: Figured['worn'] = null): Figured => ({ id, kind, side, rank, bodies: { now: bodies, max: bodies }, statuses: [], ward: 0, weapon: null, worn });

/** Everybody and everything that stands on the land. It brings the figures in line with what the port tells. */
export class Company implements Layer {
  /** Where each one is now, for figures and labels. */
  readonly spots = new Map<string, Spot>();
  readonly #stage: Stage;
  readonly #theme: Theme;
  readonly #cast: Cast;
  readonly #seats = new Map<string, Seat>();
  readonly #looks = new Map<string, string>();

  constructor(stage: Stage, theme: Theme, sparks: Vfx | null) { this.#stage = stage; this.#theme = theme; this.#cast = new Cast(stage, this.spots, sparks, theme); }
  get root() { return this.#cast.root; }

  /** Brings the page in line with the map. With `only`, of the pieces only that one. */
  async show(map: MapView, only?: string): Promise<void> {
    const all = this.#members(map), here = new Set(all.map(m => m.who.id));
    await Promise.all([...this.#looks.keys()].filter(id => !here.has(id)).map(id => this.#leave(id)));
    await Promise.all(all.filter(m => !only || m.who.id === only).map(async m => {
      const { id } = m.who, seat = this.#seats.get(id), p = place(m.at);
      if (this.#looks.get(id) === m.look && seat) { [seat.dx, seat.dz] = m.seat; if (Math.hypot(seat.x - p.x, seat.z - p.z) > 0.01) await this.#move(id, m.at, 420); return; }
      if (seat) await this.#leave(id);
      this.#looks.set(id, m.look);
      this.#seats.set(id, { x: p.x, z: p.z, y: 0, up: m.guise.sunk === 0 ? 0.13 : 0, dx: m.seat[0], dz: m.seat[1] });
      this.spots.set(id, { x: p.x, y: 0, z: p.z, tall: 1.5, facing: m.who.side === 'enemy' ? -1 : 1, size: m.size });
      await this.#cast.enter([m.who], () => m.guise);
    }));
    this.update(0, 0);
    await this.#cast.open();
  }

  /** One step of a legion, and of all who march in it. */
  async step(legion: string, to: Hex, ms: number): Promise<void> {
    const ids = [...this.#seats.keys()].filter(id => id === legion || id.startsWith(`${legion}/`)), way = place(to).x - (this.#seats.get(legion)?.x ?? 0);
    await Promise.all(ids.map(async (id, i) => { if (Math.abs(way) > 0.1) void this.#cast.face(id, way); await this.#stage.clock.wait(i * 22); await this.#move(id, to, ms, 0.2); }));
  }
  async #move(id: string, to: Hex, ms: number, hop = 0): Promise<void> {
    const seat = this.#seats.get(id)!, from = { ...seat }, p = place(to);
    await this.#stage.clock.tween(ms, k => { seat.x = from.x + (p.x - from.x) * k; seat.z = from.z + (p.z - from.z) * k; seat.y = Math.sin(Math.PI * Math.min(1, k)) * hop; }, hop ? ease.linear : ease.inOut);
  }
  /** Whoever was believed to be there is not: what was remembered of them folds away. */
  async vanish(id: string): Promise<void> { await this.#leave(id); }
  async #leave(id: string): Promise<void> { this.#looks.delete(id); await this.#cast.leave(id); this.#seats.delete(id); this.spots.delete(id); }

  /** Whose figure is seen at a place of the window. The ones who march along count as their leader. */
  at(clientX: number, clientY: number): string | null { return this.#cast.at(clientX, clientY)?.split('/')[0] ?? null; }
  /** How high somebody stands now, in world units. */
  tallOf(id: string): number { const s = this.spots.get(id); return s ? s.tall * (s.size ?? 1) * this.size : 0; }
  warm(ids: readonly string[]): void { this.#cast.warm(ids); }
  /** The one who leads goes up, looks around from there, and comes down. `up` is the height in world units. */
  async climb(legion: string, up: number, ms: number): Promise<void> { const seat = this.#seats.get(legion); if (seat) { const from = seat.y; await this.#stage.clock.tween(ms, k => { seat.y = from + (up - from) * k; }); } }
  /** The one who leads does something with both hands. */
  async strike(legion: string): Promise<void> { await this.#cast.pose(legion, 'ready', 210); await this.#cast.pose(legion, 'strike', 120); void this.#stage.clock.wait(150).then(() => this.#cast.pose(legion, 'rest', 260)); }
  async bow(legion: string): Promise<void> { await this.#cast.pose(legion, 'guard', 160); await this.#stage.clock.wait(160); await this.#cast.pose(legion, 'rest', 240); }

  /** How large everybody stands, for an eye at this height. */
  set size(k: number) { this.#cast.size = k; }
  get size(): number { return this.#cast.size; }

  update(dt: number, now: number): void {
    const k = this.#cast.size;
    for (const [id, s] of this.#seats) { const spot = this.spots.get(id); if (spot) { spot.x = s.x + s.dx * k; spot.z = s.z + s.dz * k; spot.y = s.y * k + s.up; spot.hex = s; } }
    this.#cast.update(dt, now);
  }
  dispose(): void { this.#cast.dispose(); }

  #members(map: MapView): Member[] {
    const camp: Member = { who: someone(CAMP, CAMP, 'warband', 'elite'), guise: this.#thing(campArt, '#f6e3b0', null), at: map.camp, seat: [0.3, -0.42], size: 1.3, look: CAMP };
    const homes = new Map(map.pieces.flatMap(p => (p.home ? [[homeId(p.home), p.home] as const] : [])));
    return [
      camp, ...map.pieces.map(p => this.#piece(p)), ...map.legions.flatMap(l => this.#legion(l, map)),
      ...map.omens.map((o): Member => ({ who: someone(groundId(o.at), 'omen', 'enemy', 'troop'), guise: this.#thing(omenArt(o.lays), '#cbb8ff', '#4b2f86'), at: o.at, seat: [0.08, -0.16], size: 1.15, look: `omen ${o.lays}` })),
      // Whoever is at home stands before it.
      ...[...homes].map(([id, at]): Member => ({ who: someone(id, 'home', 'enemy', 'troop'), guise: this.#thing(denArt, '#e9dcc0', null), at, seat: [-0.3, -0.4], size: 0.62, look: 'home' })),
    ];
  }
  #thing(art: FigureArt, edge: string, plate: string | null): Guise { return { art, picture: art.draw(plainInks), edge, deep: edge, plate, sunk: 0 }; }

  #piece(p: LandPiece): Member {
    const known = knownOf(p), wild = p.kind === 'wild', who = someone(p.id, p.what, 'enemy', 'troop', wild ? p.bodies : 1), gold = p.uses.some(u => u.gives.length);
    const now = wild ? inTheFlesh(who, this.#theme) : this.#thing(thingArt(p.what, p.state), gold ? '#ffd35c' : '#e9dcc0', gold ? this.#theme.gold : null);
    // The same drawing, as it is remembered or as it was told.
    const guise = known === 'told' ? { ...now, picture: pencilled(now.picture), edge: '#a7a2ae', deep: '#c9c4cc', plate: '#a7a2ae' } : known !== 'now' ? { ...now, picture: faded(now.picture, wild ? 0.16 : 0.4), edge: '#a8825f', deep: '#b8976f', plate: '#a07a55' } : now;
    return { who, guise, at: p.at, seat: wild ? [0, 0.08] : [0.26, -0.34], size: wild ? 1 : tallOf(p.what), look: [p.what, known, Math.min(3, p.bodies), p.state].join(' ') };
  }

  #legion(l: LandLegion, map: MapView): Member[] {
    const worn = l.species === map.hero.species ? map.hero.worn : null, lead = someone(l.id, l.species, 'warband', 'hero', 1, worn), flesh = inTheFlesh(lead, this.#theme);
    // Whoever shares a hex with something steps in front of it, and to the side.
    const shares = [map.camp, ...map.pieces.map(p => p.at)].some(h => sameHex(h, l.at)), [x, z] = shares ? [-0.4, 0.42] : [-0.06, 0.24];
    return [
      { who: lead, guise: flesh, at: l.at, seat: [x, z], size: 1, look: `${l.species} ${JSON.stringify(worn)}` },
      // Two stacks are drawn behind the one who leads; the list beside the page names them all.
      ...l.stacks.slice(0, 2).map((s, i): Member => { const who = someone(`${l.id}/${s.kind}`, s.kind, 'warband', 'troop', s.bodies); return { who, guise: { ...inTheFlesh(who, this.#theme), plate: null }, at: l.at, seat: [x + (i ? -0.66 : 0.72), z - 0.14], size: 0.7, look: `${s.kind} ${Math.min(3, s.bodies)}` }; }),
      ...(l.goal && !sameHex(l.goal, l.at) ? [{ who: someone(goalOf(l.id), 'goal', 'warband', 'troop'), guise: this.#thing(goalArt, '#fdf6e4', null), at: l.goal, seat: [0.42, -0.2] as const, size: 0.95, look: 'goal' }] : []),
    ];
  }
}
