import { Color, MeshStandardMaterial, RepeatWrapping, type IUniform, type Texture } from 'three';
import { chance } from '#kit';
import { paint, sketch } from './cutout.ts';

/** What a sheet of paper can do besides being lit. All are numbers the motion code may change at any time. */
export interface PaperState {
  /** Curl around the upright axis, in radians per unit. */
  bend: IUniform<number>;
  /** Curl over the top, in radians per unit. */
  bow: IUniform<number>;
  /** 0 to 1: how far the sheet is torn open; `side` chooses the half that is kept (0 keeps both). */
  tear: IUniform<number>;
  side: IUniform<number>;
  /** Flash towards `tint`. */
  flash: IUniform<number>;
  tint: IUniform<Color>;
  /** 0 to 1: burnt away from the bottom up. */
  burn: IUniform<number>;
  /** Light of its own, for fire and gold. */
  glow: IUniform<number>;
}

export interface PaperMaterial extends MeshStandardMaterial { paper: PaperState }

let fibre: Texture | null = null;
function fibres(): Texture {
  if (fibre) return fibre;
  const size = 256, c = sketch(size, size), next = chance(3);
  c.fillStyle = '#808080';
  c.fillRect(0, 0, size, size);
  for (let i = 0; i < 2600; i++) {
    c.strokeStyle = `rgba(${next() < 0.5 ? '40,40,40' : '230,230,230'},${0.06 + next() * 0.14})`;
    c.lineWidth = 0.6 + next();
    const x = next() * size, y = next() * size, a = next() * 6.3, l = 3 + next() * 12;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
  }
  fibre = paint(c.canvas);
  fibre.colorSpace = '';
  fibre.wrapS = fibre.wrapT = RepeatWrapping;
  return fibre;
}

const common = /* glsl */`
uniform float uBend, uBow, uTear, uSide, uFlash, uBurn, uGlow; uniform vec3 uTint; uniform sampler2D uFibre;
varying vec3 vSheet;
float rag(float y){ return sin(y*7.1+1.3)*.085 + sin(y*19.7)*.04 + sin(y*53.)*.016 + sin(y*131.)*.007; }
float rough(vec2 p){ return sin(p.x*9.+sin(p.y*7.)*2.)*.5 + sin(p.x*23.-p.y*19.)*.3 + sin(p.y*41.+p.x*37.)*.2; }`;

/** Lit paper: fibre relief, soft back light, and the states above. */
export function paper(options: { map?: Texture | null; color?: string; rough?: number; metal?: number; tile?: number } = {}): PaperMaterial {
  const material = new MeshStandardMaterial({ map: options.map ?? null, color: options.color ?? '#ffffff', roughness: options.rough ?? 0.93, metalness: options.metal ?? 0 }) as PaperMaterial;
  const state: PaperState = {
    bend: { value: 0 }, bow: { value: 0 }, tear: { value: 0 }, side: { value: 0 }, flash: { value: 0 }, tint: { value: new Color('#fff6dc') }, burn: { value: 0 }, glow: { value: 0 },
  };
  material.paper = state;
  const tile = (options.tile ?? 1.6).toFixed(3);
  material.customProgramCacheKey = () => `paper${tile}`;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uBend: state.bend, uBow: state.bow, uTear: state.tear, uSide: state.side, uFlash: state.flash, uTint: state.tint, uBurn: state.burn, uGlow: state.glow, uFibre: { value: fibres() } });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>${common}`).replace('#include <begin_vertex>', /* glsl */`
      vec3 transformed = vec3(position); vSheet = position;
      if (abs(uBow) > .0005) { float a = transformed.y*uBow; float r = 1./uBow - transformed.z; transformed.y = sin(a)*r; transformed.z = 1./uBow - cos(a)*r; }
      if (abs(uBend) > .0005) { float a = transformed.x*uBend; float r = 1./uBend - transformed.z; transformed.x = sin(a)*r; transformed.z = 1./uBend - cos(a)*r; }`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>${common}`)
      .replace('#include <map_fragment>', /* glsl */`#include <map_fragment>
      float fibreHere = texture2D(uFibre, vSheet.xy*${tile} + vSheet.z*.7).r;
      diffuseColor.rgb *= .9 + .2*fibreHere;
      float torn = vSheet.x*.94 + (vSheet.y-1.)*.34 - rag(vSheet.y);
      if (uSide != 0.) { float d = torn*uSide; if (d < 0.) discard; diffuseColor.rgb = mix(vec3(1.,.97,.9), diffuseColor.rgb, smoothstep(.02,.06, d + rag(vSheet.y*3.)*.2)); }
      float charLine = 0.;
      if (uBurn > 0.) { float b = vSheet.y*.42 + rough(vSheet.xy)*.12 + .15 - uBurn*1.55; if (b < 0.) discard; charLine = 1.-smoothstep(.0,.05,b); diffuseColor.rgb = mix(vec3(.05,.03,.04), diffuseColor.rgb, smoothstep(.02,.24,b)); }
      diffuseColor.rgb = mix(diffuseColor.rgb, uTint, uFlash);`)
      .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
      { vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition); float h = fibreHere*.007; vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1); vec3 g = sign(det)*(dFdx(h)*r1 + dFdy(h)*r2); normal = normalize(abs(det)*normal - g); }`)
      .replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb*uGlow + uTint*uFlash*.35 + vec3(2.6,.7,.12)*charLine;`);
  };
  return material;
}
