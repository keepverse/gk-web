import { defaultSettings, h, Synth, type Mount, type Settings, type Theme } from '#kit';
import type { GameClient, Place } from '#port';
import { turnPage } from './leaf.ts';

/** Every page of the book, loaded when it is first opened. Only the shell knows more than one screen. */
const pages: Record<Place, () => Promise<{ mount: Mount }>> = {
  title: () => import('#screens/title'), creation: () => import('#screens/creation'), camp: () => import('#screens/camp'), contracts: () => import('#screens/contracts'),
  battle: () => import('#screens/battle'), drop: () => import('#screens/drop'), hero: () => import('#screens/hero'), tree: () => import('#screens/tree'),
};

export interface GameOptions { client: GameClient; start?: Place; settings?: Partial<Settings>; theme?: Partial<Theme>; onPlace?: (place: Place) => void }

/** The whole game: shows one screen, listens where the player goes next and turns the page. */
export function mountGame(element: HTMLElement, { client, start = 'title', settings, theme, onPlace }: GameOptions): () => void {
  const all = { ...defaultSettings(), ...settings }, leave = new AbortController(), sound = new Synth(all.volume);
  const book = h('div', { style: 'position:relative;width:100%;height:100%;overflow:hidden;background:#100e20' });
  element.append(book);
  for (const gesture of ['pointerdown', 'keydown'] as const) book.addEventListener(gesture, () => sound.wake(), { signal: leave.signal });
  let now: { page: HTMLElement; unmount: () => void } | null = null, turning = false;

  const go = async (place: Place): Promise<void> => {
    if (turning || leave.signal.aborted) return;
    turning = true;
    const { mount } = await pages[place]();
    const old = now, page = h('div', { style: `position:absolute;inset:0;z-index:${old ? 1 : 2}` });
    if (old) old.page.style.zIndex = '2';
    book.append(page);
    const ready = new Promise<void>(done => {
      const unmount = mount(page, { client, settings: all, theme, onEvent: e => { if (e.type === 'go') void go(e.place); else done(); } });
      now = { page, unmount };
    });
    onPlace?.(place);
    if (old) {
      // A heavy page is drawn before it is uncovered, but nobody waits longer than a moment for it.
      await Promise.race([ready, new Promise(done => setTimeout(done, place === 'battle' ? 350 : 1500))]);
      sound.play('page');
      await turnPage(book, old.page, all.reducedMotion, leave.signal);
      old.unmount(); old.page.remove();
    }
    turning = false;
  };
  void go(start);
  return () => { leave.abort(); now?.unmount(); sound.sleep(); book.remove(); };
}
