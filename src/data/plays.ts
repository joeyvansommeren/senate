// Everything that is played with a beginning and an end, in one list: the episodes of the story and the scenarios.
import { EPISODE_LIST } from './episodes';
import type { PlayDef } from './episodes/script';
import { SCENARIOS } from './scenarios';

export const PLAYS: PlayDef[] = [...EPISODE_LIST, ...SCENARIOS];
