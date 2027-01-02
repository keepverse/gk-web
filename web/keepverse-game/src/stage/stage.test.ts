import { afterEach, expect, it, vi } from 'vitest';
import { defaultSettings } from '#kit';
import { Stage } from './stage.ts';

const render = vi.hoisted(() => vi.fn());
vi.mock('three', async original => ({
  ...(await original<typeof import('three')>()),
  WebGLRenderer: class {
    domElement = { style: {}, remove() {} };
    shadowMap = {};
    info = { reset() {} };
    render = render;
    setRenderTarget() {} setPixelRatio() {} setSize() {} getDrawingBufferSize() {} dispose() {} forceContextLoss() {}
  },
}));
afterEach(() => vi.unstubAllGlobals());

it('draws nothing when asked after it was thrown away', () => {
  const page = new EventTarget();
  for (const name of ['addEventListener', 'removeEventListener'] as const) vi.stubGlobal(name, page[name].bind(page));
  vi.stubGlobal('devicePixelRatio', 1);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('cancelAnimationFrame', () => {});
  const holder = { clientWidth: 640, clientHeight: 360, append: (canvas: { parentElement?: unknown }) => { canvas.parentElement = holder; } };
  const stage = new Stage(holder as unknown as HTMLElement, { ...defaultSettings(), still: true });
  stage.start();
  page.dispatchEvent(new Event('keepverse:draw'));
  expect(render).toHaveBeenCalled();
  // A still stage stops listening only when its own wait is over, so this call still reaches it.
  render.mockClear();
  stage.dispose();
  page.dispatchEvent(new Event('keepverse:draw'));
  expect(render).not.toHaveBeenCalled();
});
