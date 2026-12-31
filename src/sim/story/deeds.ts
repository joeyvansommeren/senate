// The twelve deeds. A deed stays, also in the next episode.
import { DEEDS, type Deed } from '../../data/deeds';
import { DEED_COUNTS } from '../../data/story';
import { DEED_LINES } from '../../data/text/story';
import { WORKS } from '../../data/works';
import { unitsCut } from '../farms';
import type { Town } from '../town';
import type { Story } from '../types';
import { type Facts, kindsOf } from './facts';
import { addNotice, type Voice } from './wall';

const IS_DONE: Record<Deed, (f: Facts) => boolean> = {
  plain: (f) => f.plainPeople > 0,
  sale: (f) => f.story.delivered > 0,
  // The next fire burns after the first one cracked, and the bad news has been told.
  crack: ({ story, t }) =>
    story.cracked && t.state.blds.some((b) => b.fire) && !story.queue.some(({ key }) => key === 'crack'),
  hundred: (f) => f.people >= DEED_COUNTS.people,
  debt: () => false, // payDebt() gives this one
  stone: (f) => f.t.state.roads.some((road) => road === 3),
  harvest: (f) => kindsOf(f.t, 'farm').some((b) => !!b.crop && unitsCut(b.crop) > 0),
  settled: (f) => f.settledHomes >= DEED_COUNTS.settled,
  water: (f) => f.conduit,
  decent: (f) => f.decentHomes > 0,
  altar: (f) => f.temple >= 1,
  temple: (f) => f.temple >= WORKS.temple.length,
};
/** After these the family house looks better. */
const FAMILY_DEEDS: Deed[] = ['sale', 'temple'];

/** Writes a deed down, once. False if it was there. */
export function addDeed(t: Town, voice: Voice, deed: string, line: string): boolean {
  if (voice.deeds.includes(deed)) return false;
  voice.deeds.push(deed);
  t.news.push({ what: 'deed', id: 0, key: deed });
  addNotice(t, voice, 'deed', `deed-${deed}`, line);
  return true;
}
export function giveDeed(t: Town, story: Story, deed: Deed) {
  if (!addDeed(t, story, deed, DEED_LINES[deed].line)) return;
  if (FAMILY_DEEDS.includes(deed)) familyImproves(t);
}
export function giveDeeds(f: Facts) {
  for (const deed of DEEDS) if (IS_DONE[deed](f)) giveDeed(f.t, f.story, deed);
}

/** The picture of the family house changes. */
export function familyImproves(t: Town) {
  const house = kindsOf(t, 'family')[0];
  if (house) t.news.push({ what: 'stage', id: house.id, key: 'family' });
}
