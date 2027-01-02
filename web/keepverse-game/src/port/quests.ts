import type { ContentId, Hex, HeroBrief } from './index.ts';

/** What people in the camp ask for, and what the player has given their word on. */
export interface QuestsView {
  hero: HeroBrief;
  day: number;
  quests: readonly QuestView[];
  /** Why there is nothing: nobody has seen the land yet, a word was broken, or nobody asks this week. */
  nothing: string | null;
  /** Somebody of ours is at the tents, where a word can be given and kept. */
  here: boolean;
  /** Days a contract takes. */
  takes: number;
  /** So many days nobody asks for anything when a word is broken. */
  shuns: number;
}

export interface QuestView {
  id: string;
  name: string;
  text: string;
  /** `fell`: so many of a creature have to fall on the land. `bring`: so many of a good, which are given away. `ward`: something foretold must not come. */
  asks: 'fell' | 'bring' | 'ward';
  /** The name of what it is about. */
  of: string;
  /** Where that was last heard of, and the middle of that part of the land. */
  place: string;
  at: Hex;
  have: number;
  need: number;
  /** Days until they stop waiting, counted from when it is promised. What was done in time counts also when it is told later. */
  left: number;
  /** `offered`: nobody has promised it. `ready`: it can be paid. `over`: it cannot be done any more, and can only be crossed off, which breaks the word. */
  state: 'offered' | 'open' | 'ready' | 'over';
  /** `joins`: these come along, and `kind` is a species; otherwise it is a good. */
  pay: { kind: ContentId; name: string; text: string; count: number; joins: boolean };
}

declare module './index.ts' {
  interface Views { quests: QuestsView }
  interface Commands {
    /** Gives one's word, at most three at a time. In the camp, or on the land at the tents; so is the other. */
    'quest.take': { give: { quest: string }; preview: null; result: QuestsView };
    /** Is paid for what is done, or crosses off what can be done no more. */
    'quest.close': { give: { quest: string }; preview: null; result: QuestsView };
  }
}
