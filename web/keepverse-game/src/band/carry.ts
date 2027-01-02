/** What a pointer does with something it can pick up: press, move, let fall. A short press stays a press. */
export interface Carrying<T> {
  /** What is under the pointer when it goes down, or nothing. */
  from: (target: Element) => T | null;
  lift: (what: T, e: PointerEvent) => void;
  move: (e: PointerEvent) => void;
  /** `null` when it was taken away, by the browser or by a second finger. */
  drop: (e: PointerEvent | null) => void;
}
const FAR = 9;

export function carrying<T>(root: HTMLElement, { from, lift, move, drop }: Carrying<T>, signal: AbortSignal): void {
  let pressed: { what: T; x: number; y: number; pointer: number } | null = null, up = false, swallow = false;
  root.addEventListener('pointerdown', e => {
    if (!e.isPrimary) { if (up) drop(null); pressed = null; up = false; return; }
    if (e.button || up) return;
    const what = from(e.target as Element);
    pressed = what === null ? null : { what, x: e.clientX, y: e.clientY, pointer: e.pointerId };
  }, { signal });
  root.addEventListener('pointermove', e => {
    if (!pressed || e.pointerId !== pressed.pointer) return;
    if (!up && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) > FAR) { up = true; root.setPointerCapture(pressed.pointer); lift(pressed.what, e); }
    if (up) move(e);
  }, { signal });
  for (const end of ['pointerup', 'pointercancel'] as const) root.addEventListener(end, e => {
    if (!pressed || e.pointerId !== pressed.pointer) return;
    pressed = null;
    if (!up) return;
    up = false; swallow = true; setTimeout(() => { swallow = false; }, 0);
    drop(end === 'pointerup' ? e : null);
  }, { signal });
  // The click that ends a carry is no press on what lies there.
  root.addEventListener('click', e => { if (swallow) { e.stopPropagation(); e.preventDefault(); } }, { signal, capture: true });
}
