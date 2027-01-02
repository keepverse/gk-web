import { blot, puff, star } from '#art';
import { defineScreen, h, sheet, type Say } from '#kit';
import { peopleCss, placeAfter, seeStepped, toStep } from '#people';
import { Chain, LINKS, LOW, lowEye } from '#places';
import type { CompaniesView, Place } from '#port';
import { Stage, Vfx } from '#stage';
import { Vector3 } from 'three';
import css from './stepped.css?inline';

/** A small number in words, as one tells it. */
const counted = (n: number, say: Say): string => say('number.words').split(',')[n - 1] ?? String(n);
const first = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** Few came back from a won fight, and one of them steps out of the ranks: only then they have a face and a name.
 *  Who it is was drawn when the fight ended: this page only tells it. */
export const mount = defineScreen(`${peopleCss}\n${css}`, async ({ root, client, emit, settings, say, sound, signal, onLeave }) => {
  const scene = h('div', { class: 'scene', 'aria-hidden': 'true' });
  root.append(scene, h('div', { class: 'cover' }));
  const [companies, people] = await Promise.all([client.read('companies').catch((): CompaniesView => ({ chance: 0, companies: [], lost: [], stepped: [] })), client.read('people').catch(() => [])]);
  if (signal.aborted) return;
  const on = () => void placeAfter(client).then(place => emit({ type: 'go', place }));
  const fresh = toStep(companies), all = (fresh.length ? fresh : companies.stepped).filter(s => people.some(p => p.id === s.who));
  if (!all.length) { seeStepped(fresh); root.append(h('p', { class: 'nobody' }, say('common.loading'))); on(); return; }

  const stage = new Stage(scene, settings, { y: 1, near: 0.6, pitch: LOW });
  onLeave(() => stage.dispose());
  (root as HTMLElement & { stage?: Stage }).stage = stage;
  const vfx = stage.add(new Vfx(stage.clock, { blot, star, puff })), chain = stage.add(new Chain(stage));

  const tale = h('div', { class: 'tale', 'aria-live': 'polite' }), who = h('div', { class: 'who' }), ways = h('div', { class: 'ways' }), main = h('main', { class: 'steps', tabindex: '-1' }, tale, who, ways);
  root.append(main);
  const act = (text: string, quiet: boolean, run: () => void) => { const b = sheet({ tag: 'button', seed: text.length + 5, corner: 9, className: `act${quiet ? ' quiet' : ''}` }, text) as HTMLButtonElement; b.addEventListener('click', e => { e.stopPropagation(); run(); }, { signal }); return b; };

  let telling = false;
  const place_ = () => {
    const i = chain.loosed;
    if (i < 0) return;
    const at = stage.project(chain.stepped(i).setY(-0.52)), wide = root.clientWidth, half = who.offsetWidth / 2;
    who.style.translate = `${Math.max(8, Math.min(wide - who.offsetWidth - 8, at.x - half)).toFixed(1)}px ${Math.min(at.y + 6, ways.offsetTop - who.offsetHeight - 4).toFixed(1)}px`;
  };
  const frame = () => {
    const n = chain.links.length;
    if (!n) return;
    stage.rest(lowEye(stage, [...chain.seen, chain.stepped(n - 1).add(new Vector3(chain.step * 0.5, -0.1, 0)), chain.stepped(n - 1).setY(chain.tall * 1.1)], { left: 0.04, right: 0.96, top: (tale.offsetTop + tale.offsetHeight) / Math.max(1, root.clientHeight) + 0.04, bottom: 0.69 }));
  };

  const tell = async (n: number): Promise<void> => {
    const s = all[n]!, p = people.find(x => x.id === s.who)!, { clock } = stage, shown = Math.min(LINKS, s.left);
    telling = true; clock.hurry = 1;
    ways.replaceChildren(); who.replaceChildren(); who.classList.remove('written');
    tale.replaceChildren(h('h1', null, s.left === 1 ? say('stepped.one', { of: counted(s.of, say) }) : first(say('stepped.stood', { left: counted(s.left, say), of: counted(s.of, say) }))), h('p', { class: 'later' }, say(s.left === 1 ? 'stepped.theyStep' : 'stepped.step')), h('small', null, s.where));
    await chain.load(p.kind, shown, { torn: s.left > 1, more: s.left > shown });
    if (signal.aborted) return;
    frame();
    main.focus({ preventScroll: true });
    await chain.open();
    // A breath.
    await clock.wait(1300);
    if (signal.aborted) return;
    tale.classList.add('on'); sound.play('step');
    await clock.wait(900);
    sound.play('tear');
    await chain.loose(shown - 1, p.kind);
    if (signal.aborted) return;
    sound.play('crown', 0.7); vfx.sparks(chain.stepped(shown - 1).setY(chain.tall * 0.7), '#ffe08a', 22, 1);
    seeStepped([s]);
    // The name is written letter by letter.
    const letters = [...p.name], name = h('h2', { 'aria-label': p.name }, ...letters.map(l => h('i', { 'aria-hidden': 'true' }, l)));
    who.replaceChildren(name, h('p', null, p.from ?? s.called)); who.classList.add('written');
    place_();
    for (const [k, letter] of [...name.children].entries()) { void clock.wait(k * 80).then(() => { letter.classList.add('on'); if (letters[k] !== ' ' && k % 2 === 0) sound.play('hover'); }); }
    await clock.wait(letters.length * 80 + 300);
    if (signal.aborted) return;
    who.classList.add('told'); clock.hurry = 1; telling = false;
    const sit = act(say('stepped.sit'), false, () => { sound.play('select'); emit({ type: 'go', place: `person/${s.who}` as Place }); });
    ways.replaceChildren(sit, act(say('stepped.goOn'), true, () => { sound.play('rustle'); ways.replaceChildren(); tale.classList.remove('on'); if (all[n + 1]) void tell(n + 1); else on(); }));
    sit.focus({ preventScroll: true });
  };
  const hurry = () => { if (telling) stage.clock.hurry = 10; };
  main.addEventListener('pointerdown', hurry, { signal });
  root.addEventListener('keydown', e => { if (telling && ['Escape', ' ', 'Enter'].includes(e.key)) { hurry(); e.preventDefault(); } }, { signal });
  stage.add({ update: () => place_() });
  const watch = new ResizeObserver(() => { frame(); place_(); }); watch.observe(root); onLeave(() => watch.disconnect());

  await vfx.load();
  if (signal.aborted) return;
  stage.start();
  root.classList.add('ready');
  void tell(0);
}, 'land');
export default mount;
