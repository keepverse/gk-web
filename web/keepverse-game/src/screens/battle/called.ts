import type { BattleView, GameClient } from '#port';

/** A stack with a name of its own stands under it: the rules tell the name as a fact about them. */
const called = (view: BattleView): BattleView => ({
  ...view,
  actors: view.actors.map(a => { const own = a.facts.find(f => f.kind === 'companies'); return own ? { ...a, name: own.name } : a; }),
  before: view.before && { ...view.before, from: called(view.before.from) },
});
/** Whatever a fight answers with, by the names the player gave. */
const told = <T>(answer: T): T => {
  const a = answer as { actors?: unknown; view?: BattleView } | null;
  return Array.isArray(a?.actors) ? called(answer as BattleView) as T : a?.view?.actors ? { ...answer, view: called(a.view) } : answer;
};
export const underTheirNames = (port: GameClient): GameClient => {
  const ask = port.preview.bind(port) as (command: string, give: unknown, page?: string) => Promise<unknown>;
  return {
    read: page => port.read(page).then(told),
    preview: ((command: string, give: unknown, page?: string) => ask(command, give, page).then(told)) as GameClient['preview'],
    send: (command, give) => port.send(command, give).then(told),
  };
};
