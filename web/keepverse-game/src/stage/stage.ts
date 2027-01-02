import {
  Color, DepthTexture, DirectionalLight, HalfFloatType, HemisphereLight, LinearFilter, Mesh, NoBlending, NoToneMapping, OrthographicCamera, PCFShadowMap, PerspectiveCamera, Plane, PlaneGeometry,
  Raycaster, Scene, ShaderMaterial, UnsignedIntType, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget, type Object3D,
} from 'three';
import { Clock, Spring, type Settings } from '#kit';
import { distance } from './fit.ts';
import { sheetTime } from './paper.ts';

/** A part of the picture that can be swapped or left out on its own. */
export interface Layer { root?: Object3D; update?(dt: number, now: number): void; dispose?(): void }

const quad = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

/** Blurs one way; keeps bright light for the glow. Alpha carries how far out of focus a point is. */
const blurShader = /* glsl */`
varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uStep;
void main(){ vec4 sum = vec4(0.); float all = 0.;
  for (int i=-5;i<=5;i++){ float w = exp(-float(i*i)*.09); sum += texture2D(tMap, vUv + uStep*float(i))*w; all += w; }
  gl_FragColor = sum/all; }`;
const splitShader = /* glsl */`
varying vec2 vUv; uniform sampler2D tMap; void main(){ vec3 c = texture2D(tMap, vUv).rgb; gl_FragColor = vec4(min(c, vec3(6.)), 1.); }`;
const glowShader = /* glsl */`
varying vec2 vUv; uniform sampler2D tMap; void main(){ vec3 c = texture2D(tMap, vUv).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c*smoothstep(1.05, 2.4, l), 1.); }`;
const finalShader = /* glsl */`
varying vec2 vUv; uniform sampler2D tMap, tBlur, tGlow, tDepth; uniform float uNear, uFar, uFocus, uRange, uBlur, uTime, uExposure, uDim; uniform vec2 uSize; uniform vec3 uShade;
float away(float d){ float z = d*2.-1.; return 2.*uNear*uFar/(uFar+uNear - z*(uFar-uNear)); }
vec3 shoulder(vec3 c){ float peak = max(c.r, max(c.g, c.b)); float s = .78; if (peak < s) return c; float n = 1. - (1.-s)*(1.-s)/(peak - s + 1. - s); c *= n/peak; return mix(c, vec3(n), 1. - 1./(.05*(peak-n)+1.)); }
void main(){
  vec3 sharp = texture2D(tMap, vUv).rgb;
  float far = away(texture2D(tDepth, vUv).r);
  float off = clamp((abs(far-uFocus)-uRange)/(uRange*1.1), 0., 1.)*uBlur;
  vec3 c = mix(sharp, texture2D(tBlur, vUv).rgb, smoothstep(0., 1., off));
  c += texture2D(tGlow, vUv).rgb*.75;
  vec2 p = vUv-.5; float v = smoothstep(.26, .86, length((p+vec2(.0,.02))*vec2(1.02,1.16)));
  c = mix(c*1.07, c*uShade, v*.9);
  c *= uExposure*(1.-uDim);
  c = shoulder(c);
  c = mix(c, c*c*(3.-2.*c), .18);
  float g = fract(sin(dot(floor(vUv*uSize/1.5), vec2(12.9898,78.233)) + uTime)*43758.5453)-.5;
  c += g*.012;
  gl_FragColor = vec4(mix(c*12.92, 1.055*pow(max(c, vec3(0.)), vec3(1./2.4))-.055, step(.0031308, c)), 1.);
}`;

export interface View { /** What the camera looks at. */ x: number; y: number; z: number; /** Distance; 1 fits the whole page. */ near: number; /** Turn around the page, radians. */ swing: number; /** Height of the eye above the page, radians. */ pitch: number }

/** One canvas with light, camera, focus and a clock. It knows nothing about battles. */
export class Stage {
  readonly scene = new Scene();
  readonly clock: Clock;
  readonly camera = new PerspectiveCamera(26, 1, 4, 90);
  readonly canvas: HTMLCanvasElement;
  readonly sun = new DirectionalLight('#ffdcae', 3.5);
  readonly sky = new HemisphereLight('#9fb2ee', '#7a4a34', 1.15);
  readonly rim = new DirectionalLight('#86a4ff', 1.5);
  /** Scene darkness, 0 to 1, for big moments and endings. */
  dim = 0;
  #renderer: WebGLRenderer;
  #layers = new Set<Layer>();
  readonly #sunFrom = new Vector3(-11, 12.5, 7);
  /** How much of the page has shadows now; 1 is the whole field of a fight. */
  #span = 0;
  #rest: View;
  #view: Record<keyof View, Spring>;
  /** True while it looks at something other than where it rests. */
  #away = false;
  #lean = { x: new Spring(0, 40, 12), y: new Spring(0, 40, 12) };
  #kick = { x: new Spring(0, 420, 17), y: new Spring(0, 420, 17), roll: new Spring(0, 300, 15) };
  #targets: { main: WebGLRenderTarget; a: WebGLRenderTarget; b: WebGLRenderTarget; glowA: WebGLRenderTarget; glowB: WebGLRenderTarget };
  #pass: { scene: Scene; camera: OrthographicCamera; mesh: Mesh; split: ShaderMaterial; glow: ShaderMaterial; blur: ShaderMaterial; final: ShaderMaterial };
  #size = new Vector2(1, 1);
  #frame = 0;
  #last = 0;
  #watch: ResizeObserver;
  #soft: boolean;
  #calm: boolean;
  readonly #still: boolean;
  #gone = false;
  /** Drawing size, lowered by itself on a machine that cannot keep up. */
  #scale = 1;
  #slow = 0;

  constructor(holder: HTMLElement, settings: Settings, rest: Partial<View> = {}) {
    this.#calm = settings.reducedMotion;
    this.#still = settings.still;
    this.#soft = settings.quality === 'high';
    this.clock = new Clock(settings.reducedMotion);
    this.#rest = { x: 0, y: 0, z: 0, near: 1, swing: 0, pitch: 0.635, ...rest };
    const spring = (v: number) => new Spring(v, 95, 18.5);
    this.#view = { x: spring(this.#rest.x), y: spring(this.#rest.y), z: spring(this.#rest.z), near: spring(this.#rest.near), swing: spring(this.#rest.swing), pitch: spring(this.#rest.pitch) };
    const renderer = (this.#renderer = new WebGLRenderer({ antialias: false, powerPreference: 'high-performance', alpha: false }));
    renderer.toneMapping = NoToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.info.autoReset = false;
    this.canvas = renderer.domElement;
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
    holder.append(this.canvas);

    this.scene.background = new Color('#17132a');
    this.sun.castShadow = true;
    const shadow = this.sun.shadow;
    shadow.mapSize.setScalar(this.#soft ? 2048 : 1024);
    shadow.radius = 3.2; shadow.normalBias = 0.03; shadow.bias = -0.0006; shadow.intensity = 0.86;
    this.rim.position.set(7, 7, -12);
    this.scene.add(this.sun, this.sun.target, this.sky, this.rim);

    const target = (depth: boolean) => {
      const t = new WebGLRenderTarget(1, 1, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, samples: depth && !(this.#still && !this.#soft) ? 4 : 0, depthBuffer: depth });
      if (depth) t.depthTexture = new DepthTexture(1, 1, UnsignedIntType);
      return t;
    };
    this.#targets = { main: target(true), a: target(false), b: target(false), glowA: target(false), glowB: target(false) };
    const shader = (fragmentShader: string, uniforms: Record<string, { value: unknown }>) => new ShaderMaterial({ vertexShader: quad, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: NoBlending });
    const t = this.#targets;
    this.#pass = {
      scene: new Scene(), camera: new OrthographicCamera(), mesh: new Mesh(new PlaneGeometry(2, 2)),
      split: shader(splitShader, { tMap: { value: t.main.texture } }), glow: shader(glowShader, { tMap: { value: t.main.texture } }),
      blur: shader(blurShader, { tMap: { value: null }, uStep: { value: new Vector2() } }),
      final: shader(finalShader, {
        tMap: { value: t.main.texture }, tBlur: { value: t.a.texture }, tGlow: { value: t.glowA.texture }, tDepth: { value: t.main.depthTexture }, uNear: { value: this.camera.near }, uFar: { value: this.camera.far },
        uFocus: { value: 26 }, uRange: { value: 7 }, uBlur: { value: this.#soft ? 1 : 0 }, uTime: { value: 0 }, uExposure: { value: 1 }, uDim: { value: 0 }, uSize: { value: this.#size }, uShade: { value: new Color('#37305f') },
      }),
    };
    this.#pass.mesh.frustumCulled = false;
    this.#pass.scene.add(this.#pass.mesh);

    this.#watch = new ResizeObserver(() => this.resize());
    this.#watch.observe(holder);
    this.resize();
  }

  /** Light of an hour of the day. */
  mood(m: { sun: string; power: number; from: readonly [number, number, number]; sky: string; ground: string; fill: number; rim: string; shade: string }): void {
    this.sun.color.set(m.sun); this.sun.intensity = m.power; this.#sunFrom.set(...m.from); this.#span = 0;
    this.sky.color.set(m.sky); this.sky.groundColor.set(m.ground); this.sky.intensity = m.fill;
    this.rim.color.set(m.rim);
    (this.#pass.final.uniforms.uShade!.value as Color).set(m.shade);
  }

  add<L extends Layer>(layer: L): L { this.#layers.add(layer); if (layer.root) this.scene.add(layer.root); return layer; }

  /** Starts drawing. Without it, `step` can drive the scene by hand. */
  start(): void {
    if (this.#gone) return;
    if (this.#still) { void this.#settle(); return; }
    const loop = (now: number) => {
      this.#frame = requestAnimationFrame(loop);
      const ms = this.#last ? now - this.#last : 16;
      this.#last = now;
      if (!document.hidden) this.#pace(ms);
      this.step(ms);
      this.draw();
    };
    this.#frame = requestAnimationFrame(loop);
  }

  /** Lets time run without drawing. A tool that wants a picture asks for one with the event `keepverse:draw`. */
  async #settle(): Promise<void> {
    const draw = () => this.draw();
    addEventListener('keepverse:draw', draw);
    while (!this.#gone) {
      const moved = this.clock.busy;
      this.step(50);
      await new Promise(done => setTimeout(done, moved ? 0 : 30));
    }
    removeEventListener('keepverse:draw', draw);
  }

  #pace(ms: number): void {
    this.#slow = ms > 21 && ms < 400 ? this.#slow + 1 : Math.max(0, this.#slow - 2);
    if (this.#slow < 45 || this.#scale <= 0.5) return;
    this.#slow = 0;
    this.#scale = Math.max(0.5, this.#scale * 0.84);
    this.resize();
  }

  step(ms: number): void {
    this.clock.tick(ms);
    sheetTime(this.clock.now / 1000);
    const dt = Math.min(ms, 50) / 1000;
    for (const layer of this.#layers) layer.update?.(dt, this.clock.now / 1000);
    this.#aim(dt);
  }

  resize(): void {
    const holder = this.canvas.parentElement!;
    const w = Math.max(1, holder.clientWidth), h = Math.max(1, holder.clientHeight);
    // Above about 3 million pixels the eye gains nothing and a laptop loses frames.
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt((this.#soft ? 2.9e6 : 1.6e6) / (w * h))) * this.#scale;
    this.#renderer.setPixelRatio(ratio);
    this.#renderer.setSize(w, h, false);
    this.#renderer.getDrawingBufferSize(this.#size);
    const { x, y } = this.#size, half = (n: number, by: number) => Math.max(1, Math.round(n / by));
    this.#targets.main.setSize(x, y);
    for (const t of [this.#targets.a, this.#targets.b]) t.setSize(half(x, 3), half(y, 3));
    for (const t of [this.#targets.glowA, this.#targets.glowB]) t.setSize(half(x, 5), half(y, 5));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.#aim(0);
  }

  /** Where the camera rests from now on. It eases there, unless it is looking at something: then it rests there next. */
  rest(view: Partial<View>): void {
    const away = this.#away;
    this.#rest = { ...this.#rest, ...view };
    if (!away) this.#go(this.#rest);
  }

  /** Moves the camera towards a part of the page; no argument returns to the whole page. */
  look(view: Partial<View> = {}): void {
    this.#away = !this.#calm && Object.keys(view).length > 0;
    this.#go(this.#away ? { ...this.#rest, ...view } : this.#rest);
  }

  #go(view: View): void { for (const key of Object.keys(this.#view) as (keyof View)[]) this.#view[key].target = view[key]; }

  /** The pointer, -1 to 1, shifts the viewpoint a little so that depth is felt. */
  lean(x: number, y: number): void { if (!this.#calm) { this.#lean.x.target = x; this.#lean.y.target = y; } }

  /** A knock on the table. */
  kick(x: number, y: number, strength = 1): void {
    if (this.#calm) return;
    this.#kick.x.speed += x * strength * 7; this.#kick.y.speed += y * strength * 7; this.#kick.roll.speed += (x >= 0 ? -1 : 1) * strength * 0.22;
  }

  #aim(dt: number): void {
    const v = this.#view, k = this.#kick;
    for (const s of [...Object.values(v), this.#lean.x, this.#lean.y, k.x, k.y, k.roll]) s.step(dt);
    const wide = Math.max(1, 1.62 / this.camera.aspect);
    const away = distance(v.near.value, this.camera.aspect), pitch = v.pitch.value - this.#lean.y.value * 0.035, swing = v.swing.value + this.#lean.x.value * 0.07;
    const target = new Vector3(v.x.value, v.y.value, v.z.value);
    this.camera.position.set(target.x + Math.sin(swing) * Math.cos(pitch) * away, target.y + Math.sin(pitch) * away, target.z + Math.cos(swing) * Math.cos(pitch) * away);
    this.camera.lookAt(target);
    this.camera.translateX(k.x.value * 0.1); this.camera.translateY(k.y.value * 0.1); this.camera.rotateZ(k.roll.value * 0.1);
    this.camera.updateMatrixWorld();
    // Over a page larger than a field the eye sees farther, and as much more of it is sharp.
    const far = Math.max(90, away * 1.7);
    if (far !== this.camera.far) { this.camera.far = far; this.camera.updateProjectionMatrix(); this.#pass.final.uniforms.uFar!.value = far; }
    this.#shade(target, Math.max(1, Math.ceil(v.near.value * wide * 4) / 4));
    this.#pass.final.uniforms.uFocus!.value = away;
    this.#pass.final.uniforms.uRange!.value = 7.2 * wide * Math.max(1, v.near.value / 1.3);
  }

  /** Shadows belong to the part of the page that is looked at. They move by whole grains of the shadow map, as seen
   *  from the sun, so that a shadow does not crawl while the camera travels. */
  #shade(at: Vector3, span: number): void {
    const { shadow, target, position } = this.sun;
    if (span !== this.#span) {
      this.#span = span;
      Object.assign(shadow.camera, { left: -15 * span, right: 15 * span, top: 13 * span, bottom: -11 * span, near: 1, far: 20 + 26 * span });
      shadow.camera.updateProjectionMatrix();
    }
    const back = this.#sunFrom.clone().normalize(), side = new Vector3(0, 1, 0).cross(back).normalize(), up = back.clone().cross(side), grain = (30 * span) / shadow.mapSize.x;
    const snap = (axis: Vector3) => Math.round(at.dot(axis) / grain) * grain;
    target.position.copy(side).multiplyScalar(snap(side)).addScaledVector(up, snap(up)).addScaledVector(back, at.dot(back));
    position.copy(target.position).addScaledVector(back, this.#sunFrom.length() * span);
  }

  draw(): void {
    // Whoever still asks a stage that was thrown away gets nothing. Drawing would tie the pictures that all stages share
    // to its renderer again, and they would hold its WebGL context for as long as the page lives.
    if (this.#gone) return;
    const r = this.#renderer, p = this.#pass, t = this.#targets;
    r.info.reset();
    r.setRenderTarget(t.main);
    r.render(this.scene, this.camera);
    const run = (material: ShaderMaterial, to: WebGLRenderTarget | null) => { p.mesh.material = material; r.setRenderTarget(to); r.render(p.scene, p.camera); };
    const blur = (from: WebGLRenderTarget, to: WebGLRenderTarget, x: number, y: number) => { p.blur.uniforms.tMap!.value = from.texture; (p.blur.uniforms.uStep!.value as Vector2).set(x / from.width, y / from.height); run(p.blur, to); };
    if (this.#soft) { run(p.split, t.a); blur(t.a, t.b, 1, 0); blur(t.b, t.a, 0, 1); }
    run(p.glow, t.glowA); blur(t.glowA, t.glowB, 1.3, 0); blur(t.glowB, t.glowA, 0, 1.3); blur(t.glowA, t.glowB, 2.6, 0); blur(t.glowB, t.glowA, 0, 2.6);
    p.final.uniforms.uTime!.value = (this.clock.now / 1000) % 7;
    p.final.uniforms.uDim!.value = this.dim;
    run(p.final, null);
  }

  /** Where a point of the scene is on the canvas, in CSS pixels. */
  project(point: Vector3): { x: number; y: number } {
    const p = point.clone().project(this.camera);
    return { x: (p.x * 0.5 + 0.5) * this.canvas.clientWidth, y: (0.5 - p.y * 0.5) * this.canvas.clientHeight };
  }

  /** Where a pointer touches the page at height `y`. */
  pick(clientX: number, clientY: number, y = 0): Vector3 | null { return this.ray(clientX, clientY).ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -y), new Vector3()); }

  /** The line of sight through a pointer, for asking what stands there. */
  ray(clientX: number, clientY: number): Raycaster {
    const box = this.canvas.getBoundingClientRect(), ray = new Raycaster();
    ray.setFromCamera(new Vector2(((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2), this.camera);
    return ray;
  }

  get cost(): { calls: number; triangles: number } { return { calls: this.#renderer.info.render.calls, triangles: this.#renderer.info.render.triangles }; }

  dispose(): void {
    this.#gone = true;
    cancelAnimationFrame(this.#frame);
    this.#watch.disconnect();
    for (const layer of this.#layers) layer.dispose?.();
    for (const t of Object.values(this.#targets)) { t.depthTexture?.dispose(); t.dispose(); }
    this.#renderer.dispose();
    this.#renderer.forceContextLoss();
    this.canvas.remove();
  }
}
