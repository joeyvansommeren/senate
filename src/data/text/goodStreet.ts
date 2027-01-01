import type { Good, Kind, Need } from '../../sim/types';
import { BUILDINGS } from '../buildings';
import { plural } from './format';
import { BUILDING_NAMES, GOOD_NAMES } from './rules';
import { NEED_CAUSES, NEED_NAMES } from './ui';

const atTheDoor: Partial<Record<Need, string>> = {
  quiet: 'Open Carts. This door hears every load that passes.',
  watch: 'Check the watch post. No watchman passes this door.',
  bread: 'Check the bakery. No bread comes to this door. Then check the shop.',
  goods: 'Check the pottery shop. No plates come to this door.',
  cloth: NEED_CAUSES.cloth,
  variety: 'Check the food shop. This table wants beans, fish or pork.',
  pleasant: 'Open Beauty. These windows look out on very little.',
};
export const STREET_WORDS = {
  gift: 'Rome heard that we have baths, and sent four loads of stone for the road to them. Nobody came along to see where it goes.',
  pauseField: 'Pause this farm. Food will last half a year. The watch needs hands.',
  pauseWood: 'Pause this forester. There is wood enough, and eight hands come free.',
  stoneRoad: 'The quarry needs ground and a street. Clear this bit of field.',
  flock: 'Check this sheepfold. The flock has no free meadow left, and our homes want cloth.',
  sheepRoad: 'A street to the meadow has to pass here. Clear this bit of field.',
  makeRoom: (kind: 'shrine' | 'fountain' | 'watch' | 'baths' | 'weaver', field: boolean) =>
    `Clear this ${field ? 'bit of field' : 'patch'}. The ${BUILDING_NAMES[kind].toLowerCase()} can stand here.`,
  hands: 'Open People. Put Services above Workshops, or the baths stay shut.',
  paving: 'Lay clay paving here. Four pieces together count for more.',
  sheep: 'Clear this bit of field for the sheepfold. The flock can graze beside it.',
  clear: 'Clear this patch. Then the baths have room here.',
  road: 'Extend this street to the marker. The baths will stand beside it.',
  pausePigs: 'Pause this pig hut. We have pork to spare, and it saves wages.',
  saveFarm: 'Pause this farm. We have food for eight months, and it saves wages.',
  wood: 'Warm water takes wood. Place a forester here for the baths.',
  say: 'For years we built a little of everything, and all of it in a hurry. One street may be good now. Five doors will do.',
  stone: 'Lay Quiet stone here. The carts still pass, and the homes hardly hear them.',
  quarry: 'Carts wake this street. Open a quarry, and we can lay Quiet stone.',

  urn: 'Set an urn here, where the windows can see it.',
  herbs: 'Plant herbs here. The windows of this street want something green.',
  offering: 'Place an offering table here. It makes a better view for this street.',
  fountain: 'The baths need water. Remove this fountain, and every home still has its own.',
  /** No fountain can go without leaving a home dry. */
  newWater: (left: number) =>
    `Baths need ${BUILDINGS.baths.water} water and ${left} is left. Build an aqueduct from a free spring.`,
  waterStage: 'Open the aqueduct and pay for its next stage. The baths wait for the water.',
  noWater: (left: number, takes: number, homes: number) =>
    `Baths need ${BUILDINGS.baths.water} water and ${left} is left. This fountain takes ${takes} for ${homes} ${plural(homes, 'home', 'homes')}.`,
  save: (coins: number) => `Keep ${coins} coins. This street and the next payday need them.`,
  people: 'Make room for more. Five homes are Comfortable. The next rank asks 750 people.',
  good: (months: number) => `Keep five good homes. Good months so far, ${months} of 12.`,
  start: (kind: Kind) => `Open this ${BUILDING_NAMES[kind].toLowerCase()} again. The stores run low.`,
  fetch: (kind: Kind, good: Good) =>
    `Open this ${BUILDING_NAMES[kind].toLowerCase()}. Set ${GOOD_NAMES[good]} to Fetches, up to 2 loads.`,
  missing: (need: Need) =>
    atTheDoor[need] ?? `Open this home. It still needs ${NEED_NAMES[need].toLowerCase()}.`,
  settled: 'Leave this home in peace. It has all it asked for, and needs time.',
  find: 'Find a clean street. It needs a fountain and a shrine, away from smoke.',
};
