import { defaultSettings, h, Music, onVolume, speaker, Synth, type Bed, type Mount, type Settings, type Theme } from '#kit';
import type { GameClient, Place } from '#port';
import { turnPage } from './leaf.ts';
import { ribbon } from './ribbon.ts';

/** Every page of the book, loaded when it is first opened. Only the shell knows more than one screen. */
const pages: Record<Place, () => Promise<{ mount: Mount }>> = {
  title: () => import('#screens/title'), creation: () => import('#screens/creation'), camp: () => import('#screens/camp'), contracts: () => import('#screens/contracts'),
  battle: () => import('#screens/battle'), drop: () => import('#screens/drop'), hero: () => import('#screens/hero'), tree: () => import('#screens/tree'),
};

/** Three beds of music: the cover, the camp with everything in it, and the fight. */
const bedOf = (place: Place): Bed => (place === 'battle' ? 'battle' : place === 'title' || place === 'creation' ? 'title' : 'camp');
/** Whether the player wants music is remembered on this machine, where the browser allows it. */
const wish = { key: 'keepverse.music', read: (): boolean => { try { return localStorage.getItem(wish.key) !== 'off'; } catch { return true; } }, write: (on: boolean): void => { try { localStorage.setItem(wish.key, on ? 'on' : 'off'); } catch { /* then it holds for this visit */ } } };

export interface GameOptions { client: GameClient; start?: Place; settings?: Partial<Settings>; theme?: Partial<Theme>; onPlace?: (place: Place) => void }

/** The whole game: shows one screen, listens where the player goes next and turns the page. */
export function mountGame(element: HTMLElement, { client, start = 'title', settings, theme, onPlace }: GameOptions): () => void {
  const all = { ...defaultSettings(), ...settings }, leave = new AbortController(), sound = new Synth(all.volume);
  const book = h('div', { style: 'position:relative;width:100%;height:100%;overflow:hidden;background:#100e20' });
  element.append(book);
  const music = new Music(sound, wish.read() ? all.music : 0);
  for (const gesture of ['pointerdown', 'keydown'] as const) book.addEventListener(gesture, () => { sound.wake(); music.wake(); }, { signal: leave.signal });
  // A screen that turns the sound off turns it off for the whole book, and for the pages after it.
  leave.signal.addEventListener('abort', onVolume(volume => { all.volume = volume; if (sound.volume !== volume) sound.volume = volume; }));
  let mark: ReturnType<typeof ribbon> | null = null;
  if (all.music > 0) {
    const made = (mark = ribbon(speaker(all.locale)('common.music'), music.on, on => { wish.write(on); music.level = on ? all.music : 0; }));
    book.append(made.root);
    // After a page turn nothing holds the focus, so the key is also heard when it belongs to nobody.
    document.addEventListener('keydown', e => {
      const path = e.composedPath(), at = path[0];
      if (at !== document.body && !path.includes(book)) return;
      if (e.key.toLowerCase() === 'm' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !(at instanceof HTMLInputElement || at instanceof HTMLTextAreaElement)) made.toggle();
    }, { signal: leave.signal });
  }
  let now: { page: HTMLElement; unmount: () => void } | null = null, turning = false;

  const go = async (place: Place): Promise<void> => {
    if (turning || leave.signal.aborted) return;
    turning = true;
    const { mount } = await pages[place]();
    const old = now, page = h('div', { style: `position:absolute;inset:0;z-index:${old ? 1 : 2}` });
    if (old) old.page.style.zIndex = '2';
    // The bookmark stays last, so a keyboard reaches the page first.
    book.insertBefore(page, mark?.root ?? null);
    const ready = new Promise<void>(done => {
      const unmount = mount(page, { client, settings: all, theme, onEvent: e => { if (e.type === 'go') void go(e.place); else done(); } });
      now = { page, unmount };
    });
    onPlace?.(place);
    music.play(bedOf(place));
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
  return () => { leave.abort(); now?.unmount(); music.stop(); sound.sleep(); book.remove(); };
}
