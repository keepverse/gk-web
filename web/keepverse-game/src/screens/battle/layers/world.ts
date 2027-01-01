import { cloud, fern, keep, moon, pine, ridge } from '#art';
import { chance } from '#kit';
import { Tome, type Stage, type Stand } from '#stage';
import type { WorldLayer } from '../layers.ts';

/** The book and the land that stands up behind the field: far and pale to near and dark. */
export class World extends Tome implements WorldLayer {
  constructor(stage: Stage) { super(stage.clock); }

  async load(): Promise<void> {
    const d = chance(41), wood = (fill: string, light: string, x: number, z: number, size: number, turn = 0): Stand => ({ picture: pine(d, fill, light), x, z, size: size * (0.9 + d() * 0.25), turn });
    const stands: Stand[] = [
      { picture: moon(), x: 5.8, z: -10.6, y: 5.2, size: 1.6, hang: true, glow: 0.7 },
      { picture: cloud(d), x: -5.4, z: -9.9, y: 4.6, size: 1.5, hang: true },
      { picture: cloud(d), x: 1.2, z: -10.4, y: 5.6, size: 1.1, hang: true },
      { picture: cloud(d), x: 9.6, z: -9.6, y: 3.9, size: 1.2, hang: true },
      { picture: ridge(d, '#b98aa6', '#e3b7b8', 250, 1), x: -4.6, z: -10.2, size: 3.1 },
      { picture: ridge(d, '#b98aa6', '#e3b7b8', 230, 1), x: 7.4, z: -10.15, size: 2.9 },
      { picture: ridge(d, '#6f6a9f', '#a59bc6', 210, 1), x: 2.4, z: -9.7, size: 3.2 },
      { picture: keep('#433d70', '#8079ad', '#ffd27a'), x: -7.3, z: -9.35, size: 1.9, turn: 0.08 },
      { picture: ridge(d, '#2f7472', '#72ac98', 150, 0), x: -5.6, z: -9.0, size: 2.7 },
      { picture: ridge(d, '#2f7472', '#72ac98', 150, 0), x: 6, z: -9.05, size: 2.8 },
    ];
    for (const [x, z, size] of [[-11.2, -8.6, 1.6], [-9.7, -8.9, 1.35], [-8.2, -8.5, 1.2], [3.2, -8.7, 1.15], [4.5, -8.3, 1.35], [9, -8.6, 1.5], [10.4, -8.2, 1.7], [11.7, -8.6, 1.5]] as const) stands.push(wood('#1f5552', '#5d9a86', x, z, size));
    for (const [x, z, size, turn] of [[-10.2, -6.6, 1.55, 0.25], [-11.6, -4.6, 1.5, 0.4], [10.9, -6.2, 1.6, -0.25], [11.8, -3.9, 1.5, -0.4], [-8.9, -7.5, 1.1, 0.1], [9.3, -7.3, 1.15, -0.1]] as const) stands.push(wood('#163f45', '#3f8379', x, z, size, turn));
    for (const [x, z, size, turn] of [[-10.6, 7.2, 1.5, 0.3], [-8.4, 8.3, 1.15, 0.15], [10.7, 7, 1.55, -0.3], [8.6, 8.2, 1.2, -0.15], [-11.7, 1.8, 1.2, 0.5], [11.7, 2.2, 1.25, -0.5]] as const) stands.push({ picture: fern(d, '#153a41', '#3c8074'), x, z, size, turn });
    await this.furnish(stands);
  }
}
