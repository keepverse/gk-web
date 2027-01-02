import { defaultSettings, h, hold, motion, Music, onVolume, speaker, Synth, type Bed, type Leaf, type Mount, type Settings, type Theme } from '#kit';
import type { GameClient, Place } from '#port';
import { sheetOfBook, turnPage } from './leaf.ts';
import { Navigator } from './navigator.ts';
import { ribbon } from './ribbon.ts';

/** Every folder of `screens` is a page of the book, loaded when it is first opened. */
const pages: ReadonlyMap<Place, () => Promise<{ mount: Mount }>> = new Map(Object.entries(import.meta.glob<{ mount: Mount }>('../screens/*/index.ts')).map(([path, load]) => [path.split('/').at(-2) as Place, load]));
/** The name of every page there is. */
export const places = (): Place[] => [...pages.keys()];
const beds: Record<Leaf, Bed> = { cover: 'title', camp: 'camp', land: 'battle' };
/** Whether the player wants music is remembered on this machine, where the browser allows it. */
const wish = { key: 'keepverse.music', read: (): boolean => { try { return localStorage.getItem(wish.key) !== 'off'; } catch { return true; } }, write: (on: boolean): void => { try { localStorage.setItem(wish.key, on ? 'on' : 'off'); } catch { /* then it holds for this visit */ } } };

export interface GameOptions { client: GameClient; start?: Place; settings?: Partial<Settings>; theme?: Partial<Theme>; onPlace?: (place: Place) => void }

/** Call it to take the game out again. */
export interface Game { (): void; /** Turns to a page, as if the player had gone there. */ go(place: Place): void }

/** The whole game: shows one screen, listens where the player goes next and turns the page. */
export function mountGame(element: HTMLElement, { client, start = 'title', settings, theme, onPlace }: GameOptions): Game {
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
  /** Lies over the book while a page turns: a press counts only for the page it was aimed at. */
  const shield = h('div', { style: 'position:absolute;inset:0;z-index:4' });
  for (const key of ['keydown', 'keyup'] as const) book.addEventListener(key, e => { if (shield.isConnected && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); e.stopPropagation(); } }, { capture: true, signal: leave.signal });
  /** Lays a page and says when it is ready. It stands apart from the turning, so that what a page is told to call never
   *  holds the page before it: else every page would keep the last one, and that one its own, back to the first. */
  const lay = (mount: Mount, of: string | undefined, screen: HTMLElement, ask: (place: Place) => void): { ready: Promise<void>; unmount: () => void } => {
    let unmount = () => {};
    const ready = new Promise<void>(done => { unmount = mount(screen, { client, of, settings: all, theme, onEvent: e => { if (e.type === 'go') ask(e.place); else done(); } }); });
    return { ready, unmount };
  };
  const nav: Navigator<Place, Page> = new Navigator<Place, Page>({
    open: async (place, ask, old) => {
      // What never stops moving on the old page would take the time the new one needs.
      if (old) { hold(old.screen); book.append(shield); }
      const [name, of] = place.split('/') as [Place, string | undefined], load = pages.get(name);
      if (!load) throw new Error(`There is no screen for '${place}'.`);
      const { mount } = await load(), { page, screen } = sheetOfBook();
      page.style.zIndex = old ? '1' : '2';
      // The bookmark stays last, so a keyboard reaches the page first.
      book.insertBefore(page, mark?.root ?? null);
      const { ready, unmount } = lay(mount, of, screen, ask);
      onPlace?.(place);
      music.play(beds[mount.leaf]);
      // A heavy page is drawn before it is uncovered, but nobody waits long for it: it has a cover of its own.
      if (old) await Promise.race([ready, new Promise(done => setTimeout(done, near(old, mount) ? 900 : 2600))]);
      return { place, leaf: mount.leaf, page, screen, unmount };
    },
    turn: async (old, fresh) => {
      if (!old) return;
      old.page.style.zIndex = '2';
      hold(old.screen, true);
      sound.play('page');
      await turnPage(book, old.page, near(old, fresh) ? motion.pageFlick : motion.pageTurn, all.reducedMotion, leave.signal);
      fresh.page.style.zIndex = '2';
      shield.remove();
    },
    close: leaf => { leaf.unmount(); leaf.page.remove(); },
    failed: (why, again) => {
      shield.remove();
      console.error(why);
      const say = speaker(all.locale), note = h('div', { role: 'alert', style: 'position:absolute;left:50%;top:12%;z-index:5;translate:-50% 0;padding:14px 22px;background:#1b1830;color:#ffe08a;font:600 18px/1.3 "Alegreya Sans",sans-serif;text-align:center' },
        say('common.failed', { why: why instanceof Error ? why.message : String(why) }), h('button', { type: 'button', style: 'display:block;margin:10px auto 0;padding:6px 16px;font:inherit', onclick: () => { note.remove(); again(); } }, say('common.retry')));
      book.append(note);
      setTimeout(() => note.remove(), 9000);
    },
  });
  nav.go(start);
  return Object.assign(() => { leave.abort(); nav.close(); music.stop(); sound.sleep(); book.remove(); }, { go: (place: Place) => nav.go(place) });
}

interface Page { place: Place; leaf: Leaf; page: HTMLElement; screen: HTMLElement; unmount: () => void }
/** Between the pages of the camp the player goes back and forth, so the leaf only flicks. */
const near = (a: { leaf: Leaf }, b: { leaf: Leaf }): boolean => a.leaf === 'camp' && b.leaf === 'camp';
