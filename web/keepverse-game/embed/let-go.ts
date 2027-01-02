import { fixtureClient } from '#fixture';
import { mountGame, places, type Game } from '../src/shell/index.ts';

// Opens every page there is, one after another, as often as asked, and counts what is still there when they are gone.
// `tools/let_go.py` opens it in a browser that collects garbage when told.

interface Left { contexts: number; sounds: number; roots: number; frames: number; listeners: number; pictures: number }
/** Run on its own, not from inside a function, whose own stack could seem to hold something. */
declare const gc: (how: { type: 'major'; execution: 'async' }) => Promise<void>;

const living = { contexts: [] as WeakRef<object>[], sounds: [] as WeakRef<AudioContext>[], roots: [] as WeakRef<object>[], sheets: [] as WeakRef<HTMLCanvasElement>[] };
let frames = 0, listeners = 0;

// ---- everything that could stay behind is noted where it is made
const open = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, kind: string, ...more: unknown[]) => RenderingContext | null, seen = new WeakSet<HTMLCanvasElement>();
HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...more: unknown[]) {
  const made = open.call(this, kind, ...more);
  if (made && !seen.has(this)) { seen.add(this); living.sheets.push(new WeakRef(this)); if (kind.startsWith('webgl')) living.contexts.push(new WeakRef(made)); }
  return made;
} as typeof HTMLCanvasElement.prototype.getContext;
const shade = Element.prototype.attachShadow;
Element.prototype.attachShadow = function (how) { const root = shade.call(this, how); living.roots.push(new WeakRef(root)); return root; };
globalThis.AudioContext = class extends AudioContext { constructor(...how: ConstructorParameters<typeof AudioContext>) { super(...how); living.sounds.push(new WeakRef(this)); } };
const soon = globalThis.requestAnimationFrame.bind(globalThis);
globalThis.requestAnimationFrame = run => { frames++; return soon(run); };
for (const far of [document, window]) {
  const add = far.addEventListener.bind(far) as typeof window.addEventListener, off = far.removeEventListener.bind(far) as typeof window.removeEventListener;
  far.addEventListener = (type: string, heard: EventListenerOrEventListenerObject, how?: boolean | AddEventListenerOptions) => { listeners++; const signal = typeof how === 'object' ? how.signal : undefined; signal?.addEventListener('abort', () => listeners--); add(type, heard, how); };
  far.removeEventListener = (type: string, heard: EventListenerOrEventListenerObject, how?: boolean | EventListenerOptions) => { listeners--; off(type, heard, how); };
}

const wait = (ms: number) => new Promise(done => setTimeout(done, ms)), still = <T extends object>(all: readonly WeakRef<T>[]) => all.map(r => r.deref()).filter(x => x !== undefined);
async function left(): Promise<Left> {
  // Collected until nothing more goes for a while: what a page promised itself may take a moment to end.
  const all = () => still(living.contexts).length + still(living.roots).length + still(living.sheets).length;
  for (let same = 0, before = -1; same < 8;) { await gc({ type: 'major', execution: 'async' }); await wait(60); const now = all(); same = now === before ? same + 1 : 0; before = now; }
  frames = 0;
  await wait(200);
  return { contexts: still(living.contexts).length, sounds: still(living.sounds).filter(c => c.state !== 'closed').length, roots: still(living.roots).length, frames, listeners, pictures: Math.round(still(living.sheets).reduce((sum, c) => sum + c.width * c.height * 4, 0) / 1e6) };
}

/** Walks through every page `rounds` times and back to the first one, then closes the book. */
async function walk(rounds: number): Promise<{ pages: string[]; after: Left[]; end: Left }> {
  const here = document.querySelector<HTMLElement>('#here')!, all = places(), after: Left[] = [], failed: string[] = [];
  const report = console.error; console.error = (...what) => { failed.push(what.map(String).join(' ')); report(...what); };
  let game: Game | null = mountGame(here, { client: fixtureClient(), start: 'camp', settings: { still: true, reducedMotion: true, quality: 'low' } });
  const settled = async () => {
    // One page is left and it has been drawn once, with the sound awake, as after a player's first press.
    for (let n = 0; n < 1200 && here.querySelectorAll(':scope > div > div > div').length !== 1; n++) await wait(50);
    await wait(700);
    const page = here.querySelector(':scope > div > div > div > div')?.shadowRoot?.querySelector('.kv');
    page?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }));
    dispatchEvent(new Event('keepverse:draw'));
    await wait(50);
  };
  await settled();
  for (let n = 0; n < rounds; n++) {
    for (const place of [...all.filter(p => p !== 'camp'), 'camp' as const]) { game!.go(place); await wait(50); await settled(); }
    after.push(await left());
  }
  game(); game = null; here.replaceChildren();
  const end = await left();
  if (failed.length) throw new Error(failed.join('\n'));
  return { pages: all, after, end };
}

Object.assign(globalThis, { walk });
