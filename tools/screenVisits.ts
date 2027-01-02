import { ok } from 'node:assert/strict';
import type { Page } from 'playwright-core';
import type { Town } from '../src/sim/town';
import type { View } from '../src/view/view';
import { ready } from './screenTown';

declare const game: { town: Town; view: View; refresh(): void };

// Pick a real walker and a real home through the map. Both the left and right buttons have a window.
export async function visits(page: Page, shot?: (name: string) => Promise<void>) {
  for (const person of [true, false]) {
    for (const button of ['right', 'left'] as const) {
      const point = await page.evaluate((person) => {
        const { town, view } = game;
        const wall = document.getElementById('tools')!.getBoundingClientRect().left;
        const centre = wall / 2;
        const origin = { left: view.world.x, top: view.world.y };
        const visible = (x: number, y: number) =>
          x > 110 &&
          x < wall - 55 &&
          y > 130 &&
          y < innerHeight - 115 &&
          document.elementFromPoint(x, y) === view.app.canvas;
        if (person) {
          const { x, y, scale } = view.world;
          for (const [id, { box }] of [...view.figures].sort(
            (a, b) =>
              Math.abs(x + a[1].box.x * scale.x - centre) - Math.abs(x + b[1].box.x * scale.x - centre),
          )) {
            if (!box.visible || !box.parent) continue;
            const px = x + box.x * scale.x,
              py = y + (box.y - 14) * scale.y;
            if (visible(px, py) && view.walkerUnder(town, px, py)?.id === id)
              return { ...origin, x: px, y: py };
          }
        } else
          for (let y = innerHeight / 2 - 65; y < innerHeight - 110; y += 12)
            for (let x = centre - 64; x < wall - 60; x += 12) {
              if (!visible(x, y) || view.walkerUnder(town, x, y)) continue;
              const b = view.buildingUnder(town, x, y);
              if (b?.kind === 'plot' && b.live) return { ...origin, x, y };
            }
        throw Error('No visible target');
      }, person);
      await page.mouse.click(point.x, point.y, { button });
      const box = button === 'right' ? '#card.open' : '#info';
      await page.waitForSelector(box);
      await ready(page);
      await page.waitForFunction(() => !game.view.glide);
      await page.mouse.move(2, 2);
      const name = `${person ? 'person' : 'building'}-${button}`;
      await shot?.(name);
      const issues = await page.evaluate(
        ({ point, box, person }) => {
          const el = document.querySelector<HTMLElement>(box)!;
          const r = el.getBoundingClientRect();
          // The card's pointer deliberately reaches beyond its paper.
          const words = el.querySelector('#card-words') ?? el;
          const problems = [];
          point.x += game.view.world.x - point.left;
          point.y += game.view.world.y - point.top;
          if (person && !el.querySelector('blockquote')) problems.push('no voice');
          if (
            r.left < 0 ||
            r.top < 0 ||
            r.bottom > innerHeight + 1 ||
            words.scrollWidth > words.clientWidth + 1
          )
            problems.push('outside');
          if (point.x >= r.left && point.y >= r.top && point.x <= r.right && point.y <= r.bottom)
            problems.push(`covered ${JSON.stringify({ point, r: r.toJSON(), world: game.view.world.x })}`);
          for (const id of ['panel', 'rail']) {
            const one = document.getElementById(id)!;
            const other = one.getBoundingClientRect();
            if (getComputedStyle(one).visibility === 'hidden') {
              if (innerWidth > 1000 || id === 'rail') problems.push(`hidden ${id}`);
            } else if (other.left < r.right && other.right > r.left) problems.push(`covers ${id}`);
          }
          return problems;
        },
        { point, box, person },
      );
      ok(!issues.length, `${name} ${page.viewportSize()?.width} ${issues}`);
      if (page.viewportSize()!.width === 900) await page.click(`${box} .back`);
      else await page.keyboard.press('Escape');
      await page.waitForSelector(box, { state: 'hidden' });
      ok(await page.isVisible('#panel'));
    }
  }
}
