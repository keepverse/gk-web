import type { Say } from '#kit';
import type { ContentId, DeedPreview, DeedView, GoodView, Hex, LandLegion, LandPiece, MapView, MeetPreview, TileView, UsePreview, WayPreview, WelcomePreview } from '#port';
import { sameHex } from '#port';
import { apart, deedsOn, groundAt, hexOfGround, knownOf } from './chart.ts';
import { list, type Subject } from './subject.ts';
import { endOf, walkAt, walksOf } from './tracks.ts';

/** What the port says to a wish: what would come of it, or why it cannot be. */
export type Answer<T> = { value: T; why: null } | { value: null; why: string };
/** What the land would look like after a deed. */
export interface Aftermath { changes: readonly TileView[]; threatened: readonly Hex[] }

/** Something that can be done with what a card tells of. `why` is the reason it cannot be done now. */
export interface Deed {
  name: string; key: string; cost: string | null; /** What it costs in souls. */ souls: number | null; gives: readonly GoodView[];
  /** What is there now and what will be. */
  becomes: { was: ContentId; now: ContentId; name: string } | null;
  /** What comes of it, in words. */
  means: readonly string[];
  why: string | null;
  call: boolean;
  /** Shown on the page while the deed is pointed at. */
  after: Aftermath | null;
  /** So many at most can be meant by it, and so many are now: asked anew for every number. */
  many: { of: number; now: number; ask(n: number): Promise<Pick<Deed, 'souls' | 'means' | 'why'>> } | null;
  run(): void;
}

/** Everything the offers need of the screen: the land, who is meant, and ways to ask and to give an order. */
export interface Table {
  map: MapView; us: LandLegion; say: Say;
  /** The way there; to where nobody can stand, the way up to it, which ends at `to`. */
  way(at: Hex): Promise<{ answer: Answer<WayPreview>; to: Hex }>;
  /** What doing this to a hex would make. */
  foresee(deed: ContentId, to: Hex): Promise<Answer<DeedPreview>>;
  foreseeUse(thing: string, use: string): Promise<Answer<UsePreview>>;
  mayMeet(whom: string): Promise<Answer<MeetPreview>>;
  /** What so many of them ask for; without a number, as many as can be paid. */
  mayWelcome(whom: string, bodies?: number): Promise<Answer<WelcomePreview>>;
  go(to: Hex): void; meet(whom: string): void; welcome(whom: string, bodies: number): void; use(thing: string, use: string): void; act(deed: ContentId, to: Hex): void;
}

const nameOf = (map: MapView, ground: ContentId | null): string => (ground && map.words[ground]?.name) ?? '';
/** What would let a legion do what it cannot. */
const needs = (d: DeedView, say: Say): string => say('map.needs', { what: list(d.from, say('map.or')) });

/** Whether they can still attack at the end of a way: it is worth walking only then. */
export function enough(map: MapView, way: WayPreview, say: Say): { text: string; can: boolean } { const can = way.left >= map.costs.fight; return { text: say(can ? 'map.enough' : 'map.short', { left: way.left, n: map.costs.fight }), can }; }

/** All that can be done with what is in hand, what it costs and what comes of it. Nothing is hidden: what cannot be done says why. */
export async function offers(s: Subject, piece: LandPiece | null, t: Table): Promise<Deed[]> {
  const { map, us, say } = t, beside = apart(us.at, s.at) <= 1, { answer: way, to } = await t.way(s.at), there = way.value, up = to !== s.at, nights = there?.nights.length ?? 0, plain = { souls: null, gives: [], becomes: null, means: [], after: null, many: null };
  const burning = new Set(map.threatened.map(h => `${h.q} ${h.r}`)), more = (now: readonly Hex[]) => { const n = now.filter(h => !burning.has(`${h.q} ${h.r}`)).length; return n ? [say(n === 1 ? 'map.mayBurnOne' : 'map.mayBurn', { n })] : []; };
  const walk: Deed = { ...plain, name: say(s.kind === 'wild' ? 'map.goUp' : up ? 'map.goBeside' : 'map.goThere'), key: 'G', means: piece?.kind === 'wild' && there ? [enough(map, there, say).text] : [], call: !beside, why: way.why, cost: there ? `${there.effort}${nights ? `, ${say(nights === 1 ? 'map.nightShort' : 'map.nightsShort', { n: nights })}` : ''}` : null, run: () => t.go(to) };

  if (!piece) {
    const at = hexOfGround(s.id)!, ground = groundAt(map, at)!;
    const deeds = await Promise.all(deedsOn(map, at).map(async (d, i): Promise<Deed> => {
      const a = d.can ? await t.foresee(d.id, at) : null, becomes = a?.value?.makes ?? d.makes[ground]!, threatened = a?.value?.threatened ?? [];
      return { ...plain, gives: a?.value?.gives ?? [], name: d.name, key: String(i + 1), cost: String(a?.value?.effort ?? d.effort), becomes: { was: ground, now: becomes, name: map.words[becomes]?.name ?? '' }, means: a && !a.why ? [d.text, ...more(threatened)] : [], why: a ? a.why : needs(d, say), call: true, after: { changes: [{ at, ground: becomes }], threatened }, run: () => t.act(d.id, at) };
    }));
    // What this legion can do comes first; the keys go with the order in which they stand.
    const sorted = [...deeds.filter(d => !d.why), ...deeds.filter(d => d.why)].map((d, i) => ({ ...d, key: String(i + 1) }));
    const on = await follow(at, t, walk);
    return [...on, ...(way.value || !beside ? [{ ...walk, call: !beside && !on.length }] : []), ...sorted.map(d => ({ ...d, call: beside && sorted.length === 1 }))];
  }

  if (piece.kind === 'wild') { const may = await t.mayMeet(piece.id); return [...(beside ? [] : [walk]), ...(knownOf(piece) === 'now' ? [await comers(piece, beside, t, { ...walk, ...plain })] : []), { ...plain, name: say('map.attack'), means: may.value ? [say(may.value.resting ? 'map.resting' : 'map.ready'), may.value.field.length ? say('map.fieldOf', { what: list(may.value.field.map(g => `${g.count} ${g.name}`), say('map.and')) }) : say('map.fieldOpen'), ...(may.value.beside.length ? [say('map.alsoThere', { what: list(may.value.beside.map(b => `${b.bodies} ${map.pieces.find(p => p.id === b.id)?.name ?? ''}`), say('map.and')) })] : [])] : [], key: 'A', cost: String(map.costs.fight), call: beside && piece.asks === null, why: may.why, run: () => t.meet(piece.id) }]; }
  const uses = await Promise.all(piece.uses.map(async (u, i): Promise<Deed> => {
    const deed = map.deeds.find(d => d.id === u.with), a = deed && !deed.can ? null : await t.foreseeUse(piece.id, u.with), v = a?.value, changes = v?.changes ?? [];
    return {
      name: u.deed ?? say(u.sees ? 'map.climb' : 'map.gather'), key: deed ? String(i + 1) : 'U', cost: String(v?.effort ?? (deed?.effort || u.effort)), souls: null, many: null, gives: u.gives, becomes: null,
      means: [...(u.sees ? [say(v?.unseen === 0 ? 'map.seesNothing' : 'map.sees', { n: u.sees })] : []), ...(changes.length ? [say('map.changes', { n: changes.length, was: nameOf(map, groundAt(map, changes[0]!.at)), now: nameOf(map, changes[0]!.ground) })] : []), ...more(v?.threatened ?? [])],
      why: a ? a.why : needs(deed!, say), call: beside && !(u.sees && v?.unseen === 0), after: deed ? { changes, threatened: v?.threatened ?? [] } : null, run: () => t.use(piece.id, u.with),
    };
  }));
  return [...(beside ? [] : [walk]), ...uses];
}

/** Tracks go on to somewhere: that is one more place to go to. */
async function follow(at: Hex, t: Table, walk: Deed): Promise<Deed[]> {
  const w = t.map.omens.some(o => sameHex(o.at, at)) ? null : walkAt(walksOf(t.map.tracks), at), end = w && endOf(w);
  if (!end || sameHex(end, at) || sameHex(end, t.us.at)) return [];
  const { answer: { value, why }, to } = await t.way(end), nights = value?.nights.length ?? 0;
  return [{ ...walk, name: t.say('map.follow'), key: 'F', call: true, why, cost: value ? `${value.effort}${nights ? `, ${t.say(nights === 1 ? 'map.nightShort' : 'map.nightsShort', { n: nights })}` : ''}` : null, run: () => t.go(to) }];
}

/** Who would come along today, as many as are wanted. Why not, when they would not. */
async function comers(piece: LandPiece, beside: boolean, { say, mayWelcome, welcome }: Table, plain: Deed): Promise<Deed> {
  const told = ({ value, why }: Answer<WelcomePreview>) => ({ souls: value?.souls ?? null, why, means: value ? [say('map.welcomeOf', { n: value.bodies, of: value.of, left: value.left })] : [] });
  const most = await mayWelcome(piece.id), many = beside && piece.asks !== null ? { of: piece.bodies, now: most.value?.bodies ?? 1, ask: async (n: number) => told(await mayWelcome(piece.id, n)) } : null;
  // As many as can be paid may still be more than there is room for: then it begins with one.
  return { ...plain, name: say('map.welcome'), key: 'J', cost: null, call: !!many, many, ...(many && most.why ? await many.ask(1) : told(most)), run: () => welcome(piece.id, many?.now ?? 1) };
}
