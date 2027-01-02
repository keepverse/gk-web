import { faded, figureOf, framed, inksOf, landOf, omenArt, pencilled, plainInks, thingPicture, trackPicture, type LandSign } from '#art';
import { chance, type Say } from '#kit';
import { sameHex, type Hex, type LandLegion, type LandPiece, type MapView, type OmenView } from '#port';
import { ageAt, apart, groundAt, groundId, knownOf, partOf, type Known } from './chart.ts';
import { endOf, rowsOf, walkAt, walksOf, windOf, type Walk } from './tracks.ts';

export const url = (markup: string): string => `data:image/svg+xml,${encodeURIComponent(markup)}`;
/** The print of a ground, as it lies on the page. */
export const tileOf = (ground: string): string => url(landOf(ground).tile(chance(7)));
export const list = (names: readonly string[], last: string): string => (names.length > 1 ? `${names.slice(0, -1).join(', ')} ${last} ${names.at(-1)}` : names[0] ?? '');
/** How many of whom, or what it is. */
export const whoIs = (p: LandPiece): string => (p.bodies ? `${p.bodies} ${p.name}` : p.name);

/** One more thing to know, under a sign of its own. */
export interface Note { sign: LandSign; name: string | null; text: string }
/** What a card tells of: a piece, or a hex. */
export interface Subject { id: string; at: Hex; kind: 'wild' | 'thing' | 'ground' | 'omen' | 'track'; known: Known; name: string; count: string | null; age: string; level: string | null; text: string; /** Why it should not be taken for certain, or that nothing is left to do. */ doubts: readonly string[]; notes: readonly Note[]; picture(): string }

/** How old what is known of a piece is, in words. */
export function ageOf(p: LandPiece, say: Say): string {
  if (p.hearsay) return say(p.ago > 1 ? 'map.told' : p.ago ? 'map.toldDay' : 'map.toldToday', { n: p.ago });
  return say(p.ago > 1 ? 'map.seen' : p.ago ? 'map.seenDay' : 'map.seenToday', { n: p.ago });
}
export const groundAge = (map: MapView, at: Hex, say: Say): string => { const age = ageAt(map, at); return age < 0 ? '' : say(age === 0 ? 'map.seenToday' : age === 1 ? 'map.seenDay' : 'map.seen', { n: age }); };
export const nightOf = (w: Walk, say: Say): string => say(w.age ? 'map.trackOld' : 'map.trackNew', { n: w.age + 1 });
export const dueOf = (o: OmenView, say: Say): string => say(o.in === 1 ? 'map.omenOne' : 'map.omenDays', { n: o.in });
const noticedOf = (us: LandLegion, say: Say): string => say(us.noticedAt > 1 ? 'map.noticed' : us.noticedAt ? 'map.noticedOne' : 'map.noticedNone', { n: us.noticedAt });

/** What it is to us, what one of them has come by, and where they live. */
function aboutWild(p: LandPiece, map: MapView, us: LandLegion, say: Say): Note[] {
  const { mood, asks, fortune: f, home } = p, near = home && partOf(map, home);
  return [
    ...(asks === null ? [] : [{ sign: 'eager', name: say('map.willingToday'), text: say('map.willingText', { n: asks }) } as const]),
    ...(p.bound ? [{ sign: 'halt' as const, name: say(p.bound === 'pit' ? 'map.inPit' : 'map.atPrey'), text: '' }] : mood && asks === null ? [{ sign: mood, name: say(`map.${mood}`), text: `${say(`map.${mood}Text`)} ${noticedOf(us, say)}` }] : []),
    ...(f ? [{ sign: 'fortune', name: f.name && say('map.leader', { name: f.name }), text: `${f.trait}: ${f.leaves.length ? say('map.leaves', { text: f.text, what: list(f.leaves.map(g => say('map.gives', { n: g.have, name: g.name })), say('map.and')) }) : f.text}` } as const] : []),
    ...(home ? [{ sign: 'home', name: null, text: near ? say('map.homeNear', { where: near }) : say('map.home') } as const] : []),
  ];
}
/** Who comes for it, what it would make of one of them, and who is near enough. */
function aboutThing({ fortune: f, at }: LandPiece, map: MapView, say: Say): Note[] {
  if (!f) return [];
  const near = map.pieces.filter(p => p.kind === 'wild' && !p.fortune && f.by.includes(p.name) && apart(p.at, at) <= f.draws).map(whoIs);
  return [{ sign: 'fortune', name: say('map.bait', { who: list(f.by, say('map.and')) }), text: [say('map.baitText', { n: f.draws, trait: f.trait, text: f.text }), say('map.baitChance', { within: f.within, chance: f.chance }), ...(near.length ? [say('map.baitNear', { what: list(near, say('map.and')) })] : [])].join(' ') }];
}

export function ofPiece(p: LandPiece, map: MapView, us: LandLegion, say: Say): Subject {
  const known = knownOf(p), wild = p.kind === 'wild', as = known === 'told' ? pencilled : known === 'now' ? (x: string) => x : faded;
  return {
    id: p.id, at: p.at, kind: p.kind, known, name: p.name, age: ageOf(p, say), text: p.text, notes: wild ? aboutWild(p, map, us, say) : aboutThing(p, map, say),
    count: wild ? say(p.bodies === 1 ? 'map.wildOne' : 'map.wild', { n: p.bodies }) : p.state, level: wild ? say('common.level', { n: p.level }) : null,
    doubts: [...(known === 'now' ? [] : [say(known === 'told' ? 'map.hearsay' : 'map.stale')]), ...(wild || p.uses.length ? [] : [say('map.empty')])],
    picture: () => (wild ? framed(as(figureOf(p.what).draw(inksOf('enemy'))), [-30, -40, 560]) : url(as(thingPicture(p.what, p.state)))),
  };
}

/** What there is to tell of a hex: what is foretold there, or else who went over it, or else its ground. */
export function ofHex(map: MapView, at: Hex, say: Say): Subject | null {
  const ground = groundAt(map, at), word = ground && map.words[ground], now = ageAt(map, at) === 0, of = { id: groundId(at), at, known: 'now' as Known, level: null, doubts: [], notes: [] };
  const o = map.omens.find(o => sameHex(o.at, at)), w = walkAt(walksOf(map.tracks), at);
  if (o) return { ...of, kind: 'omen', name: o.name, count: dueOf(o, say), age: say('map.foretold'), text: o.text, notes: [{ sign: 'omen', name: say('map.omenMakes', { what: map.words[o.lays]?.name ?? '' }), text: say('map.omenStop') }], picture: () => url(omenArt(o.lays).draw(plainInks)) };
  if (w) return { ...of, kind: 'track', known: w.age ? 'old' : 'now', name: say('map.tracks', { who: w.name }), count: say(w.bodies === 1 ? 'map.wildOne' : 'map.wild', { n: w.bodies }), age: nightOf(w, say), text: say('map.tracksText', { way: say(`map.${windOf(w.path[0]!, endOf(w))}`) }), picture: () => url(trackPicture(w.what, rowsOf(w.bodies))) };
  return ground && word ? { ...of, kind: 'ground', known: now ? 'now' : 'old', name: word.name, count: null, age: groundAge(map, at, say), text: word.text, doubts: now ? [] : [say('map.stale')], picture: () => tileOf(ground) } : null;
}
/** The same in one line each, for who only passes over it. */
export function signsOn(map: MapView, at: Hex, say: Say): (readonly [LandSign, string])[] {
  const o = map.omens.find(o => sameHex(o.at, at)), w = walkAt(walksOf(map.tracks), at), lives = map.pieces.find(p => p.home && sameHex(p.home, at));
  return [
    ...(o ? [['omen', `${o.name}, ${dueOf(o, say)}`] as const] : []),
    ...(w ? [['track', say('map.tracksHere', { what: `${w.bodies} ${w.name}`, way: say(`map.${windOf(w.path[0]!, endOf(w))}`), when: nightOf(w, say) })] as const] : []),
    ...(lives ? [['home', say('map.homeOf', { who: lives.name })] as const] : []),
  ];
}
