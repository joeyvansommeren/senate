// The family, the guest and the extra plate are invented. The remembered line is the one over this door.
import type { BenchSite } from '../../sim/bench';
import type { FamilyBench } from '../../sim/types';
import { familyName } from '../families';
import { FAMILY_LINES } from './families';

const by = { door: 'By your door', well: 'By the well', street: 'By the street' };
export const PLATE = {
  title: 'The extra plate',
  open: 'Read the annals',
  show: 'Show me',
  news: (family: number) =>
    `The ${familyName(family)} have made a bench. They have left a question in the annals.`,
  detail: (family: number) => FAMILY_LINES[family % FAMILY_LINES.length],
  asks: 'We set an extra plate at noon. Yesterday our guest ate on the step with his knees round his ears. We have made a bench. Where shall we put it? We can carry a plate that far.',
  changed: 'That place has changed. Check both places again.',
  waits:
    'There is no good place for it yet. We need a little free ground near a home. We shall keep it by the hearth.',
  tents: 'We carried the bench out first. We shall ask you again when we have a door.',
  gift: (family: number) => `A gift from the ${familyName(family)}.`,
  location: (sites: BenchSite[], index: number) => {
    const place = by[sites[index].by];
    return sites[0].by === sites[1].by ? `${place} · ${index + 1}` : place;
  },
  gain: ({ homes, points, pleasant, fine, splendid }: BenchSite) => {
    const gain = homes === 1 ? '1 home gains' : `${homes} homes gain`;
    const grade = (n: number, word: string) => n && `${n} ${n === 1 ? 'becomes' : 'become'} ${word}.`;
    return [
      `${gain} ${points} ${points === 1 ? 'point' : 'points'} of Beauty${homes > 1 ? ' in all' : ''}.`,
      grade(pleasant, 'Pleasant'),
      grade(fine, 'Fine'),
      grade(splendid, 'Splendid'),
    ]
      .filter(Boolean)
      .join(' ');
  },
  held: {
    door: 'I held one end. We went three steps.',
    well: 'I held one end. Nobody had told me which well.',
    street: 'I held one end. A driver held the other while they fetched the plates.',
  },
  returned: ({ family, placed, ending }: FamilyBench) => {
    const name = familyName(family);
    if (ending === 'left') return `The ${name} have left. I have kept their place in the book.`;
    if (ending === 'gone') return `The bench the ${name} gave us has gone. I found a spoon where it stood.`;
    if (ending === 'tents') return `The ${name} live in tents. Their bench still stands.`;
    if (placed?.by === 'door')
      return `The ${name} have cut a little hollow in the bench. Their spare plate fits it.`;
    if (placed?.by === 'well')
      return `Six wet rings on the bench by the well. I saw the ${name} bring out a seventh plate.`;
    return `The ${name} took a plate to the bench. A driver stopped to lend them a hand. He stayed for supper.`;
  },
};
