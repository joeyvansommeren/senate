// Is the coin of a save whole?
import { COIN, COIN_PICTURES, type CoinPicture } from '../data/coin';
import { COUNCIL_MEMBERS } from '../data/council';
import { scenarioHas } from '../data/scenarios';
import { MONTH } from '../data/year';
import type { State } from './types';

const STATES = ['short', 'passed', 'halved', 'wanted', 'struck'];
const isPicture = (one: unknown): one is CoinPicture =>
  typeof one === 'string' && [...COIN_PICTURES, ...COUNCIL_MEMBERS].includes(one as CoinPicture);

export function wholeCoin({ freePlay, blds, tick }: State): boolean {
  const mints = blds.filter((b) => b.kind === 'mint').length;
  const coin = freePlay?.coin;
  if (coin === undefined) return !mints;
  if (!coin || typeof coin !== 'object' || mints > 1) return false;
  if (freePlay?.scenario) {
    if (!scenarioHas(freePlay.scenario.id, 'coin') || coin.state === 'short' || coin.state === 'halved')
      return false;
  } else if (!freePlay?.council) return false;
  const { state, since, picture, worked, names } = coin;
  const now = Math.floor(tick / MONTH);
  // A town that chose late counts as one whose shortage is over.
  if (!STATES.includes(state) || !Number.isInteger(since) || since > now || since < -COIN.short) return false;
  const isChosen = state === 'wanted' || state === 'struck';
  if (isChosen ? !isPicture(picture) : picture !== undefined || mints) return false;
  if (worked !== undefined) {
    const isWork = Number.isInteger(worked) && worked > 0 && worked < COIN.striking;
    if (state !== 'wanted' || !isWork) return false;
  }
  if (state !== 'struck') return names === undefined;
  return (
    Array.isArray(names) &&
    names.length === 2 &&
    names[0] !== names[1] &&
    names.every((one) => COUNCIL_MEMBERS.includes(one) && one !== picture)
  );
}
