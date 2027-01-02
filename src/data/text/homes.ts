// Why a town has room and no more people. The guide says it, with the number of homes that wait.
const homesOf = (n: number) => `${n} ${n === 1 ? 'home' : 'homes'}`;
const wait = (n: number) => `${homesOf(n)} ${n === 1 ? 'waits' : 'wait'} with another floor.`;
export const SLOW_HOMES = {
  round: (n: number) => `No seller passes ${homesOf(n)}. Place a Food shop near ${n === 1 ? 'it' : 'them'}.`,
  /** With a choice of fields and herds below it. */
  food: (n: number) => `${wait(n)} The food must last two years. Choose more food.`,
  /** On the page People of every town. */
  waits: (n: number) => `${wait(n)} The food must last two years.`,
  buy: (n: number) => `${wait(n)} The food must last two years. Buy grain under Trade.`,
  sow: (n: number) => `${wait(n)} They want more food. Sow the free land around the farmhouse.`,
  harvest: (n: number) => `${wait(n)} They want more food in the granary. The harvest brings it.`,
  water: (n: number) => `${wait(n)} Their well serves no more people. Place another Well.`,
  tax: 'The homes add no floor while the tax is so high.',
  empty: (n: number) =>
    `${n} House ${n === 1 ? 'plot is' : 'plots are'} ready. New families come, a few each month.`,
  soon: 'Everything is there. Each month a few homes add a floor.',
};
