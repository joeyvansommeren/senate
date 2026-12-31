// Neighbouring homes can share a wish at half size. Only an edge counts, never a corner or a street.
import { NEED_NAMES } from '../data/text';
import { neighbours, tilesOf } from '../sim/ground';
import type { Town } from '../sim/town';
import type { Need } from '../sim/types';
import type { View } from './view';

export interface Sign {
  x: number;
  y: number;
  icon: string;
  isBad: boolean;
  isLoud: boolean;
  /** Only a wish from a home can join its neighbours. */
  home?: number;
  count?: number;
}

export function groupsOf(t: Town, signs: Sign[]) {
  const waiting = new Map<number, Sign>();
  for (const sign of signs) if (sign.home && !sign.isBad) waiting.set(sign.home, sign);
  const groups: Sign[][] = [];
  for (const [id, first] of waiting) {
    waiting.delete(id);
    const group = [first];
    for (const member of group) {
      for (const tile of tilesOf(t, t.bld(member.home!)!)) {
        for (const next of neighbours(t, tile)) {
          const other = t.buildingAt[next];
          const wish = waiting.get(other);
          if (wish?.icon !== first.icon) continue;
          group.push(wish);
          waiting.delete(other);
        }
      }
    }
    if (group.length >= 3) groups.push(group);
  }
  return groups;
}

/** Keep the point on a roof, even where the street bends. */
function middle(group: Sign[]) {
  const x = group.reduce((n, s) => n + s.x, 0) / group.length;
  const y = group.reduce((n, s) => n + s.y, 0) / group.length;
  const distance = (s: Sign) => (x - s.x) ** 2 + (y - s.y) ** 2;
  return group.reduce((a, b) => (distance(a) <= distance(b) ? a : b));
}

interface Target {
  label: HTMLElement;
  sign: Sign;
  x?: number;
  y?: number;
}
export interface Wishes {
  targets: Map<number, Target>;
  pointer?: { x: number; y: number };
  over?: number;
}

/** A keyboard stop for each count. The canvas keeps all pointer events, including drags and zoom. */
function targetFor(v: View, sign: Sign, count: number) {
  const { targets } = v.marks.wishes;
  const id = sign.home!;
  let target = targets.get(id);
  if (!target) {
    const label = document.createElement('span');
    label.className = 'wish';
    label.tabIndex = 0;
    label.setAttribute('role', 'img');
    label.onfocus = label.onblur = () => {
      v.marks.key = '';
    };
    v.app.canvas.parentElement!.append(label);
    target = { label, sign };
    targets.set(id, target);
  }
  target.sign = sign;
  target.label.setAttribute('aria-label', `${NEED_NAMES[sign.icon as Need]} ${count}`);
  return target.label;
}

/** The map can move under a still pointer. Only redraw when it enters or leaves a count. */
export function placeWishes(v: View) {
  const wishes = v.marks.wishes;
  const { pointer, targets } = wishes;
  if (!targets.size) {
    wishes.over = undefined;
    return;
  }
  const { world, app } = v;
  let over: number | undefined;
  for (const [id, target] of targets) {
    const { sign, label } = target;
    const x = Math.round(world.x + sign.x * world.scale.x);
    const y = Math.round(world.y + sign.y * world.scale.y) - 14;
    if (target.x !== x || target.y !== y) {
      label.style.transform = `translate(${x}px,${y}px)`;
      target.x = x;
      target.y = y;
    }
    const hidden = x < 0 || y < 0 || x >= app.screen.width || y >= app.screen.height;
    if (hidden !== label.hidden) label.hidden = hidden;
    if (pointer && Math.abs(pointer.x - x - 7) < 20 && Math.abs(pointer.y - y) < 13) over = id;
  }
  if (over !== wishes.over) v.marks.key = '';
  wishes.over = over;
}

export function groupWishes(v: View, t: Town, signs: Sign[]) {
  const { targets } = v.marks.wishes;
  const groups = v.world.scale.x === 0.5 ? groupsOf(t, signs) : [];
  if (!groups.length && !targets.size) return signs;
  const keep = new Set<number>();
  const hidden = new Set<Sign>();
  for (const group of groups) {
    const sign = middle(group);
    const label = targetFor(v, sign, group.length);
    keep.add(sign.home!);
    if (label === document.activeElement || v.marks.wishes.over === sign.home || group.some((s) => s.isLoud))
      continue;
    sign.count = group.length;
    for (const one of group) if (one !== sign) hidden.add(one);
  }
  for (const [id, target] of targets) {
    if (keep.has(id)) continue;
    target.label.remove();
    targets.delete(id);
  }
  placeWishes(v);
  return signs.filter((s) => !hidden.has(s));
}
