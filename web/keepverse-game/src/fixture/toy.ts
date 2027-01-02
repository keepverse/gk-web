import { hexKey, Refused, sameHex, type ActorOutcome, type ActorView, type BattleCommand, type BattleEvent, type BattlePreview, type BattleStep, type BattleView, type ContentId, type Fact, type Hex, type IntentView, type PileView, type SkillChoice, type StatusView, type WornBrief } from '#port';

/** A stand-in for the server so that the client can be played alone. It is a toy: few skills, fixed numbers,
 *  simple minds. The real rules live in gk-core; never copy a rule from here and never add one that only works here. */

interface Body { id: string; kind: ContentId; name: string; side: 'warband' | 'enemy'; rank: ActorView['rank']; at: Hex; hp: number; each: number; most: number; power: number; armour: number; move: number; speed: number; range: number; flies: boolean; steady: boolean; ward: number; statuses: StatusView[]; facts: (Omit<Fact, 'kind'> & Partial<Fact>)[]; /** Goods on its back, and what level they make. */ pack: Fact[]; down: boolean }
interface State { round: number; tiles: Record<string, ContentId>; actors: Body[]; queue: string[]; turn: number; moved: boolean; main: boolean; quick: boolean; held: string[]; cooldown: Record<string, number>; piles: PileView[]; result: BattleView['result'] }
type Loose = BattleEvent extends infer E ? (E extends unknown ? Omit<E, 'beat'> : never) : never;

const RADIUS = 4, LAST = 10;
const sides: readonly Hex[] = [{ q: 1, r: 0 }, { q: 0, r: 1 }, { q: -1, r: 1 }, { q: -1, r: 0 }, { q: 0, r: -1 }, { q: 1, r: -1 }];
const add = (a: Hex, b: Hex): Hex => ({ q: a.q + b.q, r: a.r + b.r });
const far = (a: Hex, b: Hex) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
const board = (h: Hex) => far(h, { q: 0, r: 0 }) <= RADIUS;
const all: readonly Hex[] = Array.from({ length: 9 }, (_, q) => Array.from({ length: 9 }, (_, r) => ({ q: q - 4, r: r - 4 }))).flat().filter(board);

interface Skill { name: string; slot: 'Main' | 'Quick'; tags: readonly string[]; text: string; cooldown: number; coef: number; push: number; range: number }
const skills: Record<ContentId, Skill> = {
  'skill.strike': { name: 'Strike', slot: 'Main', tags: ['Strike', 'Melee', 'Iron'], text: 'Hit one enemy and shove it a step.', cooldown: 0, coef: 1, push: 1, range: 1 },
  'skill.cinder-sweep': { name: 'Cinder Sweep', slot: 'Main', tags: ['Fire', 'Melee', 'Area'], text: 'Burn three hexes in a curve. Brush catches fire.', cooldown: 1, coef: 0.8, push: 0, range: 1 },
  'skill.shoulder-charge': { name: 'Shoulder Charge', slot: 'Main', tags: ['Iron', 'Melee', 'Travel'], text: 'Dash up to three hexes in a line and push two.', cooldown: 2, coef: 0.8, push: 2, range: 3 },
  'skill.stone-oath': { name: 'Stone Oath', slot: 'Quick', tags: ['Guard'], text: 'Ward yourself or a friend.', cooldown: 2, coef: 0, push: 0, range: 2 },
  'skill.rally': { name: 'Rally', slot: 'Quick', tags: ['Order'], text: 'Your troops strike an enemy in reach, now.', cooldown: 2, coef: 0.7, push: 0, range: 9 },
};

/** What the hero and the captain have on; the bodies of a stack have nothing. */
const gear: Partial<Record<Body['rank'], { Weapon: WornBrief; Armour: WornBrief | null; Charm: WornBrief | null }>> = {
  hero: { Weapon: { base: 'base.hook-axe', fabled: null }, Armour: null, Charm: null }, elite: { Weapon: { base: 'base.ember-staff', fabled: null }, Armour: { base: 'base.plate', fabled: null }, Charm: null },
};
const fighter = (id: string, kind: ContentId, name: string, side: Body['side'], rank: Body['rank'], q: number, r: number, each: number, count: number, rest: Partial<Body>): Body => ({
  id, kind, name, side, rank, at: { q, r }, each, most: each * count, hp: each * count, power: 12, armour: 0, move: 3, speed: 9, range: 1, flies: false, steady: false, ward: 0, statuses: [], facts: [], pack: [], down: false, ...rest,
});

const load = (...goods: [id: string, name: string, n: number][]): Fact[] => goods.map(([id, name, n]) => ({ name, value: String(n), kind: `good.${id}` })), laden: Fact = { name: 'Laden', value: 'Its pack is heavy enough to act later.', kind: 'burden.laden' };

export function opening(down: readonly string[] = []): State {
  const tiles: Record<string, ContentId> = Object.fromEntries(all.map(h => [hexKey(h), 'ground.open']));
  const lay = (ground: ContentId, ...at: [number, number][]) => { for (const [q, r] of at) tiles[hexKey({ q, r })] = ground; };
  lay('ground.brush', [1, 0], [0, 0], [0, -1], [1, 1], [-3, 0], [-2, -1], [3, -4], [3, -3]);
  lay('ground.water', [-1, 3], [0, 3], [-1, 4], [0, 4], [0, -3], [0, -4], [1, -4]);
  lay('ground.ember', [3, 0], [3, 1], [4, -1]);
  lay('ground.ice', [-4, 2], [-4, 3], [1, 3], [2, 2]);
  lay('ground.stone', [3, -2], [-1, 0], [-1, -2]);
  const state: State = {
    round: 0, tiles, queue: [], turn: 0, moved: false, main: false, quick: false, held: [], cooldown: {}, piles: [], result: null,
    actors: [
      fighter('hero', 'species.fenner', 'Maren Vale', 'warband', 'hero', -2, 2, 68, 1, { power: 26, armour: 2, move: 4, speed: 13, facts: [{ name: 'Armour', value: '2' }, { name: 'Move', value: '4' }, { name: 'Hook-axe', value: 'every Strike shoves' }], pack: load(['amber', 'Amber', 3]) }),
      fighter('troop', 'species.spearman', 'Marsh Spears', 'warband', 'troop', -2, 1, 32, 3, { armour: 2, speed: 9, facts: [{ name: 'Armour', value: '2' }, { name: 'Move', value: '3' }, { name: 'Brace', value: 'strikes the first who comes near' }], pack: [laden, ...load(['hides', 'Hides', 9], ['ore', 'Ore', 4])] }),
      fighter('sword', 'species.swordsman', 'Toll Guard', 'enemy', 'troop', 1, 0, 30, 2, { armour: 4, move: 2, speed: 6, facts: [{ name: 'Armour', value: '4' }, { name: 'Move', value: '2' }, { name: 'Shield wall', value: 'friends beside it take less' }], pack: load(['salt', 'Salt', 6]) }),
      fighter('bow', 'species.bowman', 'Crow Archers', 'enemy', 'troop', 2, -4, 20, 2, { power: 11, speed: 12, range: 4, facts: [{ name: 'Armour', value: '0' }, { name: 'Range', value: '4' }] }),
      fighter('gryphon', 'species.gryphon', 'Ford Gryphon', 'enemy', 'troop', 2, 1, 30, 1, { armour: 1, move: 5, speed: 7, flies: true, facts: [{ name: 'Flying', value: 'ignores ground it passes' }, { name: 'Move', value: '5' }] }),
      fighter('witch', 'species.reed-witch', 'Mother Sedge', 'enemy', 'elite', 4, -3, 26, 1, { power: 9, speed: 10, range: 3, facts: [{ name: 'Trait', value: 'Swift: Acts sooner and moves 1 further.', kind: 'trait' }, { name: 'Range', value: '3' }, { name: 'Frost', value: 'slows what it hits' }] }),
    ],
  };
  const run = new Run(state);
  for (const id of down) { const a = state.actors.find(x => x.id === id); if (!a?.pack.length) throw new Refused(`'${id}' bears nothing.`); run.unload(a); }
  run.round();
  return state;
}

/** Plays changes on a state and writes down what happened. */
class Run {
  readonly s: State;
  readonly log: BattleEvent[] = [];
  #beat = 0;
  constructor(state: State) { this.s = state; }

  get active(): Body | undefined { return this.s.actors.find(a => a.id === this.s.queue[this.s.turn]); }
  at(h: Hex): Body | undefined { return this.s.actors.find(a => sameHex(a.at, h)); }
  ground(h: Hex): ContentId { return this.s.tiles[hexKey(h)] ?? 'ground.stone'; }
  next(): void { this.#beat++; }
  say(e: Loose): void { this.log.push({ beat: this.#beat, ...e } as BattleEvent); }

  round(): void {
    this.s.round++;
    this.s.turn = -1; this.s.held = [];
    this.s.queue = [...this.s.actors].sort((a, b) => b.speed - a.speed || (a.side === b.side ? 0 : a.side === 'warband' ? -1 : 1)).map(a => a.id);
    this.next(); this.say({ type: 'RoundStart', source: 'round', round: this.s.round });
    this.advance();
  }

  advance(): void {
    if (this.s.result) return;
    do { this.s.turn++; } while (this.s.turn < this.s.queue.length && !this.active);
    if (this.s.turn >= this.s.queue.length) {
      if (this.s.round >= LAST) { this.end('lost'); return; }
      this.round(); return;
    }
    Object.assign(this.s, { moved: false, main: false, quick: false });
    const who = this.active!;
    for (const [id, left] of Object.entries(this.s.cooldown)) if (id.startsWith(`${who.id} `)) this.s.cooldown[id] = Math.max(0, left - 1);
    this.next(); this.say({ type: 'Turn', source: 'order', actor: who.id });
    if (this.ground(who.at) === 'ground.ember') this.status(who, 'status.burning', 'ground.ember');
    const fire = who.statuses.find(x => x.id === 'status.burning');
    if (fire) { this.next(); this.tick(who, 'status.burning', 4 * fire.stacks); }
    if (!this.s.actors.includes(who)) this.advance();
  }

  finish(): void {
    const who = this.active;
    if (who?.side === 'enemy') for (const p of this.s.piles.filter(p => p.side === 'warband' && !p.by && sameHex(p.at, who.at))) {
      p.by = who.id;
      this.next(); this.say({ type: 'TakenUp', source: 'packs', actor: who.id, at: who.at, owner: p.owner });
      this.status(who, 'status.burdened', 'packs', null);
    }
    if (who) {
      for (const st of [...who.statuses]) {
        if (st.left === null) continue;
        st.left--;
        if (st.left <= 0) { who.statuses = who.statuses.filter(x => x !== st); if (st.id === 'status.ward') who.ward = 0; this.say({ type: 'Status', source: st.id, actor: who.id, status: { ...st }, gone: true }); }
      }
    }
    this.advance();
  }

  status(who: Body, id: ContentId, source: string, left: number | null = 2): void {
    const had = who.statuses.find(x => x.id === id);
    if (had) { had.stacks = id === 'status.burning' ? Math.min(3, had.stacks + 1) : 1; had.left = left; } else who.statuses.push({ id, stacks: 1, left });
    this.say({ type: 'Status', source, actor: who.id, status: { ...who.statuses.find(x => x.id === id)! }, gone: false });
  }

  hurt(who: Body, amount: number): void {
    const held = Math.min(who.ward, amount);
    who.ward -= held;
    who.hp = Math.max(0, who.hp - (amount - held));
  }

  /** Its pack lies where it stands, and weighs on nobody. */
  unload(who: Body, type: 'PutDown' | 'LeftBehind' = 'PutDown'): void {
    if (!who.pack.length || who.down) return;
    if (who.pack.some(f => f.kind === laden.kind)) who.speed += 3;
    this.s.piles.push({ at: who.at, owner: who.id, side: who.side, holds: who.pack.filter(f => f.kind !== laden.kind), by: null, off: null, stays: false });
    who.down = true;
    if (type === 'PutDown') this.next();
    this.say({ type, source: 'packs', actor: who.id, at: who.at });
  }

  falls(who: Body, before: number): void {
    const now = Math.ceil(who.hp / who.each);
    for (let n = before - 1; n >= now; n--) this.say({ type: 'BodyFell', source: 'hp', actor: who.id, bodies: n });
    if (now > 0) return;
    for (const p of this.s.piles.filter(p => p.by === who.id)) { Object.assign(p, { by: null, at: who.at }); this.say({ type: 'Dropped', source: 'packs', actor: who.id, at: who.at, owner: p.owner }); }
    this.unload(who, 'LeftBehind');
    this.say({ type: 'ActorFell', source: 'hp', actor: who.id });
    this.gone(who);
  }
  gone(who: Body): void {
    this.s.actors = this.s.actors.filter(a => a !== who);
    if (!this.s.actors.some(a => a.side === 'enemy')) this.end('won'); else if (!this.s.actors.some(a => a.side === 'warband')) this.end('lost');
  }

  /** With somebody's pack on its back it only wants to be gone. */
  flee(who: Body): void {
    const rim = (h: Hex) => far(h, { q: 0, r: 0 }), way = [[who.at], ...this.reach(who).values()].sort((a, b) => rim(b.at(-1)!) - rim(a.at(-1)!) || a.length - b.length)[0]!;
    if (way.length > 1) this.do({ do: 'move', to: way.at(-1)! });
    if (!this.s.actors.includes(who) || this.s.result || rim(who.at) < RADIUS || way.length > who.move) return;
    this.next();
    for (const p of this.s.piles.filter(p => p.by === who.id)) this.say({ type: 'CarriedOff', source: 'packs', actor: who.id, owner: p.owner });
    this.s.piles = this.s.piles.filter(p => p.by !== who.id);
    this.say({ type: 'Left', source: 'leaving', actor: who.id, bodies: Math.ceil(who.hp / who.each) });
    this.gone(who);
  }

  end(result: 'won' | 'lost'): void { this.s.result = result; this.next(); this.next(); this.say({ type: 'Ended', source: 'round', result }); }

  tick(who: Body, status: ContentId, amount: number): void {
    const before = Math.ceil(who.hp / who.each);
    this.hurt(who, amount);
    this.say({ type: 'Tick', source: status, actor: who.id, status, amount, hp: who.hp });
    this.falls(who, before);
  }

  strike(by: Body, who: Body, coef: number, tags: readonly string[], source: string): void {
    const before = Math.ceil(who.hp / who.each), raw = (by.power * coef * (Math.ceil(by.hp / by.each) + 1)) / 2;
    const pincer = tags.includes('Melee') && this.s.actors.some(a => a !== by && a.side === by.side && far(a.at, who.at) === 1 && far(a.at, by.at) > 1);
    const armour = who.statuses.some(s => s.id === 'status.staggered') ? 0 : who.armour;
    const d = raw * (pincer ? 1.25 : 1), amount = Math.max(1, Math.round(Math.max(d / 4, d - armour)));
    this.hurt(who, amount);
    this.say({ type: 'Hit', source, actor: who.id, by: by.id, amount, hp: who.hp, ward: who.ward, tags, boosts: pincer ? ['rule.pincer'] : [] });
    if (who.hp > 0) { if (tags.includes('Fire')) this.status(who, 'status.burning', source); if (tags.includes('Frost')) this.status(who, 'status.chilled', source); }
    this.falls(who, before);
  }

  /** What standing on a ground does at once. */
  enter(who: Body): void {
    if (this.ground(who.at) === 'ground.ember') this.status(who, 'status.burning', 'ground.ember');
    if (this.ground(who.at) === 'ground.water' && who.statuses.some(s => s.id === 'status.burning')) { const gone = who.statuses.find(s => s.id === 'status.burning')!; who.statuses = who.statuses.filter(s => s !== gone); this.say({ type: 'Status', source: 'ground.water', actor: who.id, status: gone, gone: true }); }
  }

  push(from: Hex, who: Body, steps: number, source: string): void {
    if (who.steady || !this.s.actors.includes(who)) return;
    const way = [...sides].sort((a, b) => far(add(who.at, b), from) - far(add(who.at, a), from) || this.#line(from, who.at, b) - this.#line(from, who.at, a))[0]!;
    const path = [who.at];
    let left = steps, struck: Hex | null = null;
    while (left > 0 && path.length < 9) {
      const to = add(who.at, way);
      if (!board(to) || this.at(to) || this.ground(to) === 'ground.stone') { struck = to; break; }
      who.at = to; path.push(to);
      if (this.ground(to) !== 'ground.ice') left--;
    }
    this.next();
    if (path.length > 1) { this.say({ type: 'Moved', source, actor: who.id, path: path.slice(1), how: 'pushed' }); this.next(); this.enter(who); }
    if (!struck) return;
    const other = this.at(struck), before = Math.ceil(who.hp / who.each), amount = 7 * left;
    this.next();
    this.hurt(who, amount);
    this.say({ type: 'Impact', source, actor: who.id, into: struck, amount, hp: who.hp, ward: who.ward });
    if (who.hp > 0) this.status(who, 'status.staggered', source, 1);
    if (board(struck) && this.ground(struck) === 'ground.stone') { this.s.tiles[hexKey(struck)] = 'ground.open'; this.say({ type: 'Ground', source, at: struck, ground: 'ground.open' }); }
    this.falls(who, before);
    if (other) { const was = Math.ceil(other.hp / other.each); this.hurt(other, amount); this.say({ type: 'Impact', source, actor: other.id, into: struck, amount, hp: other.hp, ward: other.ward }); this.falls(other, was); }
  }
  #line(from: Hex, at: Hex, way: Hex): number { const x = (h: Hex) => Math.sqrt(3) * (h.q + h.r / 2), y = (h: Hex) => 1.5 * h.r, dx = x(at) - x(from), dy = y(at) - y(from); return (dx * x(way) + dy * y(way)) / (Math.hypot(dx, dy) || 1); }

  reach(who: Body): Map<string, Hex[]> {
    const open = [{ path: [who.at], cost: 0 }], best = new Map<string, { path: Hex[]; cost: number }>([[hexKey(who.at), open[0]!]]);
    while (open.length) {
      const here = open.shift()!;
      for (const way of sides) {
        const to = add(here.path.at(-1)!, way);
        if (!board(to) || (!who.flies && (this.at(to) || this.ground(to) === 'ground.stone'))) continue;
        const cost = here.cost + (!who.flies && this.ground(to) === 'ground.water' ? 2 : 1), had = best.get(hexKey(to));
        if (cost > who.move || (had && had.cost <= cost)) continue;
        const step = { path: [...here.path, to], cost };
        best.set(hexKey(to), step); open.push(step);
        open.sort((a, b) => a.cost - b.cost);
      }
    }
    return new Map([...best].filter(([, b]) => b.path.length > 1 && !this.at(b.path.at(-1)!) && this.ground(b.path.at(-1)!) !== 'ground.stone').map(([k, b]) => [k, b.path]));
  }

  area(who: Body, id: ContentId, at: Hex): Hex[] {
    if (id !== 'skill.cinder-sweep') return [at];
    const i = sides.findIndex(s => sameHex(add(who.at, s), at));
    return [at, add(who.at, sides[(i + 1) % 6]!), add(who.at, sides[(i + 5) % 6]!)].filter(board);
  }

  targets(who: Body, id: ContentId): Hex[] {
    const foes = this.s.actors.filter(a => a.side !== who.side), near = foes.filter(a => far(a.at, who.at) <= who.range).map(a => a.at);
    if (id === 'skill.strike') return near;
    if (id === 'skill.cinder-sweep') return sides.map(s => add(who.at, s)).filter(h => board(h) && (this.area(who, id, h).some(x => foes.some(f => sameHex(f.at, x)) || this.ground(x) === 'ground.brush')));
    if (id === 'skill.stone-oath') return this.s.actors.filter(a => a.side === who.side && far(a.at, who.at) <= 2).map(a => a.at);
    if (id === 'skill.rally') { const troop = this.s.actors.find(a => a.side === who.side && a.rank === 'troop'); return troop ? foes.filter(f => far(f.at, troop.at) <= troop.range).map(f => f.at) : []; }
    return foes.filter(f => this.#runUp(who, f.at)).map(f => f.at);
  }
  #runUp(who: Body, to: Hex): Hex[] | null {
    for (const way of sides) for (let n = 1, h = add(who.at, way), path = [who.at]; n <= 3 && board(h); n++, h = add(h, way)) {
      if (sameHex(h, to)) return path;
      if (this.at(h) || this.ground(h) === 'ground.stone') break;
      path.push(h);
    }
    return null;
  }

  do(command: BattleCommand): void {
    const who = this.active;
    if (!who || this.s.result) throw new Refused('The battle is over.');
    if (command.do === 'end' || command.do === 'auto') { this.finish(); return; }
    if (command.do === 'hold') {
      if (this.s.held.includes(who.id) || this.s.moved || this.s.main || this.s.quick) throw new Refused('Too late to hold.');
      this.s.held.push(who.id);
      this.s.queue.splice(this.s.turn, 1); this.s.queue.push(who.id); this.s.turn--; this.advance(); return;
    }
    if (command.do === 'back') throw new Refused('It has not moved.');
    if (command.do === 'leave') throw new Refused('There is nowhere to go.');
    if (command.do === 'down') { if (!who.pack.length || who.down) throw new Refused('It bears nothing.'); if (this.s.main || this.s.quick) throw new Refused('It takes the whole turn, and it has already acted.'); this.unload(who); this.finish(); return; }
    if (command.do === 'move') {
      const path = this.s.moved ? null : this.reach(who).get(hexKey(command.to));
      if (!path) throw new Refused('Out of reach.');
      this.s.moved = true; who.at = command.to;
      this.next(); this.say({ type: 'Moved', source: 'move', actor: who.id, path: path.slice(1), how: who.flies ? 'fly' : 'walk' });
      this.next(); this.enter(who);
      return;
    }
    const skill = skills[command.skill];
    if (!skill || this.blocked(who, command.skill)) throw new Refused('Not ready.');
    if (!this.targets(who, command.skill).some(h => sameHex(h, command.at))) throw new Refused('No target there.');
    if (skill.slot === 'Main') this.s.main = true; else this.s.quick = true;
    if (skill.cooldown) this.s.cooldown[`${who.id} ${command.skill}`] = skill.cooldown + 1;
    this.use(who, command.skill, command.at);
  }

  tags(who: Body, id: ContentId): readonly string[] { return id === 'skill.strike' ? ['Strike', who.range > 1 ? 'Ranged' : 'Melee', who.kind === 'species.reed-witch' ? 'Frost' : 'Iron'] : skills[id]!.tags; }

  use(who: Body, id: ContentId, at: Hex): void {
    const skill = skills[id]!, tags = this.tags(who, id), area = this.area(who, id, at);
    if (id === 'skill.shoulder-charge') {
      const path = this.#runUp(who, at)!;
      if (path.length > 1) { this.next(); who.at = path.at(-1)!; this.say({ type: 'Moved', source: id, actor: who.id, path: path.slice(1), how: 'dash' }); this.next(); this.enter(who); }
    }
    this.next(); this.say({ type: 'Acted', source: id, actor: who.id, skill: id, tags, at, area, target: this.at(at)?.id ?? null });
    this.next();
    if (id === 'skill.stone-oath') { const friend = this.at(at)!; friend.ward = 14; this.say({ type: 'Ward', source: id, actor: friend.id, ward: 14 }); this.status(friend, 'status.ward', id, 2); return; }
    if (id === 'skill.rally') { const troop = this.s.actors.find(a => a.side === who.side && a.rank === 'troop')!; this.say({ type: 'Triggered', source: id, actor: troop.id, name: 'Rally' }); this.next(); this.say({ type: 'Acted', source: id, actor: troop.id, skill: 'skill.strike', tags: this.tags(troop, 'skill.strike'), at, area: [at], target: this.at(at)?.id ?? null }); this.next(); this.strike(troop, this.at(at)!, skill.coef, this.tags(troop, 'skill.strike'), id); return; }
    const from = who.at, struck = area.map(h => this.at(h)).filter((a): a is Body => !!a && a.side !== who.side);
    for (const foe of struck) this.strike(who, foe, skill.coef, tags, id);
    if (tags.includes('Fire')) for (const h of area) if (this.ground(h) === 'ground.brush') { this.s.tiles[hexKey(h)] = 'ground.ember'; this.say({ type: 'Ground', source: id, at: h, ground: 'ground.ember' }); }
    const push = id === 'skill.strike' ? (who.rank === 'hero' ? 1 : 0) : skill.push;
    if (push) for (const foe of struck) this.push(from, foe, push, id);
  }

  blocked(who: Body, id: ContentId): string | null {
    if ((this.s.cooldown[`${who.id} ${id}`] ?? 0) > 0) return 'Resting';
    if (skills[id]!.slot === 'Main' ? this.s.main : this.s.quick) return `${skills[id]!.slot} used`;
    return this.targets(who, id).length ? null : 'Nothing in reach';
  }

  /** One enemy turn: walk to the best hex, then strike. */
  think(): void {
    const who = this.active!, foes = this.s.actors.filter(a => a.side !== who.side);
    if (this.s.piles.some(p => p.by === who.id)) { this.flee(who); if (!this.s.result) this.finish(); return; }
    const score = (h: Hex) => { const prey = foes.filter(f => far(f.at, h) <= who.range); const fear = this.ground(h) === 'ground.ember' ? 30 : 0; return (prey.length ? 100 + (prey.some(p => p.rank === 'hero') ? 12 : 0) : 0) - 3 * Math.abs(Math.min(...foes.map(f => far(f.at, h))) - who.range) - fear + (who.flies && this.s.piles.some(p => p.side === 'warband' && !p.by && sameHex(p.at, h)) ? 130 : 0); };
    const ways = this.reach(who), best = [[who.at], ...ways.values()].sort((a, b) => score(b.at(-1)!) - score(a.at(-1)!) || a.length - b.length)[0]!;
    if (best.length > 1) this.do({ do: 'move', to: best.at(-1)! });
    const prey = this.s.actors.includes(who) ? foes.filter(f => far(f.at, who.at) <= who.range).sort((a, b) => a.hp - b.hp)[0] : undefined;
    if (prey && !this.s.result) this.do({ do: 'skill', skill: 'skill.strike', at: prey.at });
    if (!this.s.result) this.finish();
  }
  /** Runs enemies until the player has something to decide. */
  settle(): void { while (!this.s.result && this.active?.side === 'enemy') this.think(); }
}

const words: BattleView['words'] = {
  'ground.brush': { name: 'Brush', text: 'Hides those who stand in it. Burns.' }, 'ground.ember': { name: 'Ember', text: 'Burns whoever enters or waits here.' }, 'ground.water': { name: 'Water', text: 'Slow to cross. Puts out fire.' },
  'ground.ice': { name: 'Ice', text: 'Whoever is pushed here slides on.' }, 'ground.stone': { name: 'Stone', text: 'In the way, until someone is thrown into it.' },
  'status.burning': { name: 'Burning', text: 'Hurts when its turn starts.' }, 'status.chilled': { name: 'Chilled', text: 'Slower.' }, 'status.staggered': { name: 'Staggered', text: 'No armour.' }, 'status.ward': { name: 'Ward', text: 'Absorbs damage.' }, 'status.burdened': { name: 'Burdened', text: 'Has somebody else\u2019s pack and makes for the rim.' }, 'rule.pincer': { name: 'Pincer', text: 'Two friends around one enemy.' },
  packs: { name: 'Packs on the ground', text: 'An enemy that ends its turn on one takes it and makes for the rim. Over the rim it is gone, even if you win; fell the thief, and it lies there again. Nobody gets at a pack while somebody stands on it. Win, and you pick up what lies there; lose, and all of it is gone.' },
};
const outcomeNotes: Partial<Record<BattleEvent['type'], string>> = { Impact: 'Impact' };

export class ToyBattle {
  #state: State;
  #before: BattleView['before'] = null;
  /** The state before the last move, while nothing came of that move and nothing was done since. */
  #undo: State | null = null;
  constructor(down: readonly string[] = []) {
    this.#state = opening(down);
    const from = structuredClone(this.view()), run = new Run(this.#state);
    run.settle();
    this.#before = { from, events: run.log };
  }

  view(state = this.#state): BattleView {
    const run = new Run(state), who = run.active, mine = who?.side === 'warband' && !state.result;
    const has = who?.rank === 'hero' ? Object.keys(skills) : ['skill.strike'];
    const turns = (ids: readonly string[], round: 'now' | 'next') => ids.filter(id => state.actors.some(a => a.id === id)).map(id => ({ actor: id, round, astray: false, state: round === 'next' ? 'waiting' as const : id === who?.id ? 'active' as const : state.queue.indexOf(id) < state.turn ? 'done' as const : 'waiting' as const }));
    return {
      title: 'The Toll at Crow Ford', twists: [], marks: [], before: this.#before, opening: { id: 'opening.meeting', name: 'They wait', text: 'Nobody has moved yet.' }, words, contract: { level: 2, offer: 'Even' }, round: state.round, lastRound: LAST, radius: RADIUS, result: state.result,
      tiles: all.map(at => ({ at, ground: run.ground(at) })),
      actors: state.actors.map((a, i) => ({ id: a.id, place: 1 + state.actors.slice(0, i).filter(b => b.side === a.side && (b.rank === 'troop') === (a.rank === 'troop')).length, kind: a.kind, name: a.name, side: a.side, rank: a.rank, at: a.at, hp: { now: a.hp, max: a.most }, bodies: { now: Math.ceil(a.hp / a.each), max: a.most / a.each }, ward: a.ward, statuses: a.statuses.map(s => ({ ...s })), facts: [...a.facts.map(f => ({ ...f, kind: f.kind ?? null })), ...(a.down ? [] : a.pack)], carries: a.pack.length > 0 && !a.down, down: a.down, weapon: gear[a.rank]?.Weapon.base ?? null, worn: gear[a.rank] ?? null, control: 100, tug: 0, pools: [] })),
      order: [...turns(state.queue, 'now'), ...turns([...state.actors].sort((a, b) => b.speed - a.speed).map(a => a.id), 'next')],
      intents: state.result ? [] : this.#intents(state), piles: this.#piles(state),
      choices: mine ? {
        actor: who.id, canLeave: false, canTakeBack: !!this.#undo, canPutDown: who.pack.length > 0 && !who.down && !state.main && !state.quick, canHold: !state.moved && !state.main && !state.quick && !state.held.includes(who.id), move: state.moved ? [] : [...run.reach(who).values()].map(p => p.at(-1)!),
        skills: has.map((id): SkillChoice => { const s = skills[id]!, blocked = run.blocked(who, id); return { id, name: s.name, slot: s.slot, tags: run.tags(who, id), text: s.text, open: true, missing: [], ready: !blocked, blocked, cooldown: state.cooldown[`${who.id} ${id}`] ?? 0, targets: blocked ? [] : run.targets(who, id), reach: id === 'skill.strike' ? who.range : id === 'skill.stone-oath' ? 2 : id === 'skill.rally' ? 0 : id === 'skill.cinder-sweep' ? 1 : 3, costs: [] }; }),
      } : null,
    };
  }

  /** In how many of its turns somebody is over the rim. */
  #off(state: State, id: string): number | null {
    const copy = structuredClone(state), run = new Run(copy), who = copy.actors.find(a => a.id === id);
    for (let n = 1; who && n < 9; n++) { Object.assign(copy, { queue: [id], turn: 0, moved: false, result: null }); run.flee(who); if (!copy.actors.includes(who)) return n; }
    return null;
  }
  #piles(state: State): PileView[] { return state.piles.map(p => { const by = state.actors.find(a => a.id === p.by); return { ...structuredClone(p), ...(by ? { at: by.at, off: this.#off(state, by.id) } : {}) }; }); }

  #intents(state: State): IntentView[] {
    const copy = structuredClone(state), run = new Run(copy);
    if (run.active?.side === 'warband') run.finish();
    run.settle();
    const plans = new Map<string, IntentView>();
    for (const e of run.log) {
      if (!('actor' in e)) continue;
      if (e.type === 'Moved' && e.source === 'move') plans.set(e.actor, { actor: e.actor, path: e.path, target: null, skill: null, amount: 0, sure: true, leaves: false, quick: null, harms: [], takes: [], off: null, stays: false });
      if (e.type === 'Acted') plans.set(e.actor, { ...(plans.get(e.actor) ?? { actor: e.actor, path: [], sure: true, leaves: false, quick: null, harms: [], takes: [], off: null, stays: false }), target: copy.actors.find(a => sameHex(a.at, e.at))?.id ?? state.actors.find(a => sameHex(a.at, e.at))?.id ?? null, skill: e.skill, amount: 0 });
      if (e.type === 'Left') plans.set(e.actor, { ...(plans.get(e.actor) ?? { actor: e.actor, path: [], target: null, skill: null, amount: 0, sure: true, quick: null, harms: [], takes: [], stays: false }), leaves: true, off: 1 });
      if (e.type === 'TakenUp') plans.set(e.actor, { ...(plans.get(e.actor) ?? { actor: e.actor, path: [], target: null, skill: null, amount: 0, sure: true, leaves: false, quick: null, harms: [], takes: [], off: null, stays: false }), takes: [{ owner: e.owner, at: e.at }] });
      if (e.type === 'Hit' && e.by && plans.has(e.by)) plans.set(e.by, { ...plans.get(e.by)!, amount: e.amount, target: e.actor });
    }
    const has = (id: string) => copy.piles.some(p => p.by === id);
    return [...plans.values()].filter(p => state.actors.find(a => a.id === p.actor)?.side === 'enemy').map(p => (has(p.actor) ? { ...p, off: 1 + (this.#off(copy, p.actor) ?? 0) } : p));
  }

  /** The field as it would be then. */
  after(command: BattleCommand): BattleView { const copy = structuredClone(this.#state); new Run(copy).do(command); return { ...this.view(copy), before: null }; }

  preview(command: BattleCommand): BattlePreview {
    const before = this.#state, copy = structuredClone(before), run = new Run(copy), who = run.active!;
    const area = command.do === 'skill' ? run.area(who, command.skill, command.at) : [];
    run.do(command);
    const notes = new Map<string, Set<string>>();
    for (const e of run.log) { const note = e.type === 'Hit' && e.boosts.length ? 'Pincer' : outcomeNotes[e.type]; if (note && 'actor' in e) notes.set(e.actor, (notes.get(e.actor) ?? new Set()).add(note)); }
    const stopped = command.do === 'end' || command.do === 'hold' || command.do === 'down';
    const outcomes = stopped ? [] : before.actors.flatMap((a): ActorOutcome[] => {
      const b = copy.actors.find(x => x.id === a.id), hp = b?.hp ?? 0, moved = b && !sameHex(a.at, b.at) && !(command.do === 'move' && a.id === who.id);
      const gained = (b?.statuses ?? []).filter(s => !a.statuses.some(x => x.id === s.id && x.stacks >= s.stacks));
      if (hp === a.hp && !moved && !gained.length && (b?.ward ?? 0) === a.ward) return [];
      return [{ actor: a.id, hp: { before: a.hp, after: hp }, bodies: { before: Math.ceil(a.hp / a.each), after: Math.ceil(hp / a.each) }, to: moved ? b.at : null, falls: !b, statuses: gained, notes: [...(notes.get(a.id) ?? [])], pools: [] }];
    });
    return {
      path: run.log.flatMap(e => (e.type === 'Moved' && e.actor === who.id ? e.path : [])), area, outcomes,
      grounds: all.filter(h => copy.tiles[hexKey(h)] !== before.tiles[hexKey(h)]).map(at => ({ at, ground: copy.tiles[hexKey(at)]! })),
      intents: copy.result || stopped ? [] : this.#intents(copy),
      events: run.log, piles: this.#piles(copy),
    };
  }

  /** The fight anew, with the packs of these on the ground. */
  down(who: readonly string[], really: boolean): BattleStep {
    if (!this.#before) throw new Refused('The fight is on. From here it takes a turn to put a pack down.');
    const anew = new ToyBattle(who);
    if (really) { this.#state = anew.#state; this.#before = anew.#before; this.#undo = null; }
    return { events: anew.#before?.events ?? [], view: anew.view() };
  }

  act(command: BattleCommand): BattleStep {
    if (command.do === 'back' && this.#undo) {
      const who = new Run(this.#state).active!.id;
      this.#state = this.#undo; this.#undo = null;
      return { events: [{ beat: 1, source: 'move', type: 'Moved', actor: who, path: [this.#state.actors.find(a => a.id === who)!.at], how: 'back' }], view: this.view() };
    }
    const was = this.#state, copy = structuredClone(was), run = new Run(copy);
    run.do(command);
    run.settle();
    this.#undo = command.do === 'move' && run.log.every(e => e.type === 'Moved') ? was : null;
    this.#state = copy; this.#before = null;
    return { events: run.log, view: this.view() };
  }
}
