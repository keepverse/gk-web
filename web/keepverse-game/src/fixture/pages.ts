import type { CampView, ContractView, CreationView, DropView, HeroDraft, HeroView, NumberView, TitleView } from '#port';
import recorded from './recorded.json';

/** Pages of a real game, recorded by `tools/record.py`, so that every screen is drawn with true content. */
const pages = recorded as unknown as { title: TitleView; creation: CreationView; camp: CampView; contracts: ContractView[]; drop: DropView; hero: HeroView };
export const { creation, camp, contracts, drop, hero } = pages;

const own = pages.title.saves[0]!;
export const title: TitleView = { saves: [own, { id: 'save-2', hero: { ...own.hero, name: 'Oskar Brandt-Halloway', species: 'species.fenner', worn: { Weapon: { base: 'base.long-bow', fabled: null }, Armour: null, Charm: { base: 'base.lens', fabled: null } }, save: 'save-2', level: 7, xp: 310 }, note: 'Lost to Brannoch on the burning bridge' }, { id: 'save-3', hero: { ...own.hero, name: 'Ysolde', species: 'species.ashling', worn: { Weapon: { base: 'base.ember-staff', fabled: null }, Armour: { base: 'base.coat', fabled: null }, Charm: null }, save: 'save-3', level: 4, xp: 20 }, note: 'The Toll at Crow Ford' }], canStartNew: true, lost: 1 };

/** What a draft could do: toy numbers in the shape a real server sends, so that the page answers every point. */
export function born({ species, weapon, attributes: a }: HeroDraft): NumberView[] {
  const at = (id: string) => a[id] ?? 1, near = weapon === 'base.hook-axe', one = (id: string, name: string, value: number): NumberView => ({ id, name, value: String(Math.round(value * 10) / 10), gifts: [], of: id.startsWith('troop/') ? 'troop' : id.split('/').find(p => p.startsWith('skill.')) ?? null });
  const fenner = species === 'species.fenner', [hp, armour, move, speed] = ({ 'species.korrin': [34, 3, 2, 6], 'species.ashling': [24, 0, 3, 12] } as Record<string, [number, number, number, number]>)[species] ?? [32, 2, 3, 9];
  return [
    one('hero/health', 'Health', 55 * (1 + at('vigour') * 0.08)), one('hero/armour', 'Armour', 2), one('hero/move', 'Move', fenner ? 5 : 4), one('hero/speed', 'Speed', 8 + at('finesse')),
    one('hero/skill.strike/damage', 'Strike damage', (near ? 15 : 12) * (1 + at(near ? 'might' : 'finesse') * 0.06)),
    ...(at('might') >= 3 && at('wits') >= 3 ? [one('hero/skill.cinder-sweep/damage', 'Cinder Sweep damage', 10 + at('might') + at('wits'))] : []), ...(at('might') >= 3 ? [one('hero/skill.shoulder-charge/damage', 'Shoulder Charge damage', 9 + at('might'))] : []),
    one('troop/bodies', 'Troops: Bodies', 3), one('troop/health', 'Troops: Health', hp * 3 * (1 + at('command') * 0.03)), one('troop/armour', 'Troops: Armour', armour), one('troop/move', 'Troops: Move', move), one('troop/speed', 'Troops: Speed', speed), one('troop/skill.strike/damage', 'Troops: Strike damage', 12 * (1 + at('command') * 0.04)),
  ];
}

