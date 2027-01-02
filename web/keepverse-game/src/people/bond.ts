import { bandage, type Hang } from '#art';
import { h, svg, type Say } from '#kit';
import type { GameClient, GraveView, MemoryView, PactsView, PactView, Place, RenownView, WoundsView, WoundView } from '#port';

/** Everything that ties people to the hero, as one: what ails them, how they feel and what they did. Empty where nobody keeps it. */
export interface Bond { wounds: WoundsView; pacts: PactsView; renown: readonly RenownView[] }
export const readBond = async (client: GameClient): Promise<Bond> => {
  const [wounds, pacts, renown] = await Promise.all([client.read('wounds').catch(() => null), client.read('pacts').catch(() => null), client.read('renown').catch(() => null)]);
  return { wounds: wounds ?? { hurt: [], graves: [], new: [], over: null }, pacts: pacts ?? { places: { now: 0, max: 0 }, price: 0, won: 0, lost: 0, ranks: [], people: [] }, renown: renown ?? [] };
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
  h('h3', null, w.word.name), h('p', { class: 'means' }, w.word.text), h('p', null, say('bond.woundTakes', { n: w.health }), ' ', marches ? say(w.left === 1 ? 'bond.woundMarchOne' : 'bond.woundMarch', { n: w.left }) : say(w.until === 1 ? 'bond.woundCampOne' : 'bond.woundCamp', { n: w.until }))));

const memory = (m: MemoryView, say: Say): string => say(m.kind === 'fell' && !m.name ? 'bond.fellAlone' : `bond.${m.kind}`, { name: m.name ?? '', where: m.where });
/** What they did, in short sentences: first how long they have been there, then what is worth telling, the newest first. */
export const deedsOf = (r: RenownView | undefined, say: Say): { kind: MemoryView['kind'] | null; of: string | null; text: string }[] => (!r?.fights ? [{ kind: null, of: null, text: say('bond.noFights') }] : [
  { kind: null, of: null, text: say(r.fights === 1 ? 'bond.foughtOne' : 'bond.fought', { n: r.fights, won: r.won, felled: r.felled }) }, ...[...r.memories].sort((a, b) => b.contract - a.contract).map(m => ({ kind: m.kind, of: m.of, text: memory(m, say) }))]);

/** The knots a cord has: one for every rank, where it begins. */
export const knotsOf = (pacts: PactsView, p: PactView): { at: number; tied: boolean; name: string }[] => pacts.ranks.map(r => ({ at: r.from / p.most, tied: p.loyalty >= r.from, name: r.name }));
export type { Hang };

/** Whom the player has said farewell to. It is remembered as long as the book is open, also when it is loaded anew. */
const memory_ = { key: 'keepverse.mourned', read: (): string[] => { try { return JSON.parse(sessionStorage.getItem(memory_.key) ?? '[]') as string[]; } catch { return []; } }, write: (all: readonly string[]): void => { try { sessionStorage.setItem(memory_.key, JSON.stringify(all.slice(-60))); } catch { /* Then it holds until the page is loaded anew. */ } } };
let mourned: string[] = [];
const graveKey = (g: GraveView) => JSON.stringify([g.id, g.name, g.contract, g.where]);
/** Those who died of the last thing that happened and have had no farewell yet. */
export const toMourn = (wounds: WoundsView): GraveView[] => { const had = new Set([...mourned, ...memory_.read()]); return wounds.new.flatMap(id => wounds.graves.filter(g => g.id === id)).filter(g => !had.has(graveKey(g))); };
export const mourn = (graves: readonly GraveView[]): void => { mourned = [...memory_.read(), ...mourned, ...graves.map(graveKey)]; memory_.write(mourned); };
/** Where the book opens after something has happened: whoever died comes before everything else. */
export const placeAfter = async (client: GameClient, place: Place): Promise<Place> => { const wounds = await client.read('wounds').catch(() => null); return wounds && toMourn(wounds).length ? 'parting' : place; };
