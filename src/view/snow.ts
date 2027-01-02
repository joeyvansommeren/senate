// Snow, made by the graphics card. No picture of it exists: the ground asks for each pixel whether snow lies there, and a
// roof, a wall or a tree turns white where its own colours say that it lies open to the sky. See docs/plan/24-weather.md.
import { UniformGroup } from 'pixi.js';
import palette from '../../art/out/palette.json';
import { sheets, straw } from '../../art/out/roofs.json';

/** From shade to light. A little warm, so that a white town still belongs to this game. */
const TONE_COLOURS = [0x8d959c, 0xabb1b5, 0xc5c9ca, 0xd9dad7, 0xe7e6e0, 0xf2f0e8];
const parts = (colour: number) => [(colour >> 16) & 255, (colour >> 8) & 255, colour & 255];
export const TONES = TONE_COLOURS.map(parts);
export const MOST_TONE = TONES.length - 1;
const tones = TONES.map((colour) => `vec3(${colour.join(', ')}) / 255.0`).join(', ');

/** What the snow program knows of a colour of the pictures. */
const OTHER = 0;
/** All greens of leaves, the dark ones too. */
const LEAF = 1;
/** Red that can be a flower. */
const FLOWER = 2;
/** Nothing is drawn there, so the sky is. */
const SKY = 3;
/** The kind of a colour, and which tone of snow it gets on a roof, so that the rows of tiles still show under it. */
export function snowOn([red, green, blue, alpha]: number[]): { kind: number; tone: number } {
  if (alpha < 255) return { kind: alpha ? OTHER : SKY, tone: 0 };
  const most = Math.max(red, green, blue);
  const range = most - Math.min(red, green, blue);
  const full = most ? range / most : 0;
  const light = (0.3 * red + 0.59 * green + 0.11 * blue) / 255;
  // The rows still show on the darkest red, where nearly all is below the second tone.
  const least = light > 0.245 ? 2 : 1;
  const tone = Math.min(TONES.length - 1, Math.max(least, Math.floor(light * 7.5)));
  if (most === green && full > 0.12) return { kind: LEAF, tone };
  return { kind: most === red && full > 0.38 && green < red * 0.72 ? FLOWER : OTHER, tone };
}

/** The colours of thatch, reed and shingles that no tiled roof has: see art/roof_steps.py. */
const isStraw = (_: number[], number: number) => Number(straw.includes(number));

/** What is painted green has its bits so far behind those of the roofs: see art/roofs.py. */
const PAINT_FROM = 16;
/** So many sheets, and pixels of a sheet, on one page of the picture of the roofs. */
const ON_PAGE = 16;
const PAGE_HIGH = 2048;
const PAINTED = 8;

export const snowUniforms = new UniformGroup({ uSnow: { value: 0, type: 'f32' } });
/** 0 = none, 1 = it lies everywhere. */
export function setSnow(depth: number) {
  snowUniforms.uniforms.uSnow = depth;
}

/** People, animals, carts and boats shake it off, and it never lies on a shade, a fire, smoke or somebody at work. */
const WITHOUT =
  /^(P|puff|glint|ash|bathers|bathfire|n?falling|hew|troupe|loose|pile|ironadit_out|winetread|winelids|port(wet|corner|foam)|slipfo|pier_|breakwater|wharf(stage|low|steps))|^(store|granary|food|fold|pighut|elite)_[a-z]|_(s|cloth|fire|work|sign|weeds)(_|$)/;
export const takesSnow = (name: string) => !WITHOUT.test(name);
/** The same chance and the same soft drifts as in the program below, for pictures that are painted on a canvas: see greatSnow.ts. */
export function snowDice(x: number, y: number): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) & 1023) / 1023;
}
const DRIFT = [13, 7];
export function snowDrift(x: number, y: number): number {
  const [a, b] = [Math.floor(x / DRIFT[0]), Math.floor(y / DRIFT[1])];
  const soft = (n: number) => n * n * (3 - 2 * n);
  const [f, g] = [soft(x / DRIFT[0] - a), soft(y / DRIFT[1] - b)];
  const above = snowDice(a, b) * (1 - f) + snowDice(a + 1, b) * f;
  const below = snowDice(a, b + 1) * (1 - f) + snowDice(a + 1, b + 1) * f;
  return above * (1 - g) + below * g;
}
/** Pieces that stand against each other. The end of a picture is no ridge there, so only what the models call a roof turns white. */
export const onlyRoofs = (name: string) => /^wall/.test(name);
const chanceOf = `
float snowDice(int x, int y) {
  uint h = uint(x) * 374761393u + uint(y) * 668265263u;
  h = (h ^ (h >> 13u)) * 1274126177u;
  return float((h ^ (h >> 16u)) & 1023u) / 1023.0;
}
// Soft drifts of some tiles: 0 is covered first, 1 last. Open ground is covered in these closed patches.
float snowDrift(ivec2 at) {
  vec2 cell = vec2(at) / vec2(13.0, 7.0);
  ivec2 c = ivec2(floor(cell));
  vec2 f = fract(cell);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(snowDice(c.x, c.y), snowDice(c.x + 1, c.y), f.x), mix(snowDice(c.x, c.y + 1), snowDice(c.x + 1, c.y + 1), f.x), f.y);
}
// The same with the rough edge of tiles, straw and leaves.
float snowPlace(ivec2 at) {
  return clamp((0.75 * snowDrift(at) + 0.25 * snowDice(at.x / 2 + 91, at.y) - 0.12) / 0.76, 0.0, 1.0);
}`;

/** For the pictures of art/. Behind the sheets of Italy come those of the north: its reed is cold and smooth and holds more than straw, and its
 * yards are of dark mud, on which snow is nearly as white as on grass. "textures" is how many of them one batch holds. */
export const sheetSnow = (textures: number) => {
  const all = palette.map(snowOn);
  const list = (numbers: number[]) => `int[${numbers.length}](${numbers.join(', ')})`;
  // A tree of questions, because this is asked for some hundred thousand pixels.
  const ask = (what: (i: number) => string, from = 0, to = textures): string => {
    if (to - from === 1) return `return ${what(from)};`;
    const middle = (from + to) >> 1;
    return `if (vTextureId < ${middle - 1}.5) { ${ask(what, from, middle)} } else { ${ask(what, middle, to)} }`;
  };
  const look = ask((i) => `texelFetch(uTextures[${i}], at, 0).r`);
  const sizes = ask((i) => `textureSize(uTextures[${i}], 0)`);
  return {
    header: `
      uniform float uSnow;
      const int KIND[${all.length}] = ${list(all.map(({ kind }) => kind))};
      const int TONE[${all.length}] = ${list(all.map(({ tone }) => tone))};
      const int STRAW[${all.length}] = ${list(palette.map(isStraw))};
      const vec3 SNOW[${TONES.length}] = vec3[${TONES.length}](${tones});
      ${chanceOf}
      float numberAt(ivec2 at) { ${look} }
      ivec2 sizeOfSheet() { ${sizes} }
      int kindAt(ivec2 at) { return at.x < 0 || at.y < 0 ? ${SKY} : KIND[int(numberAt(at) * 255.0 + 0.5)]; }
      // The models themselves say where a roof is: see art/roofs.py. One picture holds all sheets, each of them in one bit of a page.
      uniform sampler2D uRoofs;
      bool isBitAt(ivec2 at, int sheet, int from) {
        if (at.y < 0 || at.y >= ${PAGE_HIGH}) return false;
        int page = (sheet - 1) / ${ON_PAGE}, bit = (sheet - 1) % ${ON_PAGE} + from;
        vec4 bits = texelFetch(uRoofs, ivec2(at.x, at.y + page * ${PAGE_HIGH}) / 2, 0);
        return (int(bits[bit / 8] * 255.0 + 0.5) >> (bit % 8) & 1) == 1;
      }
      bool isRoofAt(ivec2 at, int sheet) { return isBitAt(at, sheet, 0); }`,
    /** "number" is the number of the colour that is there now. */
    main: `if (vSnowy > 0 && uSnow > 0.0 && PALETTE[number].a > 254.0) {
      ivec2 at = ivec2(vUV * vec2(sizeOfSheet()));
      int kind = KIND[number], tone = -1, sheet = vSnowy / 4;
      bool isPiece = (vSnowy / 2) % 2 == 1;
      // Shutters are green too, and no leaves.
      if (kind == ${LEAF} && sheet > 0 && (sheet - 1) % ${ON_PAGE} < ${PAINTED} && isBitAt(at, sheet, ${PAINT_FROM})) kind = ${OTHER};
      // Moss and old bronze are green too, so the roofs come before the leaves.
      bool isRoof = sheet > 0 && isRoofAt(at, sheet);
      bool isUnderSky = kindAt(at + ivec2(0, -1)) == ${SKY}, isNearSky = isUnderSky || kindAt(at + ivec2(0, -2)) == ${SKY};
      // Open ground has both bits, that of a roof and that of green paint: see GROUND in art/roofs.py.
      bool isGround = isRoof && KIND[number] != ${LEAF} && (sheet - 1) % ${ON_PAGE} < ${PAINTED} && isBitAt(at, sheet, ${PAINT_FROM});
      if (isGround) {
        if (snowDrift(at) < uSnow * 1.01) tone = sheet > ${sheets.length} ? min(4, TONE[number] + 1) : TONE[number];
      } else if (isRoof) {
        // Straw is warm and rough, and holds only a thin layer. At the lower edge and before a wall the roof looks out.
        bool isStraw = STRAW[number] == 1 && sheet <= ${sheets.length};
        bool isEdge = !isRoofAt(at + ivec2(0, 5), sheet) || !isRoofAt(at + ivec2(0, -5), sheet) && !isNearSky && kindAt(at + ivec2(0, -5)) != ${SKY};
        float place = snowPlace(at);
        if (place < uSnow * (isStraw ? 0.55 : isEdge ? 0.7 : 0.97)) tone = TONE[number];
      } else if (kind == ${LEAF} || kind == ${FLOWER} && (kindAt(at + ivec2(2, 0)) == ${LEAF} || kindAt(at + ivec2(-2, 0)) == ${LEAF})) {
        // Snow lies on leaves in clumps of some pixels, and most of all where the sky is above them.
        ivec2 clump = ivec2(at.x + at.y / 2 % 2, at.y) / ivec2(3, 2);
        bool isOnTop = kindAt(at + ivec2(0, -5)) == ${SKY};
        if (snowDice(clump.x, clump.y) < uSnow * (isOnTop ? 0.8 : 0.42)) tone = isOnTop ? 4 : 3;
        // The rest is pale and grey, and no summer green stands in the snow.
        else outColor.rgb = mix(outColor.rgb, vec3(0.60, 0.635, 0.60), 0.5 * uSnow);
      } else if (isNearSky && !isPiece && snowPlace(at) < uSnow * (isUnderSky ? 1.0 : 0.6)) tone = isUnderSky ? 4 : 3; // on every ridge, fence and bough
      if (tone >= 0) {
        // The tint of a house colours its roof, and not the snow on it. How light it is stays.
        vec3 tint = max(vColor.rgb / max(vColor.a, 0.01), vec3(0.2));
        outColor = vec4(SNOW[tone] * dot(tint, vec3(0.3, 0.59, 0.11)) / tint, 1.0);
      }
    }`,
  };
};

/** For the ground and its cliffs. It needs PATTERNS of land.ts. Snow keeps to the grass first, and people wear it off their
 * streets. No water carries it. */
export const GROUND_SNOW = `uniform float uSnow;
${chanceOf}
const vec3 SNOW[${TONES.length}] = vec3[${TONES.length}](${tones});
// How much of a row lies open to the sky.
float snowShare(int row) {
  if (row < 8) return 1.0;
  if (row == 8 || row == 9) return 0.62;
  if (row == 10) return 0.55;
  if (row == 17) return 0.95;
  if (row == 11 || row == 12) return 0.9;
  if (row == 13) return 0.7;
  if (row == 18 || row == 19 || row == 20) return 0.42;
  // The bed of a stream, water, the sea, snow that never melts, and shade.
  if (row > 13 && row < 17 || row == 21 || row == 22) return 0.0;
  return 0.5;
}
vec3 withSnow(vec3 ground, ivec2 p, int row, int number) {
  if (uSnow <= 0.0) return ground;
  float share = snowShare(row) * uSnow;
  if (share <= 0.0) return ground;
  // The same small drifts as on roofs, anchored in the land. Snow melts
  // around a rough edge, without exposing the same hole every 480 pixels.
  float drift = 0.5;
  if (share <= 0.99) {
    ivec2 edge = ivec2(2 * p.x + p.y, p.y - (p.x >> 1));
    drift = 0.65 * snowPlace(p) + 0.35 * chance(17, edge + ivec2(173, 29));
  }
  float over = share * 1.05 - drift;
  // A dusting stays between the blades during the thaw. Let their
  // colour show through thin snow too. Wheel ruts keep their contrast.
  float frost = row < 8 ? 0.64 * smoothstep(0.18, 0.82, share) : 0.0;
  if (over <= 0.0) return mix(ground, SNOW[4], frost);
  // Here and there a dark blade still shows, half covered.
  if (row < 8 && number == 0 && over < 0.6 && chance(18, p + ivec2(5, 77)) > 0.85) return mix(ground, SNOW[1], 0.55);
  int tone = over < 0.04 ? 2 : over < 0.09 ? 3 : 4;
  if (tone == 4 && chance(18, p + ivec2(401, 120)) > 0.62) tone = 5;
  if (tone > 3 && number < 2 && row < 13) tone--;
  return row < 8 ? mix(ground, SNOW[tone], 0.36 + frost) : SNOW[tone];
}`;
