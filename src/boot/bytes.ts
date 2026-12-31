// Bytes as text inside the page. A page is UTF-8, so a letter below 128 costs one byte and holds seven bits: a seventh more
// than the bytes themselves, where base64 costs a third. Three letters cannot stand in a <script> of a page: 0 and the
// carriage return, which the browser changes, and "<", which could end it. Each of them goes together with the seven bits
// after it into one letter of two bytes. Every browser reads this in the same way, and the file stays plain text.
const NEVER = [0, 13, 60];
const BITS = 7;
/** The letters from here on hold two times seven bits. */
const PAIR = 128;

export function toText(bytes: Uint8Array): string {
  const sevens: number[] = [];
  let hold = 0;
  let bits = 0;
  for (const byte of bytes) {
    hold = (hold << 8) | byte;
    bits += 8;
    while (bits >= BITS) {
      bits -= BITS;
      sevens.push((hold >> bits) & 127);
    }
    hold &= (1 << bits) - 1;
  }
  if (bits) sevens.push((hold << (BITS - bits)) & 127);
  const letters: string[] = [];
  for (let i = 0; i < sevens.length; i++) {
    const never = NEVER.indexOf(sevens[i]);
    letters.push(String.fromCharCode(never < 0 ? sevens[i] : PAIR + (never << BITS) + (sevens[++i] ?? 0)));
  }
  return letters.join('');
}

/** "size" is the number of bytes: the last letter may hold less than seven bits of them. */
export function fromText(text: string, size: number): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(size);
  let at = 0;
  let hold = 0;
  let bits = 0;
  for (let i = 0; i < text.length; i++) {
    const letter = text.charCodeAt(i);
    if (letter < PAIR) {
      hold = (hold << BITS) | letter;
      bits += BITS;
    } else {
      const pair = letter - PAIR;
      hold = (((hold << BITS) | NEVER[pair >> BITS]) << BITS) | (pair & 127);
      bits += 2 * BITS;
    }
    while (bits >= 8) {
      bits -= 8;
      // Beyond the end this does nothing.
      bytes[at++] = hold >> bits;
    }
    hold &= (1 << bits) - 1;
  }
  return bytes;
}

const CRC32 = Uint32Array.from({ length: 256 }, (_, byte) => {
  for (let bit = 0; bit < 8; bit++) byte = (byte >>> 1) ^ (byte & 1 ? 0xedb88320 : 0);
  return byte;
});

/** Match Bun.hash.crc32 at build time, before sending a damaged part to a browser decoder. */
export function partSum(bytes: Uint8Array) {
  let sum = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) sum = (sum >>> 8) ^ CRC32[(sum ^ bytes[i]) & 255];
  return (sum ^ 0xffffffff) >>> 0;
}
