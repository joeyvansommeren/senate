// Words that only a finger sees: what stands on the map before it is built.
import { number, plural } from './format';

export const TOUCH = {
  build: 'Build',
  buildFor: (coins: number) => `Build for ${number(coins)} ${plural(coins, 'coin', 'coins')}`,
  sow: 'Sow',
  sowFor: (coins: number) => `Sow for ${number(coins)} ${plural(coins, 'coin', 'coins')}`,
  remove: 'Remove',
  turn: 'Turn',
  plots: (plots: number, coins: number) =>
    `${number(plots)} house ${plural(plots, 'plot', 'plots')}, ${number(coins)} ${plural(coins, 'coin', 'coins')}`,
  removes: (tiles: number) => `Remove ${number(tiles)} ${plural(tiles, 'tile', 'tiles')}`,
};
