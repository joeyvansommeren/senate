// The page. Panels are written as text and painted into their box; only what changed is touched, so that
// a button that you press, and the place of the keyboard, survive four refreshes a second.

export const $ = (id: string) => document.getElementById(id)!;

/** Hiding a parent can leave its input taking keys until the next layout. */
export function blurInside(box: HTMLElement) {
  const active = document.activeElement;
  if (active instanceof HTMLElement && box.contains(active)) active.blur();
}

export function setHidden(box: HTMLElement, hidden: boolean) {
  if (box.hidden === hidden) return;
  if (hidden) blurInside(box);
  box.hidden = hidden;
}

const SVG = 'http://www.w3.org/2000/svg';
const lastHtml = new WeakMap<Element, string>();

/** A panel may keep some rows in place until the pointer rests. Try the whole change again next time. */
export function paint(box: Element, html: string, keep?: (wanted: DocumentFragment) => boolean) {
  if (lastHtml.get(box) === html) return;
  const wanted = document.createElement('template');
  wanted.innerHTML = html;
  if (keep?.(wanted.content)) {
    forgetPaint(box);
    return;
  }
  lastHtml.set(box, html);
  matchChildren(box, wanted.content);
}

/** Something else changed the inside of the box, so the same text must be painted again. */
export const forgetPaint = (box: Element) => lastHtml.delete(box);

function matchChildren(now: Node, wanted: Node) {
  const next = [...wanted.childNodes];
  next.forEach((node, i) => {
    const old = now.childNodes[i];
    if (!old) now.appendChild(node);
    else if (!isSame(old, node)) now.replaceChild(node, old);
    else matchNode(old, node);
  });
  while (now.childNodes.length > next.length) now.lastChild!.remove();
}

/** "data-key" says which thing an element is about: another thing gets a new element, and appears again. */
function isSame(a: Node, b: Node) {
  if (a.nodeName !== b.nodeName) return false;
  return !(a instanceof Element) || a.getAttribute('data-key') === (b as Element).getAttribute('data-key');
}

export function matchNode(old: Node, node: Node) {
  if (!(old instanceof Element)) {
    if (old.nodeValue !== node.nodeValue) old.nodeValue = node.nodeValue;
    return;
  }
  const wanted = node as Element;
  for (const { name } of [...old.attributes]) if (!wanted.hasAttribute(name)) old.removeAttribute(name);
  for (const { name, value } of wanted.attributes)
    if (old.getAttribute(name) !== value) old.setAttribute(name, value);
  if (old instanceof HTMLInputElement) {
    // The hand on a slider wins from the town.
    if (old !== document.activeElement || old.type !== 'range')
      old.value = wanted.getAttribute('value') ?? '';
    old.checked = wanted.hasAttribute('checked');
  }
  if (old.namespaceURI === SVG && old.outerHTML === wanted.outerHTML) return;
  matchChildren(old, wanted);
}

// ---------- what buttons do ----------
type Action = (element: HTMLElement) => void;
const actions = new Map<string, Action>();
/** Connects names to work. A button says data-do="name", a switch or slider says data-change="name". */
export function onAction(list: Record<string, Action>) {
  for (const [name, action] of Object.entries(list)) actions.set(name, action);
}

/** "heard" is called for each button that works. */
export function wireActions(
  heard: () => void,
  apply: (name: string, element: HTMLElement, run: () => void) => void,
) {
  const invoke = (name: string, element: HTMLElement) => {
    const run = actions.get(name);
    if (run) apply(name, element, () => run(element));
  };
  document.addEventListener('click', (e) => {
    const element = (e.target as Element).closest<HTMLElement>('[data-do]');
    if (!element || (element as HTMLButtonElement).disabled) return;
    heard();
    // After a mouse click the keyboard belongs to the map again.
    if (e.detail > 0 && !element.closest('dialog')) element.blur();
    invoke(element.dataset.do!, element);
  });
  // All our fields send input. A switch also sends change for the very same click.
  document.addEventListener('input', (e) => {
    const element = (e.target as Element).closest<HTMLElement>('[data-change]');
    if (element) invoke(element.dataset.change!, element);
  });
}

/** Joins the parts that exist. */
export const html = (...parts: (string | false | undefined | null | 0)[]) => parts.filter(Boolean).join('');

/** For words that come from a save: they stay words, and never become a part of the page. */
export const asText = (words: string) => words.replace(/[&<>"]/g, (sign) => `&#${sign.charCodeAt(0)};`);

/** Gives the player a file. The browser puts it with his downloads. */
export function download(file: Blob, name: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
