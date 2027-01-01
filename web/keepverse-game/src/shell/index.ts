import { defaultSettings, h, hold, motion, Music, onVolume, speaker, Synth, type Bed, type Mount, type Settings, type Theme } from '#kit';
import type { GameClient, Place } from '#port';
import { sheetOfBook, turnPage } from './leaf.ts';
import { Navigator } from './navigator.ts';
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
  const nav: Navigator<Place, Page> = new Navigator<Place, Page>({
    open: async (place, ask, old) => {
      // What never stops moving on the old page would take the time the new one needs.
      if (old) hold(old.screen);
      const { mount } = await pages[place](), { page, screen } = sheetOfBook();
      page.style.zIndex = old ? '1' : '2';
      // The bookmark stays last, so a keyboard reaches the page first.
      book.insertBefore(page, mark?.root ?? null);
      let unmount = () => {};
      const ready = new Promise<void>(done => { unmount = mount(screen, { client, settings: all, theme, onEvent: e => { if (e.type === 'go') ask(e.place); else done(); } }); });
      onPlace?.(place);
      music.play(bedOf(place));
      // A heavy page is drawn before it is uncovered, but nobody waits long for it: it has a cover of its own.
      if (old) await Promise.race([ready, new Promise(done => setTimeout(done, near(old.place, place) ? 900 : 2600))]);
      return { place, page, screen, unmount };
    },
    turn: async (old, fresh) => {
      if (!old) return;
      old.page.style.zIndex = '2';
      hold(old.screen, true);
      sound.play('page');
      await turnPage(book, old.page, near(old.place, fresh.place) ? motion.pageFlick : motion.pageTurn, all.reducedMotion, leave.signal);
      fresh.page.style.zIndex = '2';
    },
    close: leaf => { leaf.unmount(); leaf.page.remove(); },
    failed: (why, again) => {
      console.error(why);
      const say = speaker(all.locale), note = h('div', { role: 'alert', style: 'position:absolute;left:50%;top:12%;z-index:5;translate:-50% 0;padding:14px 22px;background:#1b1830;color:#ffe08a;font:600 18px/1.3 "Alegreya Sans",sans-serif;text-align:center' },
        say('common.failed', { why: why instanceof Error ? why.message : String(why) }), h('button', { type: 'button', style: 'display:block;margin:10px auto 0;padding:6px 16px;font:inherit', onclick: () => { note.remove(); again(); } }, say('common.retry')));
      book.append(note);
      setTimeout(() => note.remove(), 9000);
    },
  });
  nav.go(start);
  return () => { leave.abort(); nav.close(); music.stop(); sound.sleep(); book.remove(); };
}

interface Page { place: Place; page: HTMLElement; screen: HTMLElement; unmount: () => void }
/** The pages of the evening in camp. Between them the player goes back and forth, so the leaf only flicks. */
const evening: ReadonlySet<Place> = new Set(['camp', 'hero', 'tree', 'contracts']);
const near = (a: Place, b: Place): boolean => evening.has(a) && evening.has(b);
