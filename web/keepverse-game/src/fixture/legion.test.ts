import { expect, test } from 'vitest';
import { fixtureClient } from './index.ts';
import { legion as recorded } from './pages.ts';

test('the toy legion is the recorded one until something is done, and a preview does nothing', async () => {
  const client = fixtureClient(), before = await client.read('legion');
  expect(before).toEqual(recorded);
  const more = await client.preview('legion.accept', { bodies: recorded.after!.yielded!.bodies });
  expect(more.stacks.length).toBe(before.stacks.length + 1);
  expect(await client.read('legion')).toEqual(recorded);
});

test('nobody is lost or found by arranging them', async () => {
  const client = fixtureClient(), view = await client.read('legion'), count = (v: typeof view) => [...v.stacks, ...v.others.flatMap(l => l.stacks)].reduce((n, s) => n + s.bodies, 0), all = count(view), first = view.stacks[0]!;
  expect(count(await client.send('legion.split', { stack: first.id, bodies: 5 }))).toBe(all);
  const apart = (await client.read('legion')).stacks.at(-1)!;
  expect(apart.bodies).toBe(5);
  expect(count(await client.send('legion.send', { stack: apart.id, bodies: 2, legion: 'new' }))).toBe(all);
  const split = await client.read('legion'), gone = split.others.at(-1)!;
  expect(count(await client.send('legion.send', { stack: gone.stacks[0]!.id, bodies: 2, legion: null }))).toBe(all);
  await client.send('legion.join', { stack: apart.id, into: first.id }).catch(() => undefined);
  const back = await client.send('legion.order', { stacks: [...(await client.read('legion')).stacks].reverse().map(s => s.id) });
  expect(count(back)).toBe(all);
  await expect(client.send('legion.join', { stack: back.stacks[0]!.id, into: back.stacks[1]!.id })).rejects.toThrow('do not fight as');
});
