/** The one door between the game client and whatever runs the rules.
 *  Screens read views, ask for previews and send commands. They never compute an outcome. */

export type ContentId = string;

import type { PlaceKnown } from './road.ts';

/** Axial hex on the battlefield. */
export interface Hex { readonly q: number; readonly r: number }

/** Every page is a place the player can be at. A system adds its own to `Views` and `Commands` from a file beside this one. */
export type Place = keyof Views | keyof Composed;

// ---------------------------------------------------------------- shared pieces

/** A score an actor must reach, by attribute id. */
export interface NeedView { score: ContentId; minimum: number; met: boolean }

/** One gift an actor carries, as the actor platform reports it: who gave it, what it does, what it needs. */
export interface GiftView {
  /** Id of the record that gives it. */
  from: ContentId;
  source: string;
  text: string;
  op: 'flat' | 'increased' | 'more' | 'action' | 'trigger' | 'tag';
  tags: readonly string[];
  needs: readonly NeedView[];
}

export interface NumberView { id: ContentId; name: string; value: string; gifts: readonly GiftView[]; /** A skill, the troop's species, or null for the hero. */ of: ContentId | null }

/** What a choice would change, already computed by the rules. */
export interface ChangeView { name: string; before: string; after: string; better: boolean | null; /** What it is about: a skill, the troop's species, or null for the hero. */ of: ContentId | null }

export type ItemSlot = 'Weapon' | 'Armour' | 'Charm';

export interface ItemView {
  id: string;
  base: ContentId;
  name: string;
  slot: ItemSlot;
  rarity: 'plain' | 'wrought' | 'fabled';
  level: number;
  gifts: readonly GiftView[];
  /** Id of the named item it is, for a fabled one. */
  fabled: ContentId | null;
  /** The name of the dead who wore it. */
  once: string | null;
}

export interface AttributeView { id: ContentId; name: string; score: number; gives: string }

export interface SkillView {
  id: ContentId;
  name: string;
  slot: 'Main' | 'Quick';
  tags: readonly string[];
  text: string;
}

export interface HeroBrief { name: string; species: ContentId; level: number; xp: number; xpToNext: number; points: number; nodes: number; /** All it wears, for the figure. */ worn: Readonly<Record<ItemSlot, WornBrief | null>>; /** The save it belongs to. */ save: string | null; /** The page one is on when nothing else is open: the camp, the land, or the road. */ place: 'camp' | 'map' | 'road' }

/** Just enough of a worn item to draw it. */
export interface WornBrief { base: ContentId; fabled: ContentId | null }

// ---------------------------------------------------------------- battle

export type Side = 'warband' | 'enemy';

/** A short fact about someone. `kind` says what it is about when a page may show it apart: `trait` and `carries` read "Name: what it does",
 *  `scores`, `skills` and `nodes` are one list of names each, and an id is a record it is about: a good on its back with how many, a level of burden. */
export interface Fact { name: string; value: string; kind: 'level' | 'trait' | 'scores' | 'carries' | 'skills' | 'nodes' | (ContentId & {}) | null }

export interface Meter { now: number; max: number }

export interface StatusView { id: ContentId; stacks: number; left: number | null }

/** Name and meaning of something the rules refer to by id. */
export interface Word { name: string; text: string }

export interface ActorView {
  id: string;
  /** Content id of the species. The art registry finds the figure by it. */
  kind: ContentId;
  name: string;
  side: Side;
  /** `elite` leads the enemy; `commander` is one of the player's own who leads beside the hero. */
  rank: 'hero' | 'commander' | 'troop' | 'elite';
  /** Which of its side's stacks it is, or which of its leaders, from 1: two stacks of one kind share a name. */
  place: number;
  at: Hex;
  hp: Meter;
  bodies: Meter;
  ward: number;
  statuses: readonly StatusView[];
  /** Short facts for the inspector: armour, move, what is special. */
  facts: readonly Fact[];
  /** Base id of the weapon in hand, for the figure. */
  weapon: ContentId | null;
  /** All it wears; null for one without gear. */
  worn: Readonly<Record<ItemSlot, WornBrief | null>> | null;
  /** Percent of the player's will it carries out; 100 when it obeys. */
  control: number;
  /** How near the next turn of its own is, out of 100. */
  tug: number;
  /** It bears something it could put down. What it bears is among its facts. */
  carries: boolean;
  /** What it bore lies on the ground. */
  down: boolean;
  /** What one of its bodies has left of what it spends. */
  pools: readonly PoolView[];
}

/** What a skill takes of a pool. Less than nothing is what it gives back. */
export interface CostView { pool: string; name: string; amount: number }

export interface TileView { at: Hex; ground: ContentId }

export interface TurnView { actor: string; round: 'now' | 'next'; state: 'done' | 'active' | 'waiting'; /** It will do as it likes in that turn. */ astray: boolean }

/** What an enemy, or one of the player's own who will do as it likes, does if nobody interferes. `path` holds the hexes it enters, without the one it stands on.
 *  A skill without a target or a path is one it will prepare: at whom, nobody knows before it does. */
export interface IntentView { actor: string; path: readonly Hex[]; target: string | null; skill: ContentId | null; amount: number; /** False when the player acts first, so it may still change. */ sure: boolean; /** It will go over the rim, alive. */ leaves: boolean; /** What it adds to its main skill in the same turn. */ quick: QuickIntent | null; /** Everyone it will hurt in its whole turn, of either side. */ harms: readonly Harm[]; /** Packs it ends its turn on, and takes. */ takes: readonly { owner: string; at: Hex }[]; /** In which of its turns it is over the rim with the packs it has or takes now, this one being the first; null when it has none or gets nowhere. */ off: number | null; /** It has packs and fights on with them for now. */ stays: boolean }
/** `amount` is the blow as it lands, also what Ward takes of it. `falls`: dead when that turn is over. */
export interface Harm { actor: string; amount: number; falls: boolean }
/** `hexes` is where the skill takes its owner, step by step, or else what it covers. `path` does not hold those steps. `first`: it comes before the main skill. */
export interface QuickIntent { skill: ContentId; target: string | null; hexes: readonly Hex[]; first: boolean }

export interface SkillChoice extends SkillView {
  ready: boolean;
  /** Learnt: its need is met. */
  open: boolean;
  /** Every need, met or not. */
  missing: readonly NeedView[];
  /** Why it cannot be used now; null when ready. */
  blocked: string | null;
  cooldown: number;
  /** Hexes the player may aim at. */
  targets: readonly Hex[];
  /** How many hexes away it can be aimed now; 0 for one that is used on oneself. */
  reach: number;
  costs: readonly CostView[];
}

/** What the active player actor may do right now. */
export interface Choices {
  actor: string;
  move: readonly Hex[];
  skills: readonly SkillChoice[];
  canHold: boolean;
  /** The rim is near enough to go over it this turn, alive. */
  canLeave: boolean;
  /** Nothing came of the last move but the walking, and nothing was done since. */
  canTakeBack: boolean;
  /** It bears something, and nothing was done yet but the walking. Putting it down takes the whole turn. */
  canPutDown: boolean;
}

export interface BattleView {
  title: string;
  round: number;
  lastRound: number;
  radius: number;
  tiles: readonly TileView[];
  actors: readonly ActorView[];
  order: readonly TurnView[];
  intents: readonly IntentView[];
  choices: Choices | null;
  result: 'won' | 'lost' | null;
  /** Rules this contract adds. */
  twists: readonly ({ id: ContentId } & Word)[];
  /** Ground that will be struck when its owner acts again. */
  marks: readonly MarkView[];
  /** Words for every ground and status, and for every source or boost an event may name. */
  words: Readonly<Record<ContentId, Word>>;
  contract: { level: number; offer: string } | null;
  /** How the two sides stand when it begins. */
  opening: { id: ContentId } & Word;
  /** Every pack that is off its owner's back: on the ground, or on the back of who took it. There may be more than one on a hex. */
  piles: readonly PileView[];
  /** What happened before the player's first choice, until that is made. Show `from`, play `events`, and this view is reached. */
  before: { from: BattleView; events: readonly BattleEvent[] } | null;
}

/** `from` is where a charge down these hexes begins; null for a blow that falls on them. */
/** `harms`: what it would do as everybody stands now, also to its owner. */
export interface MarkView { actor: string; skill: ContentId; hexes: readonly Hex[]; from: Hex | null; harms: readonly Harm[] }

/** A pack on the ground: whose it was, and what is in it. Whoever wins takes that. `by` is the enemy who has it on its back, and it is over the rim with it in
 *  the `off`th of its next turns; null when it gets nowhere. */
export interface PileView { at: Hex; owner: string; side: Side; holds: readonly Fact[]; by: string | null; off: number | null; /** That one fights on with it for now. */ stays: boolean }

export type BattleCommand =
  | { do: 'move'; to: Hex }
  | { do: 'skill'; skill: ContentId; at: Hex }
  | { do: 'hold' }
  /** Takes the last move back. */
  | { do: 'back' }
  | { do: 'leave' }
  /** Puts down what it bears, and ends the turn. */
  | { do: 'down' }
  /** Whoever acts now decides for themselves. */
  | { do: 'auto' }
  | { do: 'end' };

/** Events that share a beat happen at the same moment; beats play in order. */
export type BattleEvent = { beat: number; source: string } & (
  | { type: 'RoundStart'; round: number }
  | { type: 'RoundEnd'; round: number }
  /** It spent some of a pool or got some back. */
  | { type: 'Pool'; actor: string; pool: string; left: number; most: number }
  | { type: 'Turn'; actor: string }
  /** A stack that enters late. */
  | { type: 'Arrived'; actor: string; at: Hex }
  | { type: 'Acted'; actor: string; skill: ContentId; tags: readonly string[]; at: Hex; area: readonly Hex[]; /** Who stands on the hex it is aimed at. */ target: string | null }
  /** It gets ready for a blow that lands on these hexes when it acts again. */
  | { type: 'Prepared'; actor: string; skill: ContentId; tags: readonly string[]; area: readonly Hex[] }
  /** It went over the rim, alive. */
  | { type: 'Left'; actor: string; bodies: number }
  /** `path` holds the hexes entered, without the one it left. */
  | { type: 'Moved'; actor: string; path: readonly Hex[]; how: 'walk' | 'fly' | 'dash' | 'leap' | 'pushed' | 'charge' | 'swap' | 'back' }
  | { type: 'Hit'; actor: string; by: string | null; amount: number; hp: number; ward: number; tags: readonly string[]; boosts: readonly ContentId[] }
  | { type: 'Impact'; actor: string; into: Hex; amount: number; hp: number; ward: number }
  | { type: 'Tick'; actor: string; status: ContentId; amount: number; hp: number }
  | { type: 'Status'; actor: string; status: StatusView; gone: boolean }
  | { type: 'Ground'; at: Hex; ground: ContentId }
  | { type: 'Healed'; actor: string; amount: number; hp: number; bodies: number }
  | { type: 'Ward'; actor: string; ward: number }
  | { type: 'Triggered'; actor: string; name: string }
  | { type: 'BodyFell'; actor: string; bodies: number }
  | { type: 'ActorFell'; actor: string }
  /** A pack lies on the ground now: put down, or left there by one who fell. */
  | { type: 'PutDown'; actor: string; at: Hex }
  | { type: 'LeftBehind'; actor: string; at: Hex }
  /** An enemy ended its turn on the pack of `owner` and has it on its back now. */
  | { type: 'TakenUp'; actor: string; at: Hex; owner: string }
  /** That one fell, and the pack lies there again. */
  | { type: 'Dropped'; actor: string; at: Hex; owner: string }
  /** That one is over the rim with it, for good. */
  | { type: 'CarriedOff'; actor: string; owner: string }
  | { type: 'Ended'; result: 'won' | 'lost' }
);

/** The whole result of a command, seen before it is given. */
export interface BattlePreview {
  path: readonly Hex[];
  area: readonly Hex[];
  outcomes: readonly ActorOutcome[];
  grounds: readonly TileView[];
  intents: readonly IntentView[];
  /** The very events that giving the command would return, up to the next enemy turn. */
  events: readonly BattleEvent[];
  /** All packs there would be then. */
  piles: readonly PileView[];
}

export interface ActorOutcome {
  actor: string;
  hp: { before: number; after: number };
  bodies: { before: number; after: number };
  /** Where it ends up, when it is displaced. */
  to: Hex | null;
  falls: boolean;
  statuses: readonly StatusView[];
  /** Ready-to-read notes such as "Impact" or "Parting blow". */
  notes: readonly string[];
  /** What it would have left of what it spends, where that changes. */
  pools: readonly { pool: string; name: string; left: { before: number; after: number }; most: number; /** What having so little would do to it. */ status: Word | null }[];
}

export interface BattleStep { events: readonly BattleEvent[]; view: BattleView }

// ---------------------------------------------------------------- the other pages

export interface TitleView { saves: readonly { id: string; hero: HeroBrief; note: string; /** Why nothing can happen in it for now: the one the player was is dead. Null while it goes on. */ over: string | null }[]; canStartNew: boolean; /** Saves that are there but that this version cannot read. */ lost: number }

export interface BornSkill { id: ContentId; name: string; slot: 'Main' | 'Quick'; text: string }

export interface CreationView {
  species: readonly {
    id: ContentId; name: string; gift: string;
    /** What it hits with when it takes no weapon. */
    blow: { power: number; range: number; tags: readonly string[] };
    /** How many bodies of each stack would march with it: every warband is worth the same. */
    bodies: Readonly<Record<ContentId, number>>;
    /** What it can do beside its Strike, from birth. */
    skills: readonly BornSkill[];
  }[];
  /** Whose bodies may march along. */
  stacks: readonly { kind: ContentId; name: string; text: string; skills: readonly BornSkill[] }[];
  attributes: readonly AttributeView[];
  points: number;
  maximum: number;
  weapons: readonly ItemView[];
  presets: readonly { id: ContentId; name: string; text: string; draft: HeroDraft }[];
}

export interface HeroDraft { name: string; species: ContentId; /** The species whose bodies march along. */ stack: ContentId; /** Null to fight with what the species is born with. */ weapon: ContentId | null; attributes: Readonly<Record<ContentId, number>> }

export interface CampView {
  hero: HeroBrief;
  /** Those who march with the hero, in their order. It may be empty. */
  troops: readonly { kind: ContentId; name: string; bodies: number }[];
  /** What the camp wants to say today, one line each. */
  notes: readonly string[];
  /** What to hear before setting out: a promise that would run out. */
  warnings: readonly string[];
  /** How the last contract ended, until the next one is taken. */
  news: { won: boolean; xp: number; levelled: boolean } | null;
  day: number;
  /** Where the camp stands, or stood last; null where nobody keeps a world. */
  at: PlaceKnown | null;
}

export interface ContractView {
  id: string;
  offer: 'Safe' | 'Even' | 'Bold';
  level: number;
  title: string;
  foes: readonly { kind: ContentId; name: string; bodies: number; elite: boolean; /** The round it enters, when it is not there from the start. */ late: number | null; /** What a captain is beyond its species. It wears and uses the promised item. */ facts: readonly Fact[] }[];
  grounds: readonly ContentId[];
  twists: readonly { id: ContentId; name: string; text: string }[];
  /** How the two sides will stand when it begins. */
  opening: { id: ContentId } & Word;
  promised: ItemView;
  xp: number;
  /** For its grounds. */
  words: Readonly<Record<ContentId, Word>>;
  /** What wearing the promised item would change now. */
  changes: readonly ChangeView[];
  /** How long it takes. */
  days: number;
}

export interface DropView { items: readonly { item: ItemView; changes: readonly ChangeView[] }[]; xp: number; levelled: boolean; /** What it cost that the hero fell, as a sentence; null when the hero stood. */ cost: string | null; /** What the player's dead wore, won back in this fight. It is theirs already, and no choice. */ home: readonly ItemView[] }

/** What one body of somebody has left of a pool that can run low. */
export interface PoolView {
  id: string;
  name: string;
  left: number;
  most: number;
  /** What that makes of them; null while they have enough. */
  status: Word | null;
  /** The same in numbers, as the rules word it. */
  takes: readonly string[];
}

export interface HeroView {
  hero: HeroBrief;
  attributes: readonly AttributeView[];
  numbers: readonly NumberView[];
  skills: readonly (SkillView & { open: boolean; needs: string; missing: readonly NeedView[]; /** It goes along; what was learned and stays at home is kept. */ carried: boolean; /** It takes one of the places. What one is born with, or gear teaches, takes none. */ places: boolean })[];
  /** How many learned skills can go along. */
  skillPlaces: number;
  /** Souls for taking every point back: each time it is dearer. */
  againPrice: number;
  worn: Readonly<Record<ItemSlot, ItemView | null>>;
  bag: readonly ItemView[];
  /** Gifts carried but not in force yet. */
  locked: readonly GiftView[];
  /** What one body of theirs has left of what it spends. */
  pools: readonly PoolView[];
}

export interface TreeView {
  points: number;
  /** How many nodes a hero can ever own. */
  most: number;
  nodes: readonly { id: ContentId; name: string; text: string; x: number; y: number; state: 'owned' | 'open' | 'closed'; needs: string; missing: readonly NeedView[]; arm: ContentId | null }[];
  links: readonly (readonly [ContentId, ContentId])[];
}

// ---------------------------------------------------------------- the port

export interface Views {
  title: TitleView;
  creation: CreationView;
  camp: CampView;
  contracts: readonly ContractView[];
  battle: BattleView;
  drop: DropView;
  hero: HeroView;
  tree: TreeView;
  /** The same pages about anybody else of the player's people, by id. */
  [page: `hero/${string}`]: HeroView;
  [page: `tree/${string}`]: TreeView;
}

/** Places put together from several pages, with no page of their own. A system adds its own beside its pages. */
export interface Composed { }

/** Everything a player can do: what goes in, what a preview shows, what comes back. */
export interface Commands {
  'save.open': { give: { save: string }; preview: null; result: Arrival };
  'hero.create': { give: HeroDraft; preview: readonly NumberView[]; result: Arrival };
  'contract.take': { give: { contract: string }; preview: null; result: Arrival };
  'battle.act': { give: BattleCommand; preview: BattlePreview; result: BattleStep };
  /** Before the first order of a fight: exactly these put their packs down. The fight begins anew with them on the ground. */
  'battle.down': { give: { who: readonly string[] }; preview: BattleView; result: BattleStep };
  'battle.leave': { give: null; preview: null; result: Arrival };
  'drop.take': { give: { item: string }; preview: readonly ChangeView[]; result: Arrival };
  /** `who` is anybody of the player's people; without it the hero is meant. So it is with points and nodes. */
  'gear.wear': { give: { item: string; who?: string }; preview: readonly ChangeView[]; result: HeroView };
  'gear.remove': { give: { slot: ItemSlot; who?: string }; preview: readonly ChangeView[]; result: HeroView };
  /** Takes every attribute point back, free, at camp. */
  'attribute.reset': { give: { who?: string } | null; preview: null; result: HeroView };
  'attribute.raise': { give: { attribute: ContentId; who?: string }; preview: readonly ChangeView[]; result: HeroView };
  'tree.open': { give: { node: ContentId; who?: string }; preview: readonly ChangeView[]; result: TreeView };
  'tree.reset': { give: { who?: string } | null; preview: null; result: TreeView };
}

/** Where the player stands after a command. The shell goes there; a screen only reports it. */
export interface Arrival { place: Place }

export interface GameClient {
  read<P extends keyof Views>(page: P): Promise<Views[P]>;
  preview<C extends keyof Commands>(command: C, give: Commands[C]['give']): Promise<Commands[C]['preview']>;
  /** Any page as it would be then: what one part does may matter to another. */
  preview<P extends keyof Views>(command: keyof Commands, give: unknown, page: P): Promise<Views[P]>;
  send<C extends keyof Commands>(command: C, give: Commands[C]['give']): Promise<Commands[C]['result']>;
}

/** A command the rules refuse. Screens show the message as it is. */
export class Refused extends Error {}

export const hexKey = (h: Hex): string => `${h.q},${h.r}`;
/** The place a stack's path has among what it is given; the rules' own word. */
export const PATH = 'path';
export const sameHex = (a: Hex, b: Hex): boolean => a.q === b.q && a.r === b.r;

export type * from './altar.ts';
export type * from './band.ts';
export type * from './bond.ts';
export type * from './fusion.ts';
export type * from './compendium.ts';
export type * from './land.ts';
export type * from './quests.ts';
export type * from './chronicle.ts';
export type * from './sets.ts';
export type * from './legion.ts';
export type * from './company.ts';
export type * from './standard.ts';
export type * from './road.ts';
