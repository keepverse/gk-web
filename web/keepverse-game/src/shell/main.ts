import { fixtureClient } from '#fixture';
import { remoteClient } from '#remote';
import type { Place } from '#port';
import { mountGame } from './index.ts';

// The only place that chooses who runs the rules.
const query = new URLSearchParams(location.search);
mountGame(document.querySelector<HTMLElement>('#game')!, {
  client: import.meta.env.MODE === 'fixture' || query.has('fixture') ? fixtureClient(query.has('living')) : remoteClient(),
  start: (query.get('page') ?? 'title') as Place,
  settings: { ...(query.has('still') ? { still: true, reducedMotion: true, music: 0, quality: query.get('still') === 'high' ? 'high' : 'low' } : query.has('calm') ? { reducedMotion: true } : {}), ...(query.has('text') ? { textScale: Number(query.get('text')) } : {}), off: query.get('off')?.split(',') ?? [] },
});
