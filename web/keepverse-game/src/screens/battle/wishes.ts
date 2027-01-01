/** What the player pressed while something was still being shown. Nothing pressed is lost: it is done, in order, as
 *  soon as the same actor may choose again. When another actor is next, it was meant for a board that is gone. */
export class Wishes {
  #by: string | null = null;
  #list: { mark: string; run: () => void }[] = [];

  /** The names of what waits, to show that it was heard. */
  get marks(): readonly string[] { return this.#list.map(w => w.mark); }

  /** `by` is the actor whose action is being shown; null when others act, and then nothing can be kept. */
  watch(by: string | null): void { this.#by = by; this.#list = []; }

  /** True when it will be done later. A second press of the same thing counts once. */
  keep(mark: string, run: () => void): boolean {
    if (this.#by === null) return false;
    if (!this.#list.some(w => w.mark === mark)) this.#list.push({ mark, run });
    return true;
  }

  /** Does what waits. A wish may itself start something to be shown; the rest then waits for the end of that. */
  grant(actor: string | null, free: () => boolean): void {
    if (actor === null || actor !== this.#by) { this.watch(null); return; }
    const list = this.#list;
    this.#list = [];
    while (list.length && free()) list.shift()!.run();
    if (list.length) this.#list.push(...list);
  }
}
