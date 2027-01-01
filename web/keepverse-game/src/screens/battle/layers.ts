import type { ActorView, BattleView, Choices, ContentId, Hex, IntentView, BattlePreview, StatusView, TileView, TurnView } from '#port';
import type { Cue } from '#kit';
import type { Layer } from '#stage';

/** Where an actor is right now. The director moves it; figures and tags only read it. */
export interface Spot { x: number; y: number; z: number; /** Height of its tallest body, for things above its head. */ tall: number; facing: 1 | -1 }

/** What the page should be showing about choices. */
export interface Marks {
  reach: readonly Hex[];
  targets: readonly Hex[];
  /** Ink of the chosen skill. */
  ink: string;
  cursor: Hex | null;
  path: readonly Hex[];
  area: readonly Hex[];
  /** Arrows along the page: pushes in the skill's ink, plans of the enemy in theirs. */
  arrows: readonly { path: readonly Hex[]; plan: boolean }[];
  active: Hex | null;
}

// Each layer is one of these. Nothing below knows another layer; only the director and the screen hold them all.
export interface WorldLayer extends Layer { open(): Promise<unknown> }
export interface GroundLayer extends Layer { lay(tiles: readonly TileView[]): Promise<unknown>; open(): Promise<unknown>; change(at: Hex, ground: ContentId): Promise<unknown>; mark(marks: Marks): void }
export interface FigureLayer extends Layer {
  enter(actors: readonly ActorView[]): Promise<unknown>;
  open(): Promise<unknown>;
  pose(actor: string, pose: string, ms: number): Promise<unknown>;
  face(actor: string, way: number): Promise<unknown>;
  flinch(actor: string, away: number, strength: number): void;
  /** Bodies above `left` fall, burnt or torn. */
  fall(actor: string, left: number, how: 'tear' | 'burn', away: number): Promise<unknown>;
  rise(actor: string, bodies: number): void;
  /** Warm light on figures under the pointer or about to be struck. */
  warm(actors: readonly string[]): void;
}
export interface HudLayer extends Layer {
  show(view: BattleView): void;
  turn(order: readonly TurnView[], round: number): void;
  choose(choices: Choices | null, chosen: ContentId | null): void;
  inspect(actor: ActorView | null): void;
  end(result: 'won' | 'lost'): void;
}
export interface OverlayLayer extends Layer {
  enter(actors: readonly ActorView[]): void;
  open(): void;
  set(actor: string, now: { hp: number; max: number; ward: number; bodies: number; statuses: readonly StatusView[] }): void;
  float(actor: string, text: string, tone: string, strength: number): void;
  leave(actor: string): void;
  banner(text: string, side: 'warband' | 'enemy'): void;
  intents(list: readonly IntentView[]): void;
}
export interface TooltipLayer extends Layer { preview(preview: BattlePreview | null): void }
export interface AudioLayer extends Layer { play(cue: Cue, strength?: number): void }

/** A layer that was switched off: it accepts every call and does nothing. */
export function absent<L extends Layer>(): L {
  return new Proxy({}, { get: (_, name) => (name === 'then' || name === 'root' ? undefined : () => Promise.resolve()) }) as L;
}
