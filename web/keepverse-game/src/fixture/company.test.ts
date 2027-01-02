import { expect, test } from 'vitest';
import { fixtureClient } from './index.ts';

test('a stack takes a name, and what one gives reaches all of it', async () => {
  const client = fixtureClient(), stack = (await client.read('companies')).companies[0]!.stack;
  expect((await client.send('company.name', { stack, name: ' The Wet Boots ' })).companies[0]).toMatchObject({ called: 'The Wet Boots', own: true });
  expect((await client.send('company.name', { stack, name: '' })).companies[0]!.own).toBe(false);
  const coats = async () => (await client.read('outfits')).stacks[0]!.places.find(p => p.id === 'coats')!;
  const on = await coats();
  expect(on.offers.find(o => o.id === on.on)!.works).toBe(false);
  await client.send('outfit.fill', { stack });
  expect((await coats()).offers.find(o => o.id === on.on)).toMatchObject({ works: true, needs: [] });
  await client.send('outfit.take', { stack, place: 'coats' });
  expect((await coats()).on).toBeNull();
});

test('a standard is raised, and a ready ribbon is sewn on once', async () => {
  const client = fixtureClient(), before = await client.read('standard');
  expect(before.name).toBeNull();
  const raised = await client.send('standard.raise', { pattern: before.patterns[0]!.id, who: 'hero', name: 'Old Boot' });
  expect(raised).toMatchObject({ name: 'Old Boot', bearer: 'hero', flies: true });
  const ready = raised.ribbons.find(r => r.ready)!;
  expect((await client.send('standard.sew', { ribbon: ready.id })).ribbons.find(r => r.id === ready.id)!.rank).toBe(ready.rank + 1);
  await expect(client.send('standard.sew', { ribbon: ready.id })).rejects.toThrow('deeds');
});
