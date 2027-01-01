import type { AttributeView, CampView, ContractView, CreationView, DropView, GiftView, HeroBrief, HeroDraft, HeroView, ItemView, NumberView, TitleView, TreeView } from '#port';

/** Canned pages: enough to draw every screen with believable content. */

const gift = (source: string, text: string, op: GiftView['op'] = 'increased', tags: string[] = [], need?: [string, number, boolean]): GiftView => ({ source, text, op, tags, needs: need ? [{ score: need[0], minimum: need[1], met: need[2] }] : [] });
const item = (id: string, base: string, name: string, slot: ItemView['slot'], rarity: ItemView['rarity'], level: number, ...gifts: GiftView[]): ItemView => ({ id, base, name, slot, rarity, level, gifts });

const brief: HeroBrief = { name: 'Maren Vale', species: 'species.fenner', level: 2, xp: 40, xpToNext: 175, points: 2, nodes: 1, weapon: 'base.hook-axe' };
const attributes: AttributeView[] = [
  { id: 'might', name: 'Might', score: 4, gives: '24% more melee damage' }, { id: 'finesse', name: 'Finesse', score: 1, gives: '6% more ranged damage, +1 speed' }, { id: 'wits', name: 'Wits', score: 3, gives: '12% more element damage, 30% stronger statuses' },
  { id: 'vigour', name: 'Vigour', score: 3, gives: '24% more health' }, { id: 'command', name: 'Command', score: 1, gives: '5% more troop damage' },
];

const axe = item('i1', 'base.hook-axe', 'Hook-axe', 'Weapon', 'plain', 1, gift('Hook-axe', '+15 power', 'flat', ['Melee', 'Iron']), gift('Hook-axe', '+1 push on Strike', 'flat', ['Strike']));
const coat = item('i2', 'base.coat', 'Marsh Coat', 'Armour', 'plain', 1, gift('Marsh Coat', '+2 armour', 'flat'), gift('Marsh Coat', '+1 move', 'flat'));
const bow = item('i3', 'base.long-bow', 'Long Bow', 'Weapon', 'plain', 1, gift('Long Bow', '+12 power', 'flat', ['Ranged', 'Iron']), gift('Long Bow', 'Reaches 4 hexes', 'flat'));
const staff = item('i4', 'base.ember-staff', 'Ember Staff', 'Weapon', 'plain', 1, gift('Ember Staff', '+12 power', 'flat', ['Ranged', 'Fire']), gift('Ember Staff', '25% stronger statuses'));
const heavy = item('i5', 'base.hook-axe', 'Heavy-handed Hook-axe', 'Weapon', 'wrought', 2, gift('Hook-axe', '+17 power', 'flat', ['Melee', 'Iron']), gift('Heavy-handed', '+1 push on melee skills', 'flat', ['Melee'], ['Might', 4, true]), gift('Keen', '12% more damage'));
const plate = item('i6', 'base.plate', 'Stout Plate', 'Armour', 'plain', 2, gift('Stout Plate', '+4 armour', 'flat'), gift('Stout Plate', '\u22124 speed', 'flat'), gift('Stout', '12% more health'));
const drum = item('i7', 'base.drum', "Captain's Drum", 'Charm', 'plain', 2, gift("Captain's Drum", '+1 body in your troop', 'flat'), gift('Captains', '10% more troop damage', 'increased', [], ['Command', 3, false]));
const kettle = item('i8', 'unique.widows-kettle', "Widow's Kettle", 'Armour', 'fabled', 3, gift("Widow's Kettle", 'Burning heals you, and your footsteps burn', 'trigger', ['Fire']));

export const title: TitleView = { saves: [{ id: 'save-1', hero: brief, note: 'Camp at Crow Ford' }, { id: 'save-2', hero: { ...brief, name: 'Oskar Brandt-Halloway', species: 'species.korrin', level: 7, xp: 310 }, note: 'Lost to Brannoch on the burning bridge' }, { id: 'save-3', hero: { ...brief, name: 'Ysolde', species: 'species.ashling', level: 4, xp: 20 }, note: 'The Toll at Crow Ford' }], canStartNew: true };

export const creation: CreationView = {
  points: 5, maximum: 4, weapons: [axe, bow, staff], attributes: attributes.map(a => ({ ...a, score: 1 })),
  species: [
    { id: 'species.korrin', name: 'Korrin', gift: 'Nobody can push you, and your shoves hit harder.', troop: { kind: 'unit.swordsman', name: 'Swordsmen' } },
    { id: 'species.ashling', name: 'Ashling', gift: 'Burning enemies spread fire when they fall.', troop: { kind: 'unit.bowman', name: 'Bowmen' } },
    { id: 'species.fenner', name: 'Fenner', gift: 'Water never slows you, and bad ground wards you.', troop: { kind: 'unit.spearman', name: 'Spearmen' } },
  ],
  presets: [
    { id: 'preset.ram', name: 'Ram', text: 'Shove them into the scenery.', draft: { name: 'Maren Vale', species: 'species.korrin', weapon: 'base.hook-axe', attributes: { might: 4, finesse: 1, wits: 1, vigour: 3, command: 1 } } },
    { id: 'preset.kiln', name: 'Kiln', text: 'Set the field alight.', draft: { name: 'Maren Vale', species: 'species.ashling', weapon: 'base.ember-staff', attributes: { might: 3, finesse: 1, wits: 4, vigour: 1, command: 1 } } },
    { id: 'preset.captain', name: 'Captain', text: 'Let the spears do the work.', draft: { name: 'Maren Vale', species: 'species.fenner', weapon: 'base.long-bow', attributes: { might: 1, finesse: 3, wits: 1, vigour: 1, command: 4 } } },
  ],
};

/** What a draft could do: toy numbers in the shape a real server sends, so that the page answers every point. */
export function born({ species, weapon, attributes: a }: HeroDraft): NumberView[] {
  const at = (id: string) => a[id] ?? 1, near = weapon === 'base.hook-axe', one = (id: string, name: string, value: number): NumberView => ({ id, name, value: String(Math.round(value * 10) / 10), gifts: [] });
  const fenner = species === 'species.fenner', [hp, armour, move, speed] = ({ 'species.korrin': [34, 3, 2, 6], 'species.ashling': [24, 0, 3, 12] } as Record<string, [number, number, number, number]>)[species] ?? [32, 2, 3, 9];
  return [
    one('hero/health', 'Health', 55 * (1 + at('vigour') * 0.08)), one('hero/armour', 'Armour', 2), one('hero/move', 'Move', fenner ? 5 : 4), one('hero/speed', 'Speed', 8 + at('finesse')),
    one('hero/skill.strike/damage', 'Strike damage', (near ? 15 : 12) * (1 + at(near ? 'might' : 'finesse') * 0.06)),
    ...(at('might') >= 3 && at('wits') >= 3 ? [one('hero/skill.cinder-sweep/damage', 'Cinder Sweep damage', 10 + at('might') + at('wits'))] : []), ...(at('might') >= 3 ? [one('hero/skill.shoulder-charge/damage', 'Shoulder Charge damage', 9 + at('might'))] : []),
    one('troop/bodies', 'Troops: Bodies', 3), one('troop/health', 'Troops: Health', hp * 3 * (1 + at('command') * 0.03)), one('troop/armour', 'Troops: Armour', armour), one('troop/move', 'Troops: Move', move), one('troop/speed', 'Troops: Speed', speed), one('troop/skill.strike/damage', 'Troops: Strike damage', 12 * (1 + at('command') * 0.04)),
  ];
}

export const camp: CampView = { hero: brief, troop: { kind: 'unit.spearman', name: 'Marsh Spears', bodies: 3 }, notes: ['Two points and a node are waiting for you.', 'Three contracts came with the morning crow.'] };

export const contracts: ContractView[] = [
  { id: 'c1', offer: 'Safe', level: 1, title: 'The Miller\u2019s Ditch', xp: 100, grounds: ['ground.brush', 'ground.water'], twists: [], promised: plate, foes: [{ kind: 'unit.spearman', name: 'Spearmen', bodies: 2, elite: false }, { kind: 'unit.bowman', name: 'Bowmen', bodies: 2, elite: false }] },
  { id: 'c2', offer: 'Even', level: 2, title: 'The Toll at Crow Ford', xp: 120, grounds: ['ground.brush', 'ground.ember'], twists: [], promised: heavy, foes: [{ kind: 'unit.swordsman', name: 'Toll Guard', bodies: 2, elite: false }, { kind: 'unit.bowman', name: 'Crow Archers', bodies: 2, elite: false }, { kind: 'unit.gryphon', name: 'Ford Gryphon', bodies: 1, elite: false }] },
  { id: 'c3', offer: 'Bold', level: 3, title: 'Brannoch Keeps the Bridge', xp: 168, grounds: ['ground.ice', 'ground.ember'], twists: [{ id: 'twist.short-candle', name: 'Short Candle', text: 'From round 3 the rim of the field burns, ring by ring.' }], promised: kettle, foes: [{ kind: 'unit.swordsman', name: 'Brannoch', bodies: 1, elite: true }, { kind: 'unit.reed-witch', name: 'Reed Witch', bodies: 2, elite: false }, { kind: 'unit.gryphon', name: 'Gryphons', bodies: 1, elite: false }] },
];

export const drop: DropView = {
  xp: 120, levelled: true,
  items: [
    { item: heavy, changes: [{ name: 'Strike', before: '19', after: '24', better: true }, { name: 'Push on Strike', before: '1', after: '2', better: true }] },
    { item: plate, changes: [{ name: 'Armour', before: '2', after: '4', better: true }, { name: 'Health', before: '68', after: '76', better: true }, { name: 'Speed', before: '11', after: '7', better: false }] },
    { item: drum, changes: [{ name: 'Troop bodies', before: '3', after: '4', better: true }] },
  ],
};

export const hero: HeroView = {
  hero: brief, attributes, worn: { Weapon: axe, Armour: coat, Charm: null }, bag: [bow, heavy, plate, drum],
  numbers: [
    { id: 'damage', name: 'Strike', value: '19', gifts: [gift('Hook-axe', '+15 power', 'flat'), gift('Might', '24% more melee damage', 'more', ['Melee'])] }, { id: 'hp', name: 'Health', value: '68', gifts: [gift('Level 1', '55', 'flat'), gift('Vigour', '24% more', 'more')] },
    { id: 'armour', name: 'Armour', value: '2', gifts: [gift('Marsh Coat', '+2', 'flat')] }, { id: 'move', name: 'Move', value: '5', gifts: [gift('Everyone', '3', 'flat'), gift('Marsh Coat', '+1', 'flat'), gift('Fenner', '+1', 'flat')] }, { id: 'speed', name: 'Speed', value: '11', gifts: [gift('Finesse', '+1', 'flat')] },
  ],
  skills: [
    { id: 'skill.strike', name: 'Strike', slot: 'Main', tags: ['Strike', 'Melee', 'Iron'], text: 'Hit one enemy.', open: true, needs: '' }, { id: 'skill.cinder-sweep', name: 'Cinder Sweep', slot: 'Main', tags: ['Fire', 'Melee', 'Area'], text: 'Burn three hexes in a curve.', open: true, needs: 'Might 3, Wits 3' },
    { id: 'skill.shoulder-charge', name: 'Shoulder Charge', slot: 'Main', tags: ['Iron', 'Melee', 'Travel'], text: 'Dash and push two.', open: true, needs: 'Might 3' }, { id: 'skill.stone-oath', name: 'Stone Oath', slot: 'Quick', tags: ['Guard'], text: 'Ward yourself or a friend.', open: true, needs: 'Vigour 3' },
    { id: 'skill.rime-lance', name: 'Rime Lance', slot: 'Main', tags: ['Frost', 'Ranged', 'Area'], text: 'Freeze a line.', open: false, needs: 'Wits 4' }, { id: 'skill.forked-spark', name: 'Forked Spark', slot: 'Main', tags: ['Storm', 'Ranged'], text: 'Jumps between enemies.', open: false, needs: 'Wits 3, Finesse 3' },
    { id: 'skill.hookline', name: 'Hookline', slot: 'Quick', tags: ['Iron', 'Ranged'], text: 'Drag an enemy to you.', open: false, needs: 'Finesse 3' }, { id: 'skill.slipstep', name: 'Slipstep', slot: 'Quick', tags: ['Travel'], text: 'Leap to a free hex.', open: false, needs: 'Finesse 5' }, { id: 'skill.rally', name: 'Rally', slot: 'Quick', tags: ['Order'], text: 'Your troops strike now.', open: false, needs: 'Command 3' }, { id: 'skill.red-thread', name: 'Red Thread', slot: 'Main', tags: ['Guard'], text: 'Heal and cleanse.', open: false, needs: 'Vigour 4' },
  ],
  locked: [gift("Captain's Drum", '10% more troop damage', 'increased', [], ['Command', 3, false])],
};

const arms: [string, string, [string, string][]][] = [
  ['might', 'Might 4', [['Heavy Hands', '20% more melee damage'], ['Follow Through', '+1 push on melee skills'], ['Ram the Wall', 'Impacts let you Strike again']]], ['vigour', 'Vigour 4', [['Thick Blood', '20% more health'], ['Answer Back', 'Strike back once a round'], ['Bone to Blade', 'Strike grows with your health']]],
  ['command', 'Command 4', [['Drilled', '15% more troop damage'], ['Quick March', 'Troops move one further'], ['One Will', 'Troops strike what you hit']]], ['finesse', 'Finesse 4', [['True Aim', '20% more ranged damage'], ['Soft Step', '+1 move, no parting blows'], ['Open Season', 'A ranged kill gives your Main back']]], ['wits', 'Wits 4', [['Kindling Mind', '25% stronger statuses'], ['Wide Weather', 'Areas grow by one'], ['Flashpoint', 'Blows set off all burning at once']]],
];
export const tree: TreeView = {
  points: 1,
  nodes: [{ id: 'node.centre', name: 'You', text: 'Where every path begins.', x: 0, y: 0, state: 'owned', needs: '', arm: null }, ...arms.flatMap(([arm, need, nodes], a) => nodes.map(([name, text], i) => ({ id: `node.${arm}.${i}`, name, text, x: Math.round(Math.sin((a * Math.PI * 2) / 5) * 100 * (i + 1)), y: Math.round(-Math.cos((a * Math.PI * 2) / 5) * 100 * (i + 1)), state: i === 0 ? (a === 0 ? 'owned' as const : 'open' as const) : i === 1 && a === 0 ? 'open' as const : 'closed' as const, needs: i ? need : '', arm })))],
  links: arms.flatMap(([arm]) => [['node.centre', `node.${arm}.0`], [`node.${arm}.0`, `node.${arm}.1`], [`node.${arm}.1`, `node.${arm}.2`]] as [string, string][]),
};
