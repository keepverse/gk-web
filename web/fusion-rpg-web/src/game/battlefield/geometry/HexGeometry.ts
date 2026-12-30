/**
 * Hex geometry for tactical battlefields — the single spatial authority (M1).
 *
 * Size is configuration, never hardcoded: every environment (field, dungeon room,
 * siege yard) declares its own `BattlefieldConfig` (columns, rows, reserved edge
 * columns) and gets a `HexGeometry` instance bound to it. The VCMI 17×11 field is
 * one such config (`VCMI_FIELD_CONFIG`), not the geometry itself.
 *
 * Pointy-top, odd-row offset (odd rows shifted right half a hex), matching VCMI:
 *   hexWidth  = √3 · size        hexHeight = 2 · size
 *   center(x) = originX + x·hexWidth + (y odd ? hexWidth/2 : 0)
 *   center(y) = originY + y·hexHeight·0.75
 *
 * Pure TypeScript, no Phaser import — geometry must be testable headless, and no
 * renderer/input code may re-derive conversions its own way.
 */

export interface BattlefieldConfig {
  cols: number;
  rows: number;
  /** Reserved (non-playable) columns on each side — VCMI uses 1+1 for war machines. */
  leftReserve?: number;
  rightReserve?: number;
}

/** The HoMM3/VCMI battlefield shape, as one environment config among many. */
export const VCMI_FIELD_CONFIG: BattlefieldConfig = {
  cols: 17,
  rows: 11,
  leftReserve: 1,
  rightReserve: 1,
};

export interface HexCoord {
  x: number;
  y: number;
}

export interface BattlefieldHex extends HexCoord {
  index: number;
  isValid: boolean;
  isAccessible: boolean;
}

export interface HexLayout {
  size: number;
  hexWidth: number;
  hexHeight: number;
  originX: number;
  originY: number;
}

export function makeLayout(size: number, originX = 0, originY = 0): HexLayout {
  return { size, hexWidth: Math.sqrt(3) * size, hexHeight: 2 * size, originX, originY };
}

/** Odd-r neighbor deltas (pointy-top), direction order 0..5. */
const NEIGHBOR_DELTAS_EVEN: readonly HexCoord[] = [
  { x: +1, y: 0 }, { x: 0, y: -1 }, { x: -1, y: -1 },
  { x: -1, y: 0 }, { x: -1, y: +1 }, { x: 0, y: +1 },
];
const NEIGHBOR_DELTAS_ODD: readonly HexCoord[] = [
  { x: +1, y: 0 }, { x: +1, y: -1 }, { x: 0, y: -1 },
  { x: -1, y: 0 }, { x: 0, y: +1 }, { x: +1, y: +1 },
];

export class HexGeometry {
  readonly cols: number;
  readonly rows: number;
  readonly leftReserve: number;
  readonly rightReserve: number;
  readonly positions: number;
  readonly layout: HexLayout;

  constructor(config: BattlefieldConfig, layout: HexLayout) {
    if (config.cols < 1 || config.rows < 1) {
      throw new Error(`battlefield config needs cols/rows >= 1, got ${config.cols}x${config.rows}`);
    }
    const left = config.leftReserve ?? 0;
    const right = config.rightReserve ?? 0;
    if (left < 0 || right < 0 || left + right >= config.cols) {
      throw new Error(
        `battlefield config reserves ${left}+${right} of ${config.cols} columns — at least one playable column must remain`,
      );
    }
    this.cols = config.cols;
    this.rows = config.rows;
    this.leftReserve = left;
    this.rightReserve = right;
    this.positions = config.cols * config.rows;
    this.layout = layout;
  }

  index(c: HexCoord): number {
    return c.y * this.cols + c.x;
  }

  fromIndex(index: number): HexCoord {
    return { x: index % this.cols, y: Math.floor(index / this.cols) };
  }

  allHexes(): BattlefieldHex[] {
    const out: BattlefieldHex[] = [];
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        out.push({
          x,
          y,
          index: this.index({ x, y }),
          isValid: true,
          isAccessible: this.isAccessible({ x, y }),
        });
      }
    }
    return out;
  }

  isValid(c: HexCoord): boolean {
    return (
      Number.isInteger(c.x) && Number.isInteger(c.y) &&
      c.x >= 0 && c.x < this.cols && c.y >= 0 && c.y < this.rows
    );
  }

  isAccessible(c: HexCoord): boolean {
    return (
      this.isValid(c) &&
      c.x >= this.leftReserve &&
      c.x < this.cols - this.rightReserve
    );
  }

  /** Playable-window mapping: server/playable coords start at the left reserve edge. */
  toPlayable(c: HexCoord): HexCoord {
    return { x: c.x - this.leftReserve, y: c.y };
  }

  fromPlayable(c: HexCoord): HexCoord {
    return { x: c.x + this.leftReserve, y: c.y };
  }

  hexToPixel(c: HexCoord): { x: number; y: number } {
    const { hexWidth, hexHeight, originX, originY } = this.layout;
    return {
      x: originX + c.x * hexWidth + (c.y & 1 ? hexWidth / 2 : 0),
      y: originY + c.y * hexHeight * 0.75,
    };
  }

  /** Pixel → nearest hex (axial cube-rounding; the inverse of hexToPixel). */
  pixelToHex(px: number, py: number): HexCoord {
    const { size, originX, originY } = this.layout;
    const relX = px - originX;
    const relY = py - originY;
    const q = ((Math.sqrt(3) / 3) * relX - (1 / 3) * relY) / size;
    const r = ((2 / 3) * relY) / size;
    const s = -q - r;
    let rq = Math.round(q);
    let rr = Math.round(r);
    const rs = Math.round(s);
    const dq = Math.abs(rq - q);
    const dr = Math.abs(rr - r);
    const ds = Math.abs(rs - s);
    if (dq > dr && dq > ds) rq = -rr - rs;
    else if (dr > ds) rr = -rq - rs;
    // axial → odd-r offset
    return { x: rq + (rr - (rr & 1)) / 2, y: rr };
  }

  getHexAtPointer(px: number, py: number): HexCoord | null {
    const c = this.pixelToHex(px, py);
    return this.isValid(c) ? c : null;
  }

  neighbors(c: HexCoord): HexCoord[] {
    const table = (c.y & 1) === 0 ? NEIGHBOR_DELTAS_EVEN : NEIGHBOR_DELTAS_ODD;
    return table
      .map((d) => ({ x: c.x + d.x, y: c.y + d.y }))
      .filter((n) => this.isValid(n));
  }

  distance(a: HexCoord, b: HexCoord): number {
    const aa = this.toAxial(a);
    const bb = this.toAxial(b);
    const dq = aa.q - bb.q;
    const dr = aa.r - bb.r;
    const ds = -aa.q - aa.r - (-bb.q - bb.r);
    return (Math.abs(dq) + Math.abs(dr) + Math.abs(ds)) / 2;
  }

  polygon(c: HexCoord): { x: number; y: number }[] {
    const center = this.hexToPixel(c);
    const points: { x: number; y: number }[] = [];
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 180) * (60 * i - 30);
      points.push({
        x: center.x + this.layout.size * Math.cos(angle),
        y: center.y + this.layout.size * Math.sin(angle),
      });
    }
    return points;
  }

  fieldPixelSize(): { width: number; height: number } {
    const far = this.hexToPixel({ x: this.cols - 1, y: this.rows - 1 });
    return {
      width: far.x + this.layout.hexWidth / 2,
      height: far.y + this.layout.hexHeight / 2,
    };
  }

  private toAxial(c: HexCoord): { q: number; r: number } {
    return { q: c.x - (c.y - (c.y & 1)) / 2, r: c.y };
  }
}

export function createHexGeometry(
  config: BattlefieldConfig = VCMI_FIELD_CONFIG,
  size = 32,
  originX = 0,
  originY = 0,
): HexGeometry {
  return new HexGeometry(config, makeLayout(size, originX, originY));
}
