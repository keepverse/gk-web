type Child = Node | string | number | null | undefined | false;
type Props = Record<string, unknown>;

/** Makes one element. `on*` are listeners, `class` and `style` are strings, the rest are attributes. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props | null, ...children: (Child | Child[])[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props ?? {})) {
    if (value == null || value === false) continue;
    if (name.startsWith('on')) node.addEventListener(name.slice(2).toLowerCase(), value as EventListener);
    else node.setAttribute(name, value === true ? '' : String(value));
  }
  node.append(...children.flat().filter((c): c is Node | string | number => c != null && c !== false).map(c => (c instanceof Node ? c : String(c))));
  return node;
}

/** Turns trusted SVG text, written in this package, into an element. */
export function svg(markup: string, className = ''): SVGSVGElement {
  const holder = document.createElement('div');
  holder.innerHTML = markup;
  const node = holder.firstElementChild as SVGSVGElement;
  if (className) node.setAttribute('class', className);
  node.setAttribute('aria-hidden', 'true');
  return node;
}
