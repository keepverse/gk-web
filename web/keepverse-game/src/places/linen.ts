import { figureOf, inksOf, type RungArt } from '#art';
import { sketch } from '#stage';
import { CanvasTexture, Color, DoubleSide, Group, Mesh, PlaneGeometry, ShaderMaterial, SRGBColorSpace, Vector2, type IUniform } from 'three';

/** The sheet that hangs in the gate, in world units. */
export const WIDE = 5.3, HIGH = 3.5;

const glow = /* glsl */`
uniform vec3 uCore, uMid, uEdge; uniform vec2 uLamp; uniform float uPower, uRays, uNow;
vec3 lit(vec2 at){
  vec2 way = (at - uLamp)*vec2(1., .74); float d = length(way), a = atan(way.y, way.x);
  vec3 c = mix(mix(uCore, uMid, smoothstep(.02, .46, d)), uEdge, smoothstep(.36, 1.22, d));
  float ray = smoothstep(.1, .95, sin(a*9. + uNow*.35)*.6 + sin(a*23. - uNow*.22)*.4);
  return c*uPower*(1. + uRays*ray*smoothstep(1.3, .1, d)*.9 + .5*smoothstep(.22, .0, d)*uPower);
}`;

/** The colours of a lamp, from its core to the edge, and how much it throws rays. */
export type Glow = Pick<RungArt, 'light' | 'rays'>;

/** Linen with a lamp behind it. It breathes, opens in the middle like two curtains, and can fall. */
export class Linen {
  readonly root = new Group();
  readonly #u: Record<'uCore' | 'uMid' | 'uEdge', IUniform<Color>> & Record<'uPower' | 'uRays' | 'uNow' | 'uOpen' | 'uDrop', IUniform<number>> & { uLamp: IUniform<Vector2> };
  readonly #beyond: IUniform<number> = { value: 0 };
  readonly #parts: Mesh<PlaneGeometry, ShaderMaterial>[];

  constructor() {
    this.#u = { uCore: { value: new Color() }, uMid: { value: new Color() }, uEdge: { value: new Color() }, uLamp: { value: new Vector2(0, 0.36) }, uPower: { value: 0 }, uRays: { value: 0 }, uNow: { value: 0 }, uOpen: { value: 0 }, uDrop: { value: 0 } };
    const half = new PlaneGeometry(WIDE / 2, HIGH, 56, 26).translate(WIDE / 4, HIGH / 2, 0);
    this.#parts = [1, -1].map(side => new Mesh(half, new ShaderMaterial({
      side: DoubleSide, transparent: true, uniforms: { ...this.#u, uSide: { value: side } },
      vertexShader: /* glsl */`
        uniform float uSide, uOpen, uDrop, uNow; varying vec2 vCloth, vAt; varying float vFold;
        void main(){
          float a = position.x/${(WIDE / 2).toFixed(3)}, up = position.y/${HIGH.toFixed(3)}, b = 1. - (1. - a)*(1. - uOpen*.88), low = 1. - up;
          float fold = sin(a*25. + uSide*1.7 + up*1.3);
          vec3 p = vec3(uSide*b*${(WIDE / 2).toFixed(3)}, position.y, fold*(.03 + .13*uOpen)*(.35 + .65*low) + sin(uNow*.9 + a*3.4*uSide + up*2.)*.05*low);
          // Falling: the top lets go, and what reaches the ground heaps up there.
          float fell = uDrop*uDrop*${(HIGH * 1.16).toFixed(3)}, y = p.y - fell, heap = .05 + .09*abs(sin(a*31. + up*17.)) ;
          if (uDrop > 0.) { float down = smoothstep(heap, heap - .5, y); p.y = max(y, heap); p.z += down*(.25 + .5*fract(sin(up*91.7)*43.1))*uDrop + sin(a*13. + up*9.)*.12*uDrop; }
          vCloth = vec2(a*uSide, up); vAt = vec2(p.x/${(WIDE / 2).toFixed(3)}, p.y/${HIGH.toFixed(3)}); vFold = cos(a*25. + uSide*1.7 + up*1.3)*uSide;
          gl_Position = projectionMatrix*modelViewMatrix*vec4(p, 1.);
        }`,
      fragmentShader: /* glsl */`${glow} uniform float uDrop, uOpen; varying vec2 vCloth, vAt; varying float vFold;
        void main(){
          vec2 w = vCloth*vec2(${(WIDE * 46).toFixed(1)}, ${(HIGH * 46).toFixed(1)}); float weave = .96 + .04*sin(w.x*3.1)*sin(w.y*3.1) + .03*sin(w.y*.9 + sin(w.x*.05)*3.);
          vec3 c = lit(vAt)*weave*(1. + vFold*(.07 + .2*uOpen));
          // A hem with a red stitch, and the worn edge in the middle where hands have parted it.
          float hem = smoothstep(.052, .046, vCloth.y); c = mix(c, c*vec3(.5,.24,.26), hem*.8);
          float stitch = step(.5, fract(w.x*.16))*step(.064, vCloth.y)*step(vCloth.y, .076); c = mix(c, c*vec3(.72,.2,.24), stitch);
          c *= 1. - .28*smoothstep(.012, .0, abs(vCloth.x));
          gl_FragColor = vec4(mix(c, c*.5, uDrop*.7), 1. - smoothstep(.86, 1., uDrop));
        }`,
    })));
    const beyond = new Mesh(new PlaneGeometry(WIDE * 1.16, HIGH * 1.08).translate(0, HIGH * 0.54, 0), new ShaderMaterial({
      uniforms: { ...this.#u, uPower: this.#beyond }, vertexShader: `varying vec2 vAt; void main(){ vAt = vec2(position.x/${(WIDE / 2).toFixed(3)}, position.y/${HIGH.toFixed(3)}); gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }`,
      fragmentShader: `${glow} varying vec2 vAt; void main(){ gl_FragColor = vec4(lit(vAt), 1.); }`,
    }));
    beyond.position.z = -2.3;
    this.root.add(beyond, ...this.#parts);
  }

  /** The light from one rung to another, `k` of the way. */
  light(from: Glow, to: Glow, k: number): void {
    (['uCore', 'uMid', 'uEdge'] as const).forEach((u, i) => this.#u[u].value.set(from.light[i]!).lerp(new Color(to.light[i]!), k));
    this.#u.uRays.value = from.rays + (to.rays - from.rays) * k;
  }
  get tone(): Color { return this.#u.uMid.value; }
  set power(v: number) { this.#u.uPower.value = v; this.#beyond.value = v * 0.72; }
  get power(): number { return this.#u.uPower.value; }
  /** 0 hangs closed, 1 is drawn aside. */
  set open(v: number) { this.#u.uOpen.value = v; }
  get open(): number { return this.#u.uOpen.value; }
  /** 0 hangs, 1 lies on the ground. */
  set fallen(v: number) { this.#u.uDrop.value = v; for (const p of this.#parts) p.visible = v < 0.999; }
  get fallen(): number { return this.#u.uDrop.value; }
  update(now: number): void { this.#u.uNow.value = now; }
  dispose(): void { for (const p of this.#parts) { p.geometry.dispose(); p.material.dispose(); } }
}

interface Cast { sharp: CanvasTexture; soft: CanvasTexture; wide: number; x: number; y: number }
const casts = new Map<string, Promise<Cast>>();
const UNIT = 1 / 215;
/** The shape of a figure as the lamp throws it: once clear, and once as it is when it stands far from the linen. */
function castOf(kind: string): Promise<Cast> {
  let c = casts.get(kind);
  if (!c) casts.set(kind, (c = (async () => {
    const art = figureOf(kind), svg = art.draw(inksOf('warband')), [, w = 480, h = 520] = (/viewBox="0 0 (\d+) (\d+)"/.exec(svg) ?? []).map(Number), [x, y, size] = art.whole ?? [-130, -170, 740], px = 420, image = new Image();
    image.src = `data:image/svg+xml,${encodeURIComponent(svg.replace(/viewBox="[^"]*" width="\d+" height="\d+"/, `viewBox="${x} ${y} ${size} ${size}" width="${px}" height="${px}"`))}`;
    await image.decode();
    const shade = (blur: number, n: number) => { const s = sketch(n, n); s.filter = `blur(${blur}px)`; s.drawImage(image, 0, 0, n, n); s.filter = 'none'; s.globalCompositeOperation = 'source-in'; s.fillStyle = '#fff'; s.fillRect(0, 0, n, n); const map = new CanvasTexture(s.canvas); map.colorSpace = SRGBColorSpace; return map; };
    return { sharp: shade(1.2, px), soft: shade(6, px / 2), wide: size * UNIT, x: (x + size / 2 - w / 2) * UNIT, y: (h - y - size / 2) * UNIT };
  })()));
  return c;
}

/** One shadow on the linen. */
export class Shade {
  readonly root = new Group();
  readonly #mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  readonly #seed: number;
  /** Where its feet are on the linen, and how large it is; 1 is as large as the figure itself. */
  x = 0; y = 0; size = 0.4; way: 1 | -1 = 1;
  /** 0 is not there; 1 is as dark as it gets. */
  dark = 1;
  /** 0 is close to the linen, 1 far behind it. */
  far = 0.3;
  /** Light around it, for somebody who shines. */
  rim = 0;
  step = 0;
  private constructor(cast: Cast, seed: number) {
    this.#seed = seed;
    this.#mesh = new Mesh(new PlaneGeometry(cast.wide, cast.wide).translate(cast.x, cast.y, 0), new ShaderMaterial({
      transparent: true, depthWrite: false, side: DoubleSide, uniforms: { uSharp: { value: cast.sharp }, uSoft: { value: cast.soft }, uFar: { value: 0 }, uDark: { value: 1 }, uRim: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      fragmentShader: /* glsl */`varying vec2 vUv; uniform sampler2D uSharp, uSoft; uniform float uFar, uDark, uRim;
        void main(){ float s = texture2D(uSharp, vUv).a, b = texture2D(uSoft, vUv).a, a = mix(s, b*b*(3. - 2.*b), smoothstep(.0, .8, uFar)); float edge = max(0., b - s)*uRim;
          gl_FragColor = vec4(mix(vec3(.05,.014,.03), vec3(4.,3.,1.2), step(.02, edge)*min(1., edge*2.)), max(a*(.95 - .22*uFar), edge*1.6)*uDark); }`,
    }));
    // Always over the linen it falls on.
    this.#mesh.renderOrder = 2; this.root.add(this.#mesh);
  }
  static async of(kind: string, seed: number): Promise<Shade> { return new Shade(await castOf(kind), seed); }

  update(now: number, calm: boolean): void {
    const u = this.#mesh.material.uniforms, t = calm ? 0 : now;
    u.uFar!.value = this.far; u.uDark!.value = this.dark; u.uRim!.value = this.rim;
    // Like a puppet on a stick: it nods, and hops when it goes somewhere.
    this.root.position.set(this.x, this.y + Math.abs(Math.sin(t * 9 + this.#seed)) * 0.05 * this.step * this.size, 0.16 + this.size * 0.01);
    this.root.rotation.z = Math.sin(t * 1.3 + this.#seed * 2.1) * 0.022 + Math.sin(t * 9 + this.#seed) * 0.05 * this.step;
    this.root.scale.set(this.size * this.way, this.size, 1); this.root.visible = this.dark > 0.01;
  }
  dispose(): void { this.root.removeFromParent(); this.#mesh.geometry.dispose(); this.#mesh.material.dispose(); }
}
