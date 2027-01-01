import { Color, DoubleSide, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, ShaderMaterial, type IUniform } from 'three';
import { chance } from '#kit';
import type { Layer } from './stage.ts';

/** Paper that falls from above the book, in one draw call and without any work per frame. */
export interface Fall { colours: readonly string[]; count: number; size: readonly [number, number]; /** Units per second. */ speed: number; /** Sideways swing. */ swing: number; /** Slant of straight fall. */ slant: number; /** Turns per second. */ spin: number }

export const falls: Readonly<Record<string, Fall>> = {
  rain: { colours: ['#bfe0f2', '#8fc0e0', '#e8f7ff'], count: 230, size: [0.03, 0.62], speed: 15, swing: 0, slant: 0.24, spin: 0 },
  snow: { colours: ['#ffffff', '#e8f4ff', '#d8e6fb'], count: 210, size: [0.13, 0.13], speed: 1.5, swing: 0.9, slant: 0.1, spin: 0.25 },
  leaves: { colours: ['#d97a2b', '#e6ab2f', '#b2472f', '#8a9a3c'], count: 64, size: [0.2, 0.26], speed: 1.7, swing: 1.7, slant: 0.5, spin: 0.55 },
};

export class Weather implements Layer {
  readonly root: InstancedMesh;
  readonly #now: IUniform<number> = { value: 0 };

  constructor(fall: Fall, calm: boolean) {
    const count = calm ? Math.round(fall.count / 3) : fall.count, next = chance(77), at = new Float32Array(count * 4), ink = new Float32Array(count * 3), c = new Color();
    for (let i = 0; i < count; i++) { at.set([(next() - 0.5) * 30, next() * 15, -11 + next() * 21, next()], i * 4); c.set(fall.colours[i % fall.colours.length]!).toArray(ink, i * 3); }
    const geometry = new PlaneGeometry(...fall.size);
    geometry.setAttribute('aAt', new InstancedBufferAttribute(at, 4)); geometry.setAttribute('aInk', new InstancedBufferAttribute(ink, 3));
    const f = (n: number) => n.toFixed(3);
    this.root = new InstancedMesh(geometry, new ShaderMaterial({
      side: DoubleSide, uniforms: { uNow: this.#now }, vertexShader: /* glsl */`attribute vec4 aAt; attribute vec3 aInk; uniform float uNow; varying vec3 vInk; varying float vLit;
        void main(){ float t = uNow*${f(calm ? fall.speed * 0.4 : fall.speed)}*(.75 + aAt.w*.5), y = 15. - mod(t + aAt.y, 15.2), turn = uNow*${f(fall.spin * 6.28)}*(.6 + aAt.w) + aAt.w*40.*${f(Math.min(1, fall.spin * 10))};
          vec3 p = position; float s = sin(turn), c = cos(turn), s2 = sin(turn*.7 + 1.), c2 = cos(turn*.7 + 1.);
          p.xy = mat2(c, s, -s, c)*p.xy; p.yz = mat2(c2, s2, -s2, c2)*p.yz; p.x -= p.y*${f(fall.slant)};
          vLit = .72 + .28*abs(c2); vInk = aInk;
          p += vec3(aAt.x + sin(uNow*1.1 + aAt.w*30.)*${f(fall.swing)} + (15. - y)*${f(fall.slant)} - ${f(fall.slant * 7)}, y, aAt.z + cos(uNow*.8 + aAt.w*20.)*${f(fall.swing * 0.5)});
          gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); }`,
      fragmentShader: 'varying vec3 vInk; varying float vLit; void main(){ gl_FragColor = vec4(vInk*vLit, 1.); }',
    }), count);
    for (let i = 0; i < count; i++) this.root.setMatrixAt(i, new Matrix4());
    this.root.frustumCulled = false;
  }

  update(_dt: number, now: number): void { this.#now.value = now; }
  dispose(): void { this.root.geometry.dispose(); (this.root.material as ShaderMaterial).dispose(); }
}
