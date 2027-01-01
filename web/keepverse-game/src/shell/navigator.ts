/** Anything that can lie open in the book. */
export interface Leaf<P> { readonly place: P }

export interface Book<P, L extends Leaf<P>> {
  /** Puts a page under the open one, `old`, which is on its way out from now on. `ask` is how the new page says where the player goes next. */
  open(place: P, ask: (next: P) => void, old: L | null): Promise<L>;
  /** Uncovers the new page. `old` is null for the first one. */
  turn(old: L | null, fresh: L): Promise<void>;
  close(leaf: L): void;
  /** A page could not be opened. The one before it is opened again; with nothing before it, this is all there is. */
  failed(why: unknown, again: () => void): void;
}

/** Decides what happens to a request, whenever it comes, so that no page can be left waiting for an answer.
 *  A page that has asked once is on its way out, and what it still says is not heard. The page being uncovered is
 *  heard at once: its wish is carried out as soon as the turn is over, the last one counting. */
export class Navigator<P, L extends Leaf<P>> {
  readonly #book: Book<P, L>;
  #open: L | null = null;
  /** Who may ask: always the newest page. */
  #voice: object = {};
  #turning = false;
  #wish: { place: P } | null = null;
  #over = false;

  constructor(book: Book<P, L>) { this.#book = book; }

  get at(): P | null { return this.#open?.place ?? null; }
  get turning(): boolean { return this.#turning; }

  go(place: P): void { if (this.#turning) this.#wish = { place }; else void this.#go(place); }

  async #go(place: P): Promise<void> {
    if (this.#over) return;
    this.#turning = true;
    const old = this.#open, voice = (this.#voice = {});
    try {
      const fresh = await this.#book.open(place, next => { if (voice === this.#voice) this.go(next); }, old);
      if (this.#over) { this.#book.close(fresh); return; }
      await this.#book.turn(old, fresh);
      this.#open = fresh;
      if (old) this.#book.close(old);
    } catch (why) {
      // The old page has already said goodbye, so it is opened anew instead of being left as it is.
      this.#open = null;
      if (old) this.#book.close(old);
      this.#book.failed(why, () => this.go(place));
      if (old && old.place !== place) this.#wish ??= { place: old.place };
    }
    this.#turning = false;
    const wish = this.#wish;
    this.#wish = null;
    if (wish) void this.#go(wish.place);
  }

  close(): void { this.#over = true; if (this.#open) this.#book.close(this.#open); this.#open = null; }
}
