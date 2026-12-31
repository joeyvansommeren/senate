import { materials } from '../materials';
import { loadPaint } from '../paint';
import { readBook } from './reader';

materials();
void loadPaint();
readBook(document.getElementById('stage')!, location.hash.slice(1) || 'first');
