import type { GameClient, Place } from '#port';
import { Synth } from './audio.ts';
import base from './base.css?inline';
import changes from './changes.css?inline';
import { h } from './dom.ts';
import { loadFonts } from './fonts.ts';
import { speaker, type Say } from './locale.ts';
import { grainUrl } from './paper.ts';
import { defaultSettings, type Settings } from './settings.ts';
import { colour, cssVars, type Theme } from './tokens.ts';

/** What a screen tells its host. It never moves the player itself. */
export type ScreenEvent =
  | { type: 'go'; place: Place }
  | { type: 'ready' }
  | { type: 'failed'; why: string };

export interface MountOptions {
  client: GameClient;
  /** Whom the page is about, where it can be about several: what follows the `/` in a place. */
  of?: string | undefined;
  onEvent?: ((event: ScreenEvent) => void) | undefined;
  theme?: Partial<Theme> | undefined;
  settings?: Partial<Settings> | undefined;
}

/** What a page is to the book: its cover, a page of the camp, or a land opened across both pages. It chooses the music,
 *  and between pages of the camp the leaf only flicks. */
export type Leaf = 'cover' | 'camp' | 'land';

/** The whole contract between a screen and any page: put it in an element, call the result to take it out. */
export interface Mount { (element: HTMLElement, options: MountOptions): () => void; readonly leaf: Leaf }

export interface ScreenContext {
  /** Inside a shadow root, so host styles and screen styles never touch. */
  root: HTMLElement;
  client: GameClient;
  /** Whom it is about; null for the one it is about by itself. */
  of: string | null;
  emit: (event: ScreenEvent) => void;
  theme: Theme;
  settings: Settings;
  say: Say;
  sound: Synth;
  /** Aborted on unmount. Hand it to listeners; register other cleaning with `onLeave`. */
  signal: AbortSignal;
  onLeave: (clean: () => void) => void;
}

export function defineScreen(css: string, run: (screen: ScreenContext) => void | Promise<void>, leaf: Leaf = 'camp'): Mount {
  const mount = (element: HTMLElement, options: MountOptions) => {
    const settings: Settings = { ...defaultSettings(), ...options.settings };
    const theme: Theme = { ...colour, ...options.theme };
    const say = speaker(settings.locale);
    const host = h('div', { style: 'width:100%;height:100%' });
    const shade = host.attachShadow({ mode: 'open' });
    const style = h('style', null, base, changes, css);
    element.append(host);

    let leave: AbortController;
    const open = () => {
      leave = new AbortController();
      const { signal } = leave;
      const root = h('div', { class: `kv${settings.reducedMotion ? ' calm' : ''}`, lang: settings.locale, style: `${cssVars(theme)};--grain:url(${grainUrl()});--text-scale:${settings.textScale}` });
      shade.replaceChildren(style, root);
      const sound = new Synth(settings.volume);
      for (const gesture of ['pointerdown', 'keydown'] as const) root.addEventListener(gesture, () => sound.wake(), { signal });
      signal.addEventListener('abort', () => sound.sleep());
      const emit = (event: ScreenEvent) => { if (!signal.aborted) options.onEvent?.(event); };
      const fail = (error: unknown) => {
        if (signal.aborted) return;
        console.error(error);
        const why = error instanceof Error ? error.message : String(error);
        emit({ type: 'failed', why });
        root.append(h('div', { class: 'stuck', role: 'alert' }, h('h2', null, say('common.failed', { why })),
          h('button', { onclick: () => { leave.abort(); open(); } }, say('common.retry'))));
      };
      void loadFonts().then(() => signal.aborted ? undefined : run({
        root, client: options.client, of: options.of ?? null, emit, theme, settings, say, sound, signal,
        onLeave: clean => signal.addEventListener('abort', clean),
      })).then(() => emit({ type: 'ready' })).catch(fail);
    };
    open();
    // Whoever keeps this function after it was called keeps nothing of the screen.
    return () => { leave.abort(); host.remove(); shade.replaceChildren(); leave = new AbortController(); };
  };
  return Object.assign(mount, { leaf });
}

/** Holds a mounted screen for its last moments: nothing in it moves while the next page is laid, and nothing in it is
 *  painted again while its own page is `turned`. Small movements that never end would take the time the next page needs. */
export function hold(element: HTMLElement, turned = false): void { element.firstElementChild?.shadowRoot?.querySelector('.kv')?.classList.add(turned ? 'turned' : 'held-still'); }

/** The same screen as a custom element. Set `client` from code; events arrive as `keepverse` events. */
export function defineElement(tag: string, mount: Mount): void {
  if (customElements.get(tag)) return;
  customElements.define(tag, class extends HTMLElement {
    #options: Partial<MountOptions> = {};
    #unmount: (() => void) | null = null;
    get client(): GameClient | undefined { return this.#options.client; }
    set client(value: GameClient | undefined) { this.#options = { ...this.#options, client: value }; this.#refresh(); }
    set of(value: string | undefined) { this.#options = { ...this.#options, of: value }; this.#refresh(); }
    set theme(value: Partial<Theme>) { this.#options = { ...this.#options, theme: value }; this.#refresh(); }
    set settings(value: Partial<Settings>) { this.#options = { ...this.#options, settings: value }; this.#refresh(); }
    connectedCallback() { if (!this.style.display) this.style.display = 'block'; this.#refresh(); }
    disconnectedCallback() { this.#unmount?.(); this.#unmount = null; }
    #refresh() {
      this.#unmount?.();
      this.#unmount = null;
      const { client } = this.#options;
      if (!client || !this.isConnected) return;
      this.#unmount = mount(this, { ...this.#options, client, onEvent: detail => this.dispatchEvent(new CustomEvent('keepverse', { detail, bubbles: true, composed: true })) });
    }
  });
}
