import { COUNCIL_NAMES, type PageName } from '../data/text';
import { REPORT } from '../data/text/screen';
import { monthlyBalance } from '../sim/money';
import { waterCounts } from '../view/waterPlan';
import { onRoad } from './cargo';
import { faceSvg } from './faces';
import { game } from './game';
import { occupied, projects } from './subjectCounts';
import type { Fact } from './subjectFacts';
export function factAction([, , , problem, tile]: Fact, id: number | undefined, page?: PageName) {
  if (tile !== undefined) return `data-do="show-place" data-place="${tile}"`;
  if (id !== undefined) return `data-do="show-building" data-id="${id}"`;
  return problem && page ? `data-do="page" data-page="${page}"` : '';
}
export function adviser(page: PageName) {
  const who =
    page === 'water'
      ? 'avillius'
      : page === 'money' || page === 'goods'
        ? 'petronius'
        : page === 'culture' || page === 'works'
          ? 'herennia'
          : undefined;
  if (!who) return '';
  const { town } = game;
  const name = COUNCIL_NAMES[who].name;
  const words =
    page === 'goods'
      ? REPORT.trade(onRoad(town))
      : page === 'money'
        ? REPORT.money(monthlyBalance(town))
        : page === 'water'
          ? REPORT.water(waterCounts(town).dry)
          : page === 'works'
            ? REPORT.works(projects(town).length)
            : REPORT.culture(occupied(town).filter((h) => h.at.shrine === undefined).length);
  return `<div class="adviser">${faceSvg(who, name, 64)}<div><b>${name}</b>${words ? `<p>${words}</p>` : ''}</div></div>`;
}
