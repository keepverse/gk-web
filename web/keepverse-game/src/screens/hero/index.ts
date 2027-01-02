import { attributeArtOf, blot, dressedParts, iconOf, itemImage, nodeIconOf, isPictured, numberIconOf, type Outfit, portraitOf, puff, satchel, soul, star } from '#art';
import { bandCss, poolBars } from '#band';
import { changeLine, type Cue, defineScreen, elementOf, groupChanges, grouped, h, type Need, needPips, rim, sheet, svg, waiting } from '#kit';
import type { ChangeView, GiftView, HeroView, ItemSlot, ItemView, NumberView, Place, SkillView } from '#port';
import { Stage, Vfx } from '#stage';
import css from './hero.css?inline';
import { Scene } from './scene.ts';

const lock = '<svg viewBox="0 0 32 36"><path d="M7 15C4 -3 28 -3 25 15L30 16L29 35L3 35L2 16ZM11 15L21 15C22 4 10 4 11 15Z" fill="currentColor" fill-rule="evenodd"/></svg>';
const slots: readonly ItemSlot[] = ['Weapon', 'Armour', 'Charm'];

/** What the pointer or the focus is on. */
type Aim = { on: 'slot'; slot: ItemSlot } | { on: 'bag'; item: string } | { on: 'attribute'; id: string } | { on: 'skill'; id: string } | { on: 'number'; id: string };
const keyOf = (a: Aim): string => `${a.on}:${a.on === 'slot' ? a.slot : a.on === 'bag' ? a.item : a.id}`;
const ofKey = (key: string): Aim => { const cut = key.indexOf(':'), on = key.slice(0, cut), id = key.slice(cut + 1); return on === 'slot' ? { on, slot: id as ItemSlot } : on === 'bag' ? { on, item: id } : { on: on as 'skill', id }; };

/** One page where a build is made, the hero's or anybody else's: they wear it, the seals and skills answer, the slip below tells why. */
export const mount = defineScreen(`${bandCss}\n${css}`, async ({ root, client, of, emit, settings, say, sound, signal, onLeave }) => {
  const cover = h('div', { class: 'cover' }, h('h2', null, say('common.loading'))), scene = h('div', { class: 'scene' });
  root.append(scene, cover);
  const optional = <T>(read: Promise<T>) => read.catch(() => null);
  /** Everything here is asked about one person; the hero needs not be named. */
  const other = of && of !== 'hero' ? of : null, about = other ? { who: other } : {}, placeOf = (id: string): Place => (id === 'hero' ? 'hero' : `hero/${id}`);
  /** The first stack they lead shows what their gifts do for a stack. */
  const firstTroop = async () => { if (!other) return (await optional(client.read('camp')))?.troops[0] ?? null; const legion = await optional(client.read('legion')), id = legion?.leaders.find(l => l.id === other)?.leads[0]; return legion?.stacks.find(s => s.id === id) ?? null; };
  const [first, theirs, tree, people] = await Promise.all([client.read(placeOf(of ?? 'hero') as 'hero'), firstTroop(), optional(client.read(other ? `tree/${other}` : 'tree')), optional(client.read('people'))]);
  if (signal.aborted) return;
  let view: HeroView = first, troop = theirs, busy = true;
  const isOf = (n: NumberView, s: SkillView) => n.of === s.id, isTroop = (n: NumberView) => n.of !== null && !view.skills.some(s => s.id === n.of);
  const damageOf = (s: SkillView) => view.numbers.find(n => !isTroop(n) && isOf(n, s));
  const itemOf = (a: Aim): ItemView | null => a.on === 'slot' ? view.worn[a.slot] : a.on === 'bag' ? view.bag.find(b => b.id === a.item) ?? null : null;
  const start = view.skills.find(damageOf);
  let pinned: Aim = start ? { on: 'skill', id: start.id } : { on: 'number', id: view.numbers[0]?.id ?? '' }, aimed: Aim | null = null;

  // ---- small pictures
  const disc = (ink: string, content: Node, extra = '') => h('i', { class: `disc ${extra}`, style: `--el:${ink}` }, content);
  const face = (kind: string) => h('img', { src: portraitOf(kind, 'warband'), alt: '' });
  const skillDisc = (s: SkillView) => disc(elementOf(s.tags).ink, svg(iconOf(s.id, s.tags)));
  const thing = (i: ItemView, className = '') => h('img', { class: className, src: itemImage(i, i.rarity), alt: '' });
  const attributeDisc = (id: string) => { const art = attributeArtOf(id); return disc(art.ink, svg(art.icon)); };
  /** Who gave a gift, as a picture. */
  const giver = (g: GiftView): HTMLElement => {
    if (view.attributes.some(a => a.id === g.from)) return attributeDisc(g.from);
    const worn = slots.map(s => view.worn[s]).find(i => i?.gifts.some(x => x.from === g.from));
    if (worn) return h('i', { class: `disc gear ${worn.rarity}` }, thing(worn));
    const node = tree?.nodes.find(n => n.id === g.from);
    if (node) return disc(attributeArtOf(node.arm).ink, svg(nodeIconOf(node.id)));
    return disc('#1b8577', face(troop && g.from === troop.kind ? troop.kind : view.hero.species));
  };
  const needs = (list: readonly Need[], short = true) => list.map(n => needPips(n, attributeArtOf(n.score), short ? say('common.short', { n: n.minimum - n.have }) : null));
  const scoreOf = (id: string) => view.attributes.find(a => a.id === id)?.score ?? 0;
  const skillNeeds = (s: HeroView['skills'][number]): Need[] => s.missing.map(n => ({ score: n.score, minimum: n.minimum, have: scoreOf(n.score) }));
  const value = (n: NumberView) => h('span', { class: 'val', 'data-n': n.name }, h('b', null, n.value), h('em', null));

  // ---- the page
  const worn = h('section', { class: 'worn', 'aria-label': say('hero.worn') }), bag = h('div', { class: 'bag-row', role: 'group', 'aria-label': say('hero.bag') }), vitals = h('div', { class: 'vitals', role: 'group', 'aria-label': say('hero.numbers') });
  const crew = h('div', { class: 'crew' }), seals = h('div', { class: 'seals', role: 'group', 'aria-label': say('hero.attributes') }), points = h('p', { class: 'points', role: 'status' }), skills = h('ul', { class: 'skills', 'aria-label': say('hero.skills') }), slip = h('section', { class: 'slip', 'aria-live': 'polite' });
  const way = (text: string, place: Place, quiet: boolean, count = 0) => { const b = sheet({ tag: 'button', seed: text.length + 4, corner: 9, className: `act${quiet ? ' quiet' : ''}` }, text, count ? h('span', { class: 'count' }, count) : null); b.addEventListener('click', () => { sound.play('select'); emit({ type: 'go', place }); }); return b; };
  const ways = h('nav', { class: 'ways' }), near = h('section', { class: 'near', 'aria-label': say('hero.near') });
  const name = h('header', { class: 'name' }, h('i', { style: `clip-path:${rim(44, 'torn')}` }), h('div', null, h('h1', null, view.hero.name), h('div', { class: 'xp' }, h('b', { style: `width:${view.hero.xpToNext ? Math.min(100, (view.hero.xp / view.hero.xpToNext) * 100) : 100}%` }), h('span', null, say('common.level', { n: view.hero.level })))));
  // From one to the next, as they stand on the page of all people.
  const order = [...(people ?? [])].sort((a, b) => Number(b.marches) - Number(a.marches)), here = order.findIndex(p => p.id === (other ?? 'hero'));
  if (order.length > 1) name.append(h('nav', { class: 'others' }, ...([[-1, 'mark.left'], [1, 'mark.right']] as const).map(([by, icon]) => { const p = order[(here + by + order.length) % order.length]!; return h('button', { type: 'button', 'aria-label': p.name, title: p.name, onclick: () => { sound.play('rustle'); emit({ type: 'go', place: placeOf(p.id) }); } }, svg(iconOf(icon))); })));
  const page = h('div', { class: 'leafpage' }, h('i', { class: 'leaf-under', style: `clip-path:${rim(81, 'torn')}` }), h('i', { class: 'leaf-face', style: `clip-path:${rim(80, 'torn')}` }), h('div', { class: 'leaf-on' }, points, seals, skills, slip, near, ways));
  root.append(name, worn, vitals, crew, h('section', { class: 'bag' }, svg(satchel(false), 'bag-back'), bag, svg(satchel(true), 'bag-front')), page);

  /** Anything above the one point everybody starts with can be taken back. */
  const spent = () => view.attributes.some(a => a.score > 1), reset = h('button', { class: 'reset', type: 'button' });
  /** Beginning anew is free once, and dearer each time after it. */
  const priced = () => reset.replaceChildren(say('hero.reset'), ...(view.againPrice ? [svg(soul()), h('b', null, grouped(view.againPrice))] : []));
  reset.addEventListener('click', () => void again(() => client.send('attribute.reset', other ? about : null), 'rustle'));

  /** Learned skills take a place to go along. What one is born with, or gear teaches, takes none; what stays at home is kept. */
  const takes = (s: HeroView['skills'][number]) => s.places && s.open, along = () => view.skills.filter(s => takes(s) && s.carried), rank = (s: HeroView['skills'][number]) => (!s.open ? 3 : !s.places ? 0 : s.carried ? 1 : 2);
  const carry = (id: string) => { const now = along().map(s => s.id), goes = !now.includes(id); void again(() => client.send('skills.carry', { skills: goes ? [...now, id] : now.filter(x => x !== id), ...about }), goes ? 'deal' : 'rustle'); };

  /** What waits for the fewest points: the reason to spend the next one. */
  const reach = (): HTMLElement[] => {
    const short = (list: readonly Need[]) => list.reduce((sum, n) => sum + Math.max(0, n.minimum - n.have), 0);
    const all = [...view.skills.filter(s => !s.open).map(s => ({ picture: skillDisc(s), name: s.name, text: s.text, needs: skillNeeds(s), key: `skill:${s.id}` })),
      ...view.locked.map(g => ({ picture: giver(g), name: g.source, text: g.text, needs: g.needs.map(n => ({ score: n.score, minimum: n.minimum, have: scoreOf(n.score) })), key: '' }))].sort((a, b) => short(a.needs) - short(b.needs)).slice(0, 3);
    return all.length ? [h('h3', null, say('hero.near')), h('ul', null, ...all.map(x => h('li', null, x.picture, h('div', null, h('b', null, x.name), h('span', null, x.text), h('div', { class: 'near-needs' }, ...needs(x.needs.filter(n => n.have < n.minimum)))))))] : [];
  };

  const draw = () => {
    const held = (root.getRootNode() as ShadowRoot).activeElement?.getAttribute('data-key');
    worn.replaceChildren(...slots.map((slot, i) => {
      const item = view.worn[slot], shut = item ? waiting(item.gifts, view.attributes) : [];
      return h('div', { class: 'hung', style: `--i:${i}` }, h('button', { class: `tag ${item?.rarity ?? 'none'}`, type: 'button', 'data-key': `slot:${slot}`, 'aria-label': item ? `${say(`hero.${slot}`)}: ${item.name}` : `${say(`hero.${slot}`)}: ${say('hero.empty')}` },
        h('i', { class: 'tag-back', style: `clip-path:${rim(i + 21, 'cut', 14)}` }), h('i', { class: 'tag-face', style: `clip-path:${rim(i + 11, 'cut', 12)}` }), item ? thing(item, 'tag-thing') : h('span', { class: 'tag-empty' }, svg(iconOf(slot === 'Weapon' ? 'skill.strike' : slot === 'Armour' ? 'skill.stone-oath' : 'skill.red-thread'))),
        h('span', { class: 'tag-name' }, item?.name ?? say(`hero.${slot}`)), shut.length ? h('span', { class: 'tag-lock' }, svg(lock), ...needs(shut[0]!.needs, false)) : null));
    }));
    bag.replaceChildren(...[...view.bag].reverse().map((item, i) => h('button', { class: `loose ${item.rarity}`, type: 'button', style: `--i:${i}`, 'data-key': `bag:${item.id}`, 'aria-label': item.name }, thing(item), item.gifts.some(g => g.needs.some(n => !n.met)) ? svg(lock, 'loose-lock') : null)), ...(view.bag.length ? [] : [h('p', null, say('hero.bagEmpty'))]));
    const own = view.numbers.filter(n => !isTroop(n) && !view.skills.some(s => isOf(n, s))), theirs = troop ? view.numbers.filter(isTroop) : [];
    const sign = (n: NumberView, title: string) => h('button', { class: `vital${/\/(load|slots)$/.test(n.id) ? ' named' : ''}`, type: 'button', 'data-key': `number:${n.id}`, title }, svg(numberIconOf(n.id)), value(n), h('small', null, title));
    // Those without a picture of their own stand behind one sign, and the slip tells them.
    const rest = (list: readonly NumberView[], key: string) => { const n = list.filter(x => !isPictured(x.id)).length; return n ? h('button', { class: 'vital more', type: 'button', 'data-key': `number:${key}`, title: say('hero.more', { n }) }, h('b', null, `+${n}`), h('small', null, say('hero.moreShort'))) : ''; };
    // What they have left of what they spend stands with their health.
    vitals.replaceChildren(...own.filter(n => isPictured(n.id)).map(n => sign(n, n.name)), h('div', { class: 'spent-of' }, view.pools.length ? poolBars(view.pools, say) : '', rest(own, 'more')));
    crew.hidden = !theirs.length;
    crew.replaceChildren(...(theirs.length ? [troop ? h('i', { class: 'disc', style: '--el:#1b8577' }, face(troop.kind)) : '', ...theirs.filter(n => isPictured(n.id)).map(n => sign(n, n.name.slice(n.name.indexOf(': ') + 2))), rest(theirs, 'troop/more')] : []));
    points.replaceChildren(h('span', null, view.hero.points ? say(view.hero.points === 1 ? 'hero.point' : 'hero.points', { n: view.hero.points }) : ''), ...(spent() ? [reset] : []));
    points.classList.toggle('still', !view.hero.points);
    seals.classList.toggle('dozen', view.attributes.length > 6);
    seals.replaceChildren(...view.attributes.map(a => {
      // What one more step, or a few, would open: the reason to branch out.
      const ahead = [...view.skills.filter(s => !s.open).flatMap(s => skillNeeds(s).filter(n => n.score === a.id && n.minimum > a.score).map(n => ({ at: n.minimum, picture: skillDisc(s), key: s.id }))),
        ...view.locked.flatMap(g => g.needs.filter(n => !n.met && n.score === a.id).map(n => ({ at: n.minimum, picture: giver(g), key: `${g.from} ${n.minimum}` })))]
        .sort((x, y) => x.at - y.at).filter((x, i, all) => all.findIndex(y => y.key === x.key) === i).slice(0, 3);
      const can = view.hero.points > 0;
      return h('button', { class: `seal${can ? ' can' : ''}`, type: 'button', 'data-key': `attribute:${a.id}`, style: `--at:${attributeArtOf(a.id).ink}`, 'aria-label': `${a.name} ${a.score}. ${a.gives}` },
        h('span', { class: 'wax' }, h('i', null), svg(attributeArtOf(a.id).icon), can ? h('span', { class: 'plus' }, '+') : null), h('b', { class: 'score' }, a.score), h('span', { class: 'seal-name' }, a.name), h('span', { class: 'ahead' }, ...ahead.map(x => h('span', null, x.picture, h('small', null, x.at)))));
    }));
    // Two rows at most, so that there is always room for the slip below.
    priced();
    skills.style.setProperty('--across', String(Math.max(5, Math.ceil(view.skills.length / 2))));
    skills.classList.toggle('many', view.skills.length > 10);
    skills.replaceChildren(...[...view.skills].sort((a, b) => rank(a) - rank(b)).map(s => {
      const n = damageOf(s);
      return h('li', null, h('button', { class: `skill${s.open ? '' : ' shut'}${takes(s) ? (s.carried ? ' along' : ' at-home') : ''}`, type: 'button', 'data-key': `skill:${s.id}`, style: `--el:${elementOf(s.tags).ink}`, 'aria-label': `${s.name}${takes(s) ? `, ${say(s.carried ? 'hero.along' : 'hero.atHome')}` : ''}${s.open ? '' : `, ${say('hero.closed')}: ${s.needs}`}` },
        h('span', { class: 'medal' }, skillDisc(s), s.open ? null : svg(lock, 'medal-lock'), n ? value(n) : null), h('span', { class: 'skill-name' }, s.name), s.open ? (takes(s) && !s.carried ? h('span', { class: 'skill-need' }, say('hero.atHome')) : null) : h('span', { class: 'skill-need' }, ...needs(skillNeeds(s), false))));
    }));
    ways.replaceChildren(way(say('hero.tree'), other ? `tree/${other}` : 'tree', true, view.hero.nodes), ...(order.length > 1 ? [way(say('hero.people'), 'people', !other)] : []), ...(other ? [] : view.hero.place === 'map' ? [way(say('hero.land'), 'map', false)] : view.hero.place === 'road' ? [way(say('hero.road'), 'road', true)] : [way(say('hero.camp'), 'camp', true), way(say('common.contracts'), 'contracts', false)]));
    near.replaceChildren(...reach());
    if (held) root.querySelector<HTMLElement>(`[data-key="${CSS.escape(held)}"]`)?.focus({ preventScroll: true });
  };

  // ---- the slip: what would change, or where a number comes from
  const sum = (n: NumberView): HTMLElement => {
    const rank = { flat: 0, increased: 1, more: 2, tag: 3, trigger: 3, action: 3 }, gifts = [...n.gifts].sort((a, b) => rank[a.op] - rank[b.op]);
    return h('div', { class: 'sum' }, h('ol', null, ...gifts.map((g, i) => h('li', { class: `gift ${g.op}`, style: `--i:${i}` }, giver(g), h('span', null, h('b', null, g.source), g.text))), h('li', { class: 'total', style: `--i:${gifts.length}` }, h('b', null, n.value))), gifts.length ? null : h('p', null, say('hero.unsourced')));
  };
  const write = (...content: (Node | null)[]) => { slip.replaceChildren(...content.filter(c => c !== null)); slip.classList.remove('turn'); void slip.offsetWidth; slip.classList.add('turn');
    // What is asked for comes first: where both have no room, the slip has it all.
    const over = (e: HTMLElement) => e.scrollHeight > e.clientHeight + 1;
    slip.classList.remove('tight'); near.hidden = false; near.hidden = over(slip) || over(near); if (over(slip)) slip.classList.add('tight'); slip.classList.toggle('more', over(slip)); };
  const told = (changes: readonly ChangeView[]) => {
    const groups = groupChanges(changes, view.skills, troop?.name ?? null);
    return h('ul', { class: 'told' }, ...groups.map(g => {
      if (g.words) return h('li', { class: 'wide' }, ...g.lines.map(l => { const gone = l.after.length < l.before.length; return h('p', { class: `rule${gone ? ' gone' : ''}` }, gone ? l.before : l.after); }));
      // A skill that opens or closes says only that: its numbers stand on its medal.
      const turned = g.skill ? g.lines.find(l => !l.label && !/\d/.test(l.before + l.after)) : undefined;
      const picture = g.skill ? skillDisc(g.skill) : disc(g.troop ? '#1b8577' : '#e3a72c', face(g.troop && troop ? troop.kind : view.hero.species));
      return h('li', { class: turned ? 'wide opening' : '' }, picture, h('div', { class: 'chgs' }, g.title ? h('span', { class: 'subject' }, turned ? `${g.title} ${say(turned.better ? 'hero.opens' : 'hero.closes')}` : g.title) : null, ...(turned ? [h('span', null, g.skill!.text)] : g.lines.map(changeLine))));
    }), groups.length ? null : h('li', { class: 'wide' }, say('hero.same')));
  };
  const head = (mark: Node, title: string, note: string | null, extra: Node | null = null) => h('header', null, mark, h('h3', null, title), note ? h('small', null, note) : null, extra);
  const shutRows = (item: ItemView) => waiting(item.gifts, view.attributes).map(s => h('p', { class: 'closed' }, svg(lock), ...needs(s.needs), ` ${s.text}`));

  const compare = (changes: readonly ChangeView[]) => {
    for (const v of root.querySelectorAll<HTMLElement>('.val')) { const c = changes.find(x => x.name === v.dataset.n); v.className = `val${c ? ` moved ${c.better === null ? 'same' : c.better ? 'better' : 'worse'}` : ''}`; v.lastElementChild!.textContent = c?.after ?? ''; }
    for (const s of root.querySelectorAll<HTMLElement>('.skill')) { const skill = view.skills.find(x => `skill:${x.id}` === s.dataset.key), c = changes.find(x => x.name === skill?.name && !/\d/.test(x.before + x.after)); s.classList.toggle('opening', c?.better === true); s.classList.toggle('closing', c?.better === false); }
  };

  // ---- trying and doing
  const seen = new Map<string, Promise<readonly ChangeView[] | string>>();
  const ask = (a: Aim): Promise<readonly ChangeView[] | string> | null => {
    const key = keyOf(a);
    if (a.on === 'skill' || a.on === 'number' || (a.on === 'slot' && !view.worn[a.slot]) || (a.on === 'attribute' && !view.hero.points)) return null;
    let answer = seen.get(key);
    if (!answer) seen.set(key, (answer = (a.on === 'slot' ? client.preview('gear.remove', { slot: a.slot, ...about }) : a.on === 'bag' ? client.preview('gear.wear', { item: a.item, ...about }) : client.preview('attribute.raise', { attribute: a.id, ...about })).then(c => c ?? [], (e: unknown) => e instanceof Error ? e.message : String(e))));
    return answer;
  };
  const outfit = (a: Aim | null): Outfit => { const item = a && itemOf(a); return a?.on === 'bag' && item ? { ...view.worn, [item.slot]: item } : a?.on === 'slot' ? { ...view.worn, [a.slot]: null } : view.worn; };

  let turn = 0;
  const show = () => {
    const a = aimed ?? pinned, mine = ++turn, item = itemOf(a), attribute = a.on === 'attribute' ? view.attributes.find(x => x.id === a.id) : undefined;
    for (const n of root.querySelectorAll<HTMLElement>('[data-key]')) {
      const key = n.dataset.key!, other = ofKey(key), skill = other.on === 'skill' ? view.skills.find(s => s.id === other.id) : undefined, thingHere = itemOf(other);
      n.classList.toggle('on', key === keyOf(a)); n.classList.toggle('pinned', key === keyOf(pinned));
      // The seal points at everything that waits for it.
      n.classList.toggle('wanted', !!attribute && ((!!skill && !skill.open && skillNeeds(skill).some(x => x.score === attribute.id && x.have < x.minimum)) || !!thingHere?.gifts.some(g => g.needs.some(x => !x.met && x.score === attribute.id))));
    }
    compare([]);
    clearTimeout(trying);
    trying = setTimeout(() => { world.hero.shine = aimed && a.on === 'bag' ? 1 : 0; void world.hero.wear(dressedParts(view.hero.species, outfit(aimed))); }, 120);
    if (a.on === 'skill') {
      const s = view.skills.find(x => x.id === a.id), n = s && damageOf(s);
      if (s) write(head(skillDisc(s), s.name, say(`hero.${s.slot}`), s.open ? null : h('span', { class: 'head-need' }, svg(lock), ...needs(skillNeeds(s).filter(x => x.have < x.minimum)))), h('p', { class: 'what' }, s.text), takes(s) ? h('p', { class: 'carry' }, h('button', { type: 'button', onclick: () => carry(s.id) }, say(s.carried ? 'hero.leave' : 'hero.takeAlong')), h('small', null, say('hero.places', { n: along().length, max: view.skillPlaces }))) : null, n ? sum(n) : null);
      return;
    }
    if (a.on === 'number' && /(^|\/)more$/.test(a.id)) {
      const theirs = a.id !== 'more', list = view.numbers.filter(n => isTroop(n) === theirs && !isPictured(n.id));
      write(head(disc('#3b3560', svg(numberIconOf(''))), say(theirs ? 'hero.moreTroop' : 'hero.moreAll'), null), h('dl', { class: 'rest' }, ...list.map(n => h('div', { title: n.gifts.map(g => `${g.source}: ${g.text}`).join('\n') }, h('dt', null, theirs ? n.name.slice(n.name.indexOf(': ') + 2) : n.name), h('dd', null, n.value)))));
      return;
    }
    if (a.on === 'number') { const n = view.numbers.find(x => x.id === a.id); if (n) write(head(disc('#3b3560', svg(numberIconOf(n.id))), n.name, null), sum(n)); return; }
    const mark = item ? h('i', { class: `disc gear big ${item.rarity}` }, thing(item)) : attribute ? attributeDisc(attribute.id) : disc('#8d7350', svg(lock));
    const title = attribute ? (view.hero.points ? say('hero.raise', { name: attribute.name, n: attribute.score + 1 }) : attribute.name) : item ? (a.on === 'bag' ? say('hero.wear', { name: item.name }) : say('hero.takeOff', { name: item.name })) : a.on === 'slot' ? `${say(`hero.${a.slot}`)}: ${say('hero.empty')}` : '';
    const top = () => head(mark, title, item?.once ? say('item.once', { name: item.once }) : null), under = item ? shutRows(item) : attribute ? [h('p', { class: 'what' }, attribute.gives)] : [];
    const answer = ask(a);
    if (!answer) { write(top(), ...under); return; }
    void answer.then(c => {
      if (mine !== turn || busy) return;
      if (typeof c === 'string') { write(top(), h('p', { class: 'what' }, c), ...under); return; }
      compare(c);
      // A weapon in hand has nothing to compare with: it tells its own gifts.
      if (a.on === 'slot' && item && !c.length) write(top(), h('ul', { class: 'told' }, ...item.gifts.filter(g => g.needs.every(n => n.met)).map(g => h('li', { class: 'wide plain' }, h('p', null, g.text)))), ...under);
      else write(top(), told(c), ...under);
    });
  };

  const aim = (a: Aim | null) => {
    if (busy || (a && aimed ? keyOf(a) === keyOf(aimed) : a === aimed)) return;
    aimed = a;
    if (a) sound.play('hover');
    show();
  };

  const act = async (a: Aim): Promise<void> => {
    if (busy) return;
    // Pressed once it is told, pressed again it is put in or taken out.
    const again_ = a.on === 'skill' && keyOf(a) === keyOf(pinned) ? view.skills.find(s => s.id === a.id) : undefined;
    if (again_ && takes(again_)) { carry(again_.id); return; }
    if (a.on === 'skill' || a.on === 'number') { pinned = a; sound.play('select'); show(); return; }
    if ((a.on === 'slot' && !view.worn[a.slot]) || (a.on === 'attribute' && !view.hero.points)) { sound.play('denied'); return; }
    await again(() => a.on === 'slot' ? client.send('gear.remove', { slot: a.slot, ...about }) : a.on === 'bag' ? client.send('gear.wear', { item: a.item, ...about }) : client.send('attribute.raise', { attribute: a.id, ...about }), a.on === 'attribute' ? 'ward' : a.on === 'bag' ? 'unfold' : 'rustle', a);
  };

  /** Gives a command that answers with the hero anew, and shows what it changed. */
  const again = async (send: () => Promise<HeroView>, cue: Cue, a: Aim | null = null): Promise<void> => {
    if (busy) return;
    busy = true;
    const before = new Map(view.numbers.map(n => [n.name, n.value])), closed = new Set(view.skills.filter(s => !s.open).map(s => s.id));
    try {
      view = await send();
    } catch (error) {
      busy = false;
      sound.play('denied');
      write(h('p', { class: 'what refused', role: 'alert' }, error instanceof Error ? error.message : String(error)));
      return;
    }
    seen.clear();
    sound.play(cue);
    draw();
    busy = false; aimed = a?.on === 'attribute' ? a : null;
    show();
    if (a) void world.cheer(a.on === 'attribute' ? attributeArtOf(a.id).ink : '#ffe08a', a.on === 'attribute');
    for (const v of root.querySelectorAll<HTMLElement>('.val')) if (before.get(v.dataset.n!) !== view.numbers.find(n => n.name === v.dataset.n)?.value) v.classList.add('pop');
    const opened = view.skills.filter(s => s.open && closed.has(s.id));
    for (const s of opened) root.querySelector(`[data-key="skill:${CSS.escape(s.id)}"]`)?.classList.add('born');
    if (opened.length) sound.play('turn');
    if (a?.on === 'attribute') root.querySelector(`[data-key="${CSS.escape(keyOf(a))}"]`)?.classList.add('pressed');
    troop = await firstTroop();
    if (!signal.aborted && troop) void world.troop(troop.bodies);
  };

  const keyAt = (e: Event): Aim | null => { const k = (e.target as Element | null)?.closest?.('[data-key]')?.getAttribute('data-key'); return k ? ofKey(k) : null; };
  let touched: string | null = null;
  root.addEventListener('pointerover', e => { if (e.pointerType !== 'touch') aim(keyAt(e)); }, { signal });
  root.addEventListener('pointerleave', () => aim(null), { signal });
  root.addEventListener('focusin', e => { if ((e.target as Element).matches(':focus-visible')) aim(keyAt(e)); }, { signal });
  root.addEventListener('pointerdown', e => { const a = keyAt(e); touched = e.pointerType === 'touch' && a && !(aimed && keyOf(a) === keyOf(aimed)) ? keyOf(a) : null; if (e.pointerType === 'touch') aim(a); }, { signal });
  // Touch has no hover: the first tap shows the result, the second does it.
  root.addEventListener('click', e => { const a = keyAt(e); if (!a) return; if (touched === keyOf(a) && a.on !== 'skill' && a.on !== 'number') { touched = null; return; } void act(a); }, { signal });
  root.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') { aim(null); return; }
    const ways: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }, way = ways[e.key], from = (e.target as Element).closest('button');
    if (!way || !from) return;
    // The nearest thing that way, wherever it lies on the page.
    const middle = (n: Element) => { const b = n.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2] as const; }, [x, y] = middle(from);
    const next = [...root.querySelectorAll<HTMLElement>('button')].filter(n => n !== from && n.offsetParent).map(n => { const [nx, ny] = middle(n), along = (nx - x) * way[0] + (ny - y) * way[1], aside = Math.abs((nx - x) * way[1]) + Math.abs((ny - y) * way[0]); return { n, along, cost: along + aside * 2.4 }; }).filter(c => c.along > 8).sort((a, b) => a.cost - b.cost)[0];
    if (next) { next.n.focus(); e.preventDefault(); }
  }, { signal });

  bag.addEventListener('wheel', e => { if (bag.scrollWidth > bag.clientWidth) { bag.scrollLeft += e.deltaY + e.deltaX; e.preventDefault(); } }, { signal, passive: false });

  // ---- the stage
  const stage = new Stage(scene, settings, { z: -1, y: 0.6, near: 0.6 });
  onLeave(() => stage.dispose());
  (root as HTMLElement & { stage?: Stage }).stage = stage;
  const vfx = stage.add(new Vfx(stage.clock, { blot, star, puff })), world = stage.add(new Scene(stage, vfx, view.hero.species, troop?.kind ?? null));
  let trying: ReturnType<typeof setTimeout> | undefined;
  onLeave(() => clearTimeout(trying));
  const settle = () => { const wide = scene.clientWidth, high = scene.clientHeight; world.place({ x: wide * 0.285, foot: high * 0.675, tall: Math.min(high * 0.5, wide * 0.3) }); };
  root.addEventListener('pointermove', e => { const b = root.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width) * 2 - 1, y = ((e.clientY - b.top) / b.height) * 2 - 1; stage.lean(x, y); if (!settings.reducedMotion) { worn.style.translate = `${(x * -7).toFixed(1)}px ${(y * -4).toFixed(1)}px`; page.style.translate = `${(x * 4).toFixed(1)}px ${(y * 3).toFixed(1)}px`; } }, { signal });
  draw();
  await Promise.all([vfx.load(), world.load(view.hero.species, view.worn, troop?.bodies ?? 0)]);
  if (signal.aborted) return;
  settle();
  const watch = new ResizeObserver(settle);
  watch.observe(scene);
  onLeave(() => watch.disconnect());
  stage.start();
  cover.classList.add('open');
  setTimeout(() => cover.remove(), 800);
  root.classList.add('ready');
  sound.play('unfold');
  world.open();
  busy = false;
  show();
});
export default mount;
