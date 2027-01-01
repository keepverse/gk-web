import type { ActorView, BattlePreview, BattleView, Choices, ContentId, Hex, IntentView, StatusView, TileView, TurnView, Word } from '#port';
import type { Cue } from '#kit';
import type { Layer } from '#stage';

/** Where an actor is right now. The director moves it; figures and tags only read it. */
export interface Spot { x: number; y: number; z: number; /** Height of its tallest body, for things above its head. The figures set it when they are cut to size. */ tall: number; facing: 1 | -1 }

/** One enemy's plan as marks on the page. */
export interface Plan { actor: string; kind: ContentId; path: readonly Hex[]; target: Hex | null; /** False is drawn as a guess. */ sure: boolean }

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

// Each layer is one of these. Nothing below knows another layer; only the director and the screen hold them all.
export interface WorldLayer extends Layer { open(): Promise<unknown> }
export interface GroundLayer extends Layer {
  lay(tiles: readonly TileView[]): Promise<unknown>; open(): Promise<unknown>; change(at: Hex, ground: ContentId): Promise<unknown>; mark(marks: Marks): void;
  /** Ground already doomed to be struck. */
  doom(hexes: readonly Hex[]): void;
}
export interface FigureLayer extends Layer {
  enter(actors: readonly ActorView[]): Promise<unknown>;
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
  /** Light on those who are pointed at. */
  warm(actors: readonly string[]): void;
}
export interface HudLayer extends Layer {
  show(view: BattleView): void;
  turn(order: readonly TurnView[], round: number): void;
  /** The hand of the one who chooses; null while others act, and then it is out of sight. `kept` names what was pressed
   *  while something was still being shown, and will be done next. */
  choose(choices: Choices | null, chosen: ContentId | null, spent: boolean, kept: readonly string[]): void;
  /** Says why a skill cannot be used. */
  refuse(skill: ContentId): void;
  inspect(actor: ActorView | null): void;
  end(result: 'won' | 'lost'): void;
  pace(speed: number, watching: boolean): void;
  /** The pointer is here: whatever lies over the field at this place steps aside. */
  clear(x: number, y: number): void;
}
export interface OverlayLayer extends Layer {
  enter(actors: readonly ActorView[]): void;
  open(): void;
  /** The fight is over: the labels go. */
  close(): void;
  set(actor: string, now: { hp: number; max: number; ward: number; bodies: number; statuses: readonly StatusView[] }): void;
  float(actor: string, text: string, tone: string, strength: number, why?: string): void;
  /** Names the reason something happens, over the one who causes it. */
  caption(actor: string, text: string, tone?: string): void;
  /** Says how the fight begins. */
  announce(name: string, text: string): void;
  leave(actor: string): void;
  intents(list: readonly IntentView[]): void;
  /** Who acts now and who is aimed at. */
  point(active: string | null, targets: readonly string[]): void;
  /** One short piece of advice beside a part of the scene. */
  hint(text: string | null, beside: string | null): void;
}
export interface TooltipLayer extends Layer { preview(preview: BattlePreview | null): void; explain(at: { x: number; y: number } | null, words: readonly Word[], why?: string | null): void }
export interface AudioLayer extends Layer { play(cue: Cue, strength?: number): void }

/** A layer that was switched off: it accepts every call and does nothing. */
export function absent<L extends Layer>(): L {
  return new Proxy({}, { get: (_, name) => (name === 'then' || name === 'root' ? undefined : () => Promise.resolve()) }) as L;
}
