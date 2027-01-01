// An aim of one's own: what people shall say of a free town after its last rank. Nobody has to choose one. Each asks for two or
// three things, and what is reached stays reached. The numbers are proved by play: bun tools/aims.ts. On four maps a player who
// wants an aim reaches it in 2 to 7 years, and a careful one who does nothing for it never did in 10. So each has one goal that
// nobody reaches by accident. See docs/plan/40-sagas.md, section 11. The rules are in sim/aim.ts, the words in text/aims.ts.
import type { MapDef, ToolName } from '../sim/types';
import type { CountName } from './counts';

export interface AimGoal {
  count: CountName;
  of: number;
  /** It must be so on the first day of this many months. They need not follow each other. */
  months?: number;
  /** What the guide puts in the hand of the player. */
  tool?: ToolName;
}
export const AIM_IDS = ['potters', 'quiet', 'table', 'harbour', 'families', 'work'] as const;
export type AimId = (typeof AIM_IDS)[number];
export const isAim = (id: unknown): id is AimId => (AIM_IDS as readonly unknown[]).includes(id);

export const AIMS: Record<AimId, AimGoal[]> = {
  // Who does nothing for it makes at most 18 loads, and has two partners.
  potters: [
    { count: 'made:pottery', of: 20, tool: 'kiln' },
    { count: 'partners', of: 3, tool: 'gateInn' },
    { count: 'feast:mercury', of: 1, tool: 'mercury' },
  ],
  // He had these homes too on three maps of four. But Venus never got anything.
  quiet: [
    { count: 'quietFine', of: 15, months: 24 },
    { count: 'feast:venus', of: 1, tool: 'venus' },
  ],
  // And he had no vines.
  table: [
    { count: 'threeFoods', of: 8, months: 12 },
    { count: 'made:wine', of: 4, tool: 'winePress' },
  ],
  // Only where ships sail: today that is the mouth of the river.
  harbour: [
    { count: 'stages:port', of: 3, tool: 'port' },
    { count: 'ownShips', of: 2, tool: 'slip' },
    { count: 'leftOver', of: 600 },
  ],
  // Everybody had the people, and nobody a great house.
  families: [
    { count: 'greatHouses', of: 2, tool: 'elite' },
    { count: 'people:3', of: 500 },
  ],
  // One takes two years, two of them four to six.
  work: [{ count: 'greatWorks', of: 2, tool: 'camp' }],
};
/** So many cards lie on the table at once. */
export const AIMS_SHOWN = 3;
/** On these maps the player of tools/aims.ts did not reach it in ten years. It can be chosen there, and it stands behind the others. */
export const HARD_AIMS: Partial<Record<AimId, MapDef['key'][]>> = {
  potters: ['faesulae'],
  table: ['comum'],
  families: ['arretium-open', 'faesulae'],
};
