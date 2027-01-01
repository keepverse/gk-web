import { figurePicture } from '#art';
import type { ActorView, ContentId } from '#port';

/** The figure an actor wears: its kind, and for a hero the weapon in hand, in the form the art registry reads. */
export const bodyOf = (a: Pick<ActorView, 'kind' | 'weapon'>): ContentId => (a.weapon ? `${a.kind}+${a.weapon}` : a.kind);
/** The drawing of an actor: a hero in everything it wears, anyone else as its kind. */
export const pictureOfBody = (a: ActorView): string => figurePicture({ kind: a.kind, weapon: a.weapon, worn: a.worn }, a.side);
export const standing = (a: ActorView): boolean => a.hp.now > 0;
