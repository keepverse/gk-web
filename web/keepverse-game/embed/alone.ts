import { fixtureClient } from '#fixture';
import { remoteClient } from '#remote';
import type { Mount } from '#kit';

/** Mounts one screen in an empty page through the same contract a foreign host uses. `npm run dev` gives it the
 *  fixture, `npm run play` and the built files the server, on the save the browser session is playing.
 *  `?fixture` forces the fixture; `?off=vfx,hud` leaves layers out. */
export function alone(mount: Mount): void {
  const query = new URLSearchParams(location.search), here = document.querySelector<HTMLElement>('#here')!;
  const client = import.meta.env.MODE === 'fixture' || query.has('fixture') ? fixtureClient() : remoteClient();
  const unmount = mount(here, { client, settings: { off: query.get('off')?.split(',') ?? [] }, onEvent: event => console.info('the screen says', event) });
  Object.assign(window, { unmount });
}
