import type { AttributeView, ContentId, TreeView } from '#port';

/** Reading the tree: what lies next to what, and the way from what the hero owns to what the player dreams of.
 *  It only walks the links and needs the view gives; whether a node may be opened is always asked of the port. */

export interface Need { id: ContentId; name: string; have: number; need: number }
export type TreeNode = TreeView['nodes'][number];

/** The needs of a node as scores. Words it cannot read give no entry; the page then shows the text itself. */
export function needsOf(node: Pick<TreeNode, 'needs'>, attributes: readonly AttributeView[]): Need[] {
  return attributes.flatMap(a => {
    const at = node.needs.indexOf(`${a.name} `), need = at < 0 ? NaN : parseInt(node.needs.slice(at + a.name.length + 1), 10);
    return Number.isNaN(need) ? [] : [{ id: a.id, name: a.name, have: a.score, need }];
  });
}

/** The highest need per attribute along several nodes. */
export function needsOfAll(nodes: readonly TreeNode[], attributes: readonly AttributeView[]): Need[] {
  const most = new Map<ContentId, Need>();
  for (const n of nodes.flatMap(node => needsOf(node, attributes))) if (n.need > (most.get(n.id)?.need ?? 0)) most.set(n.id, n);
  return attributes.flatMap(a => most.get(a.id) ?? []);
}

export class Paths {
  readonly nodes: ReadonlyMap<ContentId, TreeNode>;
  readonly #next = new Map<ContentId, ContentId[]>();
  readonly #attributes: readonly AttributeView[];
  constructor(view: TreeView, attributes: readonly AttributeView[]) {
    this.#attributes = attributes;
    this.nodes = new Map(view.nodes.map(n => [n.id, n]));
    for (const [a, b] of view.links) for (const [p, q] of [[a, b], [b, a]] as const) this.#next.set(p, [...(this.#next.get(p) ?? []), q]);
  }
  around(id: ContentId): readonly ContentId[] { return this.#next.get(id) ?? []; }

  /** The nodes still to open to reach `goal`, in order, counting `also` as owned: the fewest nodes, then the fewest missing points. */
  way(goal: ContentId, also: ReadonlySet<ContentId> = new Set()): ContentId[] {
    const price = new Map<ContentId, number>(), from = new Map<ContentId, ContentId>(), open: ContentId[] = [];
    for (const n of this.nodes.values()) if (n.state === 'owned' || also.has(n.id)) { price.set(n.id, 0); open.push(n.id); }
    while (open.length) {
      open.sort((a, b) => price.get(a)! - price.get(b)!);
      const here = open.shift()!;
      for (const id of this.around(here)) {
        const missing = needsOf(this.nodes.get(id)!, this.#attributes).reduce((sum, n) => sum + Math.max(0, n.need - n.have), 0), cost = price.get(here)! + 1 + missing / 1000;
        if (cost < (price.get(id) ?? Infinity)) { price.set(id, cost); from.set(id, here); open.push(id); }
      }
    }
    const way: ContentId[] = [];
    for (let id: ContentId | undefined = goal; id !== undefined && price.get(id) !== 0 && price.has(id); id = from.get(id)) way.unshift(id);
    return way;
  }

  /** One order of opening that reaches every goal. */
  plan(goals: Iterable<ContentId>): ContentId[] {
    const all = new Set<ContentId>();
    for (const goal of goals) for (const id of this.way(goal, all)) all.add(id);
    return [...all];
  }

  /** From `id` along a branch towards a direction on the screen (y down); without a branch there, the nearest node that way. */
  step(id: ContentId, dx: number, dy: number): ContentId | null {
    const here = this.nodes.get(id)!;
    const best = (ids: Iterable<ContentId>, near: boolean, least: number) => {
      let found: ContentId | null = null, score = -Infinity;
      for (const other of ids) {
        if (other === id) continue;
        const n = this.nodes.get(other)!, x = n.x - here.x, y = n.y - here.y, far = Math.hypot(x, y) || 1, along = (x * dx + y * dy) / far;
        const value = near ? along * 2 - far / 150 : along;
        if (along > least && value > score) { found = other; score = value; }
      }
      return found;
    };
    return best(this.around(id), false, 0.5) ?? best(this.nodes.keys(), true, 0.5);
  }
}
