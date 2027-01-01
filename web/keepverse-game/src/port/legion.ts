import type { ContentId, Fact, Meter } from './index.ts';

/** One kind of leadership: as much as the hero has, and what those who are led now take of it. */
export interface LeadershipView { id: ContentId; name: string; has: number; used: number }

/** Nameless bodies of one species who stand together. */
export interface StackView {
  id: string;
  kind: ContentId;
  name: string;
  text: string;
  bodies: number;
  tier: number;
  /** What one body takes of each leadership. It never changes. */
  asks: readonly { id: ContentId; name: string; amount: number }[];
  /** Bodies who follow for nothing, bodies somebody leads, and bodies nobody can lead. */
  covered: number;
  led: number;
  short: number;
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

export interface CountView { kind: ContentId; name: string; bodies: number }

export interface LegionView {
  /** In their order: the first are covered and led first. */
  stacks: readonly StackView[];
  places: number;
  /** Bodies of a legion who ask nothing, and how many of them are taken. */
  free: Meter;
  /** Kinds of this tier and above always ask. */
  freeBelow: number;
  leadership: readonly LeadershipView[];
  /** Legions that rest in camp. */
  others: readonly { id: string; name: string; stacks: readonly StackView[] }[];
  /** The most of them there can be. */
  splitOff: number;
  /** What the last fight did to them, until the next one. `yielded` are beaten enemies who would come along. */
  after: { fell: readonly CountView[]; left: readonly CountView[]; yielded: CountView | null } | null;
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
    'legion.name': Arranges<{ legion: string; name: string }>;
    'legion.accept': Arranges<{ bodies: number }>;
  }
}
