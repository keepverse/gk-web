import { Refused, type GameClient } from '#port';

/** So long the server may take, in milliseconds. Without an end a page would wait for ever for an answer that was lost. */
const PATIENCE = 20_000;

interface Answer { value: unknown; refusal: string | null; save: string | null }

/** The game on a server: each call of the port is one POST. The save being played is remembered here, so a
 *  reload of the page continues it. */
export function remoteClient(base = '/api/play', memory: Pick<Storage, 'getItem' | 'setItem'> = sessionStorage): GameClient {
  const key = 'keepverse.save';
  const call = async (verb: 'read' | 'preview' | 'send', ask: object): Promise<never> => {
    const save = memory.getItem(key);
    const response = await fetch(`${base}/${verb}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ save, give: null, ...ask }), signal: AbortSignal.timeout(PATIENCE) }).catch(() => { throw new Error('The game server does not answer.'); });
    if (!response.ok) throw new Error(`The game server answered ${response.status}.`);
    const answer = await response.json() as Answer;
    if (answer.refusal !== null) throw new Refused(answer.refusal);
    if (answer.save) memory.setItem(key, answer.save);
    return answer.value as never;
  };
  return {
    read: page => call('read', { page }),
    preview: (command: string, give: unknown, page?: string) => call('preview', { command, give, page }),
    send: (command, give) => call('send', { command, give }),
  };
}
