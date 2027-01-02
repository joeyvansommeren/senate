// A subject stays once discovered, even if its last building goes. Only simulation time admits another pair.
import { MONTH } from '../data/year';
import { piecesOf } from '../sim/beautyLayout';
import { coinTotal } from '../sim/coins';
import { stillHungry } from '../sim/doorShop';
import { heatStep } from '../sim/fire';
import { countPeople } from '../sim/homes';
import type { Town } from '../sim/town';
import { isArmed } from '../sim/war/book';
import { bestQuality, wantedBy } from '../view/plans';
import { type GroupName, groupOf } from './groups';

/** From so many people on the coins of a town are worth a look, also without a tax. */
const LARGE = 100;

export class Discovery {
  shown = new Set<GroupName>(['today', 'homes', 'water']);
  fresh = new Set<GroupName>();
  private arrivals: number[] = [];
  private until = new Map<GroupName, number>();
  private opening = true;

  update(t: Town, selected: GroupName, guide: GroupName[]) {
    const { tick, blds, freePlay } = t.state;
    const wants = new Set<GroupName>([selected, ...guide]);
    if (!this.shown.has('money') && (t.state.money < 0 || coinTotal(t, 'taxes') || countPeople(t) >= LARGE))
      wants.add('money');
    if (isArmed(t) || freePlay?.fire?.id !== undefined) wants.add('safety');
    if (freePlay?.order) wants.add('trade');
    if (piecesOf(t).length) wants.add('gardens');
    const best = this.shown.has('gods') ? 0 : bestQuality(t);
    for (const b of blds) {
      if (b.kind === 'plot' && b.live) {
        if (stillHungry(b)) wants.add('food');
        if (!this.shown.has('gods') && wantedBy(t, b, best) === 'shrine') wants.add('gods');
      }
      if (heatStep(b.heat) >= 2) wants.add('safety');
      if (b.work && (b.work.done || b.work.running || !t.isFixed(b))) wants.add('works');
      if (t.isFixed(b)) continue;
      if (b.kind === 'food' || b.kind === 'marketHall') wants.add('food');
      const name = groupOf(b.kind);
      if (name) wants.add(name);
    }
    const resume = this.opening && tick > 0;
    this.opening = false;
    this.arrivals = this.arrivals.filter((at) => tick - at < MONTH / 4);
    for (const name of wants) {
      if (this.shown.has(name)) continue;
      if (!resume && name !== selected && this.arrivals.length >= 2) break;
      this.shown.add(name);
      if (!resume) {
        this.arrivals.push(tick);
        this.fresh.add(name);
      }
    }
    this.fresh.delete(selected);
    for (const name of this.fresh) {
      if (!this.until.has(name)) this.until.set(name, tick + MONTH / 3);
      if (tick >= this.until.get(name)!) this.fresh.delete(name);
    }
  }
}
