import { Refused, type ChangeView, type TreeView } from '#port';

/** A toy tree with the real shape: twenty nodes, five arms, five bridges. It opens, refuses and resets. */
type Row = readonly [id: string, name: string, text: string, x: number, y: number, arm: string | null, needs: readonly (readonly [string, number])[], change?: readonly [name: string, before: string, after: string]];
const rows: readonly Row[] = [
  ['node.heavy-hands', 'Heavy Hands', '20% increased melee damage.', 0, -100, 'might', [], ['Strike damage', '19', '23']],
  ['node.follow-through', 'Follow Through', 'Melee skills push 1 further.', 0, -200, 'might', [['Might', 4]], ['Strike push', '1', '2']],
  ['node.ram-the-wall', 'Ram the Wall', 'When an enemy you pushed hits something, you Strike it at 40%, at any distance.', 0, -300, 'might', [['Might', 7]]],
  ['node.breakwater', 'Breakwater', 'Pushing an enemy gives you Ward worth 5% of your health.', 135, -186, null, [['Might', 3], ['Vigor', 3]]],
  ['node.thick-blood', 'Thick Blood', '20% increased health.', 95, -31, 'vigor', [], ['Health', '68', '82']],
  ['node.answer-back', 'Answer Back', 'Once each round, Strike back at 40% when a melee hit lands on you.', 190, -62, 'vigor', [['Vigor', 4]]],
  ['node.bone-to-blade', 'Bone to Blade', 'Strike gains damage equal to 5% of your health.', 285, -93, 'vigor', [['Vigor', 7]], ['Strike damage', '19', '23']],
  ['node.shared-scar', 'Shared Scar', 'Ward and healing you receive also reach your troops, at half.', 219, 71, null, [['Vigor', 3], ['Retribution', 3]]],
  ['node.drilled', 'Drilled', '15% increased troop damage.', 59, 81, 'retribution', [], ['Troops: Strike damage', '13', '15']],
  ['node.quick-march', 'Quick March', 'Troops move 1 further. Rally first moves them up to 2.', 118, 162, 'retribution', [['Retribution', 4]], ['Troops: move', '3', '4']],
  ['node.one-will', 'One Will', 'When your Main hits, troops in range Strike that target at 30%.', 176, 243, 'retribution', [['Retribution', 7]]],
  ['node.crossed-lines', 'Crossed Lines', 'Pincer works for ranged hits too, and adds 25% more.', 0, 230, null, [['Agility', 3], ['Retribution', 3]]],
  ['node.true-aim', 'True Aim', '20% increased ranged damage.', -59, 81, 'agility', []],
  ['node.soft-step', 'Soft Step', 'Move 1 further and provoke no parting blows.', -118, 162, 'agility', [['Agility', 4]], ['Move', '5', '6']],
  ['node.open-season', 'Open Season', 'Once each round, felling a body with a ranged skill gives back your Main.', -176, 243, 'agility', [['Agility', 7]]],
  ['node.far-weather', 'Far Weather', 'Strikes from 3 or more hexes away leave the target Charged.', -219, 71, null, [['Agility', 3], ['Ferocity', 3]]],
  ['node.kindling-mind', 'Kindling Mind', '25% stronger burns, bleeds and charges.', -95, -31, 'ferocity', [], ['Cinder Sweep status strength', '130', '155']],
  ['node.wide-weather', 'Wide Weather', 'Area skills are 1 hex wider.', -190, -62, 'ferocity', [['Ferocity', 4]], ['Cinder Sweep width', '3', '5']],
  ['node.flashpoint', 'Flashpoint', 'Once each turn, a hit that is not Fire ends Burning on the target: all its remaining damage lands now, three quarters of it on enemies beside it.', -285, -93, 'ferocity', [['Ferocity', 7]]],
  ['node.tempered', 'Tempered', 'Your Strike is Fire too.', -135, -186, null, [['Might', 3], ['Ferocity', 3]], ['Strike counts as', 'Iron Melee', 'Element Fire Iron Melee']],
];
const arms = [[0, 1, 2], [4, 5, 6], [8, 9, 10], [12, 13, 14], [16, 17, 18]], bridges = [[1, 3, 5], [5, 7, 9], [9, 11, 13], [13, 15, 17], [17, 19, 1]];
const id = (i: number) => rows[i]![0];
const links: [string, string][] = [...arms.flatMap(([a, b, c]) => [['centre', id(a!)], [id(a!), id(b!)], [id(b!), id(c!)]] as [string, string][]), ...bridges.flatMap(([a, b, c]) => [[id(a!), id(b!)], [id(c!), id(b!)]] as [string, string][])];

export class ToyTree {
  readonly #scores: Readonly<Record<string, number>>;
  readonly #owned = new Set(['centre', 'node.heavy-hands']);
  #points: number;
  constructor(scores: Readonly<Record<string, number>>, points: number) { this.#scores = scores; this.#points = points; }

  #reached(node: string): boolean { return links.some(([a, b]) => (a === node && this.#owned.has(b)) || (b === node && this.#owned.has(a))); }
  #met(needs: Row[6]): boolean { return needs.every(([score, least]) => (this.#scores[score] ?? 0) >= least); }

  view(): TreeView {
    return {
      points: this.#points, most: 9, links,
      nodes: [{ id: 'centre', name: 'You', text: '', x: 0, y: 0, state: 'owned', needs: '', missing: [], arm: null }, ...rows.map(([node, name, text, x, y, arm, needs]) => ({
        id: node, name, text, x, y, arm, needs: needs.map(n => n.join(' ')).join(', '), missing: needs.map(([name, minimum]) => ({ score: name.toLowerCase(), minimum, met: this.#met([[name, minimum]]) })), state: this.#owned.has(node) ? 'owned' as const : this.#reached(node) && this.#met(needs) ? 'open' as const : 'closed' as const,
      }))],
    };
  }
  preview(node: string): ChangeView[] {
    const row = rows.find(r => r[0] === node), change = row?.[7];
    if (!row) throw new Refused('There is no such node.');
    return change ? [{ name: change[0], before: change[1], after: change[2], better: /^\d/.test(change[1]) ? true : null, of: null }] : row[6].length ? [{ name: row[1], before: 'none', after: row[2], better: null, of: null }] : [];
  }
  open(node: string): TreeView { this.#may(node); this.#owned.add(node); this.#points--; return this.view(); }
  reset(): TreeView { this.#points += this.#owned.size - 1; this.#owned.clear(); this.#owned.add('centre'); return this.view(); }

  #may(node: string): Row {
    const row = rows.find(r => r[0] === node);
    if (!row) throw new Refused('There is no such node.');
    if (!this.#reached(node)) throw new Refused('Open a node next to it first.');
    if (!this.#met(row[6])) throw new Refused(`It needs ${row[6].map(n => n.join(' ')).join(', ')}.`);
    if (this.#points < 1) throw new Refused('You have no node to open. Each level gives one.');
    return row;
  }
}
