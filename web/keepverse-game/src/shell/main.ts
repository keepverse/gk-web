import { fixtureClient } from '#fixture';
import type { Place } from '#port';
import { mountGame } from './index.ts';

// The only place that chooses who runs the rules. A server adapter is one more function that returns a GameClient.
const query = new URLSearchParams(location.search);
mountGame(document.querySelector<HTMLElement>('#game')!, {
  client: fixtureClient(),
  start: (query.get('page') ?? 'title') as Place,
  settings: { ...(query.has('calm') ? { reducedMotion: true } : {}), ...(query.has('text') ? { textScale: Number(query.get('text')) } : {}), off: query.get('off')?.split(',') ?? [] },
});
