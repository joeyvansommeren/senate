// The pictures of the great works. Each one is laid on a canvas from its patches, and turns white in winter. All that belongs to one
// picture is here in one place: this work, from this side, in this state. Its sprites, its mask of snow, and the work that it still has to
// do. When it is gone, nobody waits for it and nothing paints it.
//
// A large work has half a million pixels. So whatever can wait is done piece by piece, a few milliseconds in each frame: see stepGreats().
import { type Container, ImageSource, type Sprite, Texture, type TextureSource } from 'pixi.js';
import { cutArchFront } from './archFront';
import { drawAlone, giveToCard, hasArt, isThere, isUnpacked, type Row, rowOf } from './art';
import { LEVEL } from './camera';
import {
  answersOf,
  bareFrom,
  finishedOf,
  GREAT_LIMITS,
  type GreatName,
  isClosed,
  kitAt,
  type Layer,
  layOf,
  newLayers,
  pixelsBetween,
  readGreatName,
  statesOf,
  TURFED,
  tableOf,
  withAnswers,
  withOther,
  withoutTurf,
} from './greatParts';
import {
  asKinds,
  canTakeSnow,
  forgetMasks,
  layWinter,
  layWinterKinds,
  masksFor,
  masksKept,
  SNOW_STEPS,
  smallBefore,
  type WinterAt,
  whiten,
} from './greatSnow';
import { type PartsTable, picturesIn } from './partsTable';

export interface Piece {
  canvas: HTMLCanvasElement;
  pen: CanvasRenderingContext2D;
  width: number;
  height: number;
}
/** The finished work and its map, as numbers. */
interface Whole {
  width: number;
  height: number;
  all: Uint8ClampedArray;
  states: Uint8ClampedArray;
}
/** A work that grows, without what lies over it. Its next state only adds a patch, so it takes this over from the one before. */
interface Base {
  canvas: HTMLCanvasElement;
  layers: Layer[];
  whole?: Whole;
}
/** The masks of these works are unpacked. If not, they are asked for. Whether the town waits for them is not said here: see extrasOf() in
 * art.ts. */
function areMasksHere(works: string[]) {
  const missing = works.flatMap(masksFor).filter((file) => !file.isInPlace);
  for (const file of missing) file.bring().catch(() => {});
  return !missing.length;
}
/** Gives true when it has to wait for something that somebody else does. */
type Steps<T = void> = Generator<boolean, T>;

// ---------- what a picture is made of ----------
/** A patch that makes pixels empty is not there for every answer. */
const layersThere = (great: GreatName) =>
  layOf(tableOf(great.kind), great).filter((layer) => !('clears' in layer) || hasArt(layer.picture));
export function picturesOf(great: GreatName): string[] {
  const table = tableOf(great.kind);
  const names = layersThere(great).flatMap((layer) => ('picture' in layer ? [layer.picture] : []));
  if (!table.finished || great.look === 's') return names;
  const others = (great.others ?? []).flatMap((name) =>
    ['gwx', 'gwa'].map((what) => `${what}_${table.name}_${name}_0_${great.side % table.sides}`),
  );
  return [...names, ...Object.values(finishedOf(table, great)), ...others.filter(hasArt)];
}
/** All pictures of one work and one side have the same size, so the work never moves while it grows. */
const greatRows = new Map<string, Row>();
export function greatRow({ kind, side }: GreatName): Row {
  const key = `${kind} ${side}`;
  let row = greatRows.get(key);
  if (!row) {
    const table = tableOf(kind);
    const turn = side % table.sides;
    const plain = picturesIn(table, turn, answersOf(kind))
      .filter((name) => !/^gw[ps]_/.test(name))
      .map((picture) => ({ picture, x: 0, y: 0 }));
    const kit = [
      ...Object.values(table.beside).flatMap((one) => one.kit),
      ...table.rest.beside,
      ...table.rest.over.flatMap((one) => one.kit),
    ].map((one) => kitAt(one, turn));
    const boxes = [...plain, ...kit].map(({ picture, x, y }) => ({ box: rowOf(picture), x, y }));
    const left = Math.max(...boxes.map(({ box, x }) => box[5] - x));
    const up = Math.max(...boxes.map(({ box, y }) => box[6] - y));
    const right = Math.max(...boxes.map(({ box, x }) => box[3] - box[5] + x));
    const down = Math.max(...boxes.map(({ box, y }) => box[4] - box[6] + y));
    row = [0, 0, 0, left + right, up + down, left, up];
    greatRows.set(key, row);
  }
  return row;
}
const pixelsIn = ({ pen, width, height }: Piece) => pen.getImageData(0, 0, width, height);
/** One picture from the sheets. "work": as a mask for the snow of this work, see greatSnow.ts. */
function* take(name: string, isPatient: boolean, work?: string): Steps<Piece> {
  // The browser unpacks a sheet beside the page, which would take the longest of all.
  while (isPatient && !isUnpacked(name)) yield true;
  const piece = drawAlone(name, name.startsWith('gwm_'));
  if (work) {
    const pixels = pixelsIn(piece);
    asKinds(work, name, pixels);
    piece.pen.putImageData(pixels, 0, 0);
  }
  yield false;
  return piece;
}
const NOTHING = { data: new Uint8ClampedArray(), width: 1, at: [0, 0] as [number, number] };
function* wholeOf(table: PartsTable, great: GreatName, isPatient: boolean, work?: string): Steps<Whole> {
  const { picture, map } = finishedOf(table, great);
  const { data: all, width, height } = pixelsIn(yield* take(picture, isPatient, work));
  let whole: Whole = { width, height, all, states: pixelsIn(yield* take(map, isPatient)).data };
  const row = rowOf(picture);
  function* pixelsOf(name: string): Steps<typeof NOTHING> {
    if (!hasArt(name)) return NOTHING;
    const { data, width } = pixelsIn(yield* take(name, isPatient, work));
    const [, , , , , x, y] = rowOf(name);
    return { data, width, at: [row[5] - x, row[6] - y] };
  }
  for (const name of great.others ?? []) {
    const end = `${table.name}_${name}_0_${great.side % table.sides}`;
    const goes = yield* pixelsOf(`gwx_${end}`);
    const comes = yield* pixelsOf(`gwa_${end}`);
    whole = withOther(whole, table.others![name], goes, comes);
  }
  return whole;
}

// ---------- the year ----------
const SUMMER = -1;
/** How much snow lies, in whole steps from 0 to 1, as long as the trees are bare. */
let season = SUMMER;
/** The snow comes within a month, or lies: then the masks stay although the trees still have leaves. */
let isSnowNear = false;
/** So much older may the snow be on a side that comes in sight. */
const NEARLY = 0.25;
/** Rows that turn white in one go. */
const ROWS = 120;

class GreatPicture {
  readonly texture: Texture;
  /** What of it lies before the people who go through it. */
  front?: { texture: Texture; lay(): void };
  isLaid = false;
  /** It is laid, and no sheet of it was missing. */
  private isWhole = false;
  /** The season that is on it. */
  painted = SUMMER;
  /** What it still has to do, and how far that is. */
  job?: Steps;
  private readonly table: PartsTable;
  private readonly names: string[];
  private readonly size: { width: number; height: number };
  private readonly foot: [number, number];
  private readonly own: Piece;
  /** The same work from the same side with the same answers, in whatever state. */
  private readonly key: string;
  private readonly sprites = new Set<Sprite>();
  private colours?: Base;
  private mask?: Base;
  /** What kind of face each pixel is. */
  private kinds?: Uint8Array;
  /** The same picture without any winter. */
  private summer?: ImageData;

  constructor(
    readonly name: string,
    private readonly great: GreatName,
  ) {
    const [, , , width, height, ...foot] = greatRow(great);
    this.size = { width, height };
    this.foot = foot as [number, number];
    this.table = tableOf(great.kind);
    this.names = picturesOf(great);
    this.key = [great.kind, great.side, great.answer, great.others].join(' ');
    this.own = this.paper();
    this.texture = new Texture({
      source: new ImageSource({ resource: this.own.canvas, scaleMode: 'nearest' }),
    });
    // It stays on the card by the rule for the sheets of the great works: see stepCard() in art.ts.
    this.texture.source.autoGarbageCollect = false;
    if (great.kind === 'greatArch') this.front = archFront(this.own.canvas, great.side, this.foot);
  }
  private paper(): Piece {
    const canvas = Object.assign(document.createElement('canvas'), this.size);
    return { canvas, pen: canvas.getContext('2d', { willReadFrequently: true })!, ...this.size };
  }

  // ---------- who sees it ----------
  hold(s: Sprite) {
    this.sprites.add(s);
  }
  /** A sprite that has another picture by now, or is gone, holds nothing any more. */
  get isShown() {
    for (const s of this.sprites) if (s.destroyed || s.texture !== this.texture) this.sprites.delete(s);
    return this.sprites.size > 0;
  }
  /** On the screen, or it would be if it were not laid yet. */
  get isInSight() {
    return this.isShown && [...this.sprites].some(isVisible);
  }
  /** Pictures that are still on their way. */
  get missing() {
    return this.names.filter((one) => !isThere(one));
  }
  /** Nobody can see it as it is. A sheet that was on its way when it was laid may be here now: nobody is called back for that. */
  get mustLay() {
    return !this.isLaid || (!this.isWhole && !this.missing.length);
  }
  /** Somebody sees it, and this says where: in the town or in the hand. */
  isSeenBy(isSeen: (s: Sprite) => boolean) {
    return this.isShown && [...this.sprites].some(isSeen);
  }
  /** What the card holds of it. */
  get sources() {
    if (!this.isLaid) return [];
    return [this.texture.source, ...(this.front ? [this.front.texture.source] : [])];
  }
  private get canWhiten() {
    return this.great.look !== 's' && canTakeSnow(this.table.name);
  }
  get isOld() {
    return this.canWhiten && this.painted !== season;
  }
  /** Something is left to do. In autumn that is the mask: then it is ready for the first snow. */
  get isDue() {
    return this.mustLay || this.isOld || (this.canWhiten && season !== SUMMER && !this.kinds);
  }
  get bytes() {
    const canvases = this.mask ? this.size.width * this.size.height * 4 : 0;
    const { all, states } = this.mask?.whole ?? {};
    return [this.kinds, this.summer?.data, all, states].reduce(
      (sum, one) => sum + (one?.length ?? 0),
      canvases,
    );
  }
  get hasMask() {
    return !!this.kinds;
  }
  /** Nothing is left to do, and a winter that is over needs no room. */
  rest() {
    this.job = undefined;
    if (season === SUMMER) this.kinds = this.summer = this.mask = undefined;
  }
  destroy() {
    this.texture.destroy(true);
    this.front?.texture.destroy(true);
  }

  // ---------- laying it ----------
  /** At once: somebody wants to see it. Most of it was laid for the state before. */
  layNow() {
    this.job = undefined;
    const before = [...greats.values()].reverse().find((one) => one !== this && one.key === this.key);
    if (before) {
      this.colours ??= before.colours;
      this.mask ??= before.mask;
      before.colours = before.mask = undefined;
    }
    this.isWhole = !this.missing.length;
    this.forgetWinter();
    this.put(finish(this.lay(false)));
    // It grows in the snow, and was white a moment ago.
    if (this.isWhole && before && this.isOld && areMasksHere(this.files)) finish(this.work(false));
  }
  private forgetWinter() {
    this.kinds = this.summer = undefined;
    this.painted = SUMMER;
  }
  private put({ canvas }: Piece) {
    const { pen } = this.own;
    pen.clearRect(0, 0, this.size.width, this.size.height);
    pen.drawImage(canvas, 0, 0);
    this.isLaid = true;
    this.show();
  }
  private show() {
    this.texture.source.update();
    this.front?.lay();
  }
  private *lay(isPatient: boolean, work?: string): Steps<Piece> {
    const { great } = this;
    if (great.look === 's') {
      const paper = this.paper();
      drawStakes(paper.pen, ...this.foot, great);
      return paper;
    }
    if (!work && great.isOpen && great.others?.length) return yield* this.layOpen(isPatient);
    const all = layersThere(great);
    const isOver = (layer: Layer) => 'over' in layer;
    const layers = all.filter((layer) => !isOver(layer));
    const last = work ? this.mask : this.colours;
    const more = last && newLayers(last.layers, layers);
    const base: Base = more ? last : { canvas: this.paper().canvas, layers: [] };
    const draw = (pen: CanvasRenderingContext2D, layer: Layer) =>
      this.draw(pen, layer, great, base, isPatient, work);
    for (const layer of more || layers) yield* draw(base.canvas.getContext('2d')!, layer);
    base.layers = layers;
    // Nothing may build on it when a sheet is still on its way, and nothing will when it is finished.
    const isKept = this.isWhole && great.states < statesOf(this.table).all.length;
    this[work ? 'mask' : 'colours'] = isKept ? base : undefined;
    const paper = this.paper();
    paper.pen.drawImage(base.canvas, 0, 0);
    for (const layer of all.filter(isOver)) yield* draw(paper.pen, layer);
    if (!work) this.clearTurf(paper);
    return paper;
  }
  /** On the day of a show its near side is away. What the player chose for the far side is there. */
  private *layOpen(isPatient: boolean): Steps<Piece> {
    const { great } = this;
    const plain = { ...great, others: undefined, isOpen: undefined };
    const seen: ImageData[] = [];
    for (const of of [{ ...plain, isOpen: true as const }, plain, { ...great, isOpen: undefined }]) {
      const paper = this.paper();
      for (const layer of layersThere(of)) yield* this.draw(paper.pen, layer, of, {}, isPatient);
      seen.push(pixelsIn(paper));
    }
    const [open, closed, own] = seen;
    open.data.set(withAnswers(open.data, closed.data, own.data));
    const paper = this.paper();
    paper.pen.putImageData(open, 0, 0);
    this.clearTurf(paper);
    return paper;
  }
  private clearTurf(paper: Piece) {
    if (!TURFED.includes(this.great.kind)) return;
    const pixels = pixelsIn(paper);
    withoutTurf(pixels.data);
    paper.pen.putImageData(pixels, 0, 0);
  }
  private *draw(
    pen: CanvasRenderingContext2D,
    layer: Layer,
    of: GreatName,
    base: Pick<Base, 'whole'>,
    isPatient: boolean,
    work?: string,
  ): Steps {
    const at = (picture: string, x = 0, y = 0): [number, number] => {
      const row = rowOf(picture);
      return [this.foot[0] - row[5] + x, this.foot[1] - row[6] + y];
    };
    const stamp = (what: CanvasImageSource, clears: boolean | undefined, place: [number, number]) => {
      pen.globalCompositeOperation = clears ? 'destination-out' : 'source-over';
      pen.drawImage(what, ...place);
      pen.globalCompositeOperation = 'source-over';
    };
    if ('picture' in layer) {
      if (!isThere(layer.picture)) return;
      const { canvas } = yield* take(layer.picture, isPatient, work);
      return stamp(canvas, layer.clears, at(layer.picture, layer.x, layer.y));
    }
    if (!picturesOf(of).every(isThere)) return;
    const { picture } = finishedOf(this.table, of);
    // All of it, as the artist drew it: then nobody has to ask the map for each pixel.
    if (
      !of.others &&
      !layer.from &&
      layer.to === statesOf(this.table).all.length &&
      bareFrom(this.table) === undefined
    ) {
      const { canvas } = yield* take(picture, isPatient, work);
      return stamp(canvas, undefined, at(picture));
    }
    base.whole ??= yield* wholeOf(this.table, of, isPatient, work);
    const { width, height, all, states } = base.whole;
    const alone = Object.assign(document.createElement('canvas'), { width, height });
    const one = alone.getContext('2d')!;
    const put = (from: number, to: number, clears = false) => {
      const some = one.createImageData(width, height);
      some.data.set(pixelsBetween(all, states, { from, to }));
      one.putImageData(some, 0, 0);
      stamp(alone, clears, at(picture));
    };
    const bare = bareFrom(this.table);
    if (bare === undefined || layer.from >= bare || layer.to < bare) put(layer.from, layer.to);
    else {
      put(layer.from, bare - 1);
      put(bare - 1, bare, true);
      put(bare, layer.to);
    }
    yield false;
  }

  // ---------- its winter ----------
  /** The masks that this picture needs. A giant needs those of its small work as long as one sees that. */
  get files() {
    if (!this.canWhiten) return [];
    const small = smallBefore(this.table.name);
    return [
      this.table.name,
      ...(small && this.names.some((one) => one.startsWith(`gwf_${small}_`)) ? [small] : []),
    ];
  }
  /** Where a sail is rolled up and trees are bare. What comes only years after the opening is not there yet. */
  private *winters(isPatient: boolean): Steps<WinterAt[]> {
    const { great, table, foot, size } = this;
    const turn = great.side % table.sides;
    if (isClosed(table, great.states)) {
      if (great.states >= statesOf(table).all.length) return [{ work: table.name, side: turn, foot }];
      const { picture } = finishedOf(table, great);
      const { states, width, height } = yield* wholeOf(table, great, isPatient);
      const [left, top] = [foot[0] - rowOf(picture)[5], foot[1] - rowOf(picture)[6]];
      const isBuilt = (at: number) => {
        const [x, y] = [(at % size.width) - left, Math.floor(at / size.width) - top];
        return x < 0 || y < 0 || x >= width || y >= height || states[(y * width + x) * 4] <= great.states;
      };
      return [{ work: table.name, side: turn, foot, isBuilt }];
    }
    const [first] = great.states ? [] : layersThere(great);
    const small = smallBefore(table.name);
    if (!small || !first || !('picture' in first) || !first.picture.startsWith(`gwf_${small}_`)) return [];
    return [
      { work: small, side: Number(first.picture.slice(-1)), foot: [foot[0] + first.x, foot[1] + first.y] },
    ];
  }
  *work(isPatient = true): Steps {
    while (this.names.some((one) => !isThere(one))) yield true;
    if (this.mustLay) {
      this.isWhole = true;
      this.forgetWinter();
      this.put(yield* this.lay(isPatient));
      giveToCard(this.texture.source);
      yield false;
    }
    if (!this.canWhiten) return;
    if (season !== SUMMER) {
      while (!areMasksHere(this.files)) yield true;
      const winters = yield* this.winters(isPatient);
      this.kinds ??= yield* this.makeKinds(winters, isPatient);
      if (this.painted !== season) yield* this.paint(winters);
    } else if (this.painted !== SUMMER && this.summer) {
      this.own.pen.putImageData(this.summer, 0, 0);
      this.painted = SUMMER;
      this.show();
    }
  }
  private *makeKinds(winters: WinterAt[], isPatient: boolean): Steps<Uint8Array> {
    const { data } = pixelsIn(yield* this.lay(isPatient, this.table.name));
    const kinds = new Uint8Array(this.size.width * this.size.height);
    for (let i = 0; i < kinds.length; i++) kinds[i] = data[i * 4];
    for (const winter of winters) layWinterKinds(winter, this.size, kinds);
    yield false;
    return kinds;
  }
  /** Each time from the picture of the summer, and on the screen only when it is ready. */
  private *paint(winters: WinterAt[]): Steps {
    const now = season;
    this.summer ??= pixelsIn(this.own);
    const { width, height } = this.size;
    const picture = new ImageData(new Uint8ClampedArray(this.summer.data), width, height);
    for (const winter of winters) layWinter(winter, picture);
    if (TURFED.includes(this.great.kind)) withoutTurf(picture.data);
    yield false;
    for (let y = 0; now > 0 && y < height; y += ROWS) {
      whiten(picture, this.kinds!, now, y, Math.min(height, y + ROWS));
      yield false;
    }
    this.own.pen.putImageData(picture, 0, 0);
    this.painted = now;
    this.show();
  }
}
/** Its box counts, and not the sprite: one that is drawn in strips stays hidden itself, see strips.ts. */
function isVisible(s: Sprite) {
  for (let box: Container | null = s.parent; box; box = box.parent) if (!box.visible) return false;
  return true;
}
/** To the end, or until it has to wait. */
function finish<T>(steps: Steps<T>): T {
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value as T;
    if (value) return undefined as T;
  }
}

// ---------- all of them ----------
/** The newest ones, the oldest first. A work that grows leaves its old pictures behind, and the card must not keep them. */
const greats = new Map<string, GreatPicture>();
/** The other sides of the finished works, before the map turns: see sidesAhead.ts. They stay although no sprite shows them. */
let ready: string[] = [];
export const keepReady = (names: string[]) => {
  ready = names;
};
/** Milliseconds. Whoever still shows it changes to the new one in this frame. */
const FORGETS_AFTER = 1000;
function forget(picture: GreatPicture) {
  greats.delete(picture.name);
  setTimeout(() => picture.destroy(), FORGETS_AFTER);
}
function add(name: string) {
  const picture = new GreatPicture(name, readGreatName(name)!);
  greats.set(name, picture);
  for (const old of greats.values()) {
    if (greats.size <= GREAT_LIMITS.picturesKept) break;
    // A finished work asks for its picture once and never again. So its age says nothing.
    if (old !== picture && !ready.includes(old.name) && !old.isShown) forget(old);
  }
  return picture;
}
/** The whole work in one picture. It gives the same in a town that was just opened, where it is laid from the first patch on. */
export function greatPicture(name: string): GreatPicture {
  const picture = pictureToShow(name);
  if (picture.mustLay) picture.layNow();
  return picture;
}
/** For a sprite. It is laid before the frame is drawn if somebody sees it there: see showGreats(). */
export const pictureToShow = (name: string) => greats.get(name) ?? add(name);
export const greatPixels = (name: string) => {
  const [, , , width, height] = greatRow(readGreatName(name)!);
  return width * height;
};
/** What of this picture lies before the people who go through it. Undefined for a work that nobody goes through. */
export const frontOf = (name: string) => greats.get(name)?.front?.texture;
/** Another town comes, or the season changes: nobody needs those that nobody sees. */
export function forgetUnseen(isKept = (_: string) => false) {
  for (const one of greats.values()) if (!one.isShown && !isKept(one.name)) forget(one);
}
export function setSeason(snow: number, isBare: boolean, isNear: boolean) {
  isSnowNear = isNear;
  const now = snow || isBare ? Math.ceil(snow * SNOW_STEPS) / SNOW_STEPS : SUMMER;
  if (now === season) return;
  season = now;
  // What was white and is not in sight goes at the thaw. The other sides are laid again in the next quiet pictures.
  forgetUnseen((name) => ready.includes(name) && now !== SUMMER);
}
/** Goes on with what is left to do for so many milliseconds. What is in sight comes first, and the other sides only when this is a quiet
 * frame. */
export function stepGreats(time: number, isQuiet = false) {
  const end = performance.now() + time;
  const waits = new Set<GreatPicture>();
  for (const one of greats.values()) if (!one.isDue) one.rest();
  if (season === SUMMER && !isSnowNear && masksKept() && ![...greats.values()].some((one) => one.isDue))
    forgetMasks();
  do {
    const due = [...greats.values()].filter((one) => one.isDue && !waits.has(one));
    // After those in sight come their other sides, for the next turn of the map. Then all the rest.
    const near = nearNames();
    const isNear = (name: string) => near.has(sideless(name));
    const next =
      due.find((one) => one.isInSight) ??
      due.find((one) => isNear(one.name)) ??
      nextSide(isNear) ??
      due.find((one) => one.isShown) ??
      (isQuiet ? (due[0] ?? nextSide()) : undefined);
    if (!next) return;
    next.job ??= next.work();
    const { done, value: isWaiting } = next.job.next();
    if (done) next.job = undefined;
    else if (isWaiting) waits.add(next);
  } while (performance.now() < end);
}
/** A name without its side. */
const sideless = (name: string) => name.slice(0, -1);
const nearNames = () =>
  new Set([...greats.values()].filter((one) => one.isInSight).map((one) => sideless(one.name)));
const nextSide = (isWanted = (_: string) => true) => {
  const name = ready.find((one) => !greats.has(one) && isWanted(one) && isThere(one));
  return name ? add(name) : undefined;
};
/** A work in sight stands without snow in deep snow, or its other sides are not laid yet: the player may turn the map at any moment. Then
 * more of the frame is for them. */
function isHasty() {
  const near = nearNames();
  if (ready.some((name) => near.has(sideless(name)) && !greats.get(name)?.isLaid)) return true;
  return (
    season > NEARLY && [...greats.values()].some((one) => one.isShown && one.isOld && one.painted === SUMMER)
  );
}
/** At the end of each picture of the game. "isWhole": all that is in sight must be as it should be at once, because a town opens now, or
 * because this is a photo. */
export function showGreats(isWhole: boolean) {
  const seen = [...greats.values()].filter((one) => one.isInSight);
  for (const one of seen) {
    if (one.mustLay) one.layNow();
    if (isWhole && one.isDue) finish(one.job ?? one.work(false));
  }
  if (!isWhole) stepGreats(isHasty() ? TIME.first : TIME.each);
}
/** Milliseconds of a frame, and when it is urgent: see isHasty(). */
const TIME = { each: 4, first: 12 };
/** On the card: all of them, and those that are in sight or come there with the next turn of the map. */
export const greatSources = () => [...greats.values()].flatMap((one) => one.sources);
export function sourcesInSight(): TextureSource[] {
  const near = nearNames();
  return [...greats.values()].filter(({ name }) => near.has(sideless(name))).flatMap((one) => one.sources);
}
/** For the page checks: what the snow holds in memory now, and how many pictures are not as they should be. */
export const snowMemory = () => {
  const all = [...greats.values()];
  return {
    masks: all.filter((one) => one.hasMask).length,
    sheets: masksKept(),
    due: all.filter((one) => one.isOld).length,
    /** In sight, and not ready yet. */
    seen: all.filter((one) => one.isInSight && one.isDue).length,
    bytes: all.reduce((sum, one) => sum + one.bytes, 0),
  };
};
/** The works of which a sprite is seen like this, each by the names of the masks that its picture needs. */
export const worksSeen = (isSeen: (s: Sprite) => boolean) =>
  [...greats.values()].filter((one) => one.isSeenBy(isSeen)).flatMap((one) => one.files);

// ---------- the arch and the stakes ----------
function archFront(whole: HTMLCanvasElement, side: number, [x, y]: [number, number]) {
  const canvas = Object.assign(document.createElement('canvas'), {
    width: whole.width,
    height: whole.height,
  });
  const pen = canvas.getContext('2d')!;
  const texture = new Texture({ source: new ImageSource({ resource: canvas, scaleMode: 'nearest' }) });
  const lay = () => {
    pen.clearRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(whole, 0, 0);
    cutArchFront(pen, x, y, side);
    texture.source.update();
  };
  lay();
  return { texture, lay };
}
/** The bits of the left, the front, the right and the back corner: see cornersUp() in greatParts.ts. */
const STAKES_AT = [1, 8, 4, 2];
/** Four stakes and a cord. The grass goes on between them. */
function drawStakes(
  pen: CanvasRenderingContext2D,
  x: number,
  y: number,
  { kind, corners: up = 0 }: GreatName,
) {
  const [wide, deep] = tableOf(kind).size;
  const [a, b] = [wide / 2 - 0.12, deep / 2 - 0.12];
  const corners = [
    [-a, -b],
    [a, -b],
    [a, b],
    [-a, b],
  ].map(([i, j], k) => [
    Math.round(x + (i + j) * 40),
    Math.round(y + (i - j) * 20) - (up & STAKES_AT[k] ? LEVEL : 0),
  ]);
  const line = (from: number[], to: number[], colour: string, up: number) => {
    pen.fillStyle = colour;
    const steps = Math.max(Math.abs(to[0] - from[0]), 1);
    for (let i = 0; i <= steps; i++) {
      const part = i / steps;
      // It hangs a little between two stakes.
      const sag = Math.sin(Math.PI * part) * 3;
      pen.fillRect(
        Math.round(from[0] + (to[0] - from[0]) * part),
        Math.round(from[1] + (to[1] - from[1]) * part - up + sag),
        1,
        1,
      );
    }
  };
  for (const [i, corner] of corners.entries()) {
    const next = corners[(i + 1) % 4];
    line(corner, next, 'rgba(40, 32, 22, 0.35)', -1);
    line(corner, next, '#efe6cf', 11);
  }
  for (const [px, py] of corners) {
    pen.fillStyle = '#4c3a28';
    pen.fillRect(px - 1, py - 15, 3, 16);
    pen.fillStyle = '#c9a877';
    pen.fillRect(px - 1, py - 15, 2, 15);
    pen.fillStyle = '#b5533f';
    pen.fillRect(px + 1, py - 15, 5, 4);
  }
}
