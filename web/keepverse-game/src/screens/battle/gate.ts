import { pilePicture, packedPicture, portraitOf } from '#art';
import { borneBy, thingsIn, told } from '#band';
import { bodyOf, placeOf, standing } from '#board';
import { changeLine, h, rim, sheet, type ChangeLine, type Say, type Synth } from '#kit';
import type { ActorView, BattleView, Fact } from '#port';

/** Those who may want to put their packs down before the fight: whom it costs something, and who has done so. Nobody else gains by it. */
export const burdened = (view: BattleView): ActorView[] => view.actors.filter(a => a.side === 'warband' && standing(a) && (a.down || (a.carries && !!borneBy(a.facts).level)));

/** What is different about somebody, out of two tellings of the same facts: "Speed 8 > 12". Only where a number leads. */
export function differences(before: readonly Fact[], after: readonly Fact[]): ChangeLine[] {
  const number = (t: string) => /^-?\d+(\.\d+)?/.exec(t)?.[0];
  return before.filter(f => f.kind === null).flatMap(f => { const g = after.find(x => x.name === f.name && x.kind === null), a = number(f.value), b = g && number(g.value); return g && a && b && a !== b ? [{ name: f.name, label: f.name, before: a, after: b, better: Number(b) > Number(a), of: null }] : []; });
}

interface Needs { say: Say; signal: AbortSignal; sound: Synth; ask: (who: readonly string[]) => Promise<BattleView | null>; /** The field as it would be. */ show: (view: BattleView) => void; /** The slip lies there now, so the field has less room. */ laid: () => void; /** Hands out what goes on with the packs as they are, for when nothing is to be asked any more. */ asks: (go: () => void) => void }
/** On the way in: who puts the pack down before the fight. Each card says what that one gains; the field and the line of turns show
 *  it at once. Resolves with those who do, when the player goes on. */
export async function packsDown(holder: HTMLElement, first: BattleView, { say, signal, sound, ask, show, laid, asks }: Needs): Promise<readonly string[]> {
  const who = burdened(first), start = first.before?.from ?? first, down = new Set(who.filter(a => a.down).map(a => a.id)), url = (p: string) => `data:image/svg+xml,${encodeURIComponent(p)}`;
  // As it is with all packs on and with all of them off: what lies between is what each of them gains.
  const [on, off] = await Promise.all([down.size ? ask([]) : first, ask(who.map(a => a.id))]), at = (v: BattleView | null, id: string) => (v?.before?.from ?? v ?? start).actors.find(a => a.id === id);
  if (signal.aborted) return [];
  return new Promise(done => {
    let turn = 0;
    const change = async () => { const mine = ++turn; draw(); const v = await ask([...down]); if (mine === turn && v && !over) show(v.before?.from ?? v); };
    let over = false;
    const cards = who.map(({ id }) => {
      const a = at(on, id) ?? who.find(x => x.id === id)!, { goods, level, size } = borneBy(a.facts), ids = goods.slice(0, 3).map(g => g.id), nth = placeOf(a), gains = differences(a.facts, at(off, id)?.facts ?? a.facts);
      const back = h('img', { class: 'on', src: url(packedPicture(size, ids)), alt: '' }), ground = h('img', { class: 'off', src: url(pilePicture(ids, '#1b8577')), alt: '' }), where = h('em', null);
      const b = h('button', { type: 'button', class: 'loaded', onclick: () => { if (down.has(id)) down.delete(id); else down.add(id); sound.play(down.has(id) ? 'load' : 'lift', 0.7); void change(); } },
        h('span', { class: 'seen' }, back, h('img', { class: 'face', src: portraitOf(bodyOf(a), 'warband'), alt: '' }), ground), h('span', { class: 'told' }, h('b', null, nth ? h('i', null, nth) : null, a.name), level ? h('small', { title: level.value }, level.name) : null, h('span', { class: 'chgs' }, ...gains.map(changeLine)), where));
      return { id, b, where };
    });
    const all = h('button', { type: 'button', class: 'deed', onclick: () => { const some = down.size < who.length; down.clear(); if (some) for (const a of who) down.add(a.id); sound.play(some ? 'load' : 'lift'); void change(); } }), go = sheet({ tag: 'button', seed: 47, corner: 10, className: 'act' }, say('battle.begin')) as HTMLButtonElement;
    const draw = () => { for (const c of cards) { const is = down.has(c.id); c.b.classList.toggle('down', is); c.b.setAttribute('aria-pressed', String(is)); c.where.textContent = say(is ? 'battle.onGround' : 'battle.onBack'); } all.textContent = say(down.size < who.length ? 'battle.allDown' : 'battle.allOn'); };
    const root = h('section', { class: 'gate', role: 'dialog', 'aria-label': say('battle.packs') }, h('i', { class: 'under', style: `clip-path:${rim(291, 'torn')}` }), h('i', { style: `clip-path:${rim(292)}` }),
      h('div', null, h('header', null, h('h2', null, say('battle.packs')), h('p', null, first.words['packs']?.text ?? '')), h('div', { class: 'loads' }, ...cards.map(c => c.b), h('footer', null, who.length > 1 ? all : null, go))));
    const answer = () => { if (over) return; over = true; sound.play('select'); root.classList.add('over'); setTimeout(() => root.remove(), 380); done([...down]); };
    go.addEventListener('click', answer, { signal });
    root.addEventListener('keydown', e => { const list = cards.map(c => c.b), i = list.indexOf(e.target as HTMLButtonElement), step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (step && i >= 0) { list[(i + step + list.length) % list.length]!.focus(); e.preventDefault(); } if (e.key !== 'A') e.stopPropagation(); }, { signal });
    draw(); holder.append(root); laid(); go.focus({ preventScroll: true }); asks(answer);
  });
}
/** What a pack holds, who will take it, and when whoever has it is gone with it. */
export const pileWords = (view: BattleView, at: { q: number; r: number }, say: Say): { name: string; text: string }[] => {
  const named = (id: string | null) => view.actors.find(a => a.id === id)?.name ?? '';
  return view.piles.filter(p => p.at.q === at.q && p.at.r === at.r).map(p => ({
    name: say('battle.packOf', { name: named(p.owner) }),
    text: [`${told(thingsIn(p.holds), say) || '\u2013'}.`, ...(p.by ? [say(p.off === null ? 'battle.packStuck' : p.off === 1 ? 'battle.packNext' : 'battle.packOff', { name: named(p.by), n: p.off ?? 0 })] : view.intents.filter(i => i.takes.some(t => t.owner === p.owner)).map(i => say('battle.packSoon', { name: named(i.actor) })))].join(' '),
  }));
};
