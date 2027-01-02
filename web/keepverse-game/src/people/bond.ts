import { bandage, type Hang } from '#art';
import { h, svg, type Say } from '#kit';
import type { CapturesView, GameClient, GraveView, ItemView, MemoryView, PactsView, PactView, PersonView, Place, RenownView, WoundsView, WoundView } from '#port';

/** Everything that ties people to the hero, as one: what ails them, how they feel and what they did. Empty where nobody keeps it. */
export interface Bond { wounds: WoundsView; pacts: PactsView; renown: readonly RenownView[] }
export const readBond = async (client: GameClient): Promise<Bond> => {
  const [wounds, pacts, renown] = await Promise.all([client.read('wounds').catch(() => null), client.read('pacts').catch(() => null), client.read('renown').catch(() => null)]);
  return { wounds: wounds ?? { hurt: [], graves: [], new: [], over: null, falls: '', below: 0, low: '' }, pacts: pacts ?? { places: { now: 0, max: 0 }, price: 0, won: 0, lost: 0, ranks: [], people: [], dead: [] }, renown: renown ?? [] };
};
export const woundOf = (bond: Bond, who: string): WoundView | undefined => bond.wounds.hurt.find(w => w.who === who);
export const pactOf = (bond: Bond, who: string): PactView | undefined => bond.pacts.people.find(p => p.who === who);

/** What keeps somebody from marching, or makes it dangerous, in two words. */
export function troubleOf(bond: Bond, who: string, say: Say): { text: string; stays: boolean } | null {
  const w = woundOf(bond, who), p = pactOf(bond, who);
  return p && !p.bound ? { text: say('bond.free'), stays: true } : p?.refuses ? { text: say('bond.refuses'), stays: true } : w ? { text: w.word.name, stays: false } : null;
}

/** What ails them, in plain words: what it takes, how long it lasts, and what one more fall means. */
export const ailment = (w: WoundView, marches: boolean, say: Say): HTMLElement => h('section', { class: `ailment${w.deadly ? ' deadly' : ''}` }, svg(bandage(w.tier / w.tiers)), h('div', null,
  h('h3', null, w.word.name), h('p', { class: 'means' }, w.word.text, w.falls ? ` ${say('bond.nextFall', { word: w.falls })}` : ''), h('p', null, say('bond.woundTakes', { n: w.health }), ' ', marches ? say(w.left === 1 ? 'bond.woundMarchOne' : 'bond.woundMarch', { n: w.left }) : say(w.until === 1 ? 'bond.woundCampOne' : 'bond.woundCamp', { n: w.until }))));

/** What a fall does to somebody who is well, said before it happens. */
export const warnOfFalls = ({ falls, below, low }: WoundsView, say: Say): string => [falls ? say('bond.falls', { word: falls }) : '', low ? say('bond.low', { n: below, word: low }) : ''].filter(Boolean).join(' ');
/** Those who march and do not survive one more fall; the hero as well. */
export const onTheEdge = (wounds: WoundsView, people: readonly PersonView[]): string[] => wounds.hurt.filter(w => w.deadly && people.some(p => p.id === w.who && p.marches)).map(w => w.name);

const memory = (m: MemoryView, say: Say): string => say(m.kind === 'fell' && !m.name ? 'bond.fellAlone' : `bond.${m.kind}`, { name: m.name ?? '', where: m.where });
/** What they did, in short sentences (`own` for the hero, who marches with nobody else): first how long they have been there, then what is worth telling, the newest first. */
export const deedsOf = (r: RenownView | undefined, say: Say, own = false): { kind: MemoryView['kind'] | null; of: string | null; text: string }[] => (!r?.fights ? [{ kind: null, of: null, text: say(own ? 'bond.ownNoFights' : 'bond.noFights') }] : [
  { kind: null, of: null, text: [say(own ? (r.fights === 1 ? 'bond.ownOne' : 'bond.own') : r.fights === 1 ? 'bond.foughtOne' : 'bond.fought', { n: r.fights, won: r.won }), ...(r.felled ? [say('bond.felled', { felled: r.felled })] : [])].join(' ') }, ...[...r.memories].sort((a, b) => b.contract - a.contract).map(m => ({ kind: m.kind, of: m.of, text: memory(m, say) }))]);

/** The knots a cord has: one for every rank, where it begins. */
export const knotsOf = (pacts: PactsView, p: PactView): { at: number; tied: boolean; name: string }[] => pacts.ranks.map(r => ({ at: r.from / p.most, tied: p.loyalty >= r.from, name: r.name }));
export type { Hang };

/** What the player has been shown once. It is remembered as long as the book is open, also when it is loaded anew. */
const shown = (key: string) => {
  let here: string[] = [];
  const read = (): string[] => { try { return JSON.parse(sessionStorage.getItem(key) ?? '[]') as string[]; } catch { return []; } };
  return {
    has: (what: string): boolean => here.includes(what) || read().includes(what),
    add: (what: readonly string[]): void => { here = [...new Set([...read(), ...here, ...what])].slice(-60); try { sessionStorage.setItem(key, JSON.stringify(here)); } catch { /* Then it holds until the page is loaded anew. */ } },
    forget: (): void => { here = []; try { sessionStorage.removeItem(key); } catch { /* Nothing was kept. */ } },
  };
};
const mourned = shown('keepverse.mourned'), met = shown('keepverse.met');
const graveKey = (g: GraveView) => JSON.stringify([g.id, g.name, g.contract, g.where]), captiveKey = (c: Captured) => JSON.stringify([c.name, c.kind, c.chance, c.who]);
/** Those who died of the last thing that happened and have had no farewell yet. */
export const toMourn = (wounds: WoundsView): GraveView[] => wounds.new.flatMap(id => wounds.graves.filter(g => g.id === id)).filter(g => !mourned.has(graveKey(g)));
export const mourn = (graves: readonly GraveView[]): void => mourned.add(graves.map(graveKey));
type Captured = CapturesView['last'][number];
/** Those who fell under the seal in the last fight and have not stood before the hero yet. */
export const toMeet = (captures: CapturesView): Captured[] => captures.last.filter(c => !met.has(captiveKey(c)));
export const meet = (who: readonly Captured[]): void => met.add(who.map(captiveKey));
/** What one of the dead wore and the last fight brought home, because the captain who wore it was beaten. */
export interface Relic { who: string; item: ItemView }
const HOME = 'keepverse.home';
export const cameHome = (): readonly Relic[] => { try { return JSON.parse(sessionStorage.getItem(HOME) ?? '[]') as Relic[]; } catch { return []; } };
export const relicsHome = (before: WoundsView | null, after: WoundsView | null): Relic[] => {
  const away = new Set(before?.graves.flatMap(g => g.left.filter(l => l.where !== 'home').map(l => l.item.id)));
  return after?.graves.flatMap(g => g.left.filter(l => l.where === 'home' && away.has(l.item.id)).map(l => ({ who: g.name, item: l.item }))) ?? [];
};
/** Leaves the field, and keeps what only shows between before and after: whose things came home. */
export const leaveFight = async (client: GameClient): Promise<Place> => {
  const wounds = () => client.read('wounds').catch(() => null), before = await wounds(), { place } = await client.send('battle.leave', null), home = relicsHome(before, await wounds());
  // Whoever fell under the seal now has not been met, though one of the same name may have been.
  met.forget();
  try { sessionStorage.setItem(HOME, JSON.stringify(home)); } catch { /* Then it is not told. */ }
  return place;
};
/** The page for whoever has died and has not been parted from, or the one where a tale waits; null when neither is called for. */
export const lastRites = async (client: GameClient): Promise<Place | null> => {
  const wounds = await client.read('wounds').catch(() => null), dead = wounds ? toMourn(wounds) : [];
  if (!wounds?.over) return dead.length ? 'parting' : null;
  // The one the player was has a page of their own. Whoever died with them comes first.
  const hero = await client.read('people').then(all => all[0]?.id, () => undefined);
  return dead.some(g => g.id !== hero) ? 'parting' : 'waiting';
};
/** Where the book opens after something has happened: whoever died comes before everything else, and then whoever was taken. */
export const placeAfter = async (client: GameClient, place?: Place): Promise<Place> => {
  const rites = await lastRites(client);
  if (rites) return rites;
  if (await client.read('captures').then(v => toMeet(v).length, () => 0)) return 'captive';
  // Told on a page of its own, it goes on where the tale stands: what was found still waits to be taken, or the camp does, or the land.
  return place ?? await client.read('drop').then((): Place => 'drop', () => client.read('hero').then(v => v.hero.place, (): Place => 'camp'));
};
