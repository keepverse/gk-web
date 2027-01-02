import type { Cutout, PaperMaterial, Puppet } from '#stage';
import { Mesh, type IUniform } from 'three';

/** Lets the light, and whoever stands behind, through some parts of a figure: 0 is paper, 1 is glass. The bones between them stay.
 *  A figure is one draw call, so this is a word more in the program of its sheet. */
export function veil(puppet: Puppet, cutout: Cutout, parts: readonly string[]): IUniform<number> {
  const clear: IUniform<number> = { value: 0 }, which = cutout.cards.flatMap((c, i) => (parts.includes(c.name) ? [i] : []));
  puppet.root.traverse(o => {
    if (!(o instanceof Mesh)) return;
    const sheet = o.material as PaperMaterial, own = sheet.onBeforeCompile, key = sheet.customProgramCacheKey();
    sheet.transparent = true;
    sheet.customProgramCacheKey = () => `${key} veil ${which.join()}`;
    sheet.onBeforeCompile = (shader, renderer) => {
      own.call(sheet, shader, renderer);
      shader.uniforms.uClear = clear;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vVeil;').replace('vSheet = position;', `vSheet = position; vVeil = ${which.map(i => `abs(aPart - ${i}.) < .5`).join(' || ') || 'false'} ? 1. : 0.;`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vVeil; uniform float uClear;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= 1. - .82*uClear*vVeil;');
    };
  });
  return clear;
}
