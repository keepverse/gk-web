import type { Cue } from '#kit';
import type { ActorView, BattleView, Choices, ContentId, IntentView, PileView, TurnView } from '#port';
import type { Layer } from '#stage';
import type { Vector3 } from 'three';

// What only a fight has beside the layers of any board. Only the director and the screen hold them all.
export interface WorldLayer extends Layer { open(): Promise<unknown> }
export interface HudLayer extends Layer {
  show(view: BattleView): void;
  turn(order: readonly TurnView[], round: number): void;
  /** The hand of the one who chooses; null while others act, and then it is out of sight. `kept` names what was pressed
   *  while something was still being shown, and will be done next. */
  choose(choices: Choices | null, chosen: ContentId | null, spent: boolean, kept: readonly string[]): void;
  /** Says why a skill cannot be used. */
  refuse(skill: ContentId): void;
  inspect(actor: ActorView | null): void;
  /** All decide for themselves, and the player only watches. */
  loose(on: boolean): void;
  end(result: 'won' | 'lost'): void;
  pace(speed: number, watching: boolean): void;
  /** The pointer is here: whatever lies over the field at this place steps aside. */
  clear(x: number, y: number): void;
}
/** Packs on the ground, each under the name of whoever bore it. Over an enemy who has one on its back stands in how many turns it is gone. */
export interface PileLayer extends Layer {
  /** Everything there is now; only what lies on the ground is drawn. */
  show(piles: readonly PileView[]): void;
  has(owner: string): boolean;
  /** Where one lies, a little above the page. */
  where(owner: string): Vector3;
  /** One more comes down, from a back. */
  fall(pile: PileView, from: Vector3): Promise<unknown>;
  /** Somebody takes it, and it goes to this place. */
  lift(owner: string, to: Vector3): Promise<unknown>;
  /** What others mean to do to them. */
  threaten(intents: readonly IntentView[]): void;
}
export interface AudioLayer extends Layer { play(cue: Cue, strength?: number): void }
