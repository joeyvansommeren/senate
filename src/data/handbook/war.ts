// The page about raids, and what the pages of the four buildings say. Only the book of a town that knows raids has them. The numbers come
// from data/war.

import type { Good } from '../../sim/types';
import { HULLS, WAR_HULLS } from '../hulls';
import { exactLoads, MONTH_NAMES } from '../text';
import { SHIP_NAMES } from '../text/ships';
import { ANSWER_WORDS, PIECE_NAMES, UNIT_LINES, UNIT_NAMES } from '../text/war';
import { LOTS, LOTS_KEPT, PIECES_OF_ARMS } from '../war/pieces';
import { ANSWER, BANDS, FALLEN, FIGHT, MOURNING, PENSION, QUARREL, RAIDS, SEA } from '../war/rules';
import { FLEET, WAR_SHIPS } from '../war/ships';
import { BAND, OUR_UNITS, RIDERS, UNITS } from '../war/units';
import { AT_WALL, AT_WORK, LOW_GATE, OPEN_GROUND, SHUT, STRETCH, WALLS, type WallPart } from '../war/walls';
import { building, type Page, person, type Rules, span } from './page';

/** [use, tip, related page] as the other buildings have them. */
export const warNotes = {
  shieldshop: [
    `Makes shields, slings and javelins, and bows, for ${BAND} men at a time. The store gives only wood. It works only while a band lacks some. In all other months it asks for nobody.`,
    'Form the band first. Then look if a store has the loads.',
    'raids',
  ],
  warsmithy: [
    `Beats ${BAND} blades at a time out of iron and wood, while a band of spears lacks some.`,
    'With the smithy the town learns to buy iron. Set the order on the page Goods and trade.',
    'raids',
  ],
  armoury: [
    `Keeps the arms between two raids, up to ${LOTS_KEPT * BAND} pieces of each kind. Without it nobody forms a band.`,
    'What a man brings home from a fight hangs here again. Half of those who fell lost theirs.',
    'raids',
  ],
  drillfield: [
    `Two bands drill here at once. From ${span([BANDS.drillsIn[0], BANDS.drillsIn.at(-1)!])} the drill takes nobody from his work.`,
    'Form the band in autumn. In the other months it drills half as fast, and half of its men are away.',
    'raids',
  ],
  surgeon: [
    `When he is at work on the day of a fight, about ${100 - FALLEN.stand - FALLEN.care.hurt} of a hundred who fall die, and not ${100 - FALLEN.stand - FALLEN.hurt}. The others are home for ${FALLEN.care.months} months, not ${FALLEN.months}.`,
    'He asks for hands only when a band goes out or somebody lies at home. In all other months he costs nothing.',
    'raids',
  ],
  horseyard: [
    `Takes ${LOTS.horses.makes} young horses for ${LOTS.horses.coins} coins and gives them back after ${LOTS.horses.months} months, while a band of riders lacks some.`,
    'Horses live as long as the band does. If you send the riders home, the horses wait for the next ones.',
    'raids',
  ],
  signaltower: [
    `Two people watch the road. You hear ${RAIDS.told.smoke} months before the day how many come and with what, not ${RAIDS.told.number}. And you choose the ground on which you meet them.`,
    'The page Defence shows up to three grounds with the odds for each. Spears like trees when javelins come, and riders like open grass.',
    'raids',
  ],
  engineyard: [
    `Builds one bolt thrower at a time, out of ${exactLoads(LOTS.ballistas.goods.wood!)} of wood and ${exactLoads(LOTS.ballistas.goods.iron!)} of iron, while a crew waits for it.`,
    'An engine whose crew runs is lost. After a fight that you win it stands in the armoury again.',
    'siege',
  ],
  shipshed: [
    `${FLEET.bays} ships of war lie here, and stay sound for ${HULLS.liburna.soundYears} years. A ship on guard is rowed from ${span([...FLEET.months] as [number, number])}, and her rowers are paid as everybody. Without a shed the yard builds no ship of war.`,
    'Leave a ship dry in a quiet year. Her rowers come a month before the day on which you sail out, and until then nobody is paid for it.',
    'warships',
  ],
} satisfies Record<string, [string, string, string]>;

/** Loads of a part, as the other pages tell them. */
const billOf = (part: WallPart) =>
  [
    `${WALLS[part].coins} coins`,
    ...Object.entries(WALLS[part].goods).map(([good, units]) => `${exactLoads(units)} of ${good}`),
  ].join(', ');
function walls(): Page {
  return {
    id: 'walls',
    chapter: 'Buildings',
    title: 'Fence, wall, gate and towers',
    picture: building('armoury', 1),
    intro:
      'A wall shuts out who comes over the land. Water and high ground help, so many towns need only one or two lines of it.',
    paragraphs: [
      'Take Wall and drag a line. It turns one corner, like a street. Where it goes over a straight street it gets a gate. The note beside the pointer tells the price, and red tiles tell where it cannot stand.',
      `A fence on a bank is the cheap one: wood, ${WALLS.fence.coins} coins for ${STRETCH} tiles and three weeks. It closes the ring as a wall does, but it breaks in half the time, and who stands behind it has less from it. Drag a wall over it later, and the wall takes its place.`,
      `Coins pay the masons at once. The loads leave your stores when the work on a part begins, ${AT_WORK} parts at a time with ${WALLS.wall.hands} hands each. Clay comes from your own pit, because no partner sells it.`,
      `Leave ${OPEN_GROUND} tiles of open ground on the side from which the road comes. Water, marsh, rock and the backs of houses close the line as well as a wall does. Two pieces that touch only with a corner leave a gap.`,
      'The ring is closed when most of your homes are behind it. The page Defence says so. If it is open, press Show their way in, and the line on the map runs through the gap.',
      `With a closed ring and men at the gates, small bands look at it from the hill and walk on. You do not have to answer them. Each gate and tower counts for ${SHUT.worth} men, and for ${SHUT.worthLow} when most of the line is a fence.`,
      `Shut the gates is the fifth answer to a raid. For that month no cart, merchant or new family goes in or out, and ${SHUT.crew} hands stay at each gate and tower. A small band sits in the grass for three weeks. It goes with what a store outside holds, or a workshop outside burns.`,
      'Many men try the wall. Ready bands stand on it and strike down, and towers shoot. Who finds nobody above him breaks a piece out. The hole stays until you click the wall and mend it.',
    ],
    facts: [
      [`Fence, ${STRETCH} tiles`, billOf('fence')],
      [`Wall, ${STRETCH} tiles`, billOf('wall')],
      ['Gate of a fence', `${LOW_GATE.coins} coins, ${exactLoads(LOW_GATE.goods.wood!)} of wood`],
      ['Town gate', billOf('gate')],
      ['Wall tower', billOf('tower')],
    ],
    more: ['raids', 'b-claypit'],
    find: 'fence bank ditch stakes palisade wall gate tower siege shut besiege breach defence ring',
  };
}

function siege(): Page {
  const { ram, onager, ballista } = UNITS;
  return {
    id: 'siege',
    chapter: 'Buildings',
    title: 'Engines and siege',
    picture: building('engineyard', 1),
    intro:
      'Soldiers who were never paid know how one takes a town. They come only with the setting Wars, and never as the first ones.',
    paragraphs: [
      'They look at your wall half a year before the day, and bring what it asks for: ladders against every ring, a ram against bricks, and a stone thrower against towers. The page Defence tells what they bring.',
      `Ladders: where nobody stands on the wall they are over it in ${AT_WALL.climbs} seconds. So a long wall wants more than one band. A piece that they climbed is whole again after the fight.`,
      `The ram rolls to the gate under a roof of wet hides, and stones from above hardly reach its crew. It works as hard as ${Math.round(ram.engine!.breaks / BAND)} bands with axes.`,
      `The stone thrower stands ${onager.engine!.reach} tiles away and never comes nearer. First it makes the towers silent, and then it opens the wall. Nobody on the wall can reach it with a spear.`,
      `What helps: a bolt thrower of your own, which reaches ${ballista.throws!.reach} tiles and ${ballista.throws!.reach + FIGHT.fromWall} from a wall, archers, a third band behind the first two, and towers. Or go out. In the open they leave their engines in the camp, and meet you with swords.`,
      'When the last of their bands runs, the crews leave the engines where they stand. Ours throw a torch on them. The masons need coins, clay and wood for the holes.',
      'The soldiers are invented. Cassius Dio tells that men sent home without reward in 30 BCE began to riot. Augustus gave them money, and land that he paid for.',
    ],
    facts: [
      ['Ram', `${ram.crew} men`],
      ['Stone thrower', `${onager.crew} men, from ${onager.engine!.least} to ${onager.engine!.reach} tiles`],
      [
        'Bolt thrower',
        `${ballista.crew} men, from ${ballista.throws!.least} to ${ballista.throws!.reach} tiles`,
      ],
    ],
    tip: 'A closed ring of wall with two towers and two bands holds most of them. With a bolt thrower on one of the towers it holds nearly all.',
    more: ['walls', 'raids', 'b-engineyard'],
    find: 'engine engines siege ram ladder ladders onager catapult ballista bolt stone thrower unpaid soldiers',
  };
}

function quarrels(): Page {
  const { toll, rests, price } = QUARREL;
  return {
    id: 'quarrels',
    chapter: 'Buildings',
    title: 'Quarrels, and how they end',
    picture: building('signaltower', 1),
    intro:
      'In the setting Wars some people do not come once. They want something from you, and they come back for it until it is settled.',
    paragraphs: [
      `The unpaid soldiers want the land that they were promised. The people of the high valleys above Comum want grain for the winter and a way for their herds. At least a year and a half lies between two visits, and most of that time is ordinary life. Each time they may be one group more.`,
      `A quarrel has four ends. You give what they ask for, and it is over. You hold the field ${QUARREL.ends} times, and they ask for peace. They take what they want ${QUARREL.ends} times, and then they sit at the bridge. Or nobody wins, and after ${QUARREL.visits} visits they have had enough. The page Defence counts all of it.`,
      `Peace can be made on any day on which nobody is on his way, and also as an answer when somebody is. The soldiers ask for empty plots, farms to work on and ${QUARREL.tools} coins for each man. The valleys ask for a load of grain for ${QUARREL.grain} men. After a field that you held it is half of that, and after one that they held it is half as much again.`,
      'Soldiers who found land stay. If you ever need them they stand in a band of their own, without a drill. The herds of the valleys come each September and pay a little for the grass.',
      `At the bridge they take one coin in ${Math.round(1 / toll.part)} of all that you sell, for ${toll.months / 12} years. Then they go by themselves. You may also buy the road free on any day.`,
      `After a quarrel nobody at all comes for ${rests.peace / 12} years, and for ${rests.won / 12} years if they asked for peace.`,
      'Strabo tells that the Raeti above Comum did it harm, long before our town. These visits, and the table on the bridge, are invented.',
    ],
    facts: [
      ['Price of a peace after a field held', `${100 * price.won} of 100`],
      ['After a field lost', `${100 * price.lost} of 100`],
    ],
    tip: 'Count what two bad years at the bridge would cost, and look again at the price of the peace.',
    more: ['raids', 'siege', 'b-signaltower'],
    find: 'quarrel quarrels wars war peace toll bridge valley valleys soldiers land herds goats old soldiers',
  };
}

const shipFacts = WAR_HULLS.map((kind) => {
  const { coins, steps, crew } = HULLS[kind];
  const goods = new Map<Good, number>();
  for (const step of steps)
    for (const [good, units] of Object.entries(step.goods) as [Good, number][])
      goods.set(good, (goods.get(good) ?? 0) + units);
  const { marines, counts } = WAR_SHIPS[kind];
  return [
    SHIP_NAMES[kind],
    [
      `${coins} coins`,
      ...[...goods].map(([good, units]) => `${exactLoads(units)} of ${good}`),
      `${crew} row${marines ? `, ${marines} spears` : ''}`,
      `counts for ${counts} men`,
    ].join(' · '),
  ];
});
function warShips(): Page {
  return {
    id: 'warships',
    chapter: 'Buildings',
    title: 'Boats that come, and ships of war',
    picture: person('liburna', 3),
    intro:
      'A town that lives from the sea or from a large lake also hears of men in boats. No wall on the side of the road stops them.',
    paragraphs: [
      `They come from ${span([...FLEET.months] as [number, number])}, never in winter, and you hear of them a year before. Half a year before the day you can count them from the bank, and answer them at once. In the last ${SEA.shuts} months they close the water: no ship comes in, a partner who would come by water waits at home, and your fishers stay on the bank. It ends on the day on which you pay them or give them a place. The order of the year, and a promise about the table, get these months back.`,
      `There are five answers here too. Give them work: they want plots, ${SEA.landings} landings at the most, and some coins. Pay. Meet them on the beach with your bands: these wait there ${SEA.waits} months, and need a month at the least to gather. Of several boats one lands where nobody stands, and takes its loads. Leave the door open. Or sail out.`,
      `An open door costs what lies most in the store or granary that they want: one load for each ${ANSWER.give.men} men. If that is grain or wood, let it go. If it is pots, cloth, or jars of wine and oil, to pay is often cheaper, as long as you have not paid many times.`,
      `To sail out you need a [b-shipshed|ship shed] and a [b-slip|shipyard]. The yard only builds and mends: a ship of war waits her turn there behind a barge or a boat. Then she lies in the shed, and goes out also when the yard is gone. After ${HULLS.liburna.soundYears} years she wants to be mended.`,
      `Who rows is a free man of the town, and is paid as at any other work. He comes a month before the day. If your shed burns before that day, some men who are free run to the beach. If you stop the shed yourself, nobody does. A ship on guard is rowed from ${span([...FLEET.months] as [number, number])} each year, and that is dear. It keeps the water open when your ships count for half of their men, and when they count for all of them the boats row on.`,
      'Eleven serve on a guard boat: eight row, one steers and two have spears, and all are paid. So she needs no band. On a liburna and on a trireme stand spears: a band of spears that you send on board serves on all your ships, and not on land.',
      'A fight on the water has the rules of a fight on land. Hold, advance, shields up and draw back mean the same. From the side it is half as much again, so send the small boat round. The ram is the first blow. A beaten ship comes home, and the yard mends her before all others.',
      'These visits are invented. Appian tells that Sextus Pompeius lost the sea to Octavian in 36 BCE, and that the Liburnians went out as pirates in light ships, after which the Romans named theirs. That a small town had ships of war in these years is our guess.',
    ],
    facts: shipFacts,
    tip: 'A small town does well on the beach, or pays. A town that sells by sea does well with as many guard boats as they have boats.',
    more: ['raids', 'b-shipshed', 'b-slip', 'ships'],
    find: 'warship warships navy fleet liburna trireme guard boat boats pirate pirates sea lake ram oars rowers marines sail',
  };
}

export function war(r: Rules): Page[] {
  if (!r.raids) return [];
  return [
    walls(),
    siege(),
    quarrels(),
    ...(r.seaRaids ? [warShips()] : []),
    {
      id: 'raids',
      chapter: 'Buildings',
      title: 'Raids and bands',
      picture: building('armoury', 1),
      intro:
        'Men come for what lies in your fullest store. You hear of them a year before, and there are five fair answers. No fight ends a town.',
      paragraphs: [
        `Nobody comes before ${RAIDS.people} people, in the first ${RAIDS.notBefore / 12} years, or in ${RAIDS.never.map((month) => MONTH_NAMES[month - 1]).join(' and ')}. First you hear why they come, half a year later you see smoke, and ${RAIDS.told.number} months before the day you know how many. Then open the page Defence.`,
        `A band is ${BAND} workers of one part of the town, one band for each ${BANDS.people} people. Each has a home, a name and a trade. They leave their work ${BANDS.called} month before the day, and the page says which work stops. People who are not free are never called.`,
        'While they fight the calendar stands still. The captain leads, or you do. Choose a band, press where it stands and drag to where it looks, or press the band that it goes at. Before the first step your men stand at once where you put them. Whom you give no order, the captain leads.',
        `Front to front, shield and hand decide, and at most ${FIGHT.reach} men of a band reach. From the side it is half as much again, and it frightens. A friend beside you closes your side. Shields up: you lose less and strike less, so another band can come round. Tired and hungry men strike less. When their heart is gone they go home.`,
        `Who throws keeps away. Slingers reach ${UNITS.slinger.throws!.reach} tiles, archers ${UNITS.archer.throws!.reach} and javelins ${UNITS.peltast.throws!.reach}, until their hands are empty. Slingers and javelins throw also while they walk back. Trees take half of it, and so do men in a fight, because everybody minds his friends. From a wall it goes ${FIGHT.fromWall} tiles further, and shields up stop more than half.`,
        `A band of riders is ${RIDERS} men. They catch who throws, and hit hard at an open side. No horse runs into a row of spears, and among trees they are slow. The page Defence tells which arms the others carry, so form your bands after that.`,
        'High ground helps, and trees take blows. In a street or on a bridge only a few reach each other, so one band can hold two.',
        `Of a hundred who fall ${FALLEN.stand} stand up the next day and about ${FALLEN.hurt} lie at home for ${FALLEN.months} months. The others die. Their names stand on the stone, and for ${MOURNING} months their homes have one pair of hands less. A branch of cypress hangs at the door. The council asks once if such a home gets ${PENSION.coins} coins each January, for ${PENSION.years} years. Both answers are fair. A band that draws back goes home with its face to them.`,
        `Bands talk. After spears of ours held the field, the next one stays away ${ANSWER.spears.rest} months longer and comes with one group fewer, as long as you keep a ready band of spears.`,
        'The road band is invented. Suetonius tells that armed men worked openly on the roads of Italy after the civil wars, and that Augustus set guard posts against them.',
      ],
      facts: [
        ...OUR_UNITS.map((unit) => [UNIT_NAMES[unit], UNIT_LINES[unit]]),
        ...PIECES_OF_ARMS.map((piece) => [
          `${PIECE_NAMES[piece]} for ${LOTS[piece].makes}`,
          LOTS[piece].coins
            ? `${LOTS[piece].coins} coins`
            : Object.entries(LOTS[piece].goods)
                .map(([good, units]) => `${exactLoads(units)} of ${good}`)
                .join(', '),
        ]),
        ['In a fight: 1 to 9', 'Choose a band.'],
        ['H · A · S · B', 'Hold, advance, shields up, draw back.'],
        ['Arrow keys · Q · E · Enter', 'Move its place, turn it, send it there.'],
        [ANSWER_WORDS.pay.name, `${ANSWER.pay.coins} coins for each man, a fifth more each time`],
      ],
      tip: 'Talk early. Lay the empty plots in the same month, before other families take them.',
      more: [
        'b-armoury',
        'b-shieldshop',
        'b-warsmithy',
        'b-drillfield',
        'b-horseyard',
        'b-surgeon',
        'b-signaltower',
      ],
      find: 'raid raids war band bands fight peace shield spear defence army soldier enemy sling slingers javelin javelins peltast bow archers arrow horse horses riders surgeon',
    },
  ];
}
