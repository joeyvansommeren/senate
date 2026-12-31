// The visits: somebody comes in person, stops at a place of the town and leaves something there. When one may come stands with
// the other events in events.ts, and how it looks in view/visit.ts.

export const SNAKE = {
  /** Units of grain that nobody has asked for yet: a granary with less has nothing for mice. */
  grain: 100,
  /** All in ticks since the town heard of it. The street stands still for a part of that, and in the end only the bowl is
   * left. */
  scene: 470,
  hush: [44, 322] as [from: number, to: number],
  /** The quiet goes out from the granary: so many ticks for one tile. */
  spreads: 8,
  /** When she is gone they go on one by one, the last one so many ticks after the first. */
  goOn: 84,
  /** Tiles from the middle of the granary: who is there stops and looks. */
  near: 6,
  /** Units of grain for the loaves of the masons. */
  asks: 2,
  /** After that so many units a month less are lost here, for so many months. */
  saves: 2,
  months: 3,
  /** Its skin hangs on the peg from the next month on, for so many months. */
  hangs: 6,
};

export const BOATMAN = {
  /** Ticks since the barge touched the quay. */
  scene: 330,
  hush: [12, 168] as [from: number, to: number],
  spreads: 6,
  goOn: 40,
  /** Tiles from the middle of the quay. */
  near: 5,
  /** Coins for the lamp, the oil and who fills it. */
  coins: 12,
  /** The month of the year in which a barge finds the quay by it. */
  lights: 11,
  /** The knot stays on the post, and the lamp beside it, for so many months. */
  hangs: 6,
};

export const WOLF = {
  /** Steps along the street from the gate to the door. He comes to no house that lies further. */
  steps: 30,
  /** The first days of the warning belong to the people of the street. */
  delay: 120,
  /** Ticks for one step, there and back. He runs, and a cart needs longer. */
  tile: 10,
  /** Ticks before the door. */
  looks: 90,
  /** Who is so many tiles from him stands still. */
  near: 3,
  /** Coins for the neighbours with their buckets, and the ticks until the water is on the roof. */
  coins: 60,
  arrives: 120,
  /** A well or a fountain so many steps down the street from the house. */
  water: 14,
  /** The bowl of the smith stands at the door for so many months. */
  hangs: 6,
};
