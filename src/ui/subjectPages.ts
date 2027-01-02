import { isFountain } from '../data/fountains';
import { BUILDING_NAMES } from '../data/text';
import { FACT, REPORT, SCREEN } from '../data/text/screen';
import { hasRoof, heatWord, openRoofs } from '../sim/fire';
import { dryPlaces } from '../sim/ground';
import { html, onAction } from './dom';
import { game } from './game';
import { godsTable } from './gods';
import { type PageHtml, placeRow } from './ledger';
import { waterTable, worksTable } from './pageGoals';
import { councilWorks } from './promises';
import { projects, sourcesOf } from './subjectCounts';
import { goToTrouble } from './troubles';
import { hasDefence } from './war/defence';

export function subjectPage(page: 'water' | 'safety' | 'works' | 'culture'): PageHtml {
  const { town } = game;
  switch (page) {
    case 'water': {
      const sources = town.state.blds.filter((b) => b.kind === 'well' || isFountain(b.kind));
      const served = new Map<number, number>();
      for (const b of town.state.blds) {
        if (b.kind === 'plot' && b.live && b.at.water !== undefined)
          served.set(b.at.water, (served.get(b.at.water) ?? 0) + 1);
      }
      const rows = sources.map((b) =>
        placeRow(BUILDING_NAMES[b.kind], [`<td>${REPORT.supplied}</td><td>${served.get(b.id) ?? 0}</td>`], b),
      );
      return {
        says: REPORT.waterTable,
        body: html(
          waterTable(),
          rows.length > 0 && `<table><tbody>${rows.join('')}</tbody></table>`,
          ...town.state.blds
            .filter((b) => dryPlaces(town).has(b.id))
            .map(
              (b) =>
                `<button class="flat item" data-do="show-building" data-id="${b.id}">${BUILDING_NAMES[b.kind]} · ${FACT.drink}</button>`,
            ),
          !sources.length && `<p>${REPORT.noWater}</p>`,
        ),
      };
    }
    case 'safety': {
      const list = openRoofs(town);
      const unguarded = new Set(list);
      const roofs = town.state.blds
        .filter((b) => hasRoof(b) && (unguarded.has(b) || b.heat))
        .sort((a, b) => (b.heat ?? 0) - (a.heat ?? 0));
      return {
        says: REPORT.safety(String(list.length)),
        body: html(
          roofs.length > 0 &&
            `<table><tbody>${roofs.map((b) => placeRow(BUILDING_NAMES[b.kind], [`<td>${heatWord(b.heat ?? 0)}</td>`], b)).join('')}</tbody></table>`,
          hasDefence() && `<button data-do="page" data-page="defence">${SCREEN.war}</button>`,
        ),
      };
    }
    case 'culture':
      return {
        says: REPORT.rites,
        body: godsTable(),
      };
    case 'works':
      return {
        says: REPORT.worksTable,
        body: worksTable() + councilLinks() || `<p>${REPORT.none}</p>`,
      };
  }
}
export function councilLinks() {
  const sites = projects(game.town);
  return councilWorks(game.town)
    .filter((one) => !sites.some((b) => one.ids?.includes(b.id)))
    .map((one) => `<button class="flat item" ${one.action}>${one.what}</button>`)
    .join('');
}
export function waterLinks() {
  const sources = sourcesOf(game.town);
  return (['full', 'well'] as const)
    .map((key) => {
      const list = sources[key];
      return list.length
        ? `<button class="flat item" data-do="water-tour" data-source="${key}"><span>${FACT[key]} · ${list.length}</span><b>${FACT.show}</b></button>`
        : '';
    })
    .join('');
}
onAction({
  'water-tour': ({ dataset }) => {
    const key = dataset.source === 'full' ? 'full' : 'well';
    const ids = sourcesOf(game.town)[key].map((b) => b.id);
    if (ids.length)
      goToTrouble({ key, ids, text: FACT[key], why: '', about: key === 'full' ? 'building' : 'home' });
  },
});
