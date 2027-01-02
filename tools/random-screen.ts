// Functions run inside the hidden page. Only the clock belongs to the player. The game still handles every input.

import type { Town } from '../src/sim/town';
import type { Kind } from '../src/sim/types';
import type { View } from '../src/view/view';

declare const game: { town: Town; view: View; tool: string; save: string; frame(now: number): void };
declare const window: Window & {
  clock: number;
  lastSaves: Map<string, string>;
  heard: string[];
};

export function watchPage() {
  game.view.app.stop();
  window.clock = performance.now();
  window.lastSaves = new Map();
  window.heard = [];
  for (const kind of ['click', 'input', 'change']) {
    document.addEventListener(
      kind,
      (event) => {
        const target = (event.target as Element).closest<HTMLElement>(
          kind === 'click' ? '[data-do]' : '[data-change]',
        );
        if (target && !target.matches(':disabled'))
          window.heard.push(target.dataset.do ?? target.dataset.change!);
      },
      true,
    );
  }
}

// Take the measurements in the same frame as the list of buttons. A long ledger may scroll vertically.
// A line that runs out of its cell or past a clipped edge still fails, even deep in the ledger.
export function readPage() {
  window.clock += 300;
  game.frame(window.clock);
  game.view.app.render();
  const top = [...document.querySelectorAll('dialog[open]')].at(-1);
  const scope = top ?? document.body;
  const visible = (e: Element) =>
    e.checkVisibility({ visibilityProperty: true }) && !!e.getClientRects().length;
  const issues: string[] = [];
  const name = (e: Element) => e.id || e.getAttribute('class') || e.localName;
  const range = document.createRange();
  const boxes = top ? [top] : [...scope.querySelectorAll('#hud > *, #crossing, #tip')];
  for (const box of boxes) {
    if (!visible(box) || box.matches('#card:not(.open)')) continue;
    const rect = box.getBoundingClientRect();
    if (rect.left < -1 || rect.top < -1 || rect.right > innerWidth + 1 || rect.bottom > innerHeight + 1)
      issues.push(
        `${name(box)} outside page at ${[rect.x, rect.y, rect.width, rect.height].map(Math.round)}`,
      );
    const words = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    while (words.nextNode()) {
      const node = words.currentNode;
      const parent = node.parentElement!;
      if (!node.textContent?.trim() || parent.closest('svg, .heard') || !visible(parent)) continue;
      range.selectNodeContents(node);
      const text = range.getBoundingClientRect();
      if (!text.width) continue;
      for (let e: Element | null = parent; e; e = e.parentElement) {
        const style = getComputedStyle(e);
        if (style.display === 'inline' || style.display === 'contents') continue;
        const bounds = e.getBoundingClientRect();
        // Auto scrollers show their children in parts. Check the contents up to that boundary.
        const scrolls = ['auto', 'scroll'].includes(style.overflowY);
        // A font's full ascent and descent can be taller than a line, especially in the title.
        // Check height against the actual enclosing control or panel, not the heading's line height.
        const fixed = e === box || e.matches('button, td, th, .box') || style.overflowY === 'hidden';
        const over = Math.max(
          bounds.left - text.left,
          text.right - bounds.right,
          !fixed || scrolls ? 0 : Math.max(bounds.top - text.top, text.bottom - bounds.bottom),
        );
        if (over > 2) {
          issues.push(
            `${name(box)} / ${name(e)} by ${Math.round(over)}px: ${node.textContent.trim().slice(0, 65)}`,
          );
          break;
        }
        if (scrolls || e === box || style.position === 'absolute') break;
      }
    }
  }
  const controls = [...scope.querySelectorAll<HTMLElement>('[data-do], [data-change]')].flatMap(
    (e, index) => {
      if (e.matches(':disabled') || !visible(e) || e.closest('#card:not(.open)')) return [];
      const {
        do: act,
        change,
        tool,
        group,
        page,
        map,
        scenario,
        surface,
        form,
        good,
        kind,
        loads,
        answer,
        ask,
        hire,
        show,
        month,
        stage,
      } = e.dataset;
      const action = act ?? change!;
      const choice = [
        tool,
        page,
        map,
        scenario,
        surface,
        form,
        group,
        good,
        kind,
        loads,
        answer,
        ask,
        hire,
        action === 'show-council' && e.dataset.place,
        show,
        month,
        stage,
        e.matches('input[type=radio]') && (e as HTMLInputElement).value,
      ]
        .filter(Boolean)
        .join(' ');
      return [
        {
          index,
          action,
          key: choice ? `${action} ${choice}` : action,
          panel: e.closest('[id]')?.id,
          text: e.matches('input[type=text]'),
        },
      ];
    },
  );
  const { state } = game.town;
  const inTown = !document.querySelector('#screen-title');
  // More than one town may lie at a place, so only the game knows which of them this is.
  const slot = inTown ? game.save : '';
  const saves: Record<string, string> = {};
  for (const key of Object.keys(localStorage)) {
    if (!/^senate-save-(game$|free-|scenario-)/.test(key)) continue;
    const text = localStorage.getItem(key)!;
    if (window.lastSaves.get(key) !== text) {
      saves[key] = text;
      window.lastSaves.set(key, text);
    }
  }
  const set = localStorage.getItem(`senate-place-${slot}`);
  if (slot && !localStorage.getItem(set ? `senate-set-${set}-${slot}` : `senate-save-${slot}`))
    throw Error(`No save for ${slot}`);
  const modal = top?.id ?? (document.querySelector('#card.open') ? 'card' : '');
  const ledger = document.querySelector<HTMLElement>('#ledger:not([hidden]) article')?.dataset.key;
  const panel = ['subject-list', 'ledger', 'info', 'notice'].find((id) => {
    const box = document.getElementById(id)!;
    return (id !== 'notice' || box.querySelector('[data-do=close-notice]')) && visible(box);
  });
  return {
    modal,
    ledger,
    map: state.map,
    large: state.freePlay?.seen.includes('largeBaths'),
    panel,
    small: visible(document.getElementById('small')!),
    typing: document.activeElement?.matches('input[type=text]'),
    slot,
    tick: state.tick,
    tool: game.tool,
    controls,
    issues,
    saves,
    keys: Object.keys(localStorage),
    heard: window.heard.splice(0),
    calm: !top && document.body.classList.contains('calm'),
    unsaved: !!document.querySelector('[data-key=unsaved]'),
  };
}

/** The save of this town. One that was copied, or came from a file, lies in a set of its own: see places.ts. */
export function saveText(slot: string) {
  const set = localStorage.getItem(`senate-place-${slot}`);
  return localStorage.getItem(set ? `senate-set-${set}-${slot}` : `senate-save-${slot}`);
}

// A bridge takes a straight drag between two banks. Pick only places the mouse really can reach.
export function visibleBanks(pairs: [number, number][]) {
  const { town, view } = game;
  const wanted = new Set(pairs.flat());
  const found = new Map<number, [number, number]>();
  const step = Math.max(12, Math.round(view.world.scale.x * 22));
  for (let y = 80; y < innerHeight; y += step / 2)
    for (let x = 0; x < innerWidth; x += step) {
      const tile = view.tileUnder(town, x, y);
      if (wanted.has(tile) && document.elementFromPoint(x, y) === view.app.canvas) found.set(tile, [x, y]);
    }
  return pairs
    .filter(([a, b]) => found.has(a) && found.has(b))
    .map(([a, b]) => [found.get(a)!, found.get(b)!]);
}

// A random patch of grass is easy to hit. Mix in the places and people that are actually in view.
// With a kind only buildings of that kind count.
export function mapPoint([draw, kind]: [number, Kind?]) {
  const { buildings, figures, ruins, crossings, app } = game.view;
  const wanted = [...buildings].filter(([id]) => !kind || game.town.bld(id)?.kind === kind);
  const boxes = [
    ...wanted.map(([, item]) => item.box),
    ...(kind ? [] : [...figures.values(), ...ruins.values()].map((item) => item.box)),
    ...(kind ? [] : [...crossings.values()].flatMap((bridge) => bridge.bands)),
  ];
  for (let i = 0; i < boxes.length; i++) {
    const box = boxes[(draw + i) % boxes.length];
    if (!box.visible) continue;
    const bounds = box.getBounds();
    const x = (bounds.minX + bounds.maxX) / 2;
    const y = (bounds.minY + bounds.maxY) / 2;
    if (Number.isFinite(x + y) && document.elementFromPoint(x, y) === app.canvas) return { x, y };
  }
}

// Both the portrait and the small map have their own mouse handlers, without a named button.
export function canvasPoint([selector, across, down]: [string, number, number]) {
  const canvas = document.querySelector(selector);
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  const x = rect.left + rect.width * across;
  const y = rect.top + rect.height * down;
  if (document.elementFromPoint(x, y) === canvas) return { x, y };
}

export function buttonPoint(index: number) {
  const scope = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body;
  const e = scope.querySelectorAll<HTMLElement>('[data-do], [data-change]')[index];
  if (!e) return;
  e.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  const box = e.getBoundingClientRect();
  const y = box.top + box.height / 2;
  for (const fraction of [0.5, 0.2, 0.8]) {
    const x = box.left + box.width * fraction;
    const target = document.elementFromPoint(x, y);
    if (target?.closest('[data-do], [data-change]') === e) return { x, y };
  }
}

// Record the actual state before the pagehide save. Read it again after Continue, before the next tick.
export function snapshot() {
  return JSON.stringify(game.town.state);
}
