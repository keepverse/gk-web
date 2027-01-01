import type { Cue } from '#kit';
import type { ActorView, BattleView, Choices, ContentId, TurnView } from '#port';
import type { Layer } from '#stage';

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
  end(result: 'won' | 'lost'): void;
  pace(speed: number, watching: boolean): void;
  /** The pointer is here: whatever lies over the field at this place steps aside. */
  clear(x: number, y: number): void;
}
export interface AudioLayer extends Layer { play(cue: Cue, strength?: number): void }
