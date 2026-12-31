// The state as version 1 of the game had it. The stored lists of version 1 are compared with this, so they prove that a
// new field did not change the play. When you add a field to the story, take it out here, and say why.
import type { Notice, State } from '../src/sim/types';

const FIVE_GOODS = ['grain', 'bread', 'clay', 'wood', 'pottery'] as const;

// The wall stores the sentence itself. Compare this one revised notice in its original words,
// leaving its key, date, place and every other part of the old save in the comparison.
function oldNotice(notice: Notice): Notice {
  if (
    notice.key !== 'janus' ||
    notice.text !==
      'The gates of Janus are shut. Rome says the wars are over. Our merchant still asks which roads are safe.'
  )
    return notice;
  return {
    ...notice,
    text: 'In Rome they closed the gates of Janus: peace everywhere. Our own gate stays open, for the merchant.',
  };
}

export function withOriginalNews(state: State) {
  const { story } = state;
  if (!story) return state;
  return {
    ...state,
    story: { ...story, wall: story.wall.map(oldNotice), queue: story.queue.map(oldNotice) },
  };
}

export function asVersion1(current: State) {
  const { mode: _mode, freePlay: _freePlay, coins: _coins, ...state } = withOriginalNews(current);
  const flows = Object.fromEntries(FIVE_GOODS.map((good) => [good, state.flows[good]]));
  return { ...state, flows };
}
export const fingerprint = (state: State) =>
  new Bun.CryptoHasher('sha1')
    .update(JSON.stringify(asVersion1(state)))
    .digest('hex')
    .slice(0, 12);
