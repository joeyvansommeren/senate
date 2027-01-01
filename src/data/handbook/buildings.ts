import type { Kind, Stock } from '../../sim/types';
import { BREW, BREW_YEAR, brewCosts } from '../beer';
import { aqueductStages, FUEL, HALL, MARKET_HALL } from '../bigTown';
import { BRICKS, BRICKS_A_YEAR, inBrick } from '../bricks';
import { BUILDINGS } from '../buildings';
import { RACES } from '../circus';
import { COIN } from '../coin';
import { ELITE, ELITE_GIFT, ELITE_LEVELS } from '../elite';
import { CROPS, FIELDS, PUMP } from '../fields';
import { OVERFLOW } from '../fountains';
import { godStages, isGod, isTemple } from '../gods';
import { GOLD } from '../gold';
import { BREAD_PER_MONTH, FARM, FIRING, FORESTER, GOOD_DEFS, LOAD, ROOM, SPOILS } from '../goods';
import {
  CAMP,
  FORUM,
  GIANT,
  GIANT_RACES,
  GREAT,
  GREAT_ARCH,
  GREAT_GODS,
  HOURS,
  isGreat,
  LIBRARY,
  LIGHT,
  PEACE,
  STAKES_FROM,
  TOMB,
} from '../greatWorks';
import { PEOPLE_PER_FLOOR } from '../homes';
import { IRON } from '../iron';
import { FISHING, HERDS, RHYTHMS, TREES, YIELDS } from '../land';
import { BRINGS, FETCHES, MADE } from '../making';
import { PATRON, TOWN_SHARE } from '../patron';
import { isPostKind, POST_STAGES } from '../posts';
import { PIT } from '../rockFields';
import { DRY_WELL_FLOORS, HAWKER_FLOORS, ROUND_MAX_STEPS, UPKEEP_PER_YEAR, WAGE } from '../rules';
import { QUARRY } from '../stone';
import { CLERKS } from '../taxes';
import { BUILDING_NAMES, EPISODE_NAMES, exactLoads, GOOD_NAMES, STAGES } from '../text';
import { BUILDING_CARDS } from '../text/cards';
import { ELITE_WORDS } from '../text/elite';
import { CROP_NAMES, fedForYear } from '../text/fields';
import { number } from '../text/format';
import { GOD_NAMES } from '../text/gods';
import { MONTH_NAMES } from '../text/rules';
import { THEATRE, theatreStages } from '../theatre';
import { BARGE, BARGE_MONTHS } from '../trade';
import { GROVE, PLANT_KINDS, PLANTS, PRESSES } from '../vines';
import { ALTAR, CONDUIT_WATER, SECOND_CHANNEL, SECOND_WATER, type StageDef, WORKS } from '../works';
import { MONTH } from '../year';
import { godFacts, godNotes, godPictures } from './gods';
import { building, burnsWood, enabled, keys, months, type Page, type Rules, span } from './page';
import { warNotes } from './war';
import { waterNotes } from './water';

// One question for a first visit, one check for a return visit. The cost and crew come from the tables below.
type Notes = [use: string, tip: string, related: string];
function notes(r: Rules): Record<string, Notes> {
  return {
    plot: [
      'A family walks here from the gate. Give them water and a food seller at the door.',
      'If the plot stays empty, check both the street and how long the food will last.',
      'growth',
    ],
    well: [
      'Neighbours walk here to fill their jars. Count floors when you choose a site.',
      `Only in ${EPISODE_NAMES[2]} does a dry summer cut the supply to ${DRY_WELL_FLOORS} floors.`,
      'water',
    ],
    fountain: [
      'A fountain gives drinking water to homes. It needs a working tower.',
      'Check the height of the ground before you pay for the fountain.',
      'water',
    ],
    shrine: [
      'A keeper tends the shrine. Families walk here from home.',
      'Follow the street from the door. The shortest walk may go round a whole block.',
      'p-resident',
    ],
    baths: [
      'Neighbours walk here to bathe. A tower supplies the water.',
      burnsWood(r)
        ? 'In free play and scenarios the fire needs wood as well. A cold bath serves nobody.'
        : 'Check the street to the baths and the supply at the tower.',
      'water',
    ],
    largeBaths: [
      'These baths give a larger district a place to wash. Leave room at the tower for the whole building.',
      'Look at homes that lack baths before you choose a site.',
      'b-baths',
    ],
    food: [
      'A seller fetches food and carries it past the doors on a round. A shelf full of grain will do for porridge.',
      'If the last door goes hungry, look at the round before you buy more grain.',
      'p-food',
    ],
    goods: [
      'A seller takes plates to homes. In free play and scenarios the shop brings [g-cloth|cloth] once a Decent home has all it needs built.',
      'Check the store for pottery before adding another seller.',
      'p-goods',
    ],
    yard: [
      'Builders walk a round from here. No home needs this visit.',
      'For a door that lacks a watchman, place a [b-watch|watch post].',
      'p-yard',
    ],
    watch: [
      'A watchman visits homes and looks for fire along the way. His route matters more than the distance to the post.',
      'Follow him past the last roof you want him to watch.',
      'p-watch',
    ],
    store: [
      'Carts bring goods here. The workshops come for what they need.',
      'If a cart waits beside an empty store, check which goods it takes.',
      'carts',
    ],
    kiln: [
      'The potters fire clay with wood. Both must be in the yard before a firing begins.',
      'Keep the smoke away from homes. Leave space for the plates in a store.',
      'g-pottery',
    ],
    family: [
      'Your family has a kiln at home. The house holds grain as well as supplies for the potters.',
      'The first shop can fetch grain here. Give its cart a short way home.',
      'first',
    ],
    quarry: [
      r.pit
        ? 'Place the [quarry|stone yard] on level ground beside a street. An ox cart brings a [great-block|great block] from the [t-pit|pit].'
        : 'The crew cuts blocks from a bank of rock. Spare hands help in winter.',
      'Keep the dust away from homes. Give the carts a street to the gate and a [b-store|store] that takes stone.',
      'g-stone',
    ],
    claypit: [
      'Put the pit against the clay bank. Its carts take clay to a store.',
      'A kiln needs wood as well. Check both shelves when a firing waits.',
      'g-clay',
    ],
    forester: [
      enabled(r, 'pit')
        ? 'In new free towns the [p-woodman|woodman] fells a tree and trims the branches. His ox drags the trunk home.'
        : 'The forester supplies timber for kilns and building work.',
      `In free play and scenarios a tree takes ${TREES.growsIn} months to grow back. The woodman leaves the oaks that pigs use.`,
      'g-wood',
    ],
    granary: [
      'The harvest waits here for shops and bakers. Keep the street to the fields short.',
      'Under the roof of the Temple of Ceres no grain, fish or shells spoil in the stores.',
      'food',
    ],
    farm: [
      `This farm grows wheat on good soil. The harvest runs from ${span(FARM.cutIn)}.`,
      `Up to ${FARM.extraHands} extra hands can help. Keep a granary close to the field.`,
      'p-hand',
    ],
    beans: [
      `This field gives beans in ${months(RHYTHMS.beans.flatMap((s) => s.gives.map((g) => g[0])))}.`,
      'Leave room in a granary before the picking.',
      'g-beans',
    ],
    farmhouse: [
      'Place the house and its first field together. Use Fields to sow more ground around it.',
      `The first field costs extra. Winter work takes ${FIELDS.winter.hands} hands. A quiet month takes none.`,
      'fields',
    ],
    pump: [
      `The wheel lifts water by ${PUMP.lift} level. Start a ditch from the high side.`,
      `The crew works from ${span(PUMP.months)}. Check the street as well as the water.`,
      'ditches',
    ],
    bakery: [
      'The bakers turn grain into bread. They rest when the town has enough bread.',
      'Leave room in the granary for loaves as well as grain.',
      'g-bread',
    ],
    pigs: [
      'The keeper leads the pigs under the oaks. The hut sends pork to a granary.',
      'An oak that feeds pigs cannot supply the forester too.',
      'g-pork',
    ],
    sheep: [
      'The keeper leads the flock to the meadow. Wool goes to a store.',
      r.water
        ? 'A full [t-fieldTrough|field trough] lets the flock live on less meadow.'
        : 'Keep the meadow clear beside the fold.',
      'g-wool',
    ],
    landing: [
      `Fishers work from ${span(FISHING.months)}. Their boats share the fishing grounds.`,
      'A long trip means fewer fish. Check the way under bridges too.',
      'p-boat',
    ],
    quay: [
      `A trading barge can call from ${span(BARGE_MONTHS)}. Keep a clear way out by water.`,
      `There is room on a barge for ${exactLoads(BARGE)} each way.`,
      'p-barge',
    ],
    weaver: [
      'The weaver fetches wool from a store and sends the cloth back. A pottery seller can take it to homes.',
      'Check the wool left after sales. A loom can stand still until the next shearing.',
      'g-cloth',
    ],
    conduit: [
      'Mend the channel and its tower. The water supplies fountains and baths.',
      `The tower gives ${CONDUIT_WATER} water.${r.secondChannel ? ` In free play and scenarios, the second channel raises that to ${SECOND_WATER}.` : ''}`,
      'water',
    ],
    temple: [
      'The altar serves as a shrine. The platform helps families settle and the walls help the harvest.',
      'The roof protects the grain before the temple opens for the feast.',
      'growth',
    ],
    aqueduct: [
      'Choose a spring for the tower. The channel brings water across low ground.',
      'The length sets the bill. Compare the springs before choosing who gets the first pipe.',
      'water',
    ],
    marketHall: [
      'Sellers start in the yard while builders work on the stalls. Upstairs, choose beds for merchants or fair weights for visiting farmers.',
      'Check which shops the hall can replace before you build.',
      'p-marketHall',
    ],
    theatre: [
      `At ${THEATRE.people[0]} people you can plan a theatre. The audience sits on the grass at first.`,
      'These figures cover all stages on a slope. Arches on flat land cost more.',
      'shows',
    ],
    kitchenGarden: [
      'The pickers send vegetables to the granary. Keep a wet ditch near the beds.',
      'Give the cart a short way to the granary.',
      'ditches',
    ],
    winePress: [
      `One click sets the house and ${GROVE.most} [t-vineRow|vines] on the free ground around it. Five people tread the grapes in autumn. The jars stay closed until ${MONTH_NAMES[GROVE.opens - 1]}.`,
      'Read the month on the card before you pay. New vines give no wine for at least two years, and the hands are paid all the same.',
      'vines',
    ],
    olivePress: [
      `One click sets the house and ${GROVE.most} [t-oliveTree|olive trees] on the free ground around it. The people pick and press in winter, when the fields rest.`,
      'Olive trees are slower than vines. Plant them when bread and coins are safe.',
      'vines',
    ],
    brewhouse: [
      'He brews from [g-barley|barley] and a little wood, in the cold months only. His kettle needs a well or a fountain down the street, or the lake beside him.',
      'In summer nobody works here, and nobody is paid. He buys his barley all year.',
      'g-beer',
    ],
    brickyard: [
      `It makes [g-brick|bricks and roof tiles] from clay and a little wood, from ${span([BRICKS.months[0], BRICKS.months.at(-1)!])}. The sun dries them, so in winter nobody works here and nobody is paid.`,
      `Eight hands make up to ${BRICKS_A_YEAR} loads a year and take as much clay. Give the potters a pit of their own. When the town has ${BRICKS.most / LOAD} loads and no work waits, the yard rests.`,
      'g-brick',
    ],
    camp: [
      `Tents, a table with the plan and a crane. Its ${CAMP.builders} builders serve a [great-works|great work] within ${CAMP.reach} tiles. Only while they can work are they paid.`,
      'Put it beside a street that joins the site. It serves one work after another, so leave room for the next one near by.',
      'great-works',
    ],
    greatBronze: [
      `First it is only stakes and a cord, from ${STAKES_FROM} people on. They cost nothing, and nothing else is built there. The first stage asks for ${GREAT.greatBronze.people} people, a street and a [b-camp|camp].`,
      'Order the bronze early. A partner brings 4 loads in a year.',
      'great-works',
    ],
    greatTemple: [
      `One of ${GREAT_GODS.length} gods gets a house on a terrace: ${GREAT_GODS.map((god) => GOD_NAMES[god]).join(', ')}. It takes one of the places for [gods|gods]. From the roof on his power is whole on any ground. If he has a temple already, he keeps his place, and on the opening day the old house becomes an altar.`,
      'It may stand on a slope of one step, with its stairs on the low side. The first stage asks for a Municipium. For the feast at the end you need wine and oil of your own, so plant early.',
      'great-works',
    ],
    lighthouse: [
      'It stands in the water itself, in the open sea or a lake, and one side touches a shore where a street can come. Boats go round it.',
      `Put it near your landings if it must burn for the boats. They look for it from ${LIGHT.reach} tiles away. For the ships it may stand anywhere. They then sail to us in November too, and pay a tenth more for what the town made itself. A storm takes nothing from our own ships.`,
      'great-works',
    ],
    greatSundial: [
      `The needle comes by ship, so it needs level ground within ${HOURS.quay} tiles of a quay or a port with an open way to the sea. The ship sails from March to October.`,
      `When it has its lines, people walk ${(BUILDINGS.baths.reach ?? 0) + HOURS.steps} steps to the baths in place of ${BUILDINGS.baths.reach}, and each bath has room for a quarter more floors. It takes no more water and no more hands. Build it before your next bath.`,
      'great-works',
    ],
    roundTomb: [
      `A family in a ${ELITE_WORDS.levels[TOMB.from].toLowerCase()} builds it, so the first stage asks for one. It stands beside a street and at least ${TOMB.away} tiles from the homes, as the law wants.`,
      `On 21 February the family eats there and gives the town ${ELITE_GIFT.coins[3]} coins, or ${ELITE_GIFT.coins[4]} from a ${ELITE_WORDS.levels[4].toLowerCase()}. That comes beside the gift of the year. When something fails in its house, it waits ${TOMB.stays} months longer before it falls.`,
      'great-works',
    ],
    library: [
      `Put it among good homes, and away from kilns. A Handsome home within ${LIBRARY.walk} steps may lack new cloth or the third food, one of the two. All else it still wants.`,
      'For a rich family a reading here is as good as an afternoon at the theatre. In November, December, January and February people come for an evening.',
      'great-works',
    ],
    forum: [
      `It needs 6 x 9 tiles of level ground and a street. In January, when the books of the year close, ${FORUM.share[5] * 100} of each 100 coins that the town paid for building comes back. Before the last stage it is half of that.`,
      'It counts all coins on the lines Building and Works of the page Money. So it gives most to a town that builds much.',
      'great-works',
    ],
    amphitheatre: [
      `On 1 May the people of one partner are our guests. You choose which town. They buy pots and bread in our shops, so fill these in April. From the second stage on that partner pays a tenth more for our goods until the next May.`,
      'Athletes run and wrestle there. Nobody is made to fight, and no animal is killed. In Rome and in many towns that was so.',
      'great-works',
    ],
    colosseum: [
      `It grows round the finished amphitheatre, from its panel, with ${number(GIANT.people)} people. It needs two tiles more on two sides and three on the others, all level, with no building on them. Streets there go, if nobody needs them. It counts for two great works.`,
      'The games of 1 May go on all the years, and each stage brings more guests. Fill your shops in April. From the opening on all your partners come, and all pay a tenth more for our goods. Begin with 3,000 coins and two makers of stone and of bricks.',
      'great-works',
    ],
    greatCircus: [
      `It grows round the finished circus, from its panel, with ${number(GIANT.people)} people. It needs 9 tiles by 24 round the same middle, with no building on them. Streets there go, if nobody needs them. It counts for two great works.`,
      `The races go on in all the years of work. For each part of the sides you say who lives below. A house of a colour gives ${GIANT_RACES.party} people paid work all year, and the guests pay them. Country people come to the races and buy in our shops, so fill the shops in October.`,
      'great-works',
    ],
    fountainWall: [
      `One fountain for ${BUILDINGS.fountainWall.maxFloors} floors within ${BUILDINGS.fountainWall.reach} steps. It drinks ${BUILDINGS.fountainWall.water}, half of what three small ones take, and only from the day on which the pipes open.`,
      `Homes near it go there first. Their roofs stay cool, and Handsome homes have water for a second room. From June to September they sit there in the evening, and bear trouble a month longer. What runs over goes to baths within ${OVERFLOW.reach} tiles, which then take half their water. Then you can take small fountains away and give their water to baths or gardens.`,
      'great-works',
    ],
    peaceAltar: [
      `Put it between homes on a busy street, and away from kilns. When its walls stand, carts pass there in the evening: up to ${PEACE.homes} homes within ${PEACE.reach} tiles have a quiet street, the nearest first. Fitted stone does the same for every home beside it.`,
      'On 30 January the homes near it come and stand there for a while.',
      'great-works',
    ],
    greatArch: [
      `It stands over a straight street, and the street stays open. When the vault is closed, new families go to see it first: they fill ${GREAT_ARCH.floors} floors at once and bring plates for ${GREAT_ARCH.plates} months. When it has its pictures, a trader pays ${GREAT_ARCH.toll} coins for each load that he brings or takes by road.`,
      'Point at a street, and it turns by itself. The town needs a deed that it can show.',
      'great-works',
    ],
    circus: [
      `Once a year, on 15 November, four colours race. Each named district drives for one, or else each side of the town. Guests take a colour that is free. A home that has a seat remembers the day ${RACES.joy.seat} months, however far it lives, and bears trouble a month longer. A play at the theatre counts beside it.`,
      `The day costs ${RACES.price.at(-1)} coins, and you can say no for a year. Put the stakes early: it needs 6 by 12 level tiles. R turns it.`,
      'great-works',
    ],
    elite: [
      `From the rank of a Forum on, a rich family may build on a plot of yours. It brings no hands and pays high tax. The town may have one house for each ${ELITE.peopleEach} people, and at most ${ELITE.most}.`,
      `Do not build it when hands are short. A servant fetches what the house needs, but only what the street leaves: with less than ${ELITE.foodFirst} months of food, or half a load of a good in the stores, he goes home with nothing. Three good months add rooms. Three bad ones shut some.`,
      'growth',
    ],
    patron: [
      'From the third rank, a family may ask for land after a year in a Comfortable or Handsome home. The house pays no tax. It takes one load each of wine and oil a year.',
      'The family chooses a fountain, shrine or baths. A covered walk lets people walk six steps farther. It adds no room. After either answer the family waits at least three years.',
      'vines',
    ],
    goldWasher: [
      `From ${span(GOLD.months)} up to ${GOLD.hands} free people wash gold from the sand of the [gold-sand|stream]. It has no crew of its own. Nobody leaves a shop, a store or a garden for it.`,
      'Check which landings fish at the mouth. Boats in other parts of the lake keep their catch.',
      'gold-sand',
    ],
    clerks: [
      `One house with ${BUILDINGS.clerks.jobs} hands keeps the tax books of ${(CLERKS.floors * PEOPLE_PER_FLOOR).toLocaleString('en')} people. Only a heavy tax needs it. All other taxes come in by themselves.`,
      'Without enough clerks everybody pays the usual tax again. Nobody owes anything for that.',
      'taxes',
    ],
    ...godNotes,
    ...warNotes,
    ...waterNotes,
    mint: [
      `The mint strikes the small bronze of the town, once. A full crew needs ${COIN.striking / MONTH} months. ${r.silver ? 'After that it can strike [silver|silver].' : 'After that its fire stays out.'}`,
      'You can place it only after you choose a picture. If nothing happens, check its hands.',
      'coin',
    ],
  };
}
const art: Record<string, string> = {
  kitchenGarden: building('kitchengarden'),
  winePress: building('winepress'),
  olivePress: building('oilpress'),
  family: building('family', 3),
  elite: building('elite', 2),
  patron: building('home4'),
  theatre: building('theatre', 4),
  marketHall: building('hall', 4),
  aqueduct: building('aqtower', 4),
  pump: building('treadpump', 2),
  pigs: building('pighut'),
  sheep: building('fold'),
  goldWasher: building('goldyard'),
  greatBronze: building('gwf_great_bronze', 0),
  greatTemple: building('gwf_great_temple', 0),
  circus: building('gwf_circus', 0),
  greatArch: building('gwf_great_arch', 0),
  peaceAltar: building('gwf_peace_altar', 0),
  lighthouse: building('gwf_lighthouse', 0),
  greatSundial: building('gwf_great_sundial', 0),
  roundTomb: building('gwf_round_tomb', 0),
  library: building('gwf_library', 0),
  forum: building('gwf_forum', 0),
  amphitheatre: building('gwf_amphitheatre', 0),
  colosseum: building('gwf_colosseum', 0),
  greatCircus: building('gwf_great_circus', 0),
  fountainWall: building('gwf_fountain_wall', 0),
  conduit: building('conduit', 5),
  temple: building('temple', 5),
  ...godPictures,
  farm: building('farm', 4),
  quay: building('quay', 3),
  port: building('port', 5),
  gateInn: building('gateinn', 4),
  shorehut: building('shorehut', 2),
  oysterbed: building('oysterbed', 3),
  weir: building('weir', 1),
  pans: building('pans', 4),
  sauceyard: building('sauceyard', 2),
  ironworks: building('ironyard', 2),
};
const stock = (s: Stock, r: Rules) =>
  keys(s)
    .filter((g) => s[g] && enabled(r, g))
    .map((g) => `${exactLoads(s[g]!)} of [g-${g}|${GOOD_NAMES[g].toLowerCase()}]`)
    .join(', ');
function stages(k: Kind, r: Rules): StageDef[] | undefined {
  const usual = usualStages(k, r);
  return usual && r.bricks ? inBrick(k, usual) : usual;
}
function usualStages(k: Kind, r: Rules): StageDef[] | undefined {
  if (k === 'conduit') return r.secondChannel ? [...WORKS.conduit, SECOND_CHANNEL] : WORKS.conduit;
  if (isGreat(k)) return GREAT[k].stages;
  if (k === 'marketHall') return MARKET_HALL;
  if (k === 'temple') return WORKS.temple;
  if (isGod(k)) return godStages(k);
  if (isPostKind(k)) return POST_STAGES[k];
  if (k === 'theatre') return theatreStages('north');
  // Only the fixed stages use the price here. The other bills depend on the chosen route.
  if (k === 'aqueduct') return aqueductStages(0);
}
const millet = FIELDS.first * CROPS.millet.units * FIELDS.soil.good;
const serves = {
  well: BUILDINGS.well.maxFloors! * PEOPLE_PER_FLOOR,
  food: HAWKER_FLOORS * PEOPLE_PER_FLOOR,
  bakery: BREAD_PER_MONTH * PEOPLE_PER_FLOOR,
  farmhouse: fedForYear(millet),
};
export function capacity(k: keyof typeof serves) {
  const people = serves[k];
  const count = `${people.toLocaleString('en')} people`;
  const line = {
    well: `Water for ${count} within ${BUILDINGS.well.reach} steps`,
    food: `Up to ${count} per round if stocked`,
    bakery: `Feeds ${count} on bread each month at full work`,
    farmhouse: `${FIELDS.first} tiles of millet on good dry land give ${exactLoads(millet)} a year. A full harvest feeds ${count}.`,
  };
  return { people, line: line[k] };
}
function details(k: Kind, r: Rules) {
  const supply = (s: Stock) => stock(s, r);
  const d = BUILDINGS[k],
    works = stages(k, r),
    recipe = MADE[k];
  const price =
    k === 'conduit'
      ? `${WORKS.conduit.reduce((sum, s) => sum + s.coins, 0)} coins to the tower`
      : works
        ? k === 'aqueduct'
          ? 'By route'
          : `${works.reduce((sum, s) => sum + s.coins, 0)} coins in stages`
        : d.cost
          ? `${d.cost} coins`
          : 'Already here';
  const facts = [
    ['Price', k === 'patron' ? 'The family pays' : price],
    [
      'Hands',
      k === 'ironworks'
        ? `${IRON.hands} on a beach, ${d.jobs} at a mine`
        : works && !d.jobs
          ? 'By stage'
          : String(d.jobs),
    ],
    ['Size', d.size === 1 ? `${d.size} tile` : `${d.size} × ${d.size} tiles`],
  ];
  const add = (name: string, value: string) => facts.push([name, value]);
  if (d.reach) add('Walk', `${d.reach} steps · ${d.maxFloors} floors`);
  if (d.fetch) add('Fetch', `${d.fetch} steps`);
  if (d.rounds) add('Rounds', `${d.rounds} · up to ${ROUND_MAX_STEPS} steps each`);
  if (d.visitMonths && (k === 'yard' || k === 'watch')) add('One visit lasts', `${d.visitMonths} months`);
  if (d.water) add('Water', `${d.water} from a tower`);
  if (d.smoke) add('Smoke or dust', `${d.smoke} tiles`);
  if (r.sharedRoom[k]) add('Shared room', `${exactLoads(r.sharedRoom[k]!)} in free play and scenarios`);
  const year = YIELDS[k];
  if (year)
    add(
      'In a good year',
      supply({ [year.good]: year.units }) +
        (GOOD_DEFS[year.good].family ? ` · feeds ${fedForYear(year.units)}` : ''),
    );
  if (k === 'well' || k === 'food' || k === 'bakery' || k === 'farmhouse') add('People', capacity(k).line);
  if (k === 'granary') add('Mice and damp', `${SPOILS.grain! * 100}% of the grain a month`);
  if (k === 'farm') add('Granary nearby', `Within ${FARM.nearSteps} street steps`);
  if (k === 'landing') add('Fishing grounds', `Up to ${FISHING.farSteps} steps by water`);
  if (k === 'farmhouse') {
    add('Fields', `${FIELDS.most} tiles within ${FIELDS.reach} tiles`);
    for (const [key, crop] of Object.entries(CROPS))
      if (enabled(r, crop.good) && r.goods.includes(crop.good))
        add(CROP_NAMES[key as keyof typeof CROPS], `${crop.coins} coins per tile`);
  }
  for (const plant of PLANT_KINDS) {
    const { press, coins, cares, picks, units, good } = PLANTS[plant];
    if (k !== press) continue;
    add('Plants', `${GROVE.most} within ${GROVE.reach} tiles · ${coins} coins each`);
    add('Care', `${cares.length > 1 ? span(cares) : months(cares)} · ${GROVE.tends} hand`);
    add('Harvest', `${span(picks)} · ${d.jobs} hands`);
    add('When all bear, on a hill', `${supply({ [good]: GROVE.most * units })} a year`);
  }
  if (k === 'forester') add('Trees', `${FORESTER.trees} within ${FORESTER.within} tiles`);
  if (k === 'sheep' || k === 'pigs')
    add(k === 'sheep' ? 'Meadow' : 'Oaks', `${HERDS[k].tiles} tiles within ${HERDS[k].within} tiles`);
  if (k === 'kiln' || k === 'family') {
    add('For a firing', supply({ clay: FIRING.clay, wood: FIRING.wood }));
    add('Usual firing', `${supply({ pottery: FIRING.pottery })} in ${FIRING.months} months`);
  } else if (recipe && k !== 'forester') {
    if (recipe.from) add('Needs per month', supply({ [recipe.from]: recipe.perMonth }));
    add('Full month', supply({ [recipe.good]: recipe.perMonth }));
  } else if (!year && BRINGS[k] && !PRESSES.includes(k) && !isGod(k)) add('Gives', `[g-${BRINGS[k]}]`);
  if (k === 'brewhouse') {
    add('Kettle on the fire', span([BREW.months[0], BREW.months.at(-1)!]));
    add('Barley a year', `up to ${exactLoads(BREW_YEAR.barley * LOAD)}`);
    add('Beer a year', `up to ${exactLoads(BREW_YEAR.beer * LOAD)}`);
    add('Costs a year', `${brewCosts(r.upkeep ?? UPKEEP_PER_YEAR)} coins`);
  }
  if (k === 'brickyard') {
    add('Works', span([BRICKS.months[0], BRICKS.months.at(-1)!]));
    add('For one load', supply(BRICKS.needs));
    add('Bricks a year', `up to ${exactLoads(BRICKS_A_YEAR * LOAD)}`);
  }
  if (k === 'elite') {
    for (const [i, level] of ELITE_LEVELS.entries())
      if (i)
        add(
          ELITE_WORDS.levels[i],
          `${level.people} people · ${level.tax * 12} coins a year · about ${level.notFree} of them are [not-free|not free]`,
        );
    add('Gift', `Once in ${ELITE_GIFT.every} months one house gives a supper, coins or a covered walk`);
  }
  if (k === 'patron') {
    add('Covered walk', `The family pays ${PATRON.share} coins. The town pays ${TOWN_SHARE}.`);
    add('Ground', 'Room for four house plots');
  }
  if (k === 'goldWasher') {
    add('Works', span(GOLD.months));
    add('Hands', `Up to ${GOLD.hands} who are free`);
    add('Wages for a winter', `${GOLD.hands * GOLD.months.length * WAGE} coins`);
  }
  if (k === 'quarry') {
    if (r.pit) add('Rock', `Within ${PIT.reach} tiles of the yard`);
    add('Winter help', `Up to ${QUARRY.helpers} more hands from ${span(QUARRY.winter)}`);
    add('Room in the yard', exactLoads(ROOM.quarry!.stone!));
  }
  if (isGod(k)) facts.push(...godFacts(k));
  if (isTemple(k)) add('Walk to the altar', `${ALTAR.reach} steps · ${ALTAR.maxFloors} floors`);
  if (k === 'marketHall')
    add('Finished hall', `${HALL.at(-1)!.sellers} sellers · up to ${HALL.at(-1)!.reach} steps to a round`);
  if (burnsWood(r) && (k === 'baths' || k === 'largeBaths')) add('Monthly fuel', supply({ wood: FUEL[k] }));
  for (const stage of works ?? []) {
    const varies = k === 'aqueduct' && ['highChannel', 'waterBridge', 'twinChannel'].includes(stage.id);
    add(
      STAGES[stage.id].name + (stage === SECOND_CHANNEL ? ' · Free play and scenarios' : ''),
      [
        varies ? 'By route' : `${stage.coins} coins`,
        `${stage.hands} hands`,
        `${stage.months} ${stage.months === 1 ? 'month' : 'months'}`,
        !varies && stock(stage.goods, r),
      ]
        .filter(Boolean)
        .join(' · '),
    );
  }
  return facts;
}
export function buildings(r: Rules): Page[] {
  const all = notes(r);
  return keys(BUILDINGS)
    .filter((k) => enabled(r, k))
    .map((k) => {
      const card = BUILDING_CARDS[k];
      const [intro, tip, topic] = all[k] ?? [card?.about, '', 'work'];
      return {
        id: `b-${k}`,
        chapter: 'Buildings',
        title: BUILDING_NAMES[k],
        picture: k === 'quarry' && r.pit ? building('hewyard') : (art[k] ?? building(k)),
        intro,
        tip,
        facts: details(k, r),
        quote: k === 'yard' ? undefined : card?.says.any?.[0],
        speaker: card?.who,
        more: [
          topic,
          ...(k === 'granary' && enabled(r, 'news') ? ['hole'] : []),
          ...(FETCHES[k] ?? []).filter((g) => enabled(r, g)).map((g) => `g-${g}`),
        ],
      };
    });
}
