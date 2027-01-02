import type { ContentId, Fact, Meter } from './index.ts';

/** One kind of leadership: as much as somebody has, and what those they lead now take of it. */
export interface LeadershipView { id: ContentId; name: string; has: number; used: number }

/** Someone who leads, or could. Who rests in camp leads nobody. */
export interface LeaderView {
  id: string;
  kind: ContentId;
  name: string;
  level: number;
  /** With the hero now. */
  marches: boolean;
  /** So many more fights they miss because they fell. */
  rests: number;
  /** Ids of their stacks; the hero's are all that nobody else leads. */
  leads: readonly string[];
  /** How many stacks they can lead; null for the hero, who has no such bound. */
  most: number | null;
  leadership: readonly LeadershipView[];
}

/** A leadership that has run out: what is left is less than one more body asks. */
export interface LackView { id: ContentId; name: string; left: number; asks: number }

/** Nameless bodies of one species who stand together. */
export interface StackView {
  id: string;
  kind: ContentId;
  name: string;
  text: string;
  /** What they have learnt. Whoever joins them and knows less waters it down. */
  level: number;
  xp: number;
  xpToNext: number;
  bodies: number;
  /** Bodies more that go into the fight, because something worn lends them. They are not there to keep. */
  lent: number;
  tier: number;
  /** What one body takes of each leadership. It never changes. */
  asks: readonly { id: ContentId; name: string; amount: number }[];
  /** Bodies who follow for nothing, bodies somebody leads, and bodies nobody can lead. */
  covered: number;
  led: number;
  short: number;
  /** Why nobody leads the others; empty when everyone is led, and for those who rest when nobody could. */
  lacks: readonly LackView[];
  /** Percent of the player's will it carries out. */
  control: number;
  /** One turn of its own in so many; null when it obeys. */
  astray: number | null;
  /** On such a turn it strikes friends too. */
  wild: boolean;
  /** It acts after everyone who obeys. */
  late: boolean;
  /** Percent chance that it walks away after a fight. */
  leaves: number;
  /** Empty for those who rest in camp. */
  facts: readonly Fact[];
}

export interface CountView { kind: ContentId; name: string; bodies: number; level: number }

export interface LegionView {
  /** In their order: the first are covered and led first. */
  stacks: readonly StackView[];
  places: number;
  /** Bodies of a legion who ask nothing, and how many of them are taken. */
  free: Meter;
  /** Kinds of this tier and above always ask. */
  freeBelow: number;
  /** The hero first, then who marches, then who rests. */
  leaders: readonly LeaderView[];
  /** Places for commanders beside the hero. */
  commanders: number;
  /** Legions that rest in camp. */
  others: readonly { id: string; name: string; stacks: readonly StackView[] }[];
  /** The most of them there can be. */
  splitOff: number;
  /** What the last fight did to them, until the next one. `down` are the names of commanders who fell and rest now;
   *  `yielded` are beaten enemies who would come along. */
  after: { fell: readonly CountView[]; down: readonly string[]; left: readonly CountView[]; yielded: CountView | null } | null;
}

/** Every command on a legion shows and returns the whole of it, as it would be and as it is. */
interface Arranges<Give> { give: Give; preview: LegionView; result: LegionView }

declare module './index.ts' {
  interface Views { legion: LegionView }
  interface Commands {
    /** All who march, in their new order. */
    'legion.order': Arranges<{ stacks: readonly string[] }>;
    'legion.split': Arranges<{ stack: string; bodies: number }>;
    'legion.join': Arranges<{ stack: string; into: string }>;
    /** `legion` is null for the hero's own, and `new` founds one. */
    'legion.send': Arranges<{ stack: string; bodies: number; legion: string | null }>;
    /** Puts a stack under someone who marches; under the hero it goes back. */
    'legion.lead': Arranges<{ stack: string; who: string }>;
    /** Somebody joins the march, or goes to rest in camp and leaves their stacks to the hero. */
    'legion.station': Arranges<{ who: string; marches: boolean }>;
    'legion.name': Arranges<{ legion: string; name: string }>;
    'legion.accept': Arranges<{ bodies: number }>;
  }
}
