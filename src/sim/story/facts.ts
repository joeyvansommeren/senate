// What the sign writer wants to know about the town, counted once for each look.
import { LOAD } from '../../data/goods';
import { PEOPLE_PER_FLOOR, SETTLE_MONTHS } from '../../data/homes';
import { today } from '../calendar';
import { foodMonths } from '../goods';
import type { Town } from '../town';
import type { Bld, Kind, Story } from '../types';
import { conduitRuns, templeStage } from '../works';

/** The town, in the story and in free play. */
export interface Scene {
  t: Town;
  /** 1 to 12. */
  month: number;
  /** Year of the episode or of free play: the first one ends on 31 December. */
  year: number;
  /** Months since it began. */
  monthsIn: number;
  /** Homes where a family lives. */
  homes: Bld[];
  people: number;
  plainPeople: number;
  decentHomes: number;
  settledHomes: number;
  food: number;
  money: number;
  /** Finished stages. */
  temple: number;
  conduit: boolean;
}
export interface Facts extends Scene {
  story: Story;
}

export const kindsOf = (t: Town, kind: Kind) => t.state.blds.filter((b) => b.kind === kind);
/** The panel can also ask about an empty plot or a house still being built. */
export const settledHome = (home: Bld) => home.live && home.q >= 1 && home.calm >= SETTLE_MONTHS;
/** Loads, in halves, for the goals. */
export const inLoads = (units: number) => Math.floor((units / LOAD) * 2) / 2;

export const factsOf = (t: Town, story: Story): Facts => ({ ...sceneOf(t, story.began), story });

/** "began" is the month since the start of the town. */
export function sceneOf(t: Town, began = 0): Scene {
  const homes: Bld[] = [];
  let floors = 0;
  let plainFloors = 0;
  let decentHomes = 0;
  let settledHomes = 0;
  for (const home of t.state.blds) {
    if (home.kind !== 'plot' || !home.live) continue;
    homes.push(home);
    floors += home.floors;
    if (home.q >= 1) plainFloors += home.floors;
    if (settledHome(home)) settledHomes++;
    if (home.q >= 2) decentHomes++;
  }
  const { month } = today(t);
  const monthsIn = t.month() - began;
  // Each of them begins in March, so the month tells how far the first January is.
  const monthsBefore = (((month - 1 - monthsIn) % 12) + 12) % 12;
  return {
    t,
    month,
    year: Math.floor((monthsBefore + monthsIn) / 12) + 1,
    monthsIn,
    homes,
    people: floors * PEOPLE_PER_FLOOR,
    plainPeople: plainFloors * PEOPLE_PER_FLOOR,
    decentHomes,
    settledHomes,
    food: foodMonths(t),
    money: t.state.money,
    temple: templeStage(t),
    conduit: conduitRuns(t),
  };
}
