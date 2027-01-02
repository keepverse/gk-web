/** Sends an order, and never fails: when it is refused, or lost on the way, it tells why and what is true now, so that whoever asked can say so and go on. */
export const sent = <T>(order: Promise<T>, read: () => Promise<T>, had: T): Promise<{ now: T; why: string | null }> =>
  order.then(now => ({ now, why: null }), async (error: unknown) => ({ now: await read().catch(() => had), why: error instanceof Error ? error.message : String(error) }));
