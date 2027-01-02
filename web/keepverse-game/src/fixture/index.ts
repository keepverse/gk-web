import { Refused, type Commands, type GameClient, type MapReport, type RoadReport, type Views } from '#port';
import { ToyAltar } from './altar.ts';
import { ToyBand } from './band.ts';
import { ToyBond } from './bond.ts';
import { ToyCompany } from './company.ts';
import { ToyFusion } from './fusion.ts';
import { ToyLegion } from './legion.ts';
import * as pages from './pages.ts';
import { ToyRoad } from './road.ts';
import { ToyLand } from './land.ts';
import { ToyBattle } from './toy.ts';
import { ToyTree } from './tree.ts';

/** A whole game behind the port, inside the browser: recorded pages, one playable toy fight and a toy tree. */
export function fixtureClient(alive = false): GameClient {
  let battle = new ToyBattle();
  const land = new ToyLand(alive), road = new ToyRoad();
  let won = false;
  const tree = new ToyTree(Object.fromEntries(pages.hero.attributes.map(a => [a.name, a.score])), 3);
  const legion = new ToyLegion(pages.legion), altar = new ToyAltar(pages.altar, pages.people, legion), bond = new ToyBond(pages.bond), fusion = new ToyFusion(pages.fusion, altar), band = new ToyBand(pages.burden, pages.market), company = new ToyCompany(pages.company, pages.standard);
  const copy = structuredClone as <T>(v: T) => T;
  const read = { ...pages, battle: () => battle.view(), tree: () => tree.view(), legion: () => legion.view(), altar: () => altar.view(), people: () => altar.people(), fusion: () => fusion.view(), wounds: () => bond.wounds(), pacts: () => bond.pacts(), patron: () => bond.patron(), renown: () => bond.renown, captures: () => bond.captures, road: () => road.view(), map: () => land.view(), lands: () => pages.landsOf(land.view()), burden: () => band.burden, market: () => band.market, companies: () => company.companies(), outfits: () => company.outfits(), standard: () => company.standard() };
  const previews: { [C in keyof Commands]?: (give: Commands[C]['give']) => Commands[C]['preview'] } = {
    'battle.act': give => battle.preview(give), 'battle.down': ({ who }) => battle.down(who, false).view, 'land.go': give => land.way(give.to), 'land.do': give => land.foresee(give.deed, give.to), 'land.use': give => land.foreseeUse(give.thing, give.with), 'land.welcome': give => land.foreseeWelcome(give.whom, give.bodies),
    'hero.create': pages.born, 'land.meet': () => ({ resting: false, field: [{ ground: 'ground.brush', name: 'Brush', count: 9 }, { ground: 'ground.water', name: 'Water', count: 4 }], beside: [] }),
    'drop.take': ({ item }) => pages.drop.items.find(i => i.item.id === item)?.changes ?? [],
    'gear.wear': ({ item }) => pages.drop.items.find(i => i.item.id === item)?.changes ?? [],
    'attribute.raise': () => [{ name: 'Strike', before: '19', after: '20', better: true, of: 'skill.strike' }],
    'tree.open': ({ node }) => tree.preview(node),
    'road.take': () => road.view().choices[0]!.ahead!, 'road.on': () => road.foresee('on'), 'road.go': () => road.foresee('go'), 'road.back': () => road.foresee('back'), 'road.rest': () => road.foresee('rest'), 'road.slip': () => road.foresee('slip'), 'road.fight': () => road.foresee('fight'),
    'wound.tend': ({ who }) => bond.tended(who), 'pact.bind': ({ who }) => bond.pact('bind', who), 'pact.release': ({ who }) => bond.pact('release', who), 'pact.ritual': ({ who }) => bond.pact('ritual', who), 'pact.place': () => bond.place(), 'patron.name': ({ who }) => bond.named(who), 'fusion.star': ({ who, given }) => fusion.star(who, given), 'fusion.make': ({ first, second, keep }) => fusion.offer(first, second, keep), 'skills.carry': () => [],
    'legion.order': give => legion.preview({ do: 'legion.order', give }), 'legion.split': give => legion.preview({ do: 'legion.split', give }), 'legion.join': give => legion.preview({ do: 'legion.join', give }),
    'legion.send': give => legion.preview({ do: 'legion.send', give }), 'legion.name': give => legion.preview({ do: 'legion.name', give }), 'legion.accept': give => legion.preview({ do: 'legion.accept', give }),
    'band.move': give => band.foresee(give), 'band.auto': () => band.foresee(null), 'market.barter': give => band.barter(give),
    'legion.lead': give => legion.preview({ do: 'legion.lead', give }), 'legion.station': give => legion.preview({ do: 'legion.station', give }),
  };
  /** Pages as they would be, where the toys can tell. */
  const then: { [C in keyof Commands]?: (give: never, page: keyof Views) => unknown } = {
    'battle.act': (give: Commands['battle.act']['give']) => battle.after(give),
    'altar.bodies': ({ species, bodies }: Commands['altar.bodies']['give'], page) => {
      const offer = altar.view().bodies.find(b => b.kind === species)!;
      if (offer.price * bodies > altar.view().souls) throw new Refused(`That takes ${offer.price * bodies} souls, and you have ${altar.view().souls}.`);
      return page === 'legion' ? legion.with(species, offer.name, bodies) : altar.view();
    },
  };
  /** What a night would take, as the screens that ask before it see it. */
  then['camp.rest'] = (_, page) => (page === 'burden' ? band.night(true) : page === 'wounds' ? bond.wounds() : pages.contracts);
  then['land.end'] = (_, page) => (page === 'burden' ? band.night(false) : null);
  /** A fight somebody forced on the legion is a new one. */
  const forced = (r: MapReport): MapReport => { if (r.place === 'battle') battle = new ToyBattle(); return r; };
  const fought = (r: RoadReport): RoadReport => { if (r.place === 'battle') battle = new ToyBattle(); return r; };
  const sends: { [C in keyof Commands]: (give: Commands[C]['give']) => Commands[C]['result'] } = {
    'save.open': () => ({ place: 'camp' }), 'hero.create': () => ({ place: 'camp' }),
    'contract.take': () => { battle = new ToyBattle(); return { place: 'battle' }; },
    'battle.down': ({ who }) => battle.down(who, true), 'battle.act': give => { const step = battle.act(give); won = step.view.result === 'won'; return step; },
    'battle.leave': () => { battle = new ToyBattle(); return { place: won ? 'drop' : 'camp' }; },
    'drop.take': () => ({ place: 'camp' }), 'set.feed': () => pages.sets, 'quest.take': () => pages.quests, 'quest.close': () => pages.quests, 'good.make': ({ recipe }) => pages.made(recipe),
    'land.enter': () => ({ place: 'map' }), 'land.leave': () => ({ place: 'camp' }), 'land.meet': () => { battle = new ToyBattle(); return { place: 'battle' }; },
    'land.go': give => forced(land.go(give.to)), 'land.creep': give => land.creep(give.creeps), 'land.halt': () => land.halt(), 'land.use': give => land.use(give.thing, give.with), 'land.do': give => land.act(give.deed, give.to), 'land.end': () => { band.sleep(false); return forced(land.end()); }, 'land.welcome': give => land.welcome(give.whom, give.bodies),
    'gear.wear': () => pages.hero, 'gear.remove': () => pages.hero, 'attribute.raise': () => pages.hero, 'attribute.reset': () => pages.hero, 'tree.open': ({ node }) => tree.open(node), 'tree.reset': () => tree.reset(),
    'road.take': () => road.walk('take'), 'road.on': () => road.walk('on'), 'road.go': () => road.walk('go'), 'road.back': () => road.walk('back'), 'road.rest': () => road.walk('rest'), 'road.slip': () => road.walk('slip'), 'road.fight': () => fought(road.walk('fight')),
    'wound.tend': ({ who }) => bond.tend(who), 'wound.farewell': () => bond.farewell(), 'camp.rest': () => { bond.rest(); band.sleep(true); return { place: 'camp' }; }, 'pact.bind': ({ who }) => bond.keep(bond.pact('bind', who)), 'pact.release': ({ who }) => bond.keep(bond.pact('release', who)), 'pact.ritual': ({ who }) => bond.keep(bond.pact('ritual', who)), 'pact.place': () => bond.keep(bond.place()), 'patron.name': ({ who }) => bond.name(who), 'patron.free': () => bond.free(), 'fusion.star': ({ who, given }) => fusion.give(who, given), 'fusion.rise': () => fusion.view(), 'fusion.make': ({ first, second, keep }) => fusion.make(first, second, keep), 'skills.carry': ({ skills }) => pages.carrying(skills),
    'altar.call': ({ rite, count }) => altar.call(rite, count), 'altar.bodies': ({ species, bodies }) => altar.bodies(species, bodies), 'altar.promote': ({ stack }) => altar.promote(stack), 'person.name': ({ who, name }) => altar.rename(who, name), 'person.lock': ({ who }) => altar.lock(who),
    'company.name': ({ stack, name }) => company.name(stack, name), 'outfit.give': ({ stack, id }) => company.give(stack, id), 'outfit.take': ({ stack, place }) => company.take(stack, place), 'outfit.fill': ({ stack }) => company.fill(stack),
    'standard.raise': ({ pattern, who, name }) => company.raise(pattern, who, name), 'standard.bear': ({ who }) => company.bear(who), 'standard.sew': ({ ribbon }) => company.sew(ribbon),
    'legion.order': give => legion.send({ do: 'legion.order', give }), 'legion.split': give => legion.send({ do: 'legion.split', give }), 'legion.join': give => legion.send({ do: 'legion.join', give }),
    'legion.send': give => legion.send({ do: 'legion.send', give }), 'legion.name': give => legion.send({ do: 'legion.name', give }), 'legion.accept': give => legion.send({ do: 'legion.accept', give }),
    'band.move': give => band.send(give), 'band.auto': () => band.send(null), 'market.barter': give => band.trade(give),
    'legion.lead': give => legion.send({ do: 'legion.lead', give }), 'legion.station': give => legion.send({ do: 'legion.station', give }),
  };
  /** A page about somebody. */
  const about = (page: string): unknown => {
    const [name, who] = page.split('/'), p = altar.people().find(x => x.id === who);
    if (!p) throw new Refused('There is nobody of that name.');
    return name === 'tree' ? tree.view() : who === 'hero' ? pages.hero : pages.someone(p);
  };
  return {
    read: async <P extends keyof Views>(page: P) => { const r: unknown = page.includes('/') ? about(page) : (read as Record<string, unknown>)[page]; return copy((typeof r === 'function' ? r() : r) as Views[P]); },
    preview: async <C extends keyof Commands>(command: C, give: Commands[C]['give'], page?: keyof Views) => copy(((page ? then[command]?.(give as never, page) : previews[command]?.(give)) ?? null) as never),
    send: async (command, give) => copy(sends[command](give) as never),
  };
}
export { demo } from './demo.ts';
