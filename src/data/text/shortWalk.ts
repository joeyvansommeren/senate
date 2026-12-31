// Drafts for the return to Arretium.
export const WALK_TIP = (count: number) =>
  count === 1 ? '1 more settled home within 3 steps' : `${count} more settled homes within 3 steps`;

export const WALK = {
  far: 'No running fountain within 3 street steps.',
  near: 'A short walk. This home still needs to settle.',
  counted: 'A short walk. This home counts.',
};

export const WALK_GUIDE = {
  first: {
    say: 'The tower has one sound pipe. Give a settled home a short walk before we open another.',
    task: 'Check the doors. Move the fountain if you need to.',
  },
  may: {
    say: 'The first pipe runs. Caesennius will offer to mend the next in May. The town can do it in September.',
    task: 'Find a long walk.',
  },
  september: {
    say: 'Our second pipe opens in September. You can also dig a second channel at the tower.',
    task: 'Pick another row.',
  },
  cups: {
    say: 'Short walks, {shortWalks} of 12. The third pipe needs cups. You can also dig the second channel or build nearer homes.',
    task: 'Save for cups. Keep 180 coins or 4 loads of food.',
  },
  january: {
    say: 'Each family brings a cup. We open the third pipe in January.',
    task: 'Find a long walk.',
  },
  survey: {
    say: 'Short walks, {shortWalks} of 12. This home has a longer walk. You can also build beside a fountain that runs.',
    task: 'Check this door.',
  },
  june: 'Caesennius comes on {lastDay}. He counts the homes and food he finds that day.',
  quiet: (months: number, needed: number) =>
    `I count on {lastDay}, or sooner if everything stays as it is. Months so far, ${months} of ${needed}.`,
  ready: {
    say: 'Everything is there, and it stayed for 3 months. I can count today. Wait until {lastDay}, and a lamp is lit for it.',
    task: 'Choose when to count.',
  },
  late: {
    say: 'Everything is there, and it stayed for 3 months. I can count today, or on {lastDay}.',
    task: 'Choose when to count.',
  },
  building: {
    say: 'A fountain counts once the water runs.',
    task: 'Check the nearby homes when the builders finish.',
  },
  settling: {
    say: 'Short walks, {shortWalks} of 12. Enough homes are close. A new roof needs time to settle.',
    task: 'Check a nearby home. Keep food and water coming.',
  },
  full: (canDig: boolean) => ({
    say: 'Short walks, {shortWalks} of 12. No water left for another fountain.',
    task: canDig
      ? 'Try homes nearer the water or dig the second channel.'
      : 'Check the streets. Try homes nearer a running fountain.',
  }),
};

export const RIVER_CART = {
  his: 'Hilarus sends 2 loads of fish. He asks for the baskets back.',
  both: 'Two loads of fish and two of pottery. In his letter Hilarus corrects my sum. In mine I correct his date.',
  ours: 'Our yard sends 2 loads of fish and 4 of pottery. The driver asks where to leave them.',
  waiting: 'The rest waits on the cart. Fish needs room in a Granary and pottery in a Store.',
};
