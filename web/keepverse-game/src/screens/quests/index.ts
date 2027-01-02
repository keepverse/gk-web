import { goodPicture, groundOf, planks, portraitOf } from '#art';
import { chance, defineScreen, deskCss, h, rim, sheet } from '#kit';
import type { QuestsView, QuestView } from '#port';
import css from './quests.css?inline';

const url = (markup: string) => `data:image/svg+xml,${encodeURIComponent(markup)}`, goes = { fell: 'quests.fell', bring: 'quests.bring', ward: 'quests.ward' } as const, stands = { offered: 'quests.offered', open: 'quests.promised', ready: 'quests.ready', over: 'quests.over' } as const;
/** More than this is a bar without notches. */
const NOTCHES = 12;

/** What people in the camp ask for: a note for each, what it takes, how far it is, and what they give. */
export const mount = defineScreen(`${deskCss}\n${css}`, async ({ root, client, emit, settings, say, sound, signal }) => {
  let view: QuestsView = await client.read('quests'), busy = false;
  if (signal.aborted) return;
  const leave = () => { if (busy) return; busy = true; sound.play('select'); emit({ type: 'go', place: view.hero.place }); };
  const back = sheet({ tag: 'button', seed: 5, corner: 8, className: 'act quiet home' }, h('span', null, say(view.hero.place === 'map' ? 'common.backLand' : 'common.back')));
  back.addEventListener('click', leave);
  const said = h('p', { class: 'note', role: 'alert' }), board = h('div', { class: 'notes' });
  const refuse = (error: unknown) => { sound.play('denied'); said.textContent = error instanceof Error ? error.message : String(error); said.classList.add('shown'); setTimeout(() => said.classList.remove('shown'), 3200); };

  const does = async (q: QuestView) => {
    if (busy) return;
    busy = true; sound.play('select');
    try {
      view = await client.send(q.state === 'offered' ? 'quest.take' : 'quest.close', { quest: q.id });
      if (signal.aborted) return;
      sound.play(q.state === 'ready' ? 'won' : 'rustle');
      draw();
      board.querySelector<HTMLElement>(`[data-quest="${CSS.escape(q.id)}"] button`)?.focus();
    } catch (error) { refuse(error); }
    busy = false;
  };

  const note = (q: QuestView, i: number): HTMLElement => {
    const { pay } = q, part = Math.min(1, q.have / q.need);
    const press = q.state === 'open' || !view.here ? null : sheet({ tag: 'button', seed: i + 31, corner: 8, className: `act${q.state === 'over' ? ' quiet' : ''}` }, say(q.state === 'offered' ? 'quests.take' : q.state === 'ready' ? 'quests.reward' : 'quests.cross'));
    press?.addEventListener('click', () => void does(q));
    press?.setAttribute('aria-label', `${press.textContent}: ${q.name}`);
    return h('article', { class: `ask ${q.state === 'ready' ? 'done' : q.state}`, 'data-quest': q.id, 'aria-label': q.name, style: `--i:${i}` }, h('i', { class: 'under', style: `clip-path:${rim(i + 610, 'torn')}` }), h('i', { class: 'face', style: `clip-path:${rim(i + 620, 'torn')}` }),
      h('div', { class: 'on' },
        h('p', { class: 'state' }, say(stands[q.state])), h('h2', null, q.name), h('p', { class: 'why' }, q.text),
        h('p', { class: 'what' }, say(goes[q.asks], { n: q.need, of: q.of }), h('small', null, say('quests.where', { place: q.place }))),
        q.state === 'offered' ? null : h('div', { class: 'far', role: 'img', 'aria-label': say('quests.progress', { have: q.have, n: q.need }), style: `--n:${q.need <= NOTCHES ? q.need : 1}` }, h('i', { style: `width:${part * 100}%` }), h('b', null, say('quests.progress', { have: q.have, n: q.need }))),
        q.state === 'offered' || q.state === 'open' ? h('p', { class: 'left' }, say(q.state === 'offered' ? 'quests.time' : q.left > 1 ? 'quests.left' : q.left ? 'quests.leftOne' : 'quests.leftNone', { n: q.left })) : null,
        h('div', { class: 'pay' }, h('img', { src: pay.joins ? portraitOf(pay.kind, 'warband') : url(goodPicture(pay.kind)), alt: '' }), h('p', null, h('b', null, say(pay.joins ? 'quests.joins' : 'quests.pay', { n: pay.count, name: pay.name })), h('small', null, pay.text))),
        // What it costs is said before the word is broken.
        q.state === 'over' ? h('p', { class: 'costs' }, say('quests.costs', { n: view.shuns })) : null,
        press ?? (q.state === 'open' ? null : h('p', { class: 'away' }, say('quests.away')))));
  };
  const draw = () => board.replaceChildren(...(view.quests.length ? view.quests.map(note) : [h('p', { class: 'nobody' }, view.nothing ?? '')]), ...(view.quests.length && view.nothing ? [h('p', { class: 'nobody' }, view.nothing)] : []));

  const room = h('main', { class: `room${settings.textScale > 1.15 ? ' large' : ''}`, tabindex: '-1', 'aria-label': say('quests.title') },
    h('div', { class: 'desk', 'aria-hidden': 'true' }, h('img', { src: url(planks(chance(78))), alt: '' }), h('i', null)),
    h('header', { class: 'bar' }, back, h('p', { class: 'title' }, say('quests.title')), h('p', { class: 'takes' }, say('quests.takes', { n: view.takes }))), h('div', { class: 'board', style: `--tile:url("${url(groundOf('ground.open').tile(chance(3)))}")` }, board), said);
  draw();
  root.append(room);
  root.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const all = [...board.querySelectorAll<HTMLElement>('button')], on = all.indexOf((root.getRootNode() as ShadowRoot).activeElement as HTMLElement), step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (e.key === 'Escape') leave(); else if (step && all.length) all[on < 0 ? 0 : (on + step + all.length) % all.length]!.focus(); else return;
    e.preventDefault();
  }, { signal });
  root.classList.add('ready');
  sound.play('unfold');
  room.focus({ preventScroll: true });
});
export default mount;
