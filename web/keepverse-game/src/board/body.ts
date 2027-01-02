import { figurePicture, heldBy } from '#art';
import type { ActorView, ContentId } from '#port';

/** The figure of an actor: its kind, and for one with gear the weapon in hand, in the form the art registry reads. */
export const bodyOf = (a: Pick<ActorView, 'kind' | 'weapon' | 'worn'>): ContentId => heldBy(a);
/** The drawing of an actor: in everything it wears, or as its kind. */
export const pictureOfBody = (a: Pick<ActorView, 'kind' | 'weapon' | 'worn' | 'side'>): string => figurePicture(a, a.side);
/** Which place in the player's line it came from: two stacks of one kind are told apart by it. Null for anyone else. */
export const placeOf = (a: ActorView): number | null => (a.side === 'warband' && a.rank === 'troop' ? Number(/-(\d+)$/.exec(a.id)?.[1] ?? 1) : null);
export const standing = (a: ActorView): boolean => a.hp.now > 0;
