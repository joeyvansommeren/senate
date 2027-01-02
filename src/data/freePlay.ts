// Free play: what each map offers, the steps of the guide, the deeds, and what the sign writer says on a date.
// The words are in src/data/text/freePlay.ts, the conditions in src/sim/freePlay.ts.
import type { Kind, PlaceName } from '../sim/types';
import type { EventDef, StepDef } from './episodes/script';
import { EVENTS_ALWAYS } from './episodes/two';
import { ROAD_NEWS } from './levels';

/** Good things that this land has and that a young town can begin with. The player chooses one, or something else. */
export interface Offer {
  tool: Kind;
  /** "Show me": the name of a sight or of a place of the map. */
  at: string | PlaceName;
}
export const OFFERS: Record<string, Offer[]> = {
  'arretium-open': [
    { tool: 'pigs', at: 'oakWood' },
    { tool: 'sheep', at: 'homeMeadow' },
    { tool: 'claypit', at: 'clay' },
  ],
  'river-mouth': [
    { tool: 'landing', at: 'lagoon' },
    { tool: 'sheep', at: 'homeMeadow' },
    { tool: 'claypit', at: 'clay' },
  ],
  comum: [
    { tool: 'landing', at: 'bay' },
    { tool: 'sheep', at: 'homeMeadow' },
    { tool: 'claypit', at: 'clay' },
  ],
  faesulae: [
    { tool: 'sheep', at: 'homeMeadow' },
    { tool: 'pigs', at: 'oakWood' },
    { tool: 'claypit', at: 'clay' },
  ],
};
/** On a map without offers. */
export const ANY_OFFER: Offer[] = [{ tool: 'claypit', at: 'clay' }];
/** What a town can eat, besides the grain that it buys. */
export const FOOD_OFFERS: Record<string, Offer[]> = {
  'arretium-open': [
    { tool: 'farm', at: 'fields' },
    { tool: 'beans', at: 'fields' },
    { tool: 'pigs', at: 'oakWood' },
  ],
  'river-mouth': [
    { tool: 'landing', at: 'lagoon' },
    { tool: 'beans', at: 'fields' },
    { tool: 'farm', at: 'fields' },
  ],
  comum: [
    { tool: 'landing', at: 'bay' },
    { tool: 'pigs', at: 'oakWood' },
    { tool: 'farm', at: 'fields' },
    { tool: 'beans', at: 'fields' },
  ],
  faesulae: [
    { tool: 'farm', at: 'fields' },
    { tool: 'pigs', at: 'oakWood' },
    { tool: 'beans', at: 'lowFields' },
    { tool: 'landing', at: 'fishing' },
  ],
};
/** This part of what the people eat must come from their own land. */
export const OWN_FOOD = 0.6;
export const FOOD_KINDS: Kind[] = ['farm', 'farmhouse', 'beans', 'pigs', 'landing', 'weir', 'shorehut'];
/** Everything that lives from the land. A player who begins with one of these has chosen too. */
export const LAND_KINDS: Kind[] = [...FOOD_KINDS, 'sheep', 'claypit', 'forester'];

/** The basics are the same everywhere. Then the land decides, and after the first Decent home he speaks of the
 * next rank: see sim/rankActs.ts. */
export const FREE_STEPS = [
  { id: 'street', tool: 'street', place: 'gate' },
  { id: 'plots', tool: 'plot', place: 'family' },
  { id: 'well', tool: 'well', place: 'plot' },
  { id: 'food', tool: 'food', place: 'family' },
  { id: 'store', tool: 'store', place: 'family' },
  { id: 'land' },
  { id: 'work' },
  { id: 'trade' },
  { id: 'eat' },
  { id: 'conduit', place: 'conduit' },
  // A bakery costs twelve wages a month, so what a home needs besides bread comes first.
  { id: 'corner', tool: 'fountain', place: 'plot' },
  { id: 'granary', tool: 'granary', place: 'family' },
  { id: 'bread', tool: 'bakery', place: 'granary' },
  { id: 'decent', tool: 'fountain', place: 'plot' },
] as const satisfies StepDef[];
export type FreeStepId = (typeof FREE_STEPS)[number]['id'];

export const FREE_DEEDS = [
  'barge',
  'shearing',
  'oaks',
  'bridge',
  'table',
  'comfort',
  'handsome',
  'years',
] as const;
export type FreeDeed = (typeof FREE_DEEDS)[number];
export const FREE_DEED_COUNTS = { foods: 4, homes: 5, handsome: 3, years: 10 };

export const FREE_EVENTS = [
  ...EVENTS_ALWAYS,
  // Where a player gets stuck.
  { id: 'winterRoad', kind: 'important', month: ROAD_NEWS, yearly: true },
  { id: 'coinsLast', kind: 'important' },
  { id: 'secondCrop', kind: 'hint' },
  { id: 'drySpring', kind: 'hint' },
  { id: 'rainBack', kind: 'news' },
  { id: 'mixedLoaf', kind: 'hint' },
  { id: 'snow', kind: 'news' },
  { id: 'stormOver', kind: 'news' },
  { id: 'riverRises', kind: 'important' },
  { id: 'riverGone', kind: 'news' },
  { id: 'barleyLeft', kind: 'hint' },
  { id: 'goldSand', kind: 'hint' },
  { id: 'brewhouse', kind: 'hint' },
  { id: 'firstBeer', kind: 'news' },
  { id: 'brickyard', kind: 'hint' },
  { id: 'noLand', kind: 'hint' },
  { id: 'farFish', kind: 'hint' },
  { id: 'refuses', kind: 'hint' },
  { id: 'quayWinter', kind: 'hint' },
  { id: 'limit', kind: 'hint', yearly: true },
  { id: 'carts', kind: 'hint' },
  { id: 'ditch', kind: 'hint' },
  { id: 'hillVines', kind: 'hint' },
  { id: 'stone', kind: 'hint' },
  { id: 'stoneFull', kind: 'hint' },
  { id: 'marketHall', kind: 'hint' },
  { id: 'aqueduct', kind: 'hint' },
  { id: 'largeBaths', kind: 'hint' },
  { id: 'theatre', kind: 'hint' },
  { id: 'gardens', kind: 'hint' },
  { id: 'oneMore', kind: 'hint' },
  { id: 'districts', kind: 'hint' },
  // What he likes to see.
  { id: 'arrival', kind: 'news' },
  { id: 'vine', kind: 'news' },
  { id: 'gravel', kind: 'news' },
  { id: 'fish', kind: 'news' },
  { id: 'pork', kind: 'news' },
  { id: 'cloth', kind: 'news' },
  { id: 'boatsHome', kind: 'news', month: 11 },
  { id: 'woodGone', kind: 'news' },
  { id: 'twoHundred', kind: 'news' },
  { id: 'name', kind: 'news' },
  { id: 'saturnalia', kind: 'news', year: 1, month: 12 },
  // What the town hears from Rome. All of it happened.
  { id: 'janus', kind: 'news', year: 3, month: 4 },
  { id: 'grain', kind: 'news', year: 6, month: 6 },
  { id: 'virgil', kind: 'news', year: 9, month: 10 },
  { id: 'games', kind: 'news', year: 11, month: 6 },
] as const satisfies EventDef[];
export type FreeEventId = (typeof FREE_EVENTS)[number]['id'];
/** True in one year only: a free town begins in 27 BCE. */
export const FROM_ROME: FreeEventId[] = ['janus', 'grain', 'virgil', 'games'];

/** Scenarios share these warnings. News of a new town would be wrong there. */
const STUCK: FreeEventId[] = ['noLand', 'farFish', 'refuses', 'quayWinter', 'limit', 'carts', 'mixedLoaf'];
export const SCENARIO_WARNINGS = FREE_EVENTS.filter(
  ({ id, kind }) => kind === 'important' || STUCK.includes(id),
);

/** A landing that gives fewer units a year than this lies too far from the fish. */
export const POOR_FISHING = 115;
/** A herd with less than this part of its land. */
export const POOR_HERD = 0.5;
/** A plot or a well is worth a little debt: the family pays it back. */
export const SMALL_COST = 20;
/** With fewer coins than this he minds what goes out each month. */
export const COINS_TO_SPARE = 300;
/** So many good homes that miss only a quiet street are worth a word. */
export const CARTS_WARNING = 10;
/** With so many homes that wish for a show he speaks of a theatre. */
export const HOMES_FOR_THEATRE = 6;
/** With so many Decent homes he speaks of gardens. */
export const HOMES_FOR_GARDENS = 3;
/** So many months before the chest is empty he says so. */
export const COINS_WARNING = 11;
/** Loads of grain in the town, or an order for it, before a bakery makes sense. */
export const GRAIN_FOR_BREAD = 4;
/** He speaks of ditches after the first year, and only to a town with bread for so many months. */
export const DITCH_HINT = { months: 12, food: 6 };
