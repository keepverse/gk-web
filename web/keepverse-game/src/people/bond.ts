import { bandage, type Hang } from '#art';
import { h, svg, type Say } from '#kit';
import type { CapturesView, CompaniesView, GameClient, GraveView, MemoryView, PactsView, PactView, PersonView, Place, RenownView, WoundsView, WoundView } from '#port';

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
export const onTheEdge = (wounds: WoundsView, people: readonly PersonView[]): string[] => marchHurt(wounds, people).filter(w => w.deadly).map(w => w.name);
export const marchHurt = (wounds: WoundsView, people: readonly PersonView[]): readonly WoundView[] => wounds.hurt.filter(w => people.some(p => p.id === w.who && p.marches));

const memory = (m: MemoryView, say: Say): string => say(m.kind === 'fell' && !m.name ? 'bond.fellAlone' : `bond.${m.kind}`, { name: m.name ?? '', where: m.where });
/** What they did, in short sentences (`own` for the hero, who marches with nobody else): first how long they have been there, then what is worth telling, the newest first. */
export const deedsOf = (r: RenownView | undefined, say: Say, own = false): { kind: MemoryView['kind'] | null; of: string | null; text: string }[] => (!r?.fights ? [{ kind: null, of: null, text: say(own ? 'bond.ownNoFights' : 'bond.noFights') }] : [
  { kind: null, of: null, text: [say(own ? (r.fights === 1 ? 'bond.ownOne' : 'bond.own') : r.fights === 1 ? 'bond.foughtOne' : 'bond.fought', { n: r.fights, won: r.won }), ...(r.felled ? [say('bond.felled', { felled: r.felled })] : [])].join(' ') }, ...[...r.memories].sort((a, b) => b.contract - a.contract).map(m => ({ kind: m.kind, of: m.of, text: memory(m, say) }))]);

/** The knots a cord has: one for every rank, where it begins. */
export const knotsOf = (pacts: PactsView, p: PactView): { at: number; tied: boolean; name: string }[] => pacts.ranks.map(r => ({ at: r.from / p.most, tied: p.loyalty >= r.from, name: r.name }));
export type { Hang };

/** What the player has been shown once. It is remembered for good: nothing is shown twice because the tale is opened another day. */
const shown = (key: string) => {
  let here: string[] = [];
  const read = (): string[] => { try { return JSON.parse(localStorage.getItem(key) ?? '[]') as string[]; } catch { return []; } };
  return {
    has: (what: string): boolean => here.includes(what) || read().includes(what),
    add: (what: readonly string[]): void => { here = [...new Set([...read(), ...here, ...what])].slice(-60); try { localStorage.setItem(key, JSON.stringify(here)); } catch { /* Then it holds until the page is loaded anew. */ } },
    forget: (): void => { here = []; try { localStorage.removeItem(key); } catch { /* Nothing was kept. */ } },
  };
};
const mourned = shown('keepverse.mourned'), met = shown('keepverse.met'), named = shown('keepverse.stepped');
const graveKey = (g: GraveView) => JSON.stringify([g.id, g.name, g.contract, g.where]), captiveKey = (c: Captured) => JSON.stringify([c.name, c.kind, c.chance, c.who]);
/** Those who died of the last thing that happened and have had no farewell yet. */
export const toMourn = (wounds: WoundsView): GraveView[] => wounds.new.flatMap(id => wounds.graves.filter(g => g.id === id)).filter(g => !mourned.has(graveKey(g)));
export const mourn = (graves: readonly GraveView[]): void => mourned.add(graves.map(graveKey));
type Captured = CapturesView['last'][number];
/** Those who fell under the seal in the last fight and have not stood before the hero yet. */
export const toMeet = (captures: CapturesView): Captured[] => captures.last.filter(c => !met.has(captiveKey(c)));
export const meet = (who: readonly Captured[]): void => met.add(who.map(captiveKey));
/** The stacks nobody came back from that had a name of their own, the last first. `kinds` tells what a kind is called. */
export const namedLost = (companies: CompaniesView | null, kinds: readonly { kind: string; name: string }[]): CompaniesView['lost'][number][] =>
  [...(companies?.lost ?? [])].reverse().filter(l => { const kind = kinds.find(k => k.kind === l.species)?.name; return !!kind && l.called !== kind; });
type Stepped = CompaniesView['stepped'][number];
const steppedKey = (s: Stepped) => JSON.stringify([s.who, s.stack, s.left, s.of, s.where]);
/** Those who stepped out of a stack after the last fight and have not been seen to yet. */
export const toStep = (companies: CompaniesView): Stepped[] => companies.stepped.filter(s => !named.has(steppedKey(s)));
export const seeStepped = (who: readonly Stepped[]): void => named.add(who.map(steppedKey));
/** Leaves the field. Whoever fell under the seal or stepped out of the ranks now has not been met, though one of the same name may have been. */
export const leaveFight = async (client: GameClient): Promise<Place> => { const { place } = await client.send('battle.leave', null); met.forget(); named.forget(); return place; };
/** The page for whoever has died and has not been parted from, or the one where a tale waits; null when neither is called for. */
export const lastRites = async (client: GameClient): Promise<Place | null> => {
  const wounds = await client.read('wounds').catch(() => null), dead = wounds ? toMourn(wounds) : [];
  if (!wounds?.over) return dead.length ? 'parting' : null;
  // The one the player was has a page of their own. Whoever died with them comes first.
  const hero = await client.read('people').then(all => all[0]?.id, () => undefined);
  return dead.some(g => g.id !== hero) ? 'parting' : 'waiting';
};
/** Where the book opens after something has happened: whoever died comes before everything else, then whoever was taken,
 *  then whoever stepped out of the ranks. */
export const placeAfter = async (client: GameClient, place?: Place): Promise<Place> => {
  const rites = await lastRites(client);
  if (rites) return rites;
  if (await client.read('captures').then(v => toMeet(v).length, () => 0)) return 'captive';
  if (await client.read('companies').then(v => toStep(v).length, () => 0)) return 'stepped';
  // Told on a page of its own, it goes on where the tale stands: what was found still waits to be taken, or the camp does, or the land.
  return place ?? await client.read('drop').then((): Place => 'drop', () => client.read('hero').then(v => v.hero.place, (): Place => 'camp'));
};
