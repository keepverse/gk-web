/**
 * Keyboard cursor snap (W6/T6.2): an arrow press moves the cursor to the
 * nearest interesting cell strictly in the pressed direction instead of a raw
 * one-hex step — so `→` from a stack lands on the next stack/legal hex ahead,
 * not on an empty cell the player must then step through one by one.
 *
 * Candidates are supplied by the stage (live stack footprint cells + server
 * legal-move cells). Direction and distance are computed in axial hex space;
 * ties break toward the pressed axis, then reading order. When nothing lies
 * ahead the cursor takes the plain clamped step, so arrows never feel dead.
 */
export type HexCell = { x: number; y: number };
export type ArrowDirection = "left" | "right" | "up" | "down";

const toAxial = (c: HexCell) => ({ q: c.x - ((c.y - (c.y & 1)) / 2), r: c.y });
const hexDistAxial = (aq: number, ar: number, bq: number, br: number) => {
  const dq = aq - bq;
  const dr = ar - br;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
};

export function snapCursor(
  base: HexCell,
  dir: ArrowDirection,
  candidates: readonly HexCell[],
  bounds: { maxX: number; maxY: number },
): HexCell {
  const step: HexCell =
    dir === "left"
      ? { x: -1, y: 0 }
      : dir === "right"
        ? { x: 1, y: 0 }
        : dir === "up"
          ? { x: 0, y: -1 }
          : { x: 0, y: 1 };
  const fallback: HexCell = {
    x: Math.max(0, Math.min(bounds.maxX, base.x + step.x)),
    y: Math.max(0, Math.min(bounds.maxY, base.y + step.y)),
  };

  const ahead = (c: HexCell) =>
    dir === "right"
      ? c.x > base.x
      : dir === "left"
        ? c.x < base.x
        : dir === "up"
          ? c.y < base.y
          : c.y > base.y;
  const perpendicular = (c: HexCell) =>
    dir === "left" || dir === "right" ? Math.abs(c.y - base.y) : Math.abs(c.x - base.x);

  const bAxial = toAxial(base);
  let best: HexCell | null = null;
  let bestDist = Number.POSITIVE_INFINITY;
  let bestPerp = Number.POSITIVE_INFINITY;
  for (const c of candidates) {
    if (c.x === base.x && c.y === base.y) continue;
    if (!ahead(c)) continue;
    if (c.x < 0 || c.y < 0 || c.x > bounds.maxX || c.y > bounds.maxY) continue;
    const cAxial = toAxial(c);
    const dist = hexDistAxial(bAxial.q, bAxial.r, cAxial.q, cAxial.r);
    const perp = perpendicular(c);
    if (
      dist < bestDist ||
      (dist === bestDist &&
        (perp < bestPerp ||
          (perp === bestPerp &&
            best !== null &&
            (c.y < best.y || (c.y === best.y && c.x < best.x)))))
    ) {
      best = c;
      bestDist = dist;
      bestPerp = perp;
    }
  }
  return best ?? fallback;
}
