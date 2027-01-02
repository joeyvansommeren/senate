// The surface of the ground: grass in moods, streets, fields, sand and water, drawn by one small program on the
// graphics card. groundPatches.ts makes the patterns as numbers from 0 to 15, GROUND_COLOURS in look.ts gives each
// number its colour, and moods.ts says where which grass grows. Each pixel takes the ground that is strongest there,
// with some chance added, so that all borders are soft but no pixel has a mixed colour.
import {
  Buffer,
  BufferImageSource,
  BufferUsage,
  Geometry,
  GlProgram,
  Mesh,
  Shader,
  type TextureSource,
  UniformGroup,
} from 'pixi.js';
import type { GroundColours } from '../data/look';
import { TERRAIN } from '../data/terrain';
import { inside, tileAt } from '../sim/ground';
import type { Town } from '../sim/town';
import { fromBank } from './banks';
import { downStream } from './brownWater';
import { LEVEL, TILE_X, TILE_Y, turned } from './camera';
import { cutNumber, cutsOf as ditchesOf } from './ditchLook';
import { groundNoise, PATCH } from './groundNoise';
import { groundSheet, PATCH_NAMES, SHEET } from './groundPatches';
import { shapeOf } from './height';
import { isWet, MOOD_COUNT, type Moods, moodsOf } from './moods';
import { reducedMotion } from './motion';
import { groundColours } from './season';
import { GROUND_SNOW, snowUniforms } from './snow';
import type { View } from './view';

/** What lies on a tile. The number goes to the program below. */
export const SURFACE = {
  grass: 0,
  earth: 1,
  gravel: 2,
  pave: 3,
  clay: 4,
  farmland: 5,
  water: 6,
  pond: 7,
  /** Fitted paving for carts. It came last, so its pattern has the last place. */
  dressed: 8,
  /** The soil of a field that somebody works, and what of it lies over the side of the next tile. They come in a mesh of
   * their own, over the ground, and leave everything clear that is not soil: see fieldPlants.ts. */
  field: 9,
  wetField: 10,
  fieldRim: 11,
  wetRim: 12,
  /** What the river covers in a flood, and the mud afterwards: see floodLand.ts. */
  flood: 13,
} as const;
export type Surface = keyof typeof SURFACE;

/** One tile, with everything that the picture must know about its neighbours. */
export interface LandTile {
  x: number;
  y: number;
  surface: Surface;
  /** Sides and inside corners where another ground begins: bit k for side k of the picture. */
  closed: number;
  corners: number;
  /** Darker than the ground around, 1 or nothing = not. */
  light?: number;
}

const vertex = `#version 300 es
in vec2 aPosition;
in vec2 aPlace;
in vec4 aMoodA;
in vec4 aMoodB;
in vec4 aWater;
in vec4 aTile;
in vec4 aOrigin;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
out vec2 vPlace;
out vec4 vMoodA;
out vec4 vMoodB;
out vec4 vWater;
flat out vec4 vTile;
flat out vec4 vOrigin;
void main() {
  vPlace = aPlace;
  vMoodA = aMoodA;
  vMoodB = aMoodB;
  vWater = aWater;
  vTile = aTile;
  vOrigin = aOrigin;
  vec3 at = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(aPosition, 1.0);
  gl_Position = vec4(at.xy, 0.0, 1.0);
}`;

/** How the programs read the patterns. They need uLand, uNoise and uColours. Patterns 0 to 14 and the last one come from
 * groundPatches.ts, and 15 to 18 from groundNoise.ts. */
export const PATTERNS = `int wrap(int n, int size) { int r = n % size; return r < 0 ? r + size : r; }
// The place of a pixel in a patch.
ivec2 inPatch(ivec2 p) {
  // Work both axes together at the centre of a pixel. An odd column
  // starts half a patch lower, including left of the map origin.
  ivec2 cell = ivec2(floor((vec2(p) + 0.5) / 480.0));
  ivec2 q = p - cell * 480;
  q.y += (cell.x & 1) * (q.y < 240 ? 240 : -240);
  return q;
}
// The pockets of tall grass cross the repeating patch at an angle. Use the same
// coordinates on slopes and flats so that a clump can run over a bank.
ivec2 pockets(ivec2 p) { return inPatch(p + ivec2(p.y >> 2, -(p.x >> 3))); }
// The high blades catch sun on one side of each tuft. The shorter
// blades turn the other way beneath them. Use the same two growth pairs
// that place them, also on the sloping bank.
float turfLight(vec4 growth, float snow) {
  // Deep snow hides the shade between blades but keeps the fine grain.
  float tips = 0.18 * (growth.r - growth.b) + 0.12 * (growth.a - growth.g);
  return 1.0 + tips * (1.0 - 0.72 * snow);
}
int numberIn(int layer, ivec2 q) {
  if (layer > 14 && layer < 19) return int(texelFetch(uNoise, q, 0)[layer - 15] * 15.0 + 0.5);
  if (layer == 19) layer = ${PATCH_NAMES.length - 1};
  // Two patches share each byte. The low four bits are for the even layer.
  int pair = layer >> 1;
  const int across = ${SHEET.width / PATCH};
  ivec2 at = ivec2(pair % across, pair / across) * 480 + q;
  int two = int(texelFetch(uLand, at, 0).r * 255.0 + 0.5);
  return (two >> ((layer & 1) * 4)) & 15;
}
int numberAt(int layer, ivec2 p) { return numberIn(layer, inPatch(p)); }
float chance(int layer, ivec2 p) { return float(numberAt(layer, p)) / 15.0; }
float dice(int x, int y) {
  uint h = uint(x) * 374761393u + uint(y) * 668265263u;
  h = (h ^ (h >> 13u)) * 1274126177u;
  return float((h ^ (h >> 16u)) & 1023u) / 1023.0;
}
// Give each stretch of open ground or water its own start in the patch.
// Shift whole groups and bend the joins to avoid straight lines of cut stems.
ivec2 scattered(ivec2 p) {
  ivec2 bend = abs((p.yx & 127) - 64) >> 2;
  ivec2 cell = (p + bend) >> 7;
  // The river travels 90 by 45 cells in the 5760 steps before its clock
  // wraps. Use the same start when it reaches the next stretch.
  cell -= ivec2(90, 45) * int(floor(float(cell.y) / 45.0));
  ivec2 start = ivec2(480.0 * vec2(dice(cell.x, cell.y), dice(cell.x, cell.y + 79)));
  return inPatch(p + start);
}
ivec2 drift(ivec2 p, int row) {
  if (row < 4 || row == 6) return scattered(p);
  // Keep pools, paths and leaf litter continuous across the tile edges.
  return inPatch(p + ivec2(abs((p.y & 1023) - 512) >> 4, abs((p.x & 2047) - 1024) >> 5));
}
// Stones of one size on the ground: 0 = none here, 1 = the light top of one, 2 = its dark side, 3 = the shade behind it.
int stoneAt(ivec2 p, vec2 room, float least, float most, float often, int seed) {
  ivec2 cell = ivec2(floor(vec2(p) / room));
  if (dice(cell.x + seed, cell.y) > often) return 0;
  vec2 from = vec2(p) + 0.5 - (vec2(cell) + 0.3 + 0.4 * vec2(dice(cell.x, cell.y + seed), dice(cell.x + 7, cell.y + seed))) * room;
  float wide = mix(least, most, dice(cell.x + 31, cell.y + seed));
  // No stone is round.
  from.x += from.y * (dice(cell.x + 53, cell.y + seed) - 0.5) * 1.4;
  // Flat on top and broken at the corners.
  vec2 half_ = vec2(wide * 1.2, wide * 0.62);
  vec2 q = abs(from) / half_;
  if (max(max(q.x, q.y), (q.x + q.y) * 0.68) < 1.0) return from.y < 0.16 * wide ? 1 : 2;
  q = abs(from - vec2(1.2, 0.9)) / half_;
  return max(max(q.x, q.y), (q.x + q.y) * 0.68) < 1.0 ? 3 : 0;
}
// A hillside: thin turf with bare earth and small stones, the more the nearer to the step. It has no border of its own.
void hillside(ivec2 p, float hill, inout int row, inout int number) {
  if (hill < 0.03 || row > 4) return;
  float slow = chance(17, p + ivec2(151, 67)), grain = chance(18, p);
  float much = clamp(hill * 1.15 + (slow - 0.5) * 0.7 - 0.12, 0.0, 1.0);
  if (much <= 0.0) return;
  float bare = chance(17, p + ivec2(233, 319)) * 0.55 + chance(17, p * 2 + ivec2(19, 401)) * 0.27 + grain * 0.18;
  if (bare > 1.04 - 0.36 * much) { row = 3; number = bare > 1.1 - 0.36 * much && grain > 0.35 ? 9 : 8; }
  // They fell from the cliff, so they are of its rock, and lie in loose groups.
  float near = 0.55 + 0.9 * smoothstep(0.35, 0.8, chance(17, p / 2 + ivec2(71, 5)));
  int stone = stoneAt(p, vec2(37.0, 21.0), 2.6, 6.2, 0.44 * much * near, 1009);
  if (stone == 0) stone = stoneAt(p, vec2(12.0, 7.0), 1.0, 2.6, 0.32 * much * near, 4001);
  if (stone == 1) { row = 18; number = grain > 0.55 ? 6 : 5; }
  else if (stone == 2) { row = 18; number = 3; }
  else if (stone == 3) number = number < 8 ? max(number - 2, 0) : 8;
}
vec3 colour(int row, int number) { return texelFetch(uColours, ivec2(clamp(number, 0, 15), row), 0).rgb; }`;

const fragment = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
in vec2 vPlace;
in vec4 vMoodA;
in vec4 vMoodB;
in vec4 vWater;
flat in vec4 vTile;
flat in vec4 vOrigin;
uniform sampler2D uLand;
uniform sampler2D uNoise;
uniform sampler2D uColours;
uniform sampler2D uChance;
uniform float uTime;
uniform float uWet;
// 1 where farmhouses sow their own fields. Good soil is then no field yet, so it has no furrows.
uniform float uLoam;
// The river on the low ground, and its mud, 0 to 1.
uniform float uFlood;
uniform float uMud;
// Who washes gold makes the water brown: from this place down, and so much. See brownWater.ts.
uniform vec2 uBrown;
// 1 for a wide slow river, far from Italy.
uniform float uCalm;
out vec4 finalColor;

// The patches of groundPatches.ts.
const int TRODDEN = 4, SAND = 6, STREETS = 7, EARTH = 8, MUD = 13, BED = 14, RIPPLE = 15, WAVE = 16, CLOUD = 17, GRAIN = 18;
// Rows of colours that are no patch.
const int WATER = 15, SEA = 16, LIPS = 17;
// Fitted paving: its pattern has the colours of the walls.
const int DRESSED = 19;
// The light of the lowest ground, see lightOf().
const float LOW_LIGHT = 0.93;

${PATTERNS}
${GROUND_SNOW}
// Separate the stone's width from its rise. Measure the cap above the
// foot, on a staggered lattice in ground pixels shared by adjoining tiles.
void bankStone(ivec2 p, float d, float deep, float sand, inout int row, inout int number, inout float light) {
  vec2 step_ = vec2(32.0, 20.0);
  vec2 pixel = vec2(p) + 0.5;
  pixel.x += 13.0 * floor(pixel.y / step_.y);
  ivec2 cell = ivec2(floor(pixel / step_));
  float group = dice(cell.x / 3, cell.y / 2 + 751);
  float pick = dice(cell.x + 673, cell.y);
  if (pick > 0.18 + group * 0.77 - sand * 0.27) return;
  float size = dice(cell.x, cell.y + 32);
  float tall = dice(cell.x + 83, cell.y);
  float width = 3.2 + size * 6.7;
  float rise = 0.7 + tall * (1.8 + size * 3.9);
  vec2 q = pixel - (vec2(cell) + 0.5) * step_;
  q -= vec2((pick - 0.4) * 9.0, (size - 0.5) * 5.0 + rise * 0.45);
  // A wedge of dry stone, then the darker face and its wet foot.
  float tilt = (dice(cell.x, cell.y + 17) - 0.5) * 0.46;
  q.x += (tall - 0.5) * q.y * 0.65;
  float x = q.x / width;
  float lip = (0.46 - 0.33 * max(0.0, abs(x) - 0.46) - 0.14 * max(0.0, x)) * width;
  float y = q.y + q.x * tilt;
  float top = y + rise;
  // At the outer edge only the high points are above the water.
  float cover = max(0.0, deep - 0.135) * 24.0 + max(0.0, 0.056 - d) * 30.0;
  float edge = max((abs(x) - 1.0) * width, max(-top - lip, y - lip)) + cover;
  if (edge < 0.0) {
    row = MUD;
    bool crown = top < lip - cover;
    number = crown ? (x + top / width < -0.22 ? 11 : 10) : x < -0.32 ? 9 : 8;
    bool wet = deep > -0.045 && y + cover > lip - 1.45;
    light = wet ? 0.66 : crown ? 1.0 - 0.22 * smoothstep(0.04, 0.24, deep) : 0.87;
  } else if (deep > 0.0 && edge < 1.3 && top < 0.0 && abs(x) < 0.91 && tall > 0.24) {
    row = WATER;
    number = abs(x + 0.18) < 0.44 ? 14 : 11;
    light = 1.0;
  } else if (edge < 1.55 && y > 0.0 && abs(x) < 1.0) {
    row = deep > 0.0 ? WATER : MUD;
    number = deep > 0.0 ? 12 : 5;
    light = 0.88;
  }
}

// A slower wake crosses the faster current. Give it a different spacing
// so two bright crests do not meet again one patch downstream. Apply
// the turn after moving it, so each crest travels intact over the bank.
int riverLines(ivec2 q, int time) {
  ivec2 wake = q - ivec2(2, 1) * (time / 3);
  // Over the same cycle the wake moves (4320, 1680), nine staggered patches.
  wake += ivec2(wake.y >> 2, -(wake.x >> 4));
  return numberIn(RIPPLE, scattered(q - ivec2(2, 1) * time)) + numberAt(RIPPLE, wake + ivec2(331, 144));
}
// The same lines three times as long and half as fast, for a river that has all the time.
int slowLines(ivec2 q, int time) {
  vec2 at = vec2(q);
  float along = (at.x * 0.5 + at.y) * 0.5, across = (at.y - at.x * 0.5) * 0.5;
  return riverLines(ivec2(floor(vec2(2.0, 1.0) * along / 3.0 + vec2(-2.0, 1.0) * across)), time / 6);
}
// Waves along a side of a tile. They are 0 at both ends, so that the next tile goes on.
float wavy(float along, float seed) {
  float sum = 0.0;
  for (int n = 1; n < 6; n++) {
    float turn = seed * float(n * n) * 1.7;
    sum += (sin(6.2832 * float(n) * along + turn) - sin(turn)) / pow(float(n), 0.7);
  }
  return sum / 2.4;
}

// The place in a ditch: x = tiles from its middle line, y = tiles along it, more and more down the stream.
vec2 inDitch(vec2 at, int ways, int out_) {
  if (ways == 3 || ways == 6 || ways == 12 || ways == 9) {
    vec2 turn = vec2((ways & 1) == 1 ? 1.0 : 0.0, (ways & 2) == 2 ? 1.0 : 0.0);
    vec2 from = abs(at - turn);
    // From the side on x to the side on y.
    float along = atan(from.x, from.y) * 0.5;
    return vec2(length(from) - 0.5, out_ == 1 || out_ == 3 ? along : 0.785 - along);
  }
  vec2 from = at - 0.5;
  vec2 best = vec2(length(from), 0.0);
  float near = 9.0;
  for (int k = 0; k < 4; k++) {
    if ((ways >> k & 1) == 0) continue;
    vec2 to = k == 0 ? vec2(1, 0) : k == 1 ? vec2(0, 1) : k == 2 ? vec2(-1, 0) : vec2(0, -1);
    float far = dot(from, to);
    float d = length(from - to * clamp(far, 0.0, 0.8));
    if (d < near) { near = d; best = vec2(d * sign(from.x * to.y - from.y * to.x + 0.0001), k == out_ ? 0.5 + far : 0.5 - far); }
  }
  return best;
}
// A ditch that people dug by hand: water between two walls of earth. The ground hides the wall that is near to us. Gives
// the row and the number of a colour. A row of -1 is grass, and then y = 1 for the green edge and 2 for its shade.
ivec4 ditch(vec2 at, int ways, int level, int out_, float cloud, float grain, ivec2 p, ivec2 here) {
  float uneven = (cloud - 0.5) * 0.11 + (grain - 0.5) * 0.035;
  float d = abs(inDitch(at, ways, out_).x) + uneven;
  // On the side near to us long grass hangs over the edge.
  bool isNear = abs(inDitch(at + 0.03, ways, out_).x) + uneven > d;
  float blade = chance(GRAIN, ivec2(p.x * 5, p.y / 7 * 31));
  float wide = isNear ? 0.155 - 0.075 * blade * blade : 0.15;
  if (d > wide) {
    // The earth that they threw out lies in small heaps beside it, and grass grows through it.
    float heap = chance(CLOUD, p / 2 + ivec2(61, 173)) * 0.8 + grain * 0.2;
    if (d < 0.15 + 0.17 * smoothstep(0.50, 0.80, heap) && grain > 0.22) return ivec4(EARTH, clamp(numberIn(EARTH, here) - 1, 0, 2), 0, 0);
    return ivec4(-1, d < 0.19 ? 2 : d < 0.36 ? 1 : 0, 0, 0);
  }
  // The water lies some pixels lower than the grass. So many pixels up in the picture is this point of it.
  float down = level == 2 ? 3.0 : level == 1 ? 5.0 : 6.0;
  vec2 low = inDitch(at - down / 40.0, ways, out_);
  float e = abs(low.x) + uneven;
  float foot = level == 2 ? 0.14 : level == 1 ? 0.075 : 0.0;
  if (e > 0.145) {
    // The far wall: dark below, and a line of light where the grass ends.
    int n = numberIn(MUD, here);
    return ivec4(MUD, d > 0.125 && !isNear ? 3 : n > 4 ? 0 : clamp(n - 1, 0, 2), 0, 0);
  }
  if (e > foot) {
    int n = numberIn(MUD, here);
    return ivec4(MUD, level == 0 ? clamp(n, 1, 4) : e < foot + 0.03 ? 5 : clamp(n, 0, 3), 0, 0);
  }
  // The water goes one way, in four steps that come back: long quiet lines.
  int step_ = int(uTime) / 2 % 4;
  int far = int(floor(low.y * 40.0)) - step_ * 5;
  int lane = int(floor(low.x * 40.0));
  int number = e > foot - 0.028 ? 13 : 4;
  if (number == 4) {
    int line = wrap(far + lane * 7, 20);
    float is = chance(GRAIN, ivec2(lane * 13 + 40, (p.y + p.x) / 9));
    if (line < 6 && wrap(lane, 3) == 1) number = is > 0.45 ? 7 : 6;
    else if (line > 13 && wrap(lane, 3) == 2) number = 3;
    else if (cloud > 0.6) number = 5;
  }
  return ivec4(WATER, number, 0, 0);
}

void main() {
  vec2 exact = vec2((vPlace.x - vPlace.y) * 40.0, (vPlace.x + vPlace.y) * 20.0);
  ivec2 p = ivec2(floor(exact));
  // Everything is worked out for the middle of one pixel of the art, also when that is large on the screen.
  vec2 middle = vec2(p) + 0.5;
  vec2 shift = (middle - exact) / vec2(dFdx(exact.x), dFdy(exact.y));
  vec4 moodA = vMoodA + dFdx(vMoodA) * shift.x + dFdy(vMoodA) * shift.y;
  vec4 moodB = vMoodB + dFdx(vMoodB) * shift.x + dFdy(vMoodB) * shift.y;
  vec4 water = vWater + dFdx(vWater) * shift.x + dFdy(vWater) * shift.y;
  float down = dFdy(vWater.x) / dFdy(exact.y);
  float across = dFdx(vWater.x) / dFdx(exact.x);
  vec2 place = vec2(middle.x / 40.0 + middle.y / 20.0, middle.y / 20.0 - middle.x / 40.0) / 2.0 - vOrigin.xy;
  float u = place.x, v = place.y;
  float away[4] = float[4](1.0 - u, 1.0 - v, u, v);
  float along[4] = float[4](v, u, v, u);
  int surface = int(vTile.x), closed = int(vTile.y), corners = int(vTile.z), path = int(vTile.w);
  ivec2 here = inPatch(p);
  // Most of the map is only grass, and needs less work.
  bool isOnlyGrass = surface == 0 && path == 0;
  vec4 chances = isOnlyGrass ? vec4(0.5) : texelFetch(uChance, here + ivec2(0, 960), 0);
  float cloud = chances.r, grain = chances.g;
  float rough = (cloud * 0.5 + grain * 0.5 - 0.5);
  float light = water.w;
  int row = -1, number = 0;
  bool isEdge = false;

  if (surface >= 1 && surface <= 5 || surface == 8) {
    float d = 9.0, side = 0.0;
    for (int k = 0; k < 4; k++) if ((closed >> k & 1) == 1 && away[k] < d) { d = away[k]; side = along[k]; }
    for (int k = 0; k < 4; k++) {
      int next = (k + 1) % 4;
      bool isRound = (closed >> k & 1) == 1 && (closed >> next & 1) == 1;
      if (isRound && away[k] < 0.4 && away[next] < 0.4) d = min(d, 0.4 - length(vec2(0.4 - away[k], 0.4 - away[next])));
      if ((corners >> k & 1) == 1) d = min(d, length(vec2(away[k], away[next])));
    }
    float wide = surface == 1 ? 0.115 + 0.035 * wavy(side, 1.0) : surface == 2 ? 0.06 + 0.012 * wavy(side, 2.0)
      : surface == 3 || surface == 8 ? -1.0 : surface == 4 ? 0.13 + 0.06 * wavy(side, 3.0) : 0.12 + 0.055 * wavy(side, 4.0);
    wide += rough * (surface == 3 || surface == 8 ? 0.0 : 0.13);
    float loam = 1.0;
    if (surface == 5 && uLoam > 0.0) {
      // Dark earth shows through rich grass, less and less towards the border.
      loam = chance(CLOUD, p + ivec2(97, 311)) + (cloud - 0.5) * 0.35 + (grain - 0.5) * 0.4 - 0.5 - 0.22 * smoothstep(0.5, 0.0, d);
    }
    if (loam < 1.0) {
      if (loam > 0.0) { row = STREETS + 5; number = loam < 0.05 ? 2 : grain > 0.62 ? 1 : 0; }
    } else if (d >= wide) {
      row = surface == 8 ? DRESSED : STREETS + surface;
      number = numberIn(row, here);
      // Two wheel lines follow the nearest verge, including the curve of a bend.
      // Dust settles below the rim. Feet polish the middle between the wheels.
      if (surface <= 3 || surface == 8) {
        float track = d - 0.28 + 0.052 * (cloud - 0.5);
        float rut = 1.0 - smoothstep(0.017, 0.052, abs(track));
        float rim = 1.0 - smoothstep(0.009, 0.036, abs(track + 0.054));
        float foot = smoothstep(0.34, 0.47, d);
        float wear = 0.056 * foot + (0.12 * rim - 0.21 * rut) * (0.42 + cloud);
        // Flints and stone faces already have relief in the patch. Let
        // the wheel track shade them together, without a second layer of grit.
        float dust = surface == 1 ? 0.10 * rough + 0.12 * (grain - 0.5) : 0.07 * (cloud - 0.5);
        light *= 1.0 + wear * (surface <= 2 ? 0.84 : 0.46) + dust;
        // Moss survives beside a kerb, but hooves grind it out of busy joints.
        if ((surface == 3 || surface == 8) && number == 13) {
          if (d < 0.27 || (d > 0.36 && cloud > 0.6)) row = STREETS + 3;
          else number = 3;
        }
      } else {
        light *= 1.0 + 0.18 * rough + 0.18 * (grain - 0.5);
      }
      if (d < wide + 0.045 && surface != 3 && surface != 8) { row = LIPS; number = surface * 2 + (u + v > 1.0 ? 1 : 0); }
    } else isEdge = d > wide - 0.035;
  }

  // How much of the ground below shows through, and how much earth the water carries.
  float veil = 1.0, silt = 0.0;
  if (surface == 13) {
    // Higher ground would be lighter, but all of this is low. So this says how far the paper has it.
    float fade = smoothstep(0.35, 0.95, water.w / LOW_LIGHT);
    float d = 9.0;
    for (int k = 0; k < 4; k++) {
      if ((closed >> k & 1) == 1) d = min(d, away[k]);
      if ((corners >> k & 1) == 1) d = min(d, length(vec2(away[k], away[(k + 1) % 4])));
    }
    // Tiles into the river itself. Over its bank the two waters run together, and further out the river shows itself.
    float out_ = water.x;
    // How high this place lies: the water comes there later, and never up to a street or a wall.
    float high = 0.62 * chance(CLOUD, p + ivec2(61, 407)) + 0.2 * cloud + 0.1 * grain + 0.85 * smoothstep(0.42 + 0.4 * rough, 0.02, d)
      - 0.6 * smoothstep(-0.35, 0.05, out_);
    float under = uFlood * 1.02 - high;
    if (under > 0.0) {
      if (out_ > 0.5 + 0.55 * cloud + 0.2 * (grain - 0.5) || (under < 0.2 && out_ < -0.1 && grain > 0.94)) discard;
      // The same waves as in the river, so that they go on over its bank.
      ivec2 q = chances.a < vOrigin.z ? p : ivec2(-1 - p.x, p.y);
      int time = int(uTime * vOrigin.w);
      int lines = riverLines(q, time);
      float river = smoothstep(-0.4, 0.75, out_);
      float depth = 0.12 + 0.5 * smoothstep(0.0, 0.7, under) + 0.3 * river + (cloud - 0.5) * 0.35 + (grain - 0.5) * 0.3;
      row = WATER;
      number = int(clamp(8.6 - depth * 5.0, 3.0, 8.0) + 0.5);
      number += lines > 23 ? 2 : lines > 19 ? 1 : lines < 8 ? -1 : 0;
      if (under < 0.03) number = 13;
      silt = mix(0.37, 0.0, river);
      veil = mix(under < 0.03 ? 0.45 : under < 0.09 ? 0.6 : under < 0.2 ? 0.74 : 0.86, 1.0, river) * fade;
      light = 1.0 + 0.008 * float(lines - 15);
    } else {
      if (uMud <= 0.0 || out_ > 0.0 || high > 0.2 + 0.62 * uMud) discard;
      row = MUD;
      number = clamp(numberIn(MUD, here), 0, 4);
      veil = fade;
      // The lowest silt stays wet after a flood. The raised clay dries first.
      light = 1.0 + 0.21 * (grain - 0.5) + 0.14 * (high - 0.5);
    }
  }
  if (surface >= 9 && surface < 13) {
    // Here "closed" and "corners" are the sides and corners at which a field lies. In a field itself they are those where
    // the ground falls or climbs.
    float d = 9.0, side = 0.0;
    for (int k = 0; k < 4; k++) {
      if ((closed >> k & 1) == 1 && away[k] < d) { d = away[k]; side = along[k]; }
      if ((corners >> k & 1) == 1) d = min(d, length(vec2(away[k], away[(k + 1) % 4])));
    }
    bool isRim = surface > 10;
    float spill = 0.085 + 0.05 * wavy(side, 5.0) + rough * 0.16;
    // Some crumbs lie farther out.
    if (!isRim && d < 0.3 + 0.05 * wavy(side, 5.0) + rough * 0.2) discard;
    if (isRim && d > spill && !(d < spill + 0.07 && grain > 0.86)) discard;
    row = STREETS + 5;
    number = numberIn(row, here);
    // Nobody lets weeds stand between his rows.
    if (number > 3) number = number == 4 ? 1 : 2;
    // The lee of a turned row holds moisture. Light catches the clods
    // above it, including on the strip that spills into the next tile.
    light *= 1.0 + 0.12 * rough + 0.32 * (grain - 0.5) + (number < 2 ? -0.07 : 0.03);
    if (surface % 2 == 0) { number = max(number - 1, 0); light *= 0.9; }
    if (isRim && d > spill - 0.05) { row = LIPS; number = 11; }
  }

  bool isPond = surface == 7;
  if (surface == 6 || surface == 7) {
    // water.x counts tiles from the bank. Its line is drawn here, inside the water, and never follows the tiles.
    float slope = down / max(0.0001, length(vec2(across, down)));
    float far = smoothstep(-0.35, 0.45, slope + (cloud - 0.5) * 0.4);
    float sand = clamp(moodB.z * 1.6 + max(water.z, 0.0), 0.0, 1.0);
    float kind = chance(CLOUD, p / 3 + ivec2(211, 87));
    bool river = !isPond && water.z <= 0.0;
    // Small bends in the bank join into ledges. Keep them still while the water moves.
    float ledge = chance(CLOUD, p * 2 + ivec2(87, 257));
    float d = water.x + (cloud - 0.5) * 0.22 + (ledge - 0.5) * (river ? 0.12 : 0.05) - 0.10;
    float mud = mix(0.03 + 0.12 * kind * kind, 0.10 + 0.24 * kind, far) + sand * 0.22;
    // The turf reaches the water in low places. Beside it an exposed
    // tongue of mud can run out beyond both neighbouring banks.
    float bare = smoothstep(0.27, 0.67, kind * 0.66 + cloud * 0.34);
    mud *= mix(0.0, 1.45, max(bare, sand * 0.72));
    if (uCalm > 0.0) mud = mud * 1.5 + 0.03 * kind;
    float deep = d - 0.05 - mud;
    if (d < 0.05) isEdge = d > 0.02;
    else if (deep < 0.0) {
      bool isSand = chances.b < sand;
      row = isSand ? SAND : MUD;
      number = numberIn(row, here);
      // The foot of the bank is wet.
      // The top of a pebble can stay dry when its foot is under water.
      float wet = smoothstep(-0.09, 0.0, deep + 0.025 * (grain - 0.5));
      if (deep > -0.034 && !isSand && number < 8) number = 0;
      if (isSand && deep > -0.05) number = 1;
      light *= 1.0 - 0.18 * wet + 0.16 * rough + 0.17 * (grain - 0.5);
    } else {
      bool isSea = chances.b < water.z;
      row = isSea ? SEA : WATER;
      ivec2 q = chances.a < vOrigin.z ? p : ivec2(-1 - p.x, p.y);
      int time = int(uTime * vOrigin.w);
      int lines = isSea
        ? numberAt(WAVE, p + ivec2(time, -time)) + numberAt(WAVE, p + ivec2(400 - time / 2, 100 + time / 3))
        : riverLines(q, time);
      // Reflections follow the current. Keep the stationary shallows
      // close to the bank, where the bottom can still show through.
      float shoal = isSea ? 0.35 : mix(0.35, 0.08, smoothstep(0.1, 0.75, deep));
      float depth = deep + (cloud - 0.5) * shoal + (grain - 0.5) * 0.3;
      depth = mix(depth, min(depth, 0.16 + 0.2 * cloud), water.y);
      number = int(clamp(8.6 - depth * 5.0, 1.0, 9.0) + 0.5);
      // Long swell, short bright lip. The same two drifting wave fields
      // carry both, so a gleam travels downstream with its trough.
      number += lines > 26 ? 4 : lines > 22 ? 2 : lines > 18 ? 1 : lines < 7 ? -2 : lines < 11 ? -1 : 0;
      if (uCalm > 0.0 && !isPond) {
        // Its depth grows slowly from the bank to the middle, and its long lines hardly show.
        lines = slowLines(q, time);
        number = int(clamp(9.3 - depth * 2.55, 0.0, 9.0) + 0.5) + (lines > 26 ? 1 : lines < 6 ? -1 : 0);
      }
      if (isPond) number = lines > 24 ? 6 : int(clamp(5.0 - depth * 6.0, 1.0, 5.0) + 0.5);
      number = clamp(number, 0, 10);
      // Close to the bank you see the bottom.
      int bottom = numberIn(BED, here);
      float clear = 1.0 - depth / 0.76;
      if (lines <= 20 && !isPond && clear > (bottom > 4 ? 0.12 : 0.35) + grain * 0.4) { row = BED; number = bottom; }
      // The edge of the water.
      if (isSea) {
        float wash = 0.05 + 0.05 * sin(uTime * 0.09 + cloud * 5.0);
        if (abs(deep - wash) < 0.022 || (abs(deep - wash - 0.2) < 0.018 && cloud > 0.45)) { row = SEA; number = 14; }
      } else if (deep < 0.031 && ledge > 0.39) {
        row = WATER;
        number = far > 0.5 ? 12 : 13;
      } else if (deep < 0.14 && lines > 17 && cloud > 0.36) {
        // Thin fragments of sky just beyond the wet line, quiet water farther out.
        row = WATER;
        number = lines > 22 ? 11 : 9;
      } else if (lines > 26 && depth < 1.12 && !isPond) {
        // A short broken crest in the shallows above the gravel bars.
        number = 10;
      }
      // Keep the weaker reflections attached to the same travelling crest.
      light = 1.0 + (cloud - 0.5) * 0.083 + (grain - 0.5) * 0.16 + 0.009 * float(lines - 15);
      if (uCalm > 0.0) light = 1.0 + (grain - 0.5) * 0.045 + 0.003 * float(lines - 15);
    }
    if (d > -0.09 && deep < 0.39) bankStone(p, d, deep, sand, row, number, light);
  }

  // A ditch, also through the mud of the bank. Its numbers begin above those of a worn path.
  if (path > 31 && (row < 0 || row == MUD || row == SAND)) {
    int level = path >> 6 & 3, out_ = path >> 8;
    ivec4 cut = ditch(vec2(u, v), path & 15, level, out_, cloud, grain, p, here);
    if (cut.x >= 0) { row = cut.x; number = cut.y; }
    else if (cut.y > 0) { isEdge = cut.y == 2; if (row < 0) moodA.y += 0.9; }
  }
  if (row < 0) {
    // A worn path runs from the middle of the tile to these sides, and bends when there are two.
    if (path > 0 && path < 32) {
      float d = 9.0;
      int ways = path & 15;
      bool isBend = ways == 3 || ways == 6 || ways == 12 || ways == 9;
      for (int k = 0; k < 4; k++) {
        int next = (k + 1) % 4;
        if (isBend) {
          if (ways == (1 << k | 1 << next)) d = abs(length(vec2(away[k], away[next])) - 0.5);
        } else if ((ways >> k & 1) == 1) {
          vec2 from = vec2(u, v) - 0.5;
          vec2 to = k == 0 ? vec2(1, 0) : k == 1 ? vec2(0, 1) : k == 2 ? vec2(-1, 0) : vec2(0, -1);
          d = min(d, length(from - to * clamp(dot(from, to), 0.0, 0.5)));
        }
      }
      float wide = path > 15 ? 0.10 : 0.05;
      d += (cloud - 0.5) * 0.09 + (grain - 0.5) * 0.10;
      if (d < wide) {
        row = EARTH;
        number = numberIn(EARTH, here);
        light *= 1.09 - 0.19 * smoothstep(0.0, wide, d) + rough * 0.14;
      }
      else moodB.x += 1.1 * smoothstep(0.34, wide, d);
    }
  }
  if (row < 0) {
    // A grass that is not here at all must never win.
    ivec2 spot = pockets(p);
    vec4 growth = texelFetch(uChance, spot, 0);
    light *= turfLight(growth, uSnow);
    vec4 strongA = moodA + (growth - 0.5) * min(vec4(0.8), moodA * 2.0) - 9.0 * vec4(lessThan(moodA, vec4(0.03)));
    // Most open ground has neither a path, marsh, sand nor tree cover.
    // Skip the second texture read there. Keep the old A0, B0, A1... tie order.
    vec4 strongB = vec4(-9.0);
    if (any(greaterThanEqual(moodB, vec4(0.03)))) {
      vec4 cover = texelFetch(uChance, spot + ivec2(0, 480), 0);
      strongB = moodB + (cover - 0.5) * min(vec4(0.8), moodB * 2.0) - 9.0 * vec4(lessThan(moodB, vec4(0.03)));
    }
    vec4 ranks = max(strongA, strongB);
    float best = max(max(ranks.x, ranks.y), max(ranks.z, ranks.w));
    int pick = ranks.x == best ? 0 : ranks.y == best ? 1 : ranks.z == best ? 2 : 3;
    row = strongA[pick] == best ? pick : pick + 4;
    number = numberIn(row, drift(p, row));
    if (surface != 6 && surface != 7) hillside(p, water.y, row, number);
    if (isEdge) number = number < 8 ? max(number - 2, 0) : number;
  }
  // In winter and after a storm, ruts fill first. A thin wet rim retreats
  // with the water. Use fixed hollows so a paused town has no moving puddles.
  if (uWet > 0.0 && uSnow < 0.5 && (row == EARTH || row == EARTH + 1 || (row == TRODDEN && number == 8))) {
    float low = chance(CLOUD, p + ivec2(97, 41)) * 0.68 + chance(CLOUD, p + ivec2(311, 230)) * 0.32;
    float depth = low - 1.02 + 0.21 * uWet + clamp(1.0 - light, 0.0, 0.15) * 0.55;
    if (depth > 0.0) {
      row = WATER;
      number = depth < 0.023 ? 6 : (p.y & 3) == 1 && grain > 0.4 ? 11 : 8;
    } else if (depth > -0.045) light *= 0.8;
  }
  vec3 shown = withSnow(colour(row, number), p, row, number) * light;
  // Below zero the third number of the water tells how far down the stream it lies. The edge is of loose pixels, never a line.
  float down_ = -vWater.z;
  if (uBrown.y > 0.0 && down_ > uBrown.x && (row == WATER || row == BED)) {
    float much = uBrown.y * (1.0 - smoothstep(2.2, 3.0, down_)) * smoothstep(0.0, 0.012, down_ - uBrown.x);
    much *= 0.66 + 0.2 * step(chances.b, 0.5) + 0.4 * (cloud - 0.5);
    // Darker than any street, and the ripples stay: so it is still water.
    float bright = dot(shown, vec3(0.3, 0.55, 0.15));
    vec3 washed = vec3(0.90, 0.69, 0.46) * (1.35 * bright - 0.09);
    shown = mix(shown, washed, clamp(much, 0.0, 0.68));
  }
  vec3 seen = mix(shown, vec3(0.40, 0.385, 0.255), silt);
  finalColor = vec4(seen * veil, veil);
}`;

// ---------- the shader that all blocks share ----------
/** Pictures that hold numbers and no colours. */
const numbersTexture = (resource: Uint8Array, height: number) =>
  new BufferImageSource({
    resource,
    width: PATCH,
    height,
    format: 'rgba8unorm',
    scaleMode: 'nearest',
    alphaMode: 'no-premultiply-alpha',
  });

interface LandLook {
  shader: Shader;
  colours: BufferImageSource;
  uniforms: UniformGroup;
  land: TextureSource;
  /** See groundNoise.ts. */
  noise: TextureSource;
  chances: TextureSource;
  /** The grass of the whole map, for the cliffs: eight numbers for each corner of the tiles, in two parts, and in a
   * third part how much of a hillside it is. */
  grass?: BufferImageSource;
  /** Which way the map is turned, see turnLand(). */
  place: UniformGroup;
  moods?: Moods;
  /** The season that the colours show. */
  season: number;
  /** Whose colours they are, if not those of Italy. */
  of?: GroundColours[];
}
let look: LandLook | undefined;

export function landLook(): LandLook {
  if (look) return look;
  const { colours: numbers, rows } = groundColours(0);
  const colours = new BufferImageSource({
    resource: numbers,
    width: 16,
    height: rows,
    format: 'rgba8unorm',
    scaleMode: 'nearest',
    alphaMode: 'no-premultiply-alpha',
  });
  const uniforms = new UniformGroup({
    uTime: { value: 0, type: 'f32' },
    uWet: { value: 0, type: 'f32' },
    uLoam: { value: 0, type: 'f32' },
    uFlood: { value: 0, type: 'f32' },
    uMud: { value: 0, type: 'f32' },
    uCalm: { value: 0, type: 'f32' },
    uBrown: { value: new Float32Array([3, 0]), type: 'vec2<f32>' },
  });
  const place = new UniformGroup({
    uTurn: { value: new Float32Array([1, 0, 0, 1]), type: 'vec4<f32>' },
    uStart: { value: new Float32Array([0, 0, 0, 0]), type: 'vec4<f32>' },
  });
  const land: TextureSource = new BufferImageSource({
    resource: groundSheet(),
    ...SHEET,
    // Two patch values share each pixel.
    format: 'r8unorm',
    scaleMode: 'nearest',
    alphaMode: 'no-premultiply-alpha',
  });
  const made = groundNoise();
  const noise: TextureSource = numbersTexture(made.noise, PATCH);
  const chances: TextureSource = numbersTexture(made.chances, PATCH * 3);
  const shader = new Shader({
    glProgram: GlProgram.from({ vertex, fragment, name: 'land' }),
    resources: {
      land: uniforms,
      snow: snowUniforms,
      uLand: land,
      uNoise: noise,
      uColours: colours,
      uChance: chances,
    },
  });
  look = { shader, colours, uniforms, land, noise, chances, place, season: 0 };
  return look;
}

/** How long the water waits between two pictures, in milliseconds. Slow and in small steps, as a drawing that lives. */
const WATER_STEP = 190;
/** The place in the year, 0 to 12, in steps that nobody can see. */
const SEASON_STEPS = 24;

/** The colours of today and the movement of the water. Call it once for each picture. */
export function stepLand(
  place: number,
  now: number,
  hasFields = false,
  brown: [number, number] = [3, 0],
  rain = 0,
  of?: GroundColours[],
) {
  const it = landLook();
  const season = Math.floor(place * SEASON_STEPS) / SEASON_STEPS;
  if (season !== it.season || of !== it.of) {
    it.season = season;
    it.of = of;
    (it.colours.resource as Uint8Array).set(groundColours(season, of).colours);
    it.colours.update();
  }
  it.uniforms.uniforms.uWet = Math.max(rain, 1 - Math.abs(((place + 6) % 12) - 6.5) / 2.2);
  it.uniforms.uniforms.uLoam = Number(hasFields);
  (it.uniforms.uniforms.uBrown as Float32Array).set(brown);
  it.uniforms.uniforms.uCalm = Number(!!of);
  it.uniforms.uniforms.uTime = reducedMotion() ? 0 : Math.floor(now / WATER_STEP) % 5760;
}

/** The largest number of a grass that the picture of all grass can hold. */
export const MOST_GRASS = 3.2;
/** From a turned place to the map: x = xa * a + xb * b + x1, and the same for y. */
export function toMap(size: number, turn: number) {
  if (turn === 1) return [0, 1, 0, -1, 0, size];
  if (turn === 2) return [-1, 0, size, 0, -1, size];
  if (turn === 3) return [0, -1, size, 1, 0, 0];
  return [1, 0, 0, 0, 1, 0];
}
/** Tells the program of the cliffs which grass grows where. Worn grass and a turn need no new cliffs. */
export function growGrass(v: View, t: Town) {
  const it = landLook();
  const { size } = t.map;
  const [xa, xb, x1, ya, yb, y1] = toMap(size, v.turn);
  it.place.uniforms.uTurn = new Float32Array([xa, xb, ya, yb]);
  it.place.uniforms.uStart = new Float32Array([x1, y1, size, 0]);
  const moods = moodsOf(t);
  if (it.moods === moods) return;
  it.moods = moods;
  const wide = size + 1;
  if (it.grass?.width !== wide)
    it.grass = new BufferImageSource({
      resource: new Uint8Array(wide * wide * 12),
      width: wide,
      height: wide * 3,
      format: 'rgba8unorm',
      scaleMode: 'nearest',
      alphaMode: 'no-premultiply-alpha',
    });
  const numbers = it.grass.resource as Uint8Array;
  const { grass } = moods;
  const half = wide * wide * 4;
  for (let from = 0, to = 0; from < grass.length; from += 8, to += 4)
    for (let i = 0; i < 4; i++) {
      numbers[to + i] = Math.min(255, (grass[from + i] * 255) / MOST_GRASS + 0.5);
      numbers[half + to + i] = Math.min(255, (grass[from + 4 + i] * 255) / MOST_GRASS + 0.5);
    }
  moods.hill.forEach((much, at) => {
    numbers[2 * half + at * 4] = much * 255 + 0.5;
  });
  it.grass.update();
}

// ---------- the tiles ----------
const FLOATS = 24;
const PARTS: [name: string, size: number][] = [
  ['aPosition', 2],
  ['aPlace', 2],
  ['aMoodA', 4],
  ['aMoodB', 4],
  ['aWater', 4],
  ['aTile', 4],
  ['aOrigin', 4],
];
/** Higher ground is a little lighter. */
export const lightOf = (level: number) => Math.min(1.06, 0.93 + 0.024 * level);

const OVER = 1.03;
/** A tile with a bank is cut into so many parts along each side, so that the line of the bank can bend. */
const CUTS = 5;
/** One picture of these tiles, from back to front. */
export function landMesh(v: View, t: Town, tiles: LandTile[], ditches = ditchesOf(t)) {
  const { size } = t.map;
  // With the hills that a great work has cut away.
  const { level: height } = shapeOf(t);
  const moods = moodsOf(t);
  const cutsOf = ({ surface }: LandTile) =>
    surface === 'water' || surface === 'pond' || surface === 'flood' ? CUTS : 1;
  const sum = (count: (cuts: number) => number) => tiles.reduce((all, tile) => all + count(cutsOf(tile)), 0);
  const numbers = new Float32Array(sum((cuts) => (cuts + 1) ** 2) * FLOATS);
  const order = new Uint32Array(sum((cuts) => cuts ** 2) * 6);
  let n = 0;
  let o = 0;
  for (const land of tiles) {
    const { x, y, surface, closed, corners, light = 1 } = land;
    const tile = tileAt(t, x, y);
    const [a, b] = turned(x + 0.5, y + 0.5, size, v.turn).map(Math.floor);
    const level = height[tile];
    const flow = v.turn % 2 ? 1 - moods.alongX[tile] : moods.alongX[tile];
    const downstream = v.turn < 2 ? 1 : -1;
    const isSea = cutsOf(land) > 1 && nearSea(t, x, y);
    const cut = ditches.get(tile);
    const path = cut
      ? cutNumber(cut, v.turn)
      : turnedSides(moods.paths[tile], v.turn) | (moods.paths[tile] & 16);
    const cuts = cutsOf(land);
    const first = n / FLOATS;
    for (let j = 0; j <= cuts; j++)
      for (let i = 0; i <= cuts; i++) {
        const [px, py] = turned(a + i / cuts, b + j / cuts, size, (4 - v.turn) % 4);
        writePoint(moods, size, [x, y], px - x, py - y, numbers, n);
        // Each tile reaches a little over the next one, so that no paper shines through between them.
        const pa = a + 0.5 + (i / cuts - 0.5) * OVER;
        const pb = b + 0.5 + (j / cuts - 0.5) * OVER;
        numbers[n] = (pa - pb) * TILE_X;
        numbers[n + 1] = (pa + pb) * TILE_Y - level * LEVEL;
        numbers[n + 2] = pa;
        numbers[n + 3] = pb;
        // Only water has a bank and is shallow, so on land the second place tells how stony the hill is.
        if (cuts > 1) numbers[n + 12] = fromBank(t.map, moods, px, py, x, y);
        else {
          numbers[n + 13] = numbers[n + 12];
          numbers[n + 12] = 0;
        }
        if (isSea) numbers[n + 14] = 1;
        else if (cuts > 1) numbers[n + 14] ||= -downStream(t.map, px, py, tile);
        numbers[n + 15] = lightOf(level) * light;
        numbers[n + 16] = SURFACE[surface];
        numbers[n + 17] = closed;
        numbers[n + 18] = corners;
        numbers[n + 19] = path;
        numbers[n + 20] = a;
        numbers[n + 21] = b;
        numbers[n + 22] = flow;
        numbers[n + 23] = downstream;
        n += FLOATS;
      }
    for (let j = 0; j < cuts; j++)
      for (let i = 0; i < cuts; i++) {
        const at = first + j * (cuts + 1) + i;
        order.set([at, at + 1, at + cuts + 1, at + 1, at + cuts + 2, at + cuts + 1], o);
        o += 6;
      }
  }
  const buffer = new Buffer({ data: numbers, usage: BufferUsage.VERTEX | BufferUsage.COPY_DST });
  const geometry = new Geometry({ indexBuffer: order });
  let offset = 0;
  for (const [name, count] of PARTS) {
    geometry.addAttribute(name, {
      buffer,
      format: count === 2 ? 'float32x2' : 'float32x4',
      stride: FLOATS * 4,
      offset: offset * 4,
    });
    offset += count;
  }
  const mesh = new Mesh({ geometry, shader: landLook().shader });
  mesh.on('destroyed', () => geometry.destroy(true));
  return mesh;
}
function nearSea(t: Town, x: number, y: number) {
  const { terrain } = t.map;
  if (isWet(terrain[tileAt(t, x, y)])) return terrain[tileAt(t, x, y)] === TERRAIN.sea;
  return [-1, 0, 1].some((dy) =>
    [-1, 0, 1].some((dx) => inside(t, x + dx, y + dy) && terrain[tileAt(t, x + dx, y + dy)] === TERRAIN.sea),
  );
}

/** Writes the grass, the shallows and the sea at one point of a tile into "to", at the places that the program knows. */
function writePoint(
  { grass, hill, shallow, sea }: Moods,
  size: number,
  tile: [x: number, y: number],
  fx: number,
  fy: number,
  to: Float32Array,
  n: number,
) {
  const a = tile[1] * (size + 1) + tile[0];
  const [b, c, d] = [a + 1, a + size + 1, a + size + 2];
  const sa = (1 - fx) * (1 - fy);
  const sb = fx * (1 - fy);
  const sc = (1 - fx) * fy;
  const sd = fx * fy;
  const M = MOOD_COUNT;
  for (let i = 0; i < M; i++)
    to[n + 4 + i] =
      grass[a * M + i] * sa + grass[b * M + i] * sb + grass[c * M + i] * sc + grass[d * M + i] * sd;
  to[n + 12] = hill[a] * sa + hill[b] * sb + hill[c] * sc + hill[d] * sd;
  to[n + 13] = shallow[a] * sa + shallow[b] * sb + shallow[c] * sc + shallow[d] * sd;
  to[n + 14] = sea[a] * sa + sea[b] * sb + sea[c] * sc + sea[d] * sd;
}

/** Sides of the map (0 = +x, 1 = +y, 2 = -x, 3 = -y) to sides of the picture. */
const turnedSides = (sides: number, turn: number) => {
  let mask = 0;
  for (let k = 0; k < 4; k++) if (sides & (1 << k)) mask |= 1 << ((k + turn) % 4);
  return mask;
};
