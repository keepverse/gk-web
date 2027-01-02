import type { FigureArt } from '#art';
import type { ActorView, BattlePreview, CapturesView, ContentId, Hex, IntentView, SkillChoice, StatusView, TileView, Word } from '#port';
import type { Layer } from '#stage';

/** Where an actor is right now. The director moves it; figures and tags only read it. */
export interface Spot { x: number; y: number; z: number; /** Height of its tallest body, for things above its head. The figures set it when they are cut to size. */ tall: number; facing: 1 | -1; /** Smaller or larger than it is by itself. */ size?: number; /** The middle of its hex, for who stands beside it. */ hex?: { x: number; z: number } }

/** What somebody the player does not command will do, as marks on the page. `friend`: one of the player's own, against another of them. */
export interface Plan { actor: string; kind: ContentId; side: 'warband' | 'enemy'; friend: boolean; path: readonly Hex[]; target: Hex | null; /** False is drawn as a guess. */ sure: boolean }

/** What the page should be showing about choices. */
export interface Marks {
  reach: readonly Hex[];
  targets: readonly Hex[];
  /** Ink of the chosen skill. */
  ink: string;
  cursor: Hex | null;
  path: readonly Hex[];
  area: readonly Hex[];
  /** The shape of the blow: a line to its end, an arc through its hexes, jumps from one to the next. */
  shape: { kind: 'line' | 'arc' | 'chain' | 'rope'; from: Hex; through: readonly Hex[] } | null;
  /** Who is thrown where, and what they hit at the end. */
  throws: readonly { kind: ContentId; side: 'warband' | 'enemy'; path: readonly Hex[]; into: Hex | null }[];
  /** Ground that will turn into another. */
  grounds: readonly TileView[];
  plans: readonly Plan[];
  active: Hex | null;
}
export const noMarks: Marks = { reach: [], targets: [], ink: '#ffffff', cursor: null, path: [], area: [], shape: null, throws: [], grounds: [], plans: [], active: null };

// Each layer is one of these. Nothing below knows another layer; only a screen holds them all.
export interface GroundLayer extends Layer {
  lay(tiles: readonly TileView[]): Promise<unknown>; open(): Promise<unknown>; change(at: Hex, ground: ContentId): Promise<unknown>; mark(marks: Marks): void;
  /** Ground already doomed to be struck. A charge comes from somewhere, so its hexes point the way. */
  doom(marks: readonly { hexes: readonly Hex[]; from: Hex | null }[]): void;
}
/** What has to be known of somebody to draw the figure. */
export type Figured = Pick<ActorView, 'id' | 'kind' | 'side' | 'rank' | 'bodies' | 'statuses' | 'ward' | 'weapon' | 'worn'>;
/** Another look than one's own: as it is remembered, as it is told, or of something that is no creature. */
export interface Guise {
  art: FigureArt; picture: string;
  /** The edge around it, those close behind it, and the hex under it; no hex for who stands on another one's. */
  edge: string; deep: string; plate: string | null;
  /** Most of it that may stand in the page. */
  sunk?: number;
}
export interface FigureLayer extends Layer {
  enter(actors: readonly Figured[], guise?: (a: Figured) => Guise): Promise<unknown>;
  open(): Promise<unknown>;
  pose(actor: string, pose: string, ms: number): Promise<unknown>;
  face(actor: string, way: number): Promise<unknown>;
  flinch(actor: string, away: number, strength: number): void;
  /** Bodies above `left` fall, burnt or torn. */
  fall(actor: string, left: number, how: 'tear' | 'burn', away: number): Promise<unknown>;
  rise(actor: string, bodies: number): void;
  /** What its statuses look like on it. */
  wear(actor: string, statuses: readonly StatusView[], ward: number): void;
  /** Folds into the page, runs `between`, and stands up again. */
  fold(actor: string, between: () => void): Promise<unknown>;
  /** Walks out of the page: it is gone, and not dead. */
  leave(actor: string): Promise<unknown>;
  /** What somebody has on the back, as a picture; null takes it off. */
  bear(actor: string, pack: string | null): void;
  /** Light on those who are pointed at. */
  warm(actors: readonly string[]): void;
  /** Whose figure is seen at a place of the window; the one in front counts. */
  at(clientX: number, clientY: number): string | null;
}
export interface OverlayLayer extends Layer {
  enter(actors: readonly ActorView[]): void;
  open(): void;
  /** The fight is over: the labels go. */
  close(): void;
  set(actor: string, now: { hp: number; max: number; ward: number; bodies: number; statuses: readonly StatusView[]; control: number }): void;
  float(actor: string, text: string, tone: string, strength: number, why?: string): void;
  /** Names the reason something happens, over the one who causes it. */
  caption(actor: string, text: string, tone?: string): void;
  /** Says how the fight begins. */
  announce(name: string, text: string): void;
  leave(actor: string): void;
  /** Who of them could be taken alive, and how likely that is now. */
  captives(list: readonly Captive[]): void;
  /** What others will do: at rest only what it does to the player's people, and all of it for the one pointed at. */
  intents(list: readonly IntentView[], pointed?: string | null): void;
  /** Words stay under this height of the canvas, in CSS pixels: over it lies something of the screen. */
  under(height: number): void;
  /** Who acts now and who is aimed at. */
  point(active: string | null, targets: readonly string[]): void;
  /** Whose label lies at a place of the window. */
  at(clientX: number, clientY: number): string | null;
  /** One short piece of advice beside a part of the scene. */
  hint(text: string | null, beside: string | null): void;
}
/** Somebody who could be taken alive; `bound`: the seal is on them. */
export type Captive = CapturesView['here'][number];
export interface TooltipLayer extends Layer { preview(preview: BattlePreview | null, captives?: readonly Captive[], perIll?: number): void; explain(at: { x: number; y: number } | null, words: readonly Word[], why?: string | null, reach?: readonly Reach[] | null): void }
/** Somebody who could be reached, and with what. */
export interface Reach { who: ActorView; by: readonly SkillChoice[] }

/** A layer that was switched off: it accepts every call and does nothing. */
export function absent<L extends Layer>(): L {
  return new Proxy({}, { get: (_, name) => (name === 'then' || name === 'root' ? undefined : () => Promise.resolve()) }) as L;
}
