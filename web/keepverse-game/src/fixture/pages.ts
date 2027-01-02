import type { AltarView, BurdenView, CampView, CapturesView, ChronicleView, CompaniesView, CompendiumView, ContractView, CreationView, DropView, FusionView, HaulsView, HeroDraft, HeroView, LandsView, LegionView, MapView, MarketView, NumberView, OutfitsView, PactsView, PatronView, PersonView, QuestsView, RenownView, SetView, StandardView, TitleView, WoundsView } from '#port';
import souls from './altar.json';
import ties from './bond.json';
import pressed from './fusion.json';
import carried from './burden.json';
import won from './hauls.json';
import creatures from './compendium.json';
import stacks from './company.json';
import flags from './standard.json';
import band from './legion.json';
import cart from './market.json';
import named from './people.json';
import told from './chronicle.json';
import asked from './quests.json';
import recorded from './recorded.json';
import other from './someone.json';

/** Pages of a real game, recorded by `tools/record.py`, so that every screen is drawn with true content. */
const pages = recorded as unknown as { title: TitleView; creation: CreationView; camp: CampView; contracts: ContractView[]; drop: DropView; hero: HeroView };
export const { creation, camp, contracts, drop, hero } = pages;
export const compendium = creatures as unknown as CompendiumView;
export const legion = band as unknown as LegionView;
export const burden = carried as unknown as BurdenView;
export const market = cart as unknown as MarketView;
export const hauls = won as unknown as HaulsView;
export const altar = souls as unknown as AltarView;
export const bond = ties as unknown as { wounds: WoundsView; pacts: PactsView; patron: PatronView; renown: readonly RenownView[]; captures: CapturesView };
export const chronicle = told as unknown as ChronicleView;
export const quests = asked as unknown as QuestsView;
export const people = named as unknown as readonly PersonView[];
export const company = stacks as unknown as { companies: CompaniesView; outfits: OutfitsView };
/** The page with no standard yet; beside it one that flies, and one the enemy has. */
export const standard = flags as unknown as { page: StandardView; raised: StandardView; taken: StandardView };

const own = pages.title.saves[0]!;
export const title: TitleView = { saves: [own, { id: 'save-2', hero: { ...own.hero, name: 'Oskar Brandt-Halloway', species: 'species.fenner', worn: { Weapon: { base: 'base.long-bow', fabled: null }, Armour: null, Charm: { base: 'base.lens', fabled: null } }, save: 'save-2', level: 7, xp: 310 }, note: 'Lost to Brannoch on the burning bridge', over: null }, { id: 'save-3', hero: { ...own.hero, name: 'Ysolde', species: 'species.ashling', worn: { Weapon: { base: 'base.ember-staff', fabled: null }, Armour: { base: 'base.coat', fabled: null }, Charm: null }, save: 'save-3', level: 4, xp: 20 }, note: 'The Toll at Crow Ford', over: null }], canStartNew: true, lost: 1 };

/** The sheet of anybody else, made from one that was recorded. */
export function someone(p: PersonView): HeroView { const s = other as unknown as HeroView; return { ...s, hero: { ...s.hero, name: p.name, species: p.kind, level: p.level, points: p.points, nodes: p.nodes, place: hero.hero.place } }; }

/** Health, armour, move and speed of one body of each people, with nothing on. */
const bodies: Record<string, readonly [health: number, armour: number, move: number, speed: number]> = {
  'species.korrin': [55, 0, 3, 8], 'species.ashling': [55, 0, 3, 8], 'species.fenner': [55, 0, 4, 8], 'species.spearman': [32, 2, 3, 9], 'species.bowman': [24, 0, 3, 12], 'species.gryphon': [30, 1, 5, 14],
  'species.swordsman': [34, 3, 2, 6], 'species.lancer': [38, 3, 4, 11], 'species.reed-witch': [26, 0, 3, 10], 'species.cleric': [26, 1, 3, 8], 'species.seraph': [44, 4, 4, 7], 'species.bramble-boar': [30, 1, 4, 9], 'species.ash-hart': [26, 0, 6, 17], 'species.mighty-dragon': [550, 10, 5, 10], 'species.quarry-wyrm': [760, 5, 3, 5],
};
/** What a draft could do: toy numbers in the shape a real server sends, so that the page answers every point. */
export function born({ species, stack, weapon, attributes: a }: HeroDraft): NumberView[] {
  const at = (id: string) => a[id] ?? 1, blow = creation.species.find(s => s.id === species)!.blow, near = weapon ? weapon === 'base.hook-axe' : blow.range < 2, one = (id: string, name: string, value: number): NumberView => ({ id, name, value: String(Math.round(value * 10) / 10), gifts: [], of: id.startsWith('troop/') ? stack : id.split('/').find(p => p.startsWith('skill.')) ?? null });
  const own = bodies[species]!, each = bodies[stack]!, count = creation.species.find(s => s.id === species)!.bodies[stack]!;
  return [
    one('hero/health', 'Health', Math.floor(own[0] * (1 + at('vigor') * 0.08))), one('hero/armour', 'Armour', own[1] + 2), one('hero/move', 'Move', own[2] + 1), one('hero/speed', 'Speed', own[3] + at('agility')),
    one('hero/skill.strike/damage', 'Strike damage', (weapon ? near ? 15 : 12 : blow.power) * (1 + at(near ? 'might' : 'agility') * 0.06)),
    ...(at('might') >= 3 && at('ferocity') >= 3 ? [one('hero/skill.cinder-sweep/damage', 'Cinder Sweep damage', 10 + at('might') + at('ferocity'))] : []), ...(at('might') >= 3 || species === 'species.lancer' ? [one('hero/skill.shoulder-charge/damage', 'Shoulder Charge damage', 8 + at('might'))] : []),
    one('troop/bodies', 'Troops: Bodies', count), one('troop/health', 'Troops: Health', count * Math.floor(each[0] * (1 + at('retribution') * 0.04))), one('troop/armour', 'Troops: Armour', each[1]), one('troop/move', 'Troops: Move', each[2]), one('troop/speed', 'Troops: Speed', each[3]), one('troop/skill.strike/damage', 'Troops: Strike damage', 8 * count * (1 + at('retribution') * 0.04)),
  ];
}

/** The compendium after something was made: the parts are gone and the item is there. */
export function made(recipe: string): CompendiumView {
  const gone = compendium.creatures.flatMap(c => c.recipes).find(r => r.id === recipe)!, spent = (good: string) => gone.needs.find(n => n.good === good)?.needs ?? 0;
  return { ...compendium, creatures: compendium.creatures.map(c => ({
    ...c, parts: c.parts.map(p => ({ ...p, have: Math.max(0, p.have - spent(p.id)) })),
    recipes: c.recipes.map(r => ({ ...r, owned: r.id === recipe ? compendium.hero.level : r.owned, ready: false, needs: r.needs.map(n => ({ ...n, have: Math.max(0, n.have - spent(n.good)) })) })),
  })) };
}

/** The lands there are, as they are once the second is open. */
export function landsOf(map: MapView): LandsView {
  const { hero, day, name, text } = map;
  return { hero, day, lands: [{ id: 'land.birch-hollow', name, text, closed: null, seen: 4, parts: 6, ago: 0, kinds: ['species.bramble-boar', 'species.gryphon'] }, { id: 'land.sinking-mere', name: 'The Sinking Mere', text: 'More water than ground, and the ground moves.', closed: null, seen: 0, parts: 6, ago: null, kinds: [] }] };
}

/** One set that is worn and can grow, and one that is half made. */
export const sets: readonly SetView[] = [
  { id: 'set.boar', name: "The Boar's Own", kind: 'species.bramble-boar', pieces: [{ base: 'base.tusk-ram', name: 'Tusk Ram', worn: true, have: true }, { base: 'base.bramble-coat', name: 'Bramble Coat', worn: true, have: true }], whole: true, does: 'Whoever you run down is thrown 1 hex further.', next: 'Whoever you run down is thrown 2 hexes further.', needs: [{ good: 'good.boar-tusk', name: 'Boar Tusk', needs: 3, have: 8 }, { good: 'good.boar-hide', name: 'Bramble Hide', needs: 3, have: 4 }], ready: true },
  { id: 'set.gryphon', name: "The Gryphon's Own", kind: 'species.gryphon', pieces: [{ base: 'base.pinion-mantle', name: 'Pinion Mantle', worn: false, have: false }, { base: 'base.star-grip', name: 'Star Grip', worn: false, have: true }], whole: false, does: 'You move 1 hex further.', next: 'You move 2 hexes further.', needs: [], ready: false },
];
export const fusion = pressed as unknown as FusionView;
export const carrying = (skills: readonly string[]): HeroView => ({ ...hero, skills: hero.skills.map(k => ({ ...k, carried: !k.places || !k.open || skills.includes(k.id) })) });
