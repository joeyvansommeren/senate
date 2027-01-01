// What people say in the street before, during and after a show: see voices.ts.
export const SHOW_VOICES = {
  showBefore: [
    'I heard the same knock six times. They are practising.',
    'My daughter has gone to see them put up the door.',
    'We shall sit where the old man can hear.',
    'That cart brought a whole house. It folds.',
    'Keep me a place at the end of the row.',
    'My brother knows the way. I have the bread.',
  ],
  showGlad: [
    'She plays both sisters. Look at her hands.',
    'The woman beside me knows every word.',
    'Come closer. There is room on my cloak.',
    'Even up here I can hear her breathe.',
    'The little boy is watching his father laugh.',
    'I have never seen my neighbours all facing one way.',
  ],
  showHungry: [
    'We came straight from the empty shop.',
    'I hope there is bread when we get back.',
    'The woman beside us gave my son half her pear.',
    'I heard the grain cart. Keep my place.',
    'We should have eaten first. There was nothing left.',
    'He asked me twice when we shall eat.',
  ],
  showUnpaid: [
    'I came because the workshop is waiting too.',
    'They paid the players. I am still waiting.',
    'My hands are clean today. I would rather have wages.',
    'The shopkeeper has put my name on the board again.',
    'I left my tools by the gate of the yard.',
    'I have time to sit here. I need paid work.',
  ],
  showAfter: [
    'My son has walked like that all the way home.',
    'She used my shoulder for a pillow through the last part.',
    'The street seems very wide again.',
    'I found a child’s shoe. Who came back with one?',
    'We took the long way home to finish the story.',
    'The baker was still humming when I passed.',
  ],
};
export type ShowTopic = keyof typeof SHOW_VOICES;
