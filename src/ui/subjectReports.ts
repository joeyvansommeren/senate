import type { PageName } from '../data/text';
import type { GroupName } from './groups';

export const reports: Partial<Record<GroupName, PageName>> = {
  today: 'goals',
  homes: 'people',
  water: 'water',
  safety: 'safety',
  food: 'food',
  work: 'people',
  trade: 'goods',
  money: 'money',
  gods: 'culture',
  shows: 'culture',
  works: 'works',
};
