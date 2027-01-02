import { along, Stamp } from '#board';
import { place, type Layer } from '#stage';
import { sameHex, type Hex, type WayPreview } from '#port';
import { Color, Group, MeshBasicMaterial, PlaneGeometry, type Matrix4 } from 'three';

/** Gold for what is walked today; every later day is paler. */
const inks = ['#ffcf3a', '#fff3d0', '#d9d3e6', '#b6b0cc'];

/** The way a legion would go, or is going: dashes on the page, one ink for each day. Who leads is at `from`. */
export class Trail implements Layer {
  readonly root = new Group();
  readonly #under = this.#dashes(0.46, 0.25, '#2a2238', 3);
  readonly #steps = this.#dashes(0.4, 0.19, '#ffffff', 4);
  #key = '';

  constructor() { this.root.add(this.#under.mesh, this.#steps.mesh); }
  #dashes(long: number, wide: number, ink: string, order: number): Stamp<MeshBasicMaterial> { return new Stamp(new PlaneGeometry(long, wide).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: ink }), order, 128); }

  dispose(): void { this.#under.dispose(); this.#steps.dispose(); }

  show(from: Hex, way: WayPreview | null, size = 1): void {
    const key = way ? `${JSON.stringify(way)}${size.toFixed(1)}` : '';
    if (key === this.#key) return;
    this.#key = key;
    const marks: { at: Matrix4; ink: Color }[] = [];
    let day = 0, leg = [from];
    const draw = () => { const ink = new Color(inks[Math.min(day, inks.length - 1)]!).multiplyScalar(1.15); marks.push(...along(leg, size > 1.6 ? 2 : 3).map(at => ({ at, ink }))); };
    for (const h of way?.path ?? []) {
      // A night may fall before the first step: then all of it is for other days.
      while (way!.nights[day] && sameHex(way!.nights[day]!, leg.at(-1)!)) { draw(); day++; leg = [leg.at(-1)!]; }
      leg.push(h);
    }
    draw();
    const at = marks.map(m => m.at.clone().scale(place({ q: 0, r: 0 }).setScalar(size ** 0.7)));
    this.#steps.set(at, marks.map(m => m.ink));
    this.#under.set(at.map(m => { const low = m.clone(); low.elements[13]! -= 0.008; return low; }));
  }
}
