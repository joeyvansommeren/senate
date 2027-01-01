// The eight signs on the shields, so that a colour never stands alone. The panels use them too.
/** Six by six dots for each sign: wheat, wheel, fish, owl, hands, star, boar, bridge. */
export const MARKS = [
  ['..#...', '.###..', '..#...', '.###..', '..#...', '..#...'],
  ['.####.', '#....#', '#.##.#', '#.##.#', '#....#', '.####.'],
  ['......', '.##..#', '#####.', '.##..#', '......', '......'],
  ['#...#.', '#####.', '#.#.#.', '#####.', '.###..', '......'],
  ['#...#.', '#...#.', '##.##.', '.###..', '......', '......'],
  ['..#...', '.###..', '#####.', '.###..', '..#...', '......'],
  ['......', '.####.', '######', '#.##.#', '#....#', '......'],
  ['......', '.####.', '######', '#.##.#', '#.##.#', '......'],
];

/** The wheel in eighteen dots, for a cloth and a panel: six thin spokes. In six dots there is room only for its ring and its hub, and with
 * spokes it was a cross. */
const WHEEL = [
  '......######......',
  '....##########....',
  '...####.#..####...',
  '..###...#....###..',
  '.###....#.....###.',
  '.###....#.....###.',
  '###.##..#...##.###',
  '##...##.##.##...##',
  '##.....####.....##',
  '##.....####.....##',
  '##...##.##.##...##',
  '###.##...#..##.###',
  '.###.....#....###.',
  '.###.....#....###.',
  '..###....#...###..',
  '...####..#.####...',
  '....##########....',
  '......######......',
];
/** How a sign looks where there is room for more than on a shield: its rows, and how many of them one dot of a shield takes. */
export const largeMark = (sign: number): { rows: string[]; fine: number } =>
  sign % MARKS.length === 1 ? { rows: WHEEL, fine: 3 } : { rows: MARKS[sign % MARKS.length], fine: 1 };
