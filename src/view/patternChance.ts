// The chance behind the patterns of the ground, see groundNoise.ts and groundPatches.ts. Every computer finds the same numbers.

/** The factor of the generator, 0x2360ed051fc65da44385df649fccf645, in parts of 24 bits, the lowest one first. */
const [F0, F1, F2, F3, F4, F5] = [0xccf645, 0xdf649f, 0xa44385, 0x1fc65d, 0x60ed05, 0x23];
const PART = 0x1000000;
/** It has only one bit, so a product with it is exact, and quicker than a quotient. */
const SHARE = 1 / PART;
/** A generator that begins with this seed. Each call gives so many numbers more: the high and the low word of each one.
 * It is PCG64, with a seed that is stirred as numpy does it: art/ made the patterns of the ground with it once, so they are
 * still the same ones. Its state has 128 bits. In parts of 24 bits all products and their sums are whole numbers that a
 * computer holds exactly, and that is several times faster than BigInt. */
function generator(seed: number): (high: Uint32Array, low: Uint32Array) => void {
  const words = stir(seed);
  /** Four words of 32 bits to six parts. The high half comes first, and each half with its low word first. */
  const partsOf = (from: number) => {
    const [w0, w1, w2, w3] = [words[from + 2], words[from + 3], words[from], words[from + 1]];
    return [
      w0 & 0xffffff,
      (w0 >>> 24) | ((w1 & 0xffff) << 8),
      (w1 >>> 16) | ((w2 & 0xff) << 16),
      w2 >>> 8,
      w3 & 0xffffff,
      w3 >>> 24,
    ];
  };
  const start = partsOf(0);
  // What is added in each step: twice this number and 1, so that it is odd.
  const [a0, a1, a2, a3, a4, a5] = partsOf(4).map(
    (part, i, all) => ((part * 2) % PART) + (i ? all[i - 1] >>> 23 : 1),
  );
  let state = [0, 0, 0, 0, 0, 0];
  // The first two steps only stir the seed in.
  let first = -2;
  return (high, low) => {
    const count = high.length;
    // One plain loop with plain variables, because this runs six million times: small lists would take three times as long.
    let s0 = state[0];
    let s1 = state[1];
    let s2 = state[2];
    let s3 = state[3];
    let s4 = state[4];
    let s5 = state[5];
    for (let i = first; i < count; i++) {
      let sum = s0 * F0 + a0;
      let carry = Math.floor(sum * SHARE);
      const n0 = sum - carry * PART;
      sum = s0 * F1 + s1 * F0 + a1 + carry;
      carry = Math.floor(sum * SHARE);
      const n1 = sum - carry * PART;
      sum = s0 * F2 + s1 * F1 + s2 * F0 + a2 + carry;
      carry = Math.floor(sum * SHARE);
      const n2 = sum - carry * PART;
      sum = s0 * F3 + s1 * F2 + s2 * F1 + s3 * F0 + a3 + carry;
      carry = Math.floor(sum * SHARE);
      const n3 = sum - carry * PART;
      sum = s0 * F4 + s1 * F3 + s2 * F2 + s3 * F1 + s4 * F0 + a4 + carry;
      carry = Math.floor(sum * SHARE);
      // Of the last part only 8 bits count.
      const n4 = sum - carry * PART;
      sum = s0 * F5 + s1 * F4 + s2 * F3 + s3 * F2 + s4 * F1 + s5 * F0 + a5 + carry;
      s5 = sum - Math.floor(sum * 0.00390625) * 256;
      s4 = n4;
      s0 = n0;
      s1 = n1;
      s2 = n2;
      s3 = n3;
      if (i < 0) {
        if (i === -1) continue;
        let over = 0;
        [s0, s1, s2, s3, s4, s5] = [s0, s1, s2, s3, s4, s5].map((part, k) => {
          const both = part + start[k] + over;
          over = both >= PART ? 1 : 0;
          return both % (k < 5 ? PART : 256);
        });
        continue;
      }
      // Both halves over each other, and then turned round by the six highest bits.
      const upper = ((s2 >>> 16) | (s3 << 8)) ^ (s0 | (s1 << 24));
      const top = (s4 | (s5 << 24)) ^ ((s1 >>> 8) | (s2 << 16));
      const by = s5 >>> 2;
      const a = by & 32 ? upper : top;
      const b = by & 32 ? top : upper;
      const few = by & 31;
      high[i] = few ? (a >>> few) | (b << (32 - few)) : a;
      low[i] = few ? (b >>> few) | (a << (32 - few)) : b;
    }
    first = 0;
    state = [s0, s1, s2, s3, s4, s5];
  };
}
const toPart = (high: number, low: number) => (high * 2097152 + (low >>> 11)) / 9007199254740992;

/** So many numbers from 0 to 1. */
export function roll(seed: number, count: number): Float64Array {
  const [high, low] = [new Uint32Array(count), new Uint32Array(count)];
  generator(seed)(high, low);
  const all = new Float64Array(count);
  for (let i = 0; i < count; i++) all[i] = toPart(high[i], low[i]);
  return all;
}

/** The values that would stand at these places if all stood in order. They are put into slots first, and
 * only the slots of these places are really put in order. */
export function atRanks(values: Float64Array, ranks: readonly number[]): number[] {
  const SLOTS = 4096;
  let [least, most] = [values[0], values[0]];
  for (let i = 1; i < values.length; i++) {
    if (values[i] < least) least = values[i];
    if (values[i] > most) most = values[i];
  }
  const times = (SLOTS - 1) / (most - least || 1);
  const slotOf = (value: number) => ((value - least) * times) | 0;
  /** So many values lie before each slot. */
  const before = new Uint32Array(SLOTS + 1);
  for (let i = 0; i < values.length; i++) before[slotOf(values[i]) + 1]++;
  for (let slot = 1; slot <= SLOTS; slot++) before[slot] += before[slot - 1];
  const slots = ranks.map((rank) => {
    let slot = 0;
    while (before[slot + 1] <= rank) slot++;
    return slot;
  });
  const own = new Map(slots.map((slot) => [slot, [] as number[]]));
  const isWanted = new Uint8Array(SLOTS);
  for (const slot of slots) isWanted[slot] = 1;
  for (let i = 0; i < values.length; i++) {
    const slot = slotOf(values[i]);
    if (isWanted[slot]) own.get(slot)!.push(values[i]);
  }
  for (const list of own.values()) list.sort((a, b) => a - b);
  return ranks.map((rank, i) => own.get(slots[i])![rank - before[slots[i]]]);
}

/** Numbers one after the other, when nobody knows how many it will be. The same ones as those of default_rng() of numpy. */
export class Chance {
  private readonly high = new Uint32Array(1024);
  private readonly low = new Uint32Array(1024);
  private readonly fill: ReturnType<typeof generator>;
  private at = 1024;
  /** A whole number needs only half of a roll. This is the other half. */
  private half: number | undefined;
  constructor(seed: number) {
    this.fill = generator(seed);
  }
  private next() {
    if (this.at === this.high.length) {
      this.fill(this.high, this.low);
      this.at = 0;
    }
    return this.at++;
  }
  /** 0 to 1. */
  part() {
    const i = this.next();
    return toPart(this.high[i], this.low[i]);
  }
  between(least: number, most: number) {
    return least + (most - least) * this.part();
  }
  private word() {
    if (this.half !== undefined) {
      const { half } = this;
      this.half = undefined;
      return half;
    }
    const i = this.next();
    this.half = this.high[i];
    return this.low[i];
  }
  /** A whole number: "end" itself never comes. */
  whole(from: number, end: number) {
    const count = end - from;
    if (count === 1) return from;
    const WORD = 0x100000000;
    const unfair = (WORD - count) % count;
    let all = this.word() * count;
    while (all % WORD < unfair) all = this.word() * count;
    return from + Math.floor(all / WORD);
  }
}

/** One small number becomes eight words that look like chance: SeedSequence of numpy. */
function stir(seed: number) {
  let times = 0x43b0d7e5;
  const hash = (value: number) => {
    let v = value ^ times;
    times = Math.imul(times, 0x931e8875);
    v = Math.imul(v, times);
    return (v ^ (v >>> 16)) >>> 0;
  };
  const mix = (x: number, y: number) => {
    const v = Math.imul(x, 0xca01f9dd) - Math.imul(y, 0x4973f715);
    return (v ^ (v >>> 16)) >>> 0;
  };
  const pool = [seed, 0, 0, 0].map(hash);
  for (let from = 0; from < 4; from++)
    for (let to = 0; to < 4; to++) if (from !== to) pool[to] = mix(pool[to], hash(pool[from]));
  let more = 0x8b51f9dd;
  return Uint32Array.from({ length: 8 }, (_, i) => {
    let v = pool[i % 4] ^ more;
    more = Math.imul(more, 0x58f38ded);
    v = Math.imul(v, more);
    return (v ^ (v >>> 16)) >>> 0;
  });
}
