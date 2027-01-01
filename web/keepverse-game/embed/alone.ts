import { fixtureClient } from '#fixture';
import { remoteClient } from '#remote';
import type { Mount } from '#kit';

/** Mounts the screen named by `?page=` in an empty page, through the same contract a foreign host uses. `npm run dev` gives
 *  it the fixture, `npm run play` and the built files the server, on the save the browser session is playing.
 *  `?fixture` forces the fixture; `?off=vfx,hud` leaves layers out. */
const screens = import.meta.glob<{ mount: Mount }>('../src/screens/*/index.ts');
const query = new URLSearchParams(location.search), here = document.querySelector<HTMLElement>('#here')!;
const client = import.meta.env.MODE === 'fixture' || query.has('fixture') ? fixtureClient() : remoteClient();
const { mount } = await screens[`../src/screens/${query.get('page') ?? 'camp'}/index.ts`]!();
const still = query.has('still') ? { still: true, reducedMotion: true, music: 0, quality: 'low' as const } : {};
Object.assign(window, { unmount: mount(here, { client, settings: { off: query.get('off')?.split(',') ?? [], ...still }, onEvent: event => console.info('the screen says', event) }) });
