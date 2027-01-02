import type { Commands, GameClient, Views } from '#port';
import { ToyBand } from './band.ts';
import { ToyLegion } from './legion.ts';
import * as pages from './pages.ts';
import { ToyLand } from './land.ts';
import { ToyBattle } from './toy.ts';
import { ToyTree } from './tree.ts';

/** A whole game behind the port, inside the browser: recorded pages, one playable toy fight and a toy tree. */
export function fixtureClient(): GameClient {
  let battle = new ToyBattle();
  const land = new ToyLand();
  let won = false;
  const tree = new ToyTree(Object.fromEntries(pages.hero.attributes.map(a => [a.name, a.score])), 3);
  const legion = new ToyLegion(pages.legion), band = new ToyBand(pages.burden, pages.market);
  const copy = structuredClone as <T>(v: T) => T;
  const read = { ...pages, battle: () => battle.view(), tree: () => tree.view(), legion: () => legion.view(), map: () => land.view(), burden: () => band.burden, market: () => band.market };
  const previews: { [C in keyof Commands]?: (give: Commands[C]['give']) => Commands[C]['preview'] } = {
    'battle.act': give => battle.preview(give), 'land.go': give => land.way(give.to),
    'hero.create': pages.born,
    'drop.take': ({ item }) => pages.drop.items.find(i => i.item.id === item)?.changes ?? [],
    'gear.wear': ({ item }) => pages.drop.items.find(i => i.item.id === item)?.changes ?? [],
    'attribute.raise': () => [{ name: 'Strike', before: '19', after: '20', better: true, of: 'skill.strike' }],
    'tree.open': ({ node }) => tree.preview(node),
    'legion.order': give => legion.preview({ do: 'legion.order', give }), 'legion.split': give => legion.preview({ do: 'legion.split', give }), 'legion.join': give => legion.preview({ do: 'legion.join', give }),
    'legion.send': give => legion.preview({ do: 'legion.send', give }), 'legion.name': give => legion.preview({ do: 'legion.name', give }), 'legion.accept': give => legion.preview({ do: 'legion.accept', give }),
    'band.move': give => band.foresee(give), 'band.auto': () => band.foresee(null), 'market.barter': give => band.barter(give),
    'legion.lead': give => legion.preview({ do: 'legion.lead', give }), 'legion.station': give => legion.preview({ do: 'legion.station', give }),
  };
  const sends: { [C in keyof Commands]: (give: Commands[C]['give']) => Commands[C]['result'] } = {
    'save.open': () => ({ place: 'camp' }), 'hero.create': () => ({ place: 'camp' }),
    'contract.take': () => { battle = new ToyBattle(); return { place: 'battle' }; },
    'battle.act': give => { const step = battle.act(give); won = step.view.result === 'won'; return step; },
    'battle.leave': () => { battle = new ToyBattle(); return { place: won ? 'drop' : 'camp' }; },
    'drop.take': () => ({ place: 'camp' }), 'wild.meet': () => { battle = new ToyBattle(); return { place: 'battle' }; }, 'good.make': ({ recipe }) => pages.made(recipe),
    'land.enter': () => ({ place: 'map' }), 'land.leave': () => ({ place: 'camp' }), 'land.meet': () => { battle = new ToyBattle(); return { place: 'battle' }; },
    'land.go': give => land.go(give.to), 'land.creep': give => land.creep(give.creeps), 'land.halt': () => land.halt(), 'land.use': give => land.use(give.thing), 'land.end': () => land.end(),
    'gear.wear': () => pages.hero, 'gear.remove': () => pages.hero, 'attribute.raise': () => pages.hero, 'attribute.reset': () => pages.hero, 'tree.open': ({ node }) => tree.open(node), 'tree.reset': () => tree.reset(),
    'legion.order': give => legion.send({ do: 'legion.order', give }), 'legion.split': give => legion.send({ do: 'legion.split', give }), 'legion.join': give => legion.send({ do: 'legion.join', give }),
    'legion.send': give => legion.send({ do: 'legion.send', give }), 'legion.name': give => legion.send({ do: 'legion.name', give }), 'legion.accept': give => legion.send({ do: 'legion.accept', give }),
    'band.move': give => band.send(give), 'band.auto': () => band.send(null), 'market.barter': give => band.trade(give),
    'legion.lead': give => legion.send({ do: 'legion.lead', give }), 'legion.station': give => legion.send({ do: 'legion.station', give }),
  };
  return {
    read: async <P extends keyof Views>(page: P) => { const r: unknown = read[page]; return copy((typeof r === 'function' ? r() : r) as Views[P]); },
    preview: async <C extends keyof Commands>(command: C, give: Commands[C]['give']) => copy((previews[command]?.(give) ?? null) as never),
    send: async (command, give) => copy(sends[command](give) as never),
  };
}
export { demo } from './demo.ts';
